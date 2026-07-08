const express = require('express');
const db = require('../../config/db');
const { canAccessCompany, isDepartmentScopedManager, ensureManagerDepartmentScope, appendManagerDepartmentFilter } = require('../../lib/admin-helpers');
const { ensureUserScheduleColumns, ensureAttendanceMetricsColumns } = require('../../lib/schema-helpers');

const router = express.Router();

function buildAttendanceFilter(req) {
  const { period = 'today', name = '', department = '', fromDate, toDate } = req.query;
  const filters = ['a.company_id = ?'];
  const params = [req.params.companyId];
  appendManagerDepartmentFilter(req, filters, params, 'u');
  if (name) { filters.push('u.full_name LIKE ?'); params.push(`%${name}%`); }
  if (department) { filters.push('u.department = ?'); params.push(department); }
  if (period === 'today') filters.push('a.attendance_date = CURDATE()');
  if (period === 'monthly') filters.push('YEAR(a.attendance_date)=YEAR(CURDATE()) AND MONTH(a.attendance_date)=MONTH(CURDATE())');
  if (period === 'yearly') filters.push('YEAR(a.attendance_date)=YEAR(CURDATE())');
  if (period === 'custom') {
    if (fromDate && toDate) { filters.push('a.attendance_date BETWEEN ? AND ?'); params.push(fromDate, toDate); }
    else if (fromDate) { filters.push('a.attendance_date >= ?'); params.push(fromDate); }
    else if (toDate) { filters.push('a.attendance_date <= ?'); params.push(toDate); }
  }
  return { filters, params };
}

function attendanceStatusChip(status) {
  const value = (status || '').toLowerCase();
  if (value.includes('out')) return 'Checked Out';
  if (value.includes('present')) return 'Present';
  if (value.includes('leave')) return 'Leave';
  if (value.includes('absent')) return 'Absent';
  return status || 'Unknown';
}

router.get('/companies/:companyId/attendance/export', async (req, res, next) => {
  try {
    await ensureUserScheduleColumns();
    await ensureAttendanceMetricsColumns();
    const { companyId } = req.params;
    if (!canAccessCompany(req, companyId)) return res.status(403).json({ message: 'Forbidden for this company.' });
    if (isDepartmentScopedManager(req) && !ensureManagerDepartmentScope(req, res)) return;
    const format = (req.query.format || 'csv').toString().toLowerCase();
    const { filters, params } = buildAttendanceFilter(req);
    const rows = await db.query(
      `SELECT DATE_FORMAT(a.attendance_date,'%Y-%m-%d') AS date, u.full_name AS employee, COALESCE(u.department, '-') AS department, COALESCE(u.shift_name, '-') AS shiftName, CASE WHEN u.shift_start_time IS NOT NULL AND u.shift_end_time IS NOT NULL THEN CONCAT(TIME_FORMAT(u.shift_start_time, '%H:%i'), ' - ', TIME_FORMAT(u.shift_end_time, '%H:%i')) ELSE 'Timing not set' END AS shiftTiming, COALESCE(TIME_FORMAT(a.check_in,'%h:%i %p'),'--') AS checkIn, COALESCE(TIME_FORMAT(a.check_out,'%h:%i %p'),'--') AS checkOut, COALESCE(a.late_arrival_minutes, 0) AS lateArrivalMinutes, COALESCE(a.overtime_minutes, 0) AS overtimeMinutes, a.status FROM attendance a INNER JOIN users u ON u.id=a.user_id WHERE ${filters.join(' AND ')} ORDER BY a.attendance_date DESC, u.full_name ASC`, params);
    if (format === 'pdf') {
      const lines = ['SmartOffice Attendance Report', `Generated: ${new Date().toISOString()}`, '', 'Date | Employee | Department | Shift | Timing | Check In | Check Out | Late (min) | Overtime (min) | Status'];
      for (const row of rows) lines.push(`${row.date} | ${row.employee} | ${row.department || '-'} | ${row.shiftName} | ${row.shiftTiming} | ${row.checkIn} | ${row.checkOut} | ${row.lateArrivalMinutes} | ${row.overtimeMinutes} | ${attendanceStatusChip(row.status)}`);
      res.setHeader('Content-Type', 'application/pdf');
      res.setHeader('Content-Disposition', 'attachment; filename="attendance-report.pdf"');
      return res.status(200).send(Buffer.from(lines.join('\n'), 'utf8'));
    }
    const csvLines = ['Date,Employee,Department,Shift,Shift Timing,Check In,Check Out,Late Arrival Minutes,Overtime Minutes,Status'];
    for (const row of rows) {
      const cols = [row.date, row.employee, row.department || '-', row.shiftName, row.shiftTiming, row.checkIn, row.checkOut, row.lateArrivalMinutes, row.overtimeMinutes, attendanceStatusChip(row.status)].map((v) => `"${String(v).replace(/"/g, '""')}"`);
      csvLines.push(cols.join(','));
    }
    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', 'attachment; filename="attendance-report.csv"');
    return res.status(200).send(csvLines.join('\n'));
  } catch (error) { return next(error); }
});

