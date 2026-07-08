const express = require('express');
const { v4: uuidv4 } = require('uuid');
const db = require('../config/db');
const { authRequired } = require('../middleware/auth');

const router = express.Router();

router.use(authRequired);

let attendanceSchemaEnsured = false;
async function ensureAttendanceSchema() {
  if (attendanceSchemaEnsured) return;
  await db.query(
    `ALTER TABLE users
     ADD COLUMN IF NOT EXISTS shift_name VARCHAR(80) NULL,
     ADD COLUMN IF NOT EXISTS shift_start_time TIME NULL,
     ADD COLUMN IF NOT EXISTS shift_end_time TIME NULL`
  );
  await db.query(
    `ALTER TABLE attendance
     ADD COLUMN IF NOT EXISTS late_arrival_minutes INT NULL DEFAULT 0,
     ADD COLUMN IF NOT EXISTS overtime_minutes INT NULL DEFAULT 0`
  );
  attendanceSchemaEnsured = true;
}

function officeCoords(row) {
  return {
    latitude: row?.office_latitude != null ? Number(row.office_latitude) : null,
    longitude: row?.office_longitude != null ? Number(row.office_longitude) : null,
    radiusMeters: row?.office_radius_meters != null ? Number(row.office_radius_meters) : 200
  };
}

function buildTodayDateTime(timeValue) {
  if (!timeValue) return null;
  const [hourText, minuteText] = String(timeValue).split(':');
  const hour = Number(hourText);
  const minute = Number(minuteText);
  if (!Number.isFinite(hour) || !Number.isFinite(minute)) return null;
  const date = new Date();
  date.setHours(hour, minute, 0, 0);
  return date;
}

function minuteDelta(now, scheduled) {
  if (!now || !scheduled) return 0;
  return Math.max(0, Math.round((now.getTime() - scheduled.getTime()) / 60000));
}

function distanceMeters(lat1, lng1, lat2, lng2) {
  const toRad = (value) => (value * Math.PI) / 180;
  const r = 6371000;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a = Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) *
    Math.sin(dLng / 2) ** 2;
  return 2 * r * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

router.get('/context', async (req, res, next) => {
  try {
    await ensureAttendanceSchema();
    const companyRows = await db.query(
      `SELECT name,
              office_latitude,
              office_longitude,
              office_radius_meters
       FROM companies
       WHERE id = ?
       LIMIT 1`,
      [req.user.companyId]
    );

    const todayRows = await db.query(
      `SELECT check_in,
              check_out,
              status,
              late_arrival_minutes AS lateArrivalMinutes,
              overtime_minutes AS overtimeMinutes
       FROM attendance
       WHERE company_id = ? AND user_id = ? AND attendance_date = CURDATE()
       LIMIT 1`,
      [req.user.companyId, req.user.id]
    );

    const userRows = await db.query(
      `SELECT shift_name AS shiftName,
              TIME_FORMAT(shift_start_time, '%H:%i') AS shiftStartTime,
              TIME_FORMAT(shift_end_time, '%H:%i') AS shiftEndTime
       FROM users
       WHERE id = ? AND company_id = ?
       LIMIT 1`,
      [req.user.id, req.user.companyId]
    );

    const company = companyRows[0] || {};
    const today = todayRows[0] || {};
    const user = userRows[0] || {};
    const office = officeCoords(company);

    return res.status(200).json({
      data: {
        companyName: company.name || 'SmartOffice',
        officeLatitude: office.latitude,
        officeLongitude: office.longitude,
        officeRadiusMeters: office.radiusMeters,
        shiftName: user.shiftName || null,
        shiftStartTime: user.shiftStartTime || null,
        shiftEndTime: user.shiftEndTime || null,
        today: {
          canCheckIn: !today.check_in,
          canCheckOut: Boolean(today.check_in && !today.check_out),
          checkIn: today.check_in ? new Date(today.check_in).toISOString() : null,
          checkOut: today.check_out ? new Date(today.check_out).toISOString() : null,
          status: today.status || null,
          lateArrivalMinutes: Number(today.lateArrivalMinutes || 0),
          overtimeMinutes: Number(today.overtimeMinutes || 0),
        }
      }
    });
  } catch (error) {
    return next(error);
  }
});

router.get('/my', async (req, res, next) => {
  try {
    await ensureAttendanceSchema();
    const { fromDate, toDate } = req.query;
    const filters = ['company_id = ?', 'user_id = ?'];
    const params = [req.user.companyId, req.user.id];

    if (fromDate && toDate) {
      filters.push('attendance_date BETWEEN ? AND ?');
      params.push(fromDate, toDate);
    }

    const rows = await db.query(
      `SELECT id,
              DATE_FORMAT(attendance_date, '%b %e, %Y') AS date,
              DATE_FORMAT(attendance_date, '%Y-%m-%d') AS isoDate,
              COALESCE(TIME_FORMAT(check_in, '%h:%i %p'), '--') AS checkIn,
              COALESCE(TIME_FORMAT(check_out, '%h:%i %p'), '--') AS checkOut,
              late_arrival_minutes AS lateArrivalMinutes,
              overtime_minutes AS overtimeMinutes,
              CASE
                WHEN check_out IS NOT NULL THEN 'Checked Out'
                WHEN late_arrival_minutes > 0 THEN 'Late'
                WHEN check_in IS NOT NULL THEN 'Present'
                ELSE status
              END AS status
       FROM attendance
       WHERE ${filters.join(' AND ')}
       ORDER BY attendance_date DESC
       LIMIT 60`,
      params
    );

    return res.status(200).json({ data: rows });
  } catch (error) {
    return next(error);
  }
});

