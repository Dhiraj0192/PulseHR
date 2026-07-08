const express = require('express');
const { v4: uuidv4 } = require('uuid');
const bcrypt = require('bcrypt');
const db = require('../../config/db');
const { canAccessCompany, isDepartmentScopedManager, ensureManagerDepartmentScope, ensureUserWithinManagerScope, assertManagerRoleAssignment, logActivity } = require('../../lib/admin-helpers');
const { ensureUserAvatarColumn, ensureUserScheduleColumns, ensurePayrollColumns, ensureEmployeeDocumentsTable } = require('../../lib/schema-helpers');

const router = express.Router();

// Large body middleware for avatar/file uploads on this router
const largeBody = express.json({ limit: '12mb' });

router.get('/companies/:companyId/users', async (req, res, next) => {
  try {
    await ensureUserAvatarColumn();
    await ensureUserScheduleColumns();
    const { companyId } = req.params;
    if (!canAccessCompany(req, companyId)) return res.status(403).json({ message: 'Forbidden for this company.' });
    if (isDepartmentScopedManager(req) && !ensureManagerDepartmentScope(req, res)) return;
    const params = [companyId];
    let sql = `SELECT u.id,u.employee_code AS employeeCode,u.full_name AS fullName,u.email,u.role,u.department,u.department_id AS departmentId,u.designation,u.phone,u.manager_user_id AS managerUserId,m.full_name AS managerName,u.avatar_image AS avatarImage,u.shift_name AS shiftName,TIME_FORMAT(u.shift_start_time, '%H:%i') AS shiftStartTime,TIME_FORMAT(u.shift_end_time, '%H:%i') AS shiftEndTime,u.is_active AS isActive FROM users u LEFT JOIN users m ON m.id=u.manager_user_id WHERE u.company_id=?`;
    if (isDepartmentScopedManager(req)) { sql += ` AND u.department_id=?`; params.push(req.user.departmentId); }
    sql += ` ORDER BY u.created_at DESC`;
    const rows = await db.query(sql, params);
    return res.status(200).json({ data: rows });
  } catch (error) { return next(error); }
});

router.get('/companies/:companyId/staffs', async (req, res, next) => {
  try {
    await ensureUserAvatarColumn();
    await ensurePayrollColumns();
    await ensureEmployeeDocumentsTable();
    await ensureUserScheduleColumns();
    const { companyId } = req.params;
    if (!canAccessCompany(req, companyId)) return res.status(403).json({ message: 'Forbidden for this company.' });
    if (isDepartmentScopedManager(req) && !ensureManagerDepartmentScope(req, res)) return;
    const userParams = [companyId];
    let userSql = `SELECT u.id, u.employee_code AS employeeCode, u.full_name AS fullName, u.email, u.role, u.department, u.department_id AS departmentId, u.designation, u.phone, u.manager_user_id AS managerUserId, m.full_name AS managerName, u.avatar_image AS avatarImage, u.shift_name AS shiftName, TIME_FORMAT(u.shift_start_time, '%H:%i') AS shiftStartTime, TIME_FORMAT(u.shift_end_time, '%H:%i') AS shiftEndTime, u.is_active AS isActive, u.created_at AS createdAt, u.created_at AS updatedAt FROM users u LEFT JOIN users m ON m.id=u.manager_user_id WHERE u.company_id=?`;
    if (isDepartmentScopedManager(req)) { userSql += ` AND u.department_id=?`; userParams.push(req.user.departmentId); }
    userSql += ` ORDER BY u.created_at DESC`;
    const users = await db.query(userSql, userParams);
    const documents = await db.query(`SELECT id, user_id AS userId, document_type AS documentType, file_name AS fileName, file_data AS fileData, uploaded_at AS uploadedAt FROM employee_documents WHERE company_id=? ORDER BY uploaded_at DESC`, [companyId]);
    const payroll = await db.query(`SELECT p.id, p.user_id AS userId, p.salary_month AS salaryMonth, p.month_label AS monthLabel, p.net_amount AS netAmount, p.gross_amount AS grossAmount, p.deduction_amount AS deductionAmount, p.payment_type AS paymentType, p.payment_proof AS paymentProofImage, p.created_at AS createdAt FROM payroll_history p WHERE p.company_id=? ORDER BY p.salary_month DESC, p.created_at DESC`, [companyId]);
    const docsByUser = new Map();
    for (const item of documents) { if (!docsByUser.has(item.userId)) docsByUser.set(item.userId, []); docsByUser.get(item.userId).push(item); }
    const payrollByUser = new Map();
    for (const item of payroll) { if (!payrollByUser.has(item.userId)) payrollByUser.set(item.userId, []); payrollByUser.get(item.userId).push(item); }
    const data = users.map((user) => {
      const userDocs = docsByUser.get(user.id) || [];
      const userPayroll = payrollByUser.get(user.id) || [];
      const payrollTotalNet = userPayroll.reduce((sum, row) => sum + Number(row.netAmount || 0), 0);
      return { ...user, documents: userDocs.slice(0, 20), documentsCount: userDocs.length, payroll: { totalRecords: userPayroll.length, totalNetAmount: payrollTotalNet, latest: userPayroll.slice(0, 6) } };
    });
    return res.status(200).json({ data });
  } catch (error) { return next(error); }
});

