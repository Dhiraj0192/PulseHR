const express = require('express');
const { v4: uuidv4 } = require('uuid');
const db = require('../../config/db');
const { canAccessCompany, isDepartmentScopedManager, ensureManagerDepartmentScope, ensureLeaveWithinManagerScope, appendManagerDepartmentFilter, logActivity, splitLeaveReason, toNumberOrNull } = require('../../lib/admin-helpers');

const router = express.Router();

function buildLeaveFilter(req) {
  const { name = '', department = '', type = '', status = '', fromDate = '', toDate = '' } = req.query;
  const filters = ['l.company_id = ?'];
  const params = [req.params.companyId];
  appendManagerDepartmentFilter(req, filters, params, 'u');
  if (name) { filters.push('u.full_name LIKE ?'); params.push(`%${name}%`); }
  if (department) { filters.push("COALESCE(u.department, '') LIKE ?"); params.push(`%${department}%`); }
  if (type) { filters.push('l.leave_type LIKE ?'); params.push(`%${type}%`); }
  if (status) { filters.push('LOWER(l.status) LIKE ?'); params.push(`%${String(status).toLowerCase()}%`); }
  if (fromDate && toDate) { filters.push('DATE(l.start_date) >= ? AND DATE(l.end_date) <= ?'); params.push(fromDate, toDate); }
  else if (fromDate) { filters.push('DATE(l.start_date) >= ?'); params.push(fromDate); }
  else if (toDate) { filters.push('DATE(l.end_date) <= ?'); params.push(toDate); }
  return { filters, params };
}

async function ensureLeaveBalance(companyId, userId) {
  const rows = await db.query(`SELECT annual_balance AS annualBalance, sick_balance AS sickBalance, casual_balance AS casualBalance FROM leave_balances WHERE company_id=? AND user_id=? LIMIT 1`, [companyId, userId]);
  if (rows.length) return rows[0];
  const id = uuidv4();
  await db.query(`INSERT INTO leave_balances (id, company_id, user_id, annual_balance, sick_balance, casual_balance) VALUES (?, ?, ?, 10, 6, 4) ON DUPLICATE KEY UPDATE annual_balance=VALUES(annual_balance)`, [id, companyId, userId]);
  return { annualBalance: 10, sickBalance: 6, casualBalance: 4 };
}

router.get('/companies/:companyId/leaves', async (req, res, next) => {
  try {
    const { companyId } = req.params;
    if (!canAccessCompany(req, companyId)) return res.status(403).json({ message: 'Forbidden for this company.' });
    if (isDepartmentScopedManager(req) && !ensureManagerDepartmentScope(req, res)) return;
    const { filters, params } = buildLeaveFilter(req);
    const rows = await db.query(
      `SELECT l.id, l.user_id AS userId, u.employee_code AS employeeCode, u.full_name AS employee, u.department, u.designation, u.email, l.leave_type AS type, DATE_FORMAT(l.start_date, '%Y-%m-%d') AS startDate, DATE_FORMAT(l.end_date, '%Y-%m-%d') AS endDate, CASE WHEN l.start_date = l.end_date THEN DATE_FORMAT(l.start_date, '%b %e, %Y') ELSE CONCAT(DATE_FORMAT(l.start_date, '%b %e, %Y'), ' - ', DATE_FORMAT(l.end_date, '%b %e, %Y')) END AS period, DATEDIFF(l.end_date, l.start_date) + 1 AS days, l.status, l.reason, DATE_FORMAT(l.created_at, '%Y-%m-%d %H:%i:%s') AS createdAt FROM leaves l INNER JOIN users u ON u.id=l.user_id WHERE ${filters.join(' AND ')} ORDER BY l.created_at DESC LIMIT 300`, params);
    const data = rows.map((row) => { const split = splitLeaveReason(row.reason); return { ...row, reason: split.reason, handoverDetails: split.handoverDetails }; });
    return res.status(200).json({ data });
  } catch (error) { return next(error); }
});

router.get('/companies/:companyId/leaves/export', async (req, res, next) => {
  try {
    const { companyId } = req.params;
    if (!canAccessCompany(req, companyId)) return res.status(403).json({ message: 'Forbidden for this company.' });
    if (isDepartmentScopedManager(req) && !ensureManagerDepartmentScope(req, res)) return;
    const format = (req.query.format || 'csv').toString().toLowerCase();
    const { filters, params } = buildLeaveFilter(req);
    const rows = await db.query(`SELECT u.full_name AS employee, u.department, l.leave_type AS type, DATE_FORMAT(l.start_date, '%Y-%m-%d') AS startDate, DATE_FORMAT(l.end_date, '%Y-%m-%d') AS endDate, l.status, l.reason FROM leaves l INNER JOIN users u ON u.id=l.user_id WHERE ${filters.join(' AND ')} ORDER BY l.created_at DESC`, params);
    if (format === 'pdf') {
      const lines = ['SmartOffice Leave Approvals Report', `Generated: ${new Date().toISOString()}`, '', 'Employee | Department | Type | Start | End | Status | Reason'];
      for (const row of rows) { const split = splitLeaveReason(row.reason); lines.push(`${row.employee} | ${row.department || '-'} | ${row.type} | ${row.startDate} | ${row.endDate} | ${row.status} | ${split.reason}`); }
      res.setHeader('Content-Type', 'application/pdf');
      res.setHeader('Content-Disposition', 'attachment; filename="leave-approvals.pdf"');
      return res.status(200).send(Buffer.from(lines.join('\n'), 'utf8'));
    }
    const csvLines = ['Employee,Department,Type,Start Date,End Date,Status,Reason,Handover'];
    for (const row of rows) { const split = splitLeaveReason(row.reason); const cols = [row.employee, row.department || '-', row.type, row.startDate, row.endDate, row.status, split.reason, split.handoverDetails || '-'].map((v) => `"${String(v).replace(/"/g, '""')}"`); csvLines.push(cols.join(',')); }
    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', 'attachment; filename="leave-approvals.csv"');
    return res.status(200).send(csvLines.join('\n'));
  } catch (error) { return next(error); }
});