router.get('/team', async (req, res, next) => {
  try {
    await ensureAttendanceSchema();
    const rows = await db.query(
      `SELECT DATE_FORMAT(a.attendance_date, '%b %e, %Y') AS date,
              u.full_name AS employee,
              COALESCE(TIME_FORMAT(a.check_in, '%h:%i %p'), '--') AS checkIn,
              COALESCE(TIME_FORMAT(a.check_out, '%h:%i %p'), '--') AS checkOut,
              a.late_arrival_minutes AS lateArrivalMinutes,
              a.overtime_minutes AS overtimeMinutes,
              a.status
       FROM attendance a
       INNER JOIN users u ON u.id = a.user_id
       WHERE a.company_id = ?
       ORDER BY a.attendance_date DESC
       LIMIT 100`,
      [req.user.companyId]
    );

    return res.status(200).json({ data: rows, count: rows.length });
  } catch (error) {
    return next(error);
  }
});

router.post('/checkin', async (req, res, next) => {
  try {
    await ensureAttendanceSchema();
    const { latitude, longitude } = req.body || {};
    if (latitude == null || longitude == null) {
      return res.status(400).json({ message: 'Latitude and longitude are required.' });
    }

    const companyRows = await db.query(
      `SELECT office_latitude, office_longitude, office_radius_meters
       FROM companies
       WHERE id = ?
       LIMIT 1`,
      [req.user.companyId]
    );
    const office = officeCoords(companyRows[0] || {});
    if (office.latitude != null && office.longitude != null) {
      const distance = distanceMeters(
        Number(latitude),
        Number(longitude),
        office.latitude,
        office.longitude
      );
      if (distance > office.radiusMeters) {
        return res.status(403).json({
          message: `You are outside the permitted office radius (${Math.round(distance)}m away).`
        });
      }
    }

    const existing = await db.query(
      `SELECT id FROM attendance
       WHERE company_id = ? AND user_id = ? AND attendance_date = CURDATE()
       LIMIT 1`,
      [req.user.companyId, req.user.id]
    );

    if (existing.length > 0) {
      return res.status(409).json({ message: 'Already checked in for today.' });
    }

    const userRows = await db.query(
      `SELECT shift_name AS shiftName,
              TIME_FORMAT(shift_start_time, '%H:%i') AS shiftStartTime
       FROM users
       WHERE id = ? AND company_id = ?
       LIMIT 1`,
      [req.user.id, req.user.companyId]
    );
    const user = userRows[0] || {};
    const now = new Date();
    const shiftStart = buildTodayDateTime(user.shiftStartTime);
    const lateArrivalMinutes = minuteDelta(now, shiftStart);
    const status = lateArrivalMinutes > 0 ? 'Late' : 'Present';

    await db.query(
      `INSERT INTO attendance
       (id, company_id, user_id, attendance_date, check_in, check_in_lat, check_in_lng, status, late_arrival_minutes, overtime_minutes)
       VALUES (?, ?, ?, CURDATE(), NOW(), ?, ?, ?, ?, 0)`,
      [uuidv4(), req.user.companyId, req.user.id, latitude, longitude, status, lateArrivalMinutes]
    );

    return res.status(201).json({
      message: lateArrivalMinutes > 0
        ? `Check-in successful. Marked late by ${lateArrivalMinutes} minutes.`
        : 'Check-in successful.',
    });
  } catch (error) {
    return next(error);
  }
});

router.post('/checkout', async (req, res, next) => {
  try {
    await ensureAttendanceSchema();
    const { latitude, longitude } = req.body || {};
    if (latitude == null || longitude == null) {
      return res.status(400).json({ message: 'Latitude and longitude are required.' });
    }

    const companyRows = await db.query(
      `SELECT office_latitude, office_longitude, office_radius_meters
       FROM companies
       WHERE id = ?
       LIMIT 1`,
      [req.user.companyId]
    );
    const office = officeCoords(companyRows[0] || {});
    if (office.latitude != null && office.longitude != null) {
      const distance = distanceMeters(
        Number(latitude),
        Number(longitude),
        office.latitude,
        office.longitude
      );
      if (distance > office.radiusMeters) {
        return res.status(403).json({
          message: `You are outside the permitted office radius (${Math.round(distance)}m away).`
        });
      }
    }

    const existing = await db.query(
      `SELECT id, check_out
       FROM attendance
       WHERE company_id = ? AND user_id = ? AND attendance_date = CURDATE()
       LIMIT 1`,
      [req.user.companyId, req.user.id]
    );

    if (existing.length === 0) {
      return res.status(404).json({ message: 'No check-in found for today.' });
    }
    if (existing[0].check_out) {
      return res.status(409).json({ message: 'Already checked out for today.' });
    }

    const userRows = await db.query(
      `SELECT TIME_FORMAT(shift_end_time, '%H:%i') AS shiftEndTime
       FROM users
       WHERE id = ? AND company_id = ?
       LIMIT 1`,
      [req.user.id, req.user.companyId]
    );
    const user = userRows[0] || {};
    const now = new Date();
    const shiftEnd = buildTodayDateTime(user.shiftEndTime);
    const overtimeMinutes = minuteDelta(now, shiftEnd);

    await db.query(
      `UPDATE attendance
       SET check_out = NOW(),
           overtime_minutes = ?,
           status = CASE WHEN late_arrival_minutes > 0 THEN 'Late' ELSE 'Present' END
       WHERE id = ?`,
      [overtimeMinutes, existing[0].id]
    );

    return res.status(200).json({
      message: overtimeMinutes > 0
        ? `Check-out successful. Overtime tracked: ${overtimeMinutes} minutes.`
        : 'Check-out successful.',
    });
  } catch (error) {
    return next(error);
  }
});

module.exports = router;
