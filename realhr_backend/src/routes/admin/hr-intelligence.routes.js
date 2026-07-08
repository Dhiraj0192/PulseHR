const express = require('express');
const db = require('../../config/db');
const { canAccessCompany, isDepartmentScopedManager, ensureManagerDepartmentScope, resolveReportDateRange, parseIncludeModules, normalizeDateInput } = require('../../lib/admin-helpers');
const { ensureEmployeeDocumentsTable, ensureAttendanceMetricsColumns } = require('../../lib/schema-helpers');
const { ensureTaskSchema } = require('../../lib/task-helpers');

const router = express.Router();

router.get('/companies/:companyId/hr-intelligence/summary', async (req, res, next) => {
  try {
    await ensureEmployeeDocumentsTable();
    await ensureAttendanceMetricsColumns();
    await ensureTaskSchema();
    const { companyId } = req.params;
    if (!canAccessCompany(req, companyId)) return res.status(403).json({ message: 'Forbidden for this company.' });
    if (isDepartmentScopedManager(req) && !ensureManagerDepartmentScope(req, res)) return;
    const { fromDate, toDate } = resolveReportDateRange(req);
    const scopedDepartmentId = isDepartmentScopedManager(req) ? req.user.departmentId : (req.query.departmentId || null);

    const userFilters = ['company_id=?']; const userParams = [companyId];
    if (scopedDepartmentId) { userFilters.push('department_id=?'); userParams.push(scopedDepartmentId); }
    const [headcount] = await db.query(`SELECT COUNT(*) AS total, SUM(CASE WHEN is_active=1 THEN 1 ELSE 0 END) AS active, SUM(CASE WHEN DATE(created_at) BETWEEN ? AND ? THEN 1 ELSE 0 END) AS newHires FROM users WHERE ${userFilters.join(' AND ')}`, [fromDate, toDate, ...userParams]);

    const attParams = [companyId, fromDate, toDate]; let attFilter = 'a.company_id=? AND a.attendance_date BETWEEN ? AND ?';
    if (scopedDepartmentId) { attFilter += ' AND u.department_id=?'; attParams.push(scopedDepartmentId); }
    const [attendance] = await db.query(`SELECT COUNT(*) AS total, SUM(CASE WHEN a.status IN ('Present','Checked Out') THEN 1 ELSE 0 END) AS presentCount, SUM(COALESCE(a.late_arrival_minutes,0)) AS lateMinutes, SUM(COALESCE(a.overtime_minutes,0)) AS overtimeMinutes FROM attendance a INNER JOIN users u ON u.id=a.user_id WHERE ${attFilter}`, attParams);

    const leaveParams = [companyId, fromDate, toDate]; let leaveFilter = 'l.company_id=? AND DATE(l.created_at) BETWEEN ? AND ?';
    if (scopedDepartmentId) { leaveFilter += ' AND u.department_id=?'; leaveParams.push(scopedDepartmentId); }
    const [leaves] = await db.query(`SELECT SUM(CASE WHEN l.status IN ('Pending','Pending HR Approval') THEN 1 ELSE 0 END) AS pending, SUM(CASE WHEN l.status='Approved' THEN 1 ELSE 0 END) AS approved, SUM(CASE WHEN l.status='Rejected' THEN 1 ELSE 0 END) AS rejected FROM leaves l INNER JOIN users u ON u.id=l.user_id WHERE ${leaveFilter}`, leaveParams);

    const payrollParams = [companyId, fromDate, toDate]; let payrollFilter = 'p.company_id=? AND p.salary_month BETWEEN ? AND ?';
    if (scopedDepartmentId) { payrollFilter += ' AND u.department_id=?'; payrollParams.push(scopedDepartmentId); }
    const [payroll] = await db.query(`SELECT COALESCE(SUM(p.net_amount),0) AS netTotal, COALESCE(SUM(p.gross_amount),0) AS grossTotal, ROUND(AVG(p.net_amount), 2) AS avgNet FROM payroll_history p INNER JOIN users u ON u.id=p.user_id WHERE ${payrollFilter}`, payrollParams);

    const taskParams = [companyId, fromDate, toDate]; let taskFilter = 't.company_id=? AND DATE(t.created_at) BETWEEN ? AND ?';
    if (scopedDepartmentId) { taskFilter += ' AND t.department_id=?'; taskParams.push(scopedDepartmentId); }
    const [tasks] = await db.query(`SELECT SUM(CASE WHEN t.status IN ('To Do','In Progress') THEN 1 ELSE 0 END) AS openCount, SUM(CASE WHEN t.status='Submitted' THEN 1 ELSE 0 END) AS submittedCount, SUM(CASE WHEN t.status='Completed' THEN 1 ELSE 0 END) AS completedCount, SUM(CASE WHEN t.due_at IS NOT NULL AND t.due_at < NOW() AND t.status NOT IN ('Completed','Cancelled') THEN 1 ELSE 0 END) AS overdueCount, ROUND(AVG(CASE WHEN t.quality_rating IS NOT NULL THEN t.quality_rating END), 1) AS avgQualityRating FROM tasks t WHERE ${taskFilter}`, taskParams);

    const perfParams = [companyId, fromDate, toDate]; let perfFilter = 'p.company_id=? AND DATE(p.created_at) BETWEEN ? AND ?';
    if (scopedDepartmentId) { perfFilter += ' AND u.department_id=?'; perfParams.push(scopedDepartmentId); }
    const [performance] = await db.query(`SELECT COUNT(*) AS total, ROUND(AVG(p.progress_percent), 1) AS avgProgress FROM performance_cycles p INNER JOIN users u ON u.id=p.user_id WHERE ${perfFilter}`, perfParams);

    const [companyDocs] = await db.query(`SELECT required_documents_json AS requiredDocumentsJson FROM companies WHERE id=? LIMIT 1`, [companyId]);
    let requiredDocs = [];
    try { requiredDocs = JSON.parse(companyDocs?.requiredDocumentsJson || '[]'); if (!Array.isArray(requiredDocs)) requiredDocs = []; } catch (_) { requiredDocs = []; }
    const docsParams = [companyId, fromDate, toDate]; let docsFilter = 'd.company_id=? AND DATE(d.uploaded_at) BETWEEN ? AND ?';
    if (scopedDepartmentId) { docsFilter += ' AND u.department_id=?'; docsParams.push(scopedDepartmentId); }
    const [documents] = await db.query(`SELECT COUNT(*) AS uploadedCount FROM employee_documents d INNER JOIN users u ON u.id=d.user_id WHERE ${docsFilter}`, docsParams);
    const requiredTotal = (Number(headcount?.active || 0) || 0) * requiredDocs.length;
    const uploadedTotal = Number(documents?.uploadedCount || 0);
    const compliancePercent = requiredTotal > 0 ? Math.round((uploadedTotal / requiredTotal) * 100) : 0;

    const [announcements] = await db.query(`SELECT COUNT(*) AS total FROM announcements WHERE company_id=? AND DATE(created_at) BETWEEN ? AND ?`, [companyId, fromDate, toDate]);

    const attendanceTrend = await db.query(`SELECT DATE_FORMAT(a.attendance_date,'%Y-%m-%d') AS day, COUNT(*) AS count FROM attendance a INNER JOIN users u ON u.id=a.user_id WHERE a.company_id=? AND a.attendance_date>=DATE_SUB(CURDATE(), INTERVAL 14 DAY) ${scopedDepartmentId ? 'AND u.department_id=?' : ''} GROUP BY a.attendance_date ORDER BY a.attendance_date`, scopedDepartmentId ? [companyId, scopedDepartmentId] : [companyId]);
    const leaveStatus = await db.query(`SELECT l.status, COUNT(*) AS count FROM leaves l INNER JOIN users u ON u.id=l.user_id WHERE l.company_id=? AND DATE(l.created_at) BETWEEN ? AND ? ${scopedDepartmentId ? 'AND u.department_id=?' : ''} GROUP BY l.status`, scopedDepartmentId ? [companyId, fromDate, toDate, scopedDepartmentId] : [companyId, fromDate, toDate]);
    const payrollTrend = await db.query(`SELECT DATE_FORMAT(p.salary_month, '%Y-%m') AS month, SUM(p.net_amount) AS netTotal FROM payroll_history p INNER JOIN users u ON u.id=p.user_id WHERE p.company_id=? AND p.salary_month>=DATE_SUB(CURDATE(), INTERVAL 6 MONTH) ${scopedDepartmentId ? 'AND u.department_id=?' : ''} GROUP BY DATE_FORMAT(p.salary_month, '%Y-%m') ORDER BY month`, scopedDepartmentId ? [companyId, scopedDepartmentId] : [companyId]);
    const taskWorkload = await db.query(`SELECT u.id AS userId, u.full_name AS assigneeName, COUNT(*) AS totalTasks, SUM(CASE WHEN t.status IN ('To Do','In Progress','Submitted') THEN 1 ELSE 0 END) AS activeTasks, SUM(CASE WHEN t.due_at IS NOT NULL AND t.due_at < NOW() AND t.status NOT IN ('Completed','Cancelled') THEN 1 ELSE 0 END) AS overdueTasks FROM tasks t INNER JOIN users u ON u.id=t.assignee_user_id WHERE t.company_id=? AND DATE(t.created_at) BETWEEN ? AND ? ${scopedDepartmentId ? 'AND t.department_id=?' : ''} GROUP BY u.id, u.full_name ORDER BY activeTasks DESC, overdueTasks DESC LIMIT 8`, scopedDepartmentId ? [companyId, fromDate, toDate, scopedDepartmentId] : [companyId, fromDate, toDate]);

    const summary = {
      headcount: { total: Number(headcount?.total||0), active: Number(headcount?.active||0), newHires: Number(headcount?.newHires||0) },
      attendance: { total: Number(attendance?.total||0), presentCount: Number(attendance?.presentCount||0), presentPercent: attendance?.total ? Math.round((Number(attendance.presentCount||0)/Number(attendance.total||1))*100) : 0, lateMinutes: Number(attendance?.lateMinutes||0), overtimeMinutes: Number(attendance?.overtimeMinutes||0) },
      leaves: { pending: Number(leaves?.pending||0), approved: Number(leaves?.approved||0), rejected: Number(leaves?.rejected||0) },
      payroll: { netTotal: Number(payroll?.netTotal||0), grossTotal: Number(payroll?.grossTotal||0), avgNet: Number(payroll?.avgNet||0) },
      tasks: { openCount: Number(tasks?.openCount||0), submittedCount: Number(tasks?.submittedCount||0), completedCount: Number(tasks?.completedCount||0), overdueCount: Number(tasks?.overdueCount||0), avgQualityRating: Number(tasks?.avgQualityRating||0) },
      performance: { total: Number(performance?.total||0), avgProgress: Number(performance?.avgProgress||0) },
      documents: { requiredTypes: requiredDocs.length, requiredTotal, uploadedTotal, compliancePercent },
      announcements: { total: Number(announcements?.total||0) },
    };
    return res.status(200).json({ data: { summary, attendanceTrend, leaveStatus, payrollTrend, taskWorkload, range: { fromDate, toDate } } });
  } catch (error) { return next(error); }
});