router.post('/companies/:companyId/users', largeBody, async (req, res, next) => {
  try {
    await ensureUserScheduleColumns();
    const { companyId } = req.params;
    if (!canAccessCompany(req, companyId)) return res.status(403).json({ message: 'Forbidden for this company.' });
    const { fullName, email, password, role, departmentId, designation, phone, managerUserId, shiftName, shiftStartTime, shiftEndTime } = req.body || {};
    if (!fullName || !email || !password || !role) return res.status(400).json({ message: 'fullName, email, password and role are required.' });
    if (isDepartmentScopedManager(req)) {
      if (!ensureManagerDepartmentScope(req, res)) return;
      if (departmentId !== req.user.departmentId) return res.status(403).json({ message: 'Managers can create staff only in their own department.' });
      const roleError = assertManagerRoleAssignment(req, role);
      if (roleError) return res.status(roleError.status || 403).json({ message: roleError.message });
    }
    const existing = await db.query(`SELECT id FROM users WHERE email=? LIMIT 1`, [email]);
    if (existing.length) return res.status(409).json({ message: 'Email already exists.' });
    let departmentName = 'General';
    if (departmentId) { const dep = await db.query(`SELECT name FROM departments WHERE id=? AND company_id=? LIMIT 1`, [departmentId, companyId]); if (dep.length) departmentName = dep[0].name; }
    const userId = uuidv4();
    const employeeCode = `RH-${Math.floor(Math.random() * 9000) + 1000}`;
    const passwordHash = await bcrypt.hash(password, 12);
    await db.query(`INSERT INTO users (id,company_id,employee_code,full_name,email,password_hash,role,department,department_id,designation,phone,manager_user_id,shift_name,shift_start_time,shift_end_time,is_active) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,1)`, [userId, companyId, employeeCode, fullName, email, passwordHash, role, departmentName, departmentId || null, designation || 'Staff', phone || '-', managerUserId || null, shiftName || null, shiftStartTime || null, shiftEndTime || null]);
    await db.query(`INSERT INTO leave_balances (id,company_id,user_id,annual_balance,sick_balance,casual_balance) VALUES (?,?,?,10,6,4) ON DUPLICATE KEY UPDATE annual_balance=VALUES(annual_balance),sick_balance=VALUES(sick_balance),casual_balance=VALUES(casual_balance)`, [uuidv4(), companyId, userId]);
    await logActivity({ companyId, actorUserId: req.user.id, action: 'USER_CREATED', entityType: 'user', entityId: userId, details: { fullName, role, shiftName, shiftStartTime, shiftEndTime } });
    return res.status(201).json({ message: 'User created.', data: { id: userId } });
  } catch (error) { return next(error); }
});

