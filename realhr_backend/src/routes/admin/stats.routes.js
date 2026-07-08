const express = require('express');
const db = require('../../config/db');
const { canAccessCompany, isDepartmentScopedManager, ensureManagerDepartmentScope } = require('../../lib/admin-helpers');

const router = express.Router();

router.get('/stats', async (req, res, next) => {
  try {
    if (isDepartmentScopedManager(req) && !ensureManagerDepartmentScope(req, res)) return;
    const rows = req.user.role === 'super_admin'
      ? await db.query(`SELECT (SELECT COUNT(*) FROM companies) AS companiesCount, (SELECT COUNT(*) FROM users WHERE is_active = 1) AS activeUsers, (SELECT COUNT(*) FROM leaves WHERE status IN ('Pending', 'Pending HR Approval')) AS pendingLeaves, (SELECT COALESCE(SUM(net_amount), 0) FROM payroll_history WHERE salary_month >= DATE_SUB(CURDATE(), INTERVAL 1 MONTH)) AS monthlyPayroll, (SELECT COUNT(*) FROM attendance WHERE attendance_date = CURDATE()) AS presentToday`)
      : isDepartmentScopedManager(req)
        ? await db.query(`SELECT 1 AS companiesCount, (SELECT COUNT(*) FROM users WHERE company_id = ? AND department_id = ? AND is_active = 1) AS activeUsers, (SELECT COUNT(*) FROM leaves l INNER JOIN users u ON u.id=l.user_id WHERE l.company_id = ? AND u.department_id = ? AND l.status IN ('Pending', 'Pending HR Approval')) AS pendingLeaves, 0 AS monthlyPayroll, (SELECT COUNT(*) FROM attendance a INNER JOIN users u ON u.id=a.user_id WHERE a.company_id = ? AND u.department_id = ? AND a.attendance_date = CURDATE()) AS presentToday`,
          [req.user.companyId, req.user.departmentId, req.user.companyId, req.user.departmentId, req.user.companyId, req.user.departmentId])
        : await db.query(`SELECT (SELECT COUNT(*) FROM companies WHERE id = ?) AS companiesCount, (SELECT COUNT(*) FROM users WHERE company_id = ? AND is_active = 1) AS activeUsers, (SELECT COUNT(*) FROM leaves WHERE company_id = ? AND status IN ('Pending', 'Pending HR Approval')) AS pendingLeaves, (SELECT COALESCE(SUM(net_amount), 0) FROM payroll_history WHERE company_id = ? AND salary_month >= DATE_SUB(CURDATE(), INTERVAL 1 MONTH)) AS monthlyPayroll, (SELECT COUNT(*) FROM attendance WHERE company_id = ? AND attendance_date = CURDATE()) AS presentToday`,
        [req.user.companyId, req.user.companyId, req.user.companyId, req.user.companyId, req.user.companyId]);
    const row = rows[0] || {};
    return res.status(200).json({ data: {
      companiesCount: Number(row.companiesCount || 0), activeUsers: Number(row.activeUsers || 0),
      pendingLeaves: Number(row.pendingLeaves || 0), monthlyPayroll: Number(row.monthlyPayroll || 0),
      presentToday: Number(row.presentToday || 0)
    }});
  } catch (error) { return next(error); }
});

router.get('/companies/:companyId/analytics', async (req, res, next) => {
  try {
    const { companyId } = req.params;
    if (!canAccessCompany(req, companyId)) return res.status(403).json({ message: 'Forbidden for this company.' });
    if (isDepartmentScopedManager(req) && !ensureManagerDepartmentScope(req, res)) return;
    const [summary] = isDepartmentScopedManager(req)
      ? await db.query(`SELECT (SELECT COUNT(*) FROM users WHERE company_id=? AND department_id=? AND is_active=1) AS activeUsers, 1 AS departments, 0 AS sops, (SELECT COUNT(*) FROM attendance a INNER JOIN users u ON u.id=a.user_id WHERE a.company_id=? AND u.department_id=? AND a.attendance_date=CURDATE()) AS presentToday, (SELECT COUNT(*) FROM leaves l INNER JOIN users u ON u.id=l.user_id WHERE l.company_id=? AND u.department_id=? AND l.status IN ('Pending', 'Pending HR Approval')) AS pendingLeaves, 0 AS monthlyPayroll, 0 AS performanceItems`,
        [companyId, req.user.departmentId, companyId, req.user.departmentId, companyId, req.user.departmentId])
      : await db.query(`SELECT (SELECT COUNT(*) FROM users WHERE company_id=? AND is_active=1) AS activeUsers, (SELECT COUNT(*) FROM departments WHERE company_id=?) AS departments, (SELECT COUNT(*) FROM sops WHERE company_id=?) AS sops, (SELECT COUNT(*) FROM attendance WHERE company_id=? AND attendance_date=CURDATE()) AS presentToday, (SELECT COUNT(*) FROM leaves WHERE company_id=? AND status IN ('Pending', 'Pending HR Approval')) AS pendingLeaves, (SELECT COALESCE(SUM(net_amount),0) FROM payroll_history WHERE company_id=? AND salary_month>=DATE_SUB(CURDATE(), INTERVAL 1 MONTH)) AS monthlyPayroll, (SELECT COUNT(*) FROM performance_cycles WHERE company_id=?) AS performanceItems`, [companyId, companyId, companyId, companyId, companyId, companyId, companyId]);
    const attendanceTrend = isDepartmentScopedManager(req)
      ? await db.query(`SELECT DATE_FORMAT(a.attendance_date,'%Y-%m-%d') AS day, COUNT(*) AS count FROM attendance a INNER JOIN users u ON u.id=a.user_id WHERE a.company_id=? AND u.department_id=? AND a.attendance_date>=DATE_SUB(CURDATE(), INTERVAL 14 DAY) GROUP BY a.attendance_date ORDER BY a.attendance_date`, [companyId, req.user.departmentId])
      : await db.query(`SELECT DATE_FORMAT(attendance_date,'%Y-%m-%d') AS day, COUNT(*) AS count FROM attendance WHERE company_id=? AND attendance_date>=DATE_SUB(CURDATE(), INTERVAL 14 DAY) GROUP BY attendance_date ORDER BY attendance_date`, [companyId]);
    const recentLeaves = isDepartmentScopedManager(req)
      ? await db.query(`SELECT l.status, COUNT(*) AS count FROM leaves l INNER JOIN users u ON u.id=l.user_id WHERE l.company_id=? AND u.department_id=? GROUP BY l.status`, [companyId, req.user.departmentId])
      : await db.query(`SELECT status, COUNT(*) AS count FROM leaves WHERE company_id=? GROUP BY status`, [companyId]);
    return res.status(200).json({ data: { summary: summary || {}, attendanceTrend, recentLeaves } });
  } catch (error) { return next(error); }
});

module.exports = router;