router.get('/companies/:companyId/hr-intelligence/report', async (req, res, next) => {
  try {
    await ensureEmployeeDocumentsTable();
    await ensureAttendanceMetricsColumns();
    await ensureTaskSchema();
    const { companyId } = req.params;
    if (!canAccessCompany(req, companyId)) return res.status(403).json({ message: 'Forbidden for this company.' });
    if (isDepartmentScopedManager(req) && !ensureManagerDepartmentScope(req, res)) return;
    const { fromDate, toDate } = resolveReportDateRange(req);
    const scopedDepartmentId = isDepartmentScopedManager(req) ? req.user.departmentId : (req.query.departmentId || null);
    const include = parseIncludeModules(req.query.include);
    const modules = include.length ? include : ['attendance', 'leaves', 'payroll', 'tasks', 'performance', 'documents', 'announcements'];
    const format = String(req.query.format || '').toLowerCase();
    const rows = [];

    const buildFilter = (baseFilter, baseParams) => { if (scopedDepartmentId) { baseFilter += ' AND u.department_id=?'; baseParams.push(scopedDepartmentId); } return { filter: baseFilter, params: baseParams }; };

    if (modules.includes('attendance')) { const { filter, params } = buildFilter('a.company_id=? AND a.attendance_date BETWEEN ? AND ?', [companyId, fromDate, toDate]); const data = await db.query(`SELECT a.attendance_date AS date, u.full_name AS employee, u.department AS department, a.status, COALESCE(TIME_FORMAT(a.check_in,'%H:%i'), '--') AS checkIn, COALESCE(TIME_FORMAT(a.check_out,'%H:%i'), '--') AS checkOut, COALESCE(a.late_arrival_minutes,0) AS lateMinutes, COALESCE(a.overtime_minutes,0) AS overtimeMinutes FROM attendance a INNER JOIN users u ON u.id=a.user_id WHERE ${filter} ORDER BY a.attendance_date DESC, u.full_name ASC LIMIT 200`, params); data.forEach((row) => rows.push({ module: 'Attendance', ...row })); }
    if (modules.includes('leaves')) { const { filter, params } = buildFilter('l.company_id=? AND DATE(l.created_at) BETWEEN ? AND ?', [companyId, fromDate, toDate]); const data = await db.query(`SELECT u.full_name AS employee, l.leave_type AS leaveType, l.status, l.start_date AS startDate, l.end_date AS endDate, l.reason, l.created_at AS createdAt FROM leaves l INNER JOIN users u ON u.id=l.user_id WHERE ${filter} ORDER BY l.created_at DESC LIMIT 200`, params); data.forEach((row) => rows.push({ module: 'Leave', ...row })); }
    if (modules.includes('payroll')) { const { filter, params } = buildFilter('p.company_id=? AND p.salary_month BETWEEN ? AND ?', [companyId, fromDate, toDate]); const data = await db.query(`SELECT u.full_name AS employee, p.salary_month AS salaryMonth, p.month_label AS monthLabel, p.gross_amount AS gross, p.net_amount AS net FROM payroll_history p INNER JOIN users u ON u.id=p.user_id WHERE ${filter} ORDER BY p.salary_month DESC LIMIT 200`, params); data.forEach((row) => rows.push({ module: 'Payroll', ...row })); }
    if (modules.includes('tasks')) { const tParams = [companyId, fromDate, toDate]; let tFilter = 't.company_id=? AND DATE(t.created_at) BETWEEN ? AND ?'; if (scopedDepartmentId) { tFilter += ' AND t.department_id=?'; tParams.push(scopedDepartmentId); } const data = await db.query(`SELECT t.title, t.status, t.priority, t.due_at AS dueAt, au.full_name AS assignee, cu.full_name AS creator FROM tasks t INNER JOIN users au ON au.id=t.assignee_user_id INNER JOIN users cu ON cu.id=t.creator_user_id WHERE ${tFilter} ORDER BY t.created_at DESC LIMIT 200`, tParams); data.forEach((row) => rows.push({ module: 'Task', ...row })); }
    if (modules.includes('performance')) { const { filter, params } = buildFilter('p.company_id=? AND DATE(p.created_at) BETWEEN ? AND ?', [companyId, fromDate, toDate]); const data = await db.query(`SELECT u.full_name AS employee, p.title, p.progress_percent AS progress, p.created_at AS createdAt FROM performance_cycles p INNER JOIN users u ON u.id=p.user_id WHERE ${filter} ORDER BY p.created_at DESC LIMIT 200`, params); data.forEach((row) => rows.push({ module: 'Performance', ...row })); }
    if (modules.includes('documents')) { const { filter, params } = buildFilter('d.company_id=? AND DATE(d.uploaded_at) BETWEEN ? AND ?', [companyId, fromDate, toDate]); const data = await db.query(`SELECT u.full_name AS employee, d.document_type AS documentType, d.file_name AS fileName, d.uploaded_at AS uploadedAt FROM employee_documents d INNER JOIN users u ON u.id=d.user_id WHERE ${filter} ORDER BY d.uploaded_at DESC LIMIT 200`, params); data.forEach((row) => rows.push({ module: 'Document', ...row })); }
    if (modules.includes('announcements')) { const data = await db.query(`SELECT title, created_at AS createdAt FROM announcements WHERE company_id=? AND DATE(created_at) BETWEEN ? AND ? ORDER BY created_at DESC LIMIT 200`, [companyId, fromDate, toDate]); data.forEach((row) => rows.push({ module: 'Announcement', ...row })); }

    const meta = { fromDate, toDate, departmentId: scopedDepartmentId || null, include: modules, total: rows.length };
    if (format === 'pdf') {
      const lines = ['SmartOffice HR Intelligence Report', `Generated: ${new Date().toISOString()}`, `Range: ${fromDate} to ${toDate}`, '', 'Module | Details'];
      rows.forEach((row) => lines.push(`${row.module} | ${JSON.stringify(row)}`));
      res.setHeader('Content-Type', 'application/pdf'); res.setHeader('Content-Disposition', 'attachment; filename="hr-intelligence-report.pdf"');
      return res.status(200).send(Buffer.from(lines.join('\n'), 'utf8'));
    }
    if (format === 'csv') {
      const csvLines = ['Module,Payload'];
      rows.forEach((row) => { const payload = JSON.stringify(row).replace(/"/g, '""'); csvLines.push(`"${row.module}","${payload}"`); });
      res.setHeader('Content-Type', 'text/csv; charset=utf-8'); res.setHeader('Content-Disposition', 'attachment; filename="hr-intelligence-report.csv"');
      return res.status(200).send(csvLines.join('\n'));
    }
    return res.status(200).json({ data: rows, meta });
  } catch (error) { return next(error); }
});

module.exports = router;