router.put('/companies/:companyId/users/:userId', largeBody, async (req, res, next) => {
  try {
    await ensureUserScheduleColumns();
    const { companyId, userId } = req.params;
    if (!canAccessCompany(req, companyId)) return res.status(403).json({ message: 'Forbidden for this company.' });
    const { fullName, email, role, departmentId, designation, phone, managerUserId, password, shiftName, shiftStartTime, shiftEndTime } = req.body || {};
    if (isDepartmentScopedManager(req)) {
      if (!ensureManagerDepartmentScope(req, res)) return;
      if (!(await ensureUserWithinManagerScope(req, companyId, userId))) return res.status(403).json({ message: 'Managers can update only staff in their own department.' });
      if (departmentId && departmentId !== req.user.departmentId) return res.status(403).json({ message: 'Managers cannot move staff outside their department.' });
      const roleError = req.body?.role ? assertManagerRoleAssignment(req, req.body.role) : null;
      if (roleError) return res.status(roleError.status || 403).json({ message: roleError.message });
    }
    const exists = await db.query(`SELECT id FROM users WHERE id=? AND company_id=? LIMIT 1`, [userId, companyId]);
    if (!exists.length) return res.status(404).json({ message: 'User not found.' });
    let departmentName = null;
    if (departmentId) { const dep = await db.query(`SELECT name FROM departments WHERE id=? AND company_id=? LIMIT 1`, [departmentId, companyId]); departmentName = dep[0]?.name || null; }
    const passwordHash = password ? await bcrypt.hash(password, 12) : null;
    await db.query(`UPDATE users SET full_name=COALESCE(?,full_name), email=COALESCE(?,email), role=COALESCE(?,role), department=COALESCE(?,department), department_id=COALESCE(?,department_id), designation=COALESCE(?,designation), phone=COALESCE(?,phone), manager_user_id=COALESCE(?,manager_user_id), shift_name=COALESCE(?,shift_name), shift_start_time=COALESCE(?,shift_start_time), shift_end_time=COALESCE(?,shift_end_time), password_hash=COALESCE(?,password_hash) WHERE id=? AND company_id=?`, [fullName || null, email || null, role || null, departmentName, departmentId || null, designation || null, phone || null, managerUserId || null, shiftName || null, shiftStartTime || null, shiftEndTime || null, passwordHash, userId, companyId]);
    await logActivity({ companyId, actorUserId: req.user.id, action: 'USER_UPDATED', entityType: 'user', entityId: userId });
    return res.status(200).json({ message: 'User updated.' });
  } catch (error) { return next(error); }
});

router.put('/companies/:companyId/users/:userId/status', async (req, res, next) => {
  try {
    const { companyId, userId } = req.params;
    if (!canAccessCompany(req, companyId)) return res.status(403).json({ message: 'Forbidden for this company.' });
    if (isDepartmentScopedManager(req)) {
      if (!ensureManagerDepartmentScope(req, res)) return;
      if (!(await ensureUserWithinManagerScope(req, companyId, userId))) return res.status(403).json({ message: 'Managers can update only staff in their own department.' });
    }
    const { isActive } = req.body || {};
    await db.query(`UPDATE users SET is_active=? WHERE id=? AND company_id=?`, [isActive ? 1 : 0, userId, companyId]);
    await logActivity({ companyId, actorUserId: req.user.id, action: isActive ? 'USER_ENABLED' : 'USER_DISABLED', entityType: 'user', entityId: userId });
    return res.status(200).json({ message: 'User status updated.' });
  } catch (error) { return next(error); }
});

router.delete('/companies/:companyId/users/:userId', async (req, res, next) => {
  try {
    const { companyId, userId } = req.params;
    if (!canAccessCompany(req, companyId)) return res.status(403).json({ message: 'Forbidden for this company.' });
    if (isDepartmentScopedManager(req)) return res.status(403).json({ message: 'Managers cannot delete staff.' });
    await db.query(`DELETE FROM refresh_tokens WHERE user_id=?`, [userId]);
    await db.query(`DELETE FROM attendance WHERE user_id=? AND company_id=?`, [userId, companyId]);
    await db.query(`DELETE FROM leaves WHERE user_id=? AND company_id=?`, [userId, companyId]);
    await db.query(`DELETE FROM payroll_history WHERE user_id=? AND company_id=?`, [userId, companyId]);
    await db.query(`DELETE FROM performance_cycles WHERE user_id=? AND company_id=?`, [userId, companyId]);
    await db.query(`DELETE FROM leave_balances WHERE user_id=? AND company_id=?`, [userId, companyId]);
    await db.query(`DELETE FROM users WHERE id=? AND company_id=?`, [userId, companyId]);
    await logActivity({ companyId, actorUserId: req.user.id, action: 'USER_DELETED', entityType: 'user', entityId: userId });
    return res.status(200).json({ message: 'User deleted.' });
  } catch (error) { return next(error); }
});

module.exports = router;
