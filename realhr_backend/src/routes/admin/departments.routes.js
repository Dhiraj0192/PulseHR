const express = require('express');
const { v4: uuidv4 } = require('uuid');
const db = require('../../config/db');
const { canAccessCompany, isDepartmentScopedManager, ensureManagerDepartmentScope, logActivity } = require('../../lib/admin-helpers');

const router = express.Router();

router.get('/companies/:companyId/departments', async (req, res, next) => {
  try {
    const { companyId } = req.params;
    if (!canAccessCompany(req, companyId)) return res.status(403).json({ message: 'Forbidden for this company.' });
    if (isDepartmentScopedManager(req) && !ensureManagerDepartmentScope(req, res)) return;
    const params = [companyId];
    let sql = `SELECT d.id,d.name,d.manager_user_id AS managerUserId,u.full_name AS managerName FROM departments d LEFT JOIN users u ON u.id=d.manager_user_id WHERE d.company_id=?`;
    if (isDepartmentScopedManager(req)) { sql += ` AND d.id=?`; params.push(req.user.departmentId); }
    sql += ` ORDER BY d.created_at DESC`;
    const rows = await db.query(sql, params);
    return res.status(200).json({ data: rows });
  } catch (error) { return next(error); }
});

router.post('/companies/:companyId/departments', async (req, res, next) => {
  try {
    const { companyId } = req.params;
    if (!canAccessCompany(req, companyId)) return res.status(403).json({ message: 'Forbidden for this company.' });
    if (isDepartmentScopedManager(req)) return res.status(403).json({ message: 'Managers cannot create departments.' });
    const { name, managerUserId } = req.body || {};
    if (!name) return res.status(400).json({ message: 'Department name is required.' });
    const id = uuidv4();
    await db.query(`INSERT INTO departments (id, company_id, name, manager_user_id) VALUES (?, ?, ?, ?)`, [id, companyId, name, managerUserId || null]);
    await logActivity({ companyId, actorUserId: req.user.id, action: 'DEPARTMENT_CREATED', entityType: 'department', entityId: id, details: { name } });
    return res.status(201).json({ message: 'Department created.', data: { id } });
  } catch (error) {
    if (String(error.message || '').includes('Duplicate')) return res.status(409).json({ message: 'Department already exists.' });
    return next(error);
  }
});

router.put('/companies/:companyId/departments/:departmentId', async (req, res, next) => {
  try {
    const { companyId, departmentId } = req.params;
    if (!canAccessCompany(req, companyId)) return res.status(403).json({ message: 'Forbidden for this company.' });
    if (isDepartmentScopedManager(req)) {
      if (!ensureManagerDepartmentScope(req, res)) return;
      if (departmentId !== req.user.departmentId) return res.status(403).json({ message: 'Managers can update only their own department.' });
    }
    const { name, managerUserId } = req.body || {};
    await db.query(`UPDATE departments SET name=COALESCE(?,name), manager_user_id=COALESCE(?,manager_user_id) WHERE id=? AND company_id=?`, [name || null, managerUserId || null, departmentId, companyId]);
    await logActivity({ companyId, actorUserId: req.user.id, action: 'DEPARTMENT_UPDATED', entityType: 'department', entityId: departmentId });
    return res.status(200).json({ message: 'Department updated.' });
  } catch (error) { return next(error); }
});

router.delete('/companies/:companyId/departments/:departmentId', async (req, res, next) => {
  try {
    const { companyId, departmentId } = req.params;
    if (!canAccessCompany(req, companyId)) return res.status(403).json({ message: 'Forbidden for this company.' });
    if (isDepartmentScopedManager(req)) return res.status(403).json({ message: 'Managers cannot delete departments.' });
    await db.query(`UPDATE users SET department_id=NULL WHERE department_id=? AND company_id=?`, [departmentId, companyId]);
    await db.query(`DELETE FROM departments WHERE id=? AND company_id=?`, [departmentId, companyId]);
    await logActivity({ companyId, actorUserId: req.user.id, action: 'DEPARTMENT_DELETED', entityType: 'department', entityId: departmentId });
    return res.status(200).json({ message: 'Department deleted.' });
  } catch (error) { return next(error); }
});

module.exports = router;
