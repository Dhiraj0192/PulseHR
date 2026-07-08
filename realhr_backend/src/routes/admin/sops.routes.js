const express = require('express');
const { v4: uuidv4 } = require('uuid');
const db = require('../../config/db');
const { canAccessCompany, isDepartmentScopedManager, logActivity } = require('../../lib/admin-helpers');

const router = express.Router();

router.get('/companies/:companyId/sops', async (req, res, next) => {
  try {
    const { companyId } = req.params;
    if (!canAccessCompany(req, companyId)) return res.status(403).json({ message: 'Forbidden for this company.' });
    if (isDepartmentScopedManager(req)) return res.status(403).json({ message: 'Managers cannot access SOP management.' });
    const rows = await db.query(`SELECT s.id,s.title,s.objective,s.scope,s.status,s.version,s.owner_department_id AS ownerDepartmentId,d.name AS ownerDepartmentName,s.owner_manager_id AS ownerManagerId,u.full_name AS ownerManagerName,s.created_at AS createdAt,s.updated_at AS updatedAt FROM sops s LEFT JOIN departments d ON d.id=s.owner_department_id LEFT JOIN users u ON u.id=s.owner_manager_id WHERE s.company_id=? ORDER BY s.updated_at DESC`, [companyId]);
    return res.status(200).json({ data: rows });
  } catch (error) { return next(error); }
});

router.post('/companies/:companyId/sops', async (req, res, next) => {
  try {
    const { companyId } = req.params;
    if (!canAccessCompany(req, companyId)) return res.status(403).json({ message: 'Forbidden for this company.' });
    if (isDepartmentScopedManager(req)) return res.status(403).json({ message: 'Managers cannot access SOP management.' });
    const { title, objective, scope, status, version, ownerDepartmentId, ownerManagerId } = req.body || {};
    if (!title || !objective || !scope) return res.status(400).json({ message: 'title, objective and scope are required.' });
    const id = uuidv4();
    await db.query(`INSERT INTO sops (id, company_id, title, objective, scope, owner_department_id, owner_manager_id, status, version, created_by) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`, [id, companyId, title, objective, scope, ownerDepartmentId || null, ownerManagerId || null, status || 'Draft', version || '1.0', req.user.id]);
    await logActivity({ companyId, actorUserId: req.user.id, action: 'SOP_CREATED', entityType: 'sop', entityId: id });
    return res.status(201).json({ message: 'SOP created.', data: { id } });
  } catch (error) { return next(error); }
});

router.put('/companies/:companyId/sops/:sopId', async (req, res, next) => {
  try {
    const { companyId, sopId } = req.params;
    if (!canAccessCompany(req, companyId)) return res.status(403).json({ message: 'Forbidden for this company.' });
    if (isDepartmentScopedManager(req)) return res.status(403).json({ message: 'Managers cannot access SOP management.' });
    const { title, objective, scope, status, version, ownerDepartmentId, ownerManagerId } = req.body || {};
    await db.query(`UPDATE sops SET title=COALESCE(?,title), objective=COALESCE(?,objective), scope=COALESCE(?,scope), status=COALESCE(?,status), version=COALESCE(?,version), owner_department_id=COALESCE(?,owner_department_id), owner_manager_id=COALESCE(?,owner_manager_id) WHERE id=? AND company_id=?`, [title || null, objective || null, scope || null, status || null, version || null, ownerDepartmentId || null, ownerManagerId || null, sopId, companyId]);
    await logActivity({ companyId, actorUserId: req.user.id, action: 'SOP_UPDATED', entityType: 'sop', entityId: sopId });
    return res.status(200).json({ message: 'SOP updated.' });
  } catch (error) { return next(error); }
});

router.delete('/companies/:companyId/sops/:sopId', async (req, res, next) => {
  try {
    const { companyId, sopId } = req.params;
    if (!canAccessCompany(req, companyId)) return res.status(403).json({ message: 'Forbidden for this company.' });
    if (isDepartmentScopedManager(req)) return res.status(403).json({ message: 'Managers cannot access SOP management.' });
    await db.query(`DELETE FROM sops WHERE id=? AND company_id=?`, [sopId, companyId]);
    await logActivity({ companyId, actorUserId: req.user.id, action: 'SOP_DELETED', entityType: 'sop', entityId: sopId });
    return res.status(200).json({ message: 'SOP deleted.' });
  } catch (error) { return next(error); }
});

module.exports = router;