router.get('/companies/:companyId/leave-balances', async (req, res, next) => {
  try {
    const { companyId } = req.params;
    if (!canAccessCompany(req, companyId)) return res.status(403).json({ message: 'Forbidden for this company.' });
    if (isDepartmentScopedManager(req)) return res.status(403).json({ message: 'Managers cannot access leave balance management.' });
    const rows = await db.query(`SELECT u.id AS userId, u.employee_code AS employeeCode, u.full_name AS employee, u.department, u.designation, lb.annual_balance AS annualBalance, lb.sick_balance AS sickBalance, lb.casual_balance AS casualBalance FROM users u LEFT JOIN leave_balances lb ON lb.user_id=u.id AND lb.company_id=u.company_id WHERE u.company_id=? AND u.is_active=1 ORDER BY u.full_name ASC`, [companyId]);
    const data = [];
    for (const row of rows) {
      const ensured = row.annualBalance == null || row.sickBalance == null || row.casualBalance == null ? await ensureLeaveBalance(companyId, row.userId) : row;
      data.push({ ...row, annualBalance: Number(ensured.annualBalance || 0), sickBalance: Number(ensured.sickBalance || 0), casualBalance: Number(ensured.casualBalance || 0) });
    }
    return res.status(200).json({ data });
  } catch (error) { return next(error); }
});

router.put('/companies/:companyId/leave-balances/:userId', async (req, res, next) => {
  try {
    const { companyId, userId } = req.params;
    if (!canAccessCompany(req, companyId)) return res.status(403).json({ message: 'Forbidden for this company.' });
    if (isDepartmentScopedManager(req)) return res.status(403).json({ message: 'Managers cannot update leave balances.' });
    const annual = toNumberOrNull(req.body?.annualBalance);
    const sick = toNumberOrNull(req.body?.sickBalance);
    const casual = toNumberOrNull(req.body?.casualBalance);
    if (annual == null || sick == null || casual == null) return res.status(400).json({ message: 'annualBalance, sickBalance and casualBalance are required numbers.' });
    await ensureLeaveBalance(companyId, userId);
    await db.query(`UPDATE leave_balances SET annual_balance=?, sick_balance=?, casual_balance=? WHERE company_id=? AND user_id=?`, [annual, sick, casual, companyId, userId]);
    await logActivity({ companyId, actorUserId: req.user.id, action: 'LEAVE_BALANCE_UPDATED', entityType: 'leave_balance', entityId: userId, details: { annual, sick, casual } });
    return res.status(200).json({ message: 'Leave balances updated.' });
  } catch (error) { return next(error); }
});

router.put('/companies/:companyId/leaves/:leaveId/status', async (req, res, next) => {
  try {
    const { companyId, leaveId } = req.params;
    if (!canAccessCompany(req, companyId)) return res.status(403).json({ message: 'Forbidden for this company.' });
    if (isDepartmentScopedManager(req)) { if (!ensureManagerDepartmentScope(req, res)) return; if (!(await ensureLeaveWithinManagerScope(req, companyId, leaveId))) return res.status(403).json({ message: 'Managers can update only leave requests from their own department.' }); }
    const { status } = req.body || {};
    if (!status) return res.status(400).json({ message: 'status is required.' });
    await db.query(`UPDATE leaves SET status=? WHERE id=? AND company_id=?`, [status, leaveId, companyId]);
    await logActivity({ companyId, actorUserId: req.user.id, action: 'LEAVE_STATUS_UPDATED', entityType: 'leave', entityId: leaveId, details: { status } });
    return res.status(200).json({ message: 'Leave status updated.' });
  } catch (error) { return next(error); }
});

router.delete('/companies/:companyId/leaves/:leaveId', async (req, res, next) => {
  try {
    const { companyId, leaveId } = req.params;
    if (!canAccessCompany(req, companyId)) return res.status(403).json({ message: 'Forbidden for this company.' });
    if (isDepartmentScopedManager(req)) { if (!ensureManagerDepartmentScope(req, res)) return; if (!(await ensureLeaveWithinManagerScope(req, companyId, leaveId))) return res.status(403).json({ message: 'Managers can delete only leave requests from their own department.' }); }
    await db.query(`DELETE FROM leaves WHERE id=? AND company_id=?`, [leaveId, companyId]);
    await logActivity({ companyId, actorUserId: req.user.id, action: 'LEAVE_DELETED', entityType: 'leave', entityId: leaveId });
    return res.status(200).json({ message: 'Leave deleted.' });
  } catch (error) { return next(error); }
});

module.exports = router;