router.get('/companies/:companyId/attendance', async (req, res, next) => {
  try {
    await ensureUserScheduleColumns();
    await ensureAttendanceMetricsColumns();
    const { companyId } = req.params;
    if (!canAccessCompany(req, companyId)) return res.status(403).json({ message: 'Forbidden for this company.' });
    if (isDepartmentScopedManager(req) && !ensureManagerDepartmentScope(req, res)) return;
    const { filters, params } = buildAttendanceFilter(req);
    const sortMap = { date: 'a.attendance_date', employee: 'u.full_name', department: 'u.department', checkIn: 'a.check_in', checkOut: 'a.check_out', status: 'a.status' };
    const sortByRaw = (req.query.sortBy || 'date').toString();
    const sortDirRaw = (req.query.sortDir || 'desc').toString().toLowerCase();
    const sortBy = sortMap[sortByRaw] ? sortByRaw : 'date';
    const sortDir = sortDirRaw === 'asc' ? 'ASC' : 'DESC';
    const page = Math.max(1, Number(req.query.page || 1) || 1);
    const pageSize = Math.min(200, Math.max(1, Number(req.query.pageSize || 50) || 50));
    const offset = (page - 1) * pageSize;
    const countRows = await db.query(`SELECT COUNT(*) AS total FROM attendance a INNER JOIN users u ON u.id=a.user_id WHERE ${filters.join(' AND ')}`, params);
    const total = Number(countRows[0]?.total || 0);
    const totalPages = Math.max(1, Math.ceil(total / pageSize));
    const statusRows = await db.query(`SELECT LOWER(COALESCE(a.status, 'unknown')) AS statusKey, COUNT(*) AS total FROM attendance a INNER JOIN users u ON u.id=a.user_id WHERE ${filters.join(' AND ')} GROUP BY LOWER(COALESCE(a.status, 'unknown'))`, params);
    const statusStats = { present: 0, checkedOut: 0, absent: 0, leave: 0, other: 0, late: 0, overtime: 0 };
    for (const row of statusRows) {
      const key = String(row.statusKey || '').toLowerCase();
      const value = Number(row.total || 0);
      if (key.includes('checked out') || key.includes('out')) statusStats.checkedOut += value;
      else if (key.includes('present')) statusStats.present += value;
      else if (key.includes('absent')) statusStats.absent += value;
      else if (key.includes('leave')) statusStats.leave += value;
      else statusStats.other += value;
    }
    const metricRows = await db.query(`SELECT SUM(CASE WHEN COALESCE(a.late_arrival_minutes, 0) > 0 THEN 1 ELSE 0 END) AS lateCount, SUM(CASE WHEN COALESCE(a.overtime_minutes, 0) > 0 THEN 1 ELSE 0 END) AS overtimeCount, COALESCE(SUM(a.late_arrival_minutes), 0) AS totalLateMinutes, COALESCE(SUM(a.overtime_minutes), 0) AS totalOvertimeMinutes FROM attendance a INNER JOIN users u ON u.id=a.user_id WHERE ${filters.join(' AND ')}`, params);
    const metric = metricRows[0] || {};
    statusStats.late = Number(metric.lateCount || 0);
    statusStats.overtime = Number(metric.overtimeCount || 0);
    statusStats.totalLateMinutes = Number(metric.totalLateMinutes || 0);
    statusStats.totalOvertimeMinutes = Number(metric.totalOvertimeMinutes || 0);
    const rows = await db.query(
      `SELECT a.id, DATE_FORMAT(a.attendance_date,'%Y-%m-%d') AS date, u.employee_code AS employeeCode, u.full_name AS employee, u.department, u.designation, u.email, u.phone, COALESCE(u.shift_name, '-') AS shiftName, TIME_FORMAT(u.shift_start_time, '%H:%i') AS shiftStartTime, TIME_FORMAT(u.shift_end_time, '%H:%i') AS shiftEndTime, COALESCE(TIME_FORMAT(a.check_in,'%h:%i %p'),'--') AS checkIn, COALESCE(TIME_FORMAT(a.check_out,'%h:%i %p'),'--') AS checkOut, COALESCE(a.late_arrival_minutes, 0) AS lateArrivalMinutes, COALESCE(a.overtime_minutes, 0) AS overtimeMinutes, a.status FROM attendance a INNER JOIN users u ON u.id=a.user_id WHERE ${filters.join(' AND ')} ORDER BY ${sortMap[sortBy]} ${sortDir}, u.full_name ASC LIMIT ? OFFSET ?`,
      [...params, pageSize, offset]);
    return res.status(200).json({ data: rows, meta: { page, pageSize, total, totalPages, sortBy, sortDir: sortDir.toLowerCase(), stats: statusStats } });
  } catch (error) { return next(error); }
});

module.exports = router;
