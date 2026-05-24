const express = require('express');
const { v4: uuidv4 } = require('uuid');
const db = require('../config/db');
const { authRequired } = require('../middleware/auth');

const router = express.Router();

router.use(authRequired);

async function ensureLeaveBalance(companyId, userId) {
  const existingRows = await db.query(
    `SELECT annual_balance AS annual,
            sick_balance AS sick,
            casual_balance AS casual
     FROM leave_balances
     WHERE company_id = ? AND user_id = ?
     LIMIT 1`,
    [companyId, userId]
  );

  if (existingRows.length > 0) {
    return existingRows[0];
  }

  await db.query(
    `INSERT INTO leave_balances (id, company_id, user_id, annual_balance, sick_balance, casual_balance)
     VALUES (?, ?, ?, 10, 6, 4)`,
    [uuidv4(), companyId, userId]
  );

  return { annual: 10, sick: 6, casual: 4 };
}

router.get('/calendar', async (req, res, next) => {
  try {
    const rows = await db.query(
      `SELECT id,
              leave_type AS type,
              DATE_FORMAT(start_date, '%Y-%m-%d') AS fromDate,
              DATE_FORMAT(end_date, '%Y-%m-%d') AS toDate,
              CASE
                WHEN start_date = end_date
                  THEN DATE_FORMAT(start_date, '%b %e, %Y')
                ELSE CONCAT(DATE_FORMAT(start_date, '%b %e, %Y'), ' - ', DATE_FORMAT(end_date, '%b %e, %Y'))
              END AS period,
              DATEDIFF(end_date, start_date) + 1 AS days,
              reason,
              status,
              DATE_FORMAT(created_at, '%Y-%m-%d %H:%i:%s') AS submittedAt
       FROM leaves
       WHERE company_id = ? AND user_id = ?
       ORDER BY start_date DESC
       LIMIT 50`,
      [req.user.companyId, req.user.id]
    );

    const mapped = rows.map((row) => {
      const reasonText = (row.reason || '').toString();
      const splitToken = '\nHandover:';
      const index = reasonText.indexOf(splitToken);
      let displayReason = reasonText;
      let handoverDetails = '';
      if (index >= 0) {
        displayReason = reasonText.substring(0, index).trim();
        handoverDetails = reasonText.substring(index + splitToken.length).trim();
      }
      return {
        id: row.id,
        type: row.type,
        fromDate: row.fromDate,
        toDate: row.toDate,
        period: row.period,
        days: Number(row.days || 1),
        reason: displayReason || '-',
        handoverDetails,
        status: row.status,
        submittedAt: row.submittedAt,
      };
    });

    return res.status(200).json({ data: mapped });
  } catch (error) {
    return next(error);
  }
});

router.get('/stats', async (req, res, next) => {
  try {
    const rows = await db.query(
      `SELECT status, COUNT(*) AS total
       FROM leaves
       WHERE company_id = ? AND user_id = ?
       GROUP BY status`,
      [req.user.companyId, req.user.id]
    );
    const stats = {
      pending: 0,
      approved: 0,
      rejected: 0,
      total: 0,
    };
    for (const row of rows) {
      const status = String(row.status || '').toLowerCase();
      const total = Number(row.total || 0);
      stats.total += total;
      if (status.includes('approved')) {
        stats.approved += total;
      } else if (status.includes('rejected')) {
        stats.rejected += total;
      } else {
        stats.pending += total;
      }
    }
    return res.status(200).json({ data: stats });
  } catch (error) {
    return next(error);
  }
});

router.post('/request', async (req, res, next) => {
  try {
    const { leaveType, fromDate, toDate, reason, handoverDetails } = req.body || {};
    const normalizedType = (leaveType || '').toString().trim();
    const normalizedFrom = (fromDate || '').toString().trim();
    const normalizedTo = (toDate || '').toString().trim();
    const normalizedReason = (reason || '').toString().trim();
    const normalizedHandover = (handoverDetails || '').toString().trim();

    if (!normalizedType || !normalizedFrom || !normalizedTo || !normalizedReason) {
      return res.status(400).json({
        message: 'leaveType, fromDate, toDate and reason are required.',
      });
    }

    const from = new Date(`${normalizedFrom}T00:00:00`);
    const to = new Date(`${normalizedTo}T00:00:00`);
    if (Number.isNaN(from.getTime()) || Number.isNaN(to.getTime())) {
      return res.status(400).json({ message: 'Invalid date format.' });
    }
    if (from > to) {
      return res.status(400).json({ message: 'fromDate must be before or equal to toDate.' });
    }

    const days = Math.floor((to.getTime() - from.getTime()) / (1000 * 60 * 60 * 24)) + 1;

    const balance = await ensureLeaveBalance(req.user.companyId, req.user.id);
    const typeKey = normalizedType.toLowerCase().includes('annual')
      ? 'annual'
      : normalizedType.toLowerCase().includes('sick')
          ? 'sick'
          : normalizedType.toLowerCase().includes('casual')
              ? 'casual'
              : null;

    if (!typeKey) {
      return res.status(400).json({ message: 'leaveType must be Annual Leave, Sick Leave, or Casual Leave.' });
    }

    const available = Number(balance[typeKey] || 0);
    if (days > available) {
      return res.status(400).json({
        message: `Requested ${days} day(s), but only ${available} ${typeKey} leave day(s) available.`,
      });
    }

    const overlapRows = await db.query(
      `SELECT id
       FROM leaves
       WHERE company_id = ?
         AND user_id = ?
         AND start_date <= ?
         AND end_date >= ?
         AND status != 'Rejected'
       LIMIT 1`,
      [req.user.companyId, req.user.id, normalizedTo, normalizedFrom]
    );

    if (overlapRows.length > 0) {
      return res.status(409).json({ message: 'A leave request already exists for overlapping dates.' });
    }

    const finalReason = normalizedHandover
      ? `${normalizedReason}\nHandover: ${normalizedHandover}`
      : normalizedReason;

    const leaveId = uuidv4();
    await db.query(
      `INSERT INTO leaves (id, company_id, user_id, leave_type, start_date, end_date, reason, status)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        leaveId,
        req.user.companyId,
        req.user.id,
        normalizedType,
        normalizedFrom,
        normalizedTo,
        finalReason,
        'Pending HR Approval',
      ]
    );

    return res.status(201).json({
      message: 'Leave request submitted successfully.',
      data: { id: leaveId, status: 'Pending HR Approval' },
    });
  } catch (error) {
    return next(error);
  }
});

router.get('/balance/:employeeId', async (req, res, next) => {
  try {
    const { employeeId } = req.params;

    const data = await ensureLeaveBalance(req.user.companyId, employeeId);
    return res.status(200).json({ data });
  } catch (error) {
    return next(error);
  }
});

module.exports = router;
