const express = require('express');
const { v4: uuidv4 } = require('uuid');
const db = require('../../config/db');
const { canAccessCompany, isDepartmentScopedManager, logActivity } = require('../../lib/admin-helpers');

const router = express.Router();

router.get('/companies/:companyId/performance', async (req, res, next) => {
  try {
    const { companyId } = req.params;
    if (!canAccessCompany(req, companyId)) return res.status(403).json({ message: 'Forbidden for this company.' });
    if (isDepartmentScopedManager(req)) return res.status(403).json({ message: 'Managers cannot access performance management.' });
    const rows = await db.query(`SELECT p.id,u.full_name AS employee,p.title,p.progress_percent AS progress FROM performance_cycles p INNER JOIN users u ON u.id=p.user_id WHERE p.company_id=? ORDER BY p.created_at DESC LIMIT 300`, [companyId]);
    return res.status(200).json({ data: rows });
  } catch (error) { return next(error); }
});

router.post('/companies/:companyId/performance', async (req, res, next) => {
  try {
    const { companyId } = req.params;
    if (!canAccessCompany(req, companyId)) return res.status(403).json({ message: 'Forbidden for this company.' });
    if (isDepartmentScopedManager(req)) return res.status(403).json({ message: 'Managers cannot create performance items.' });
    const { userId, title, progress } = req.body || {};
    if (!userId || !title) return res.status(400).json({ message: 'userId and title are required.' });
    const id = uuidv4();
    await db.query(`INSERT INTO performance_cycles (id, company_id, user_id, title, progress_percent) VALUES (?, ?, ?, ?, ?)`, [id, companyId, userId, title, Number(progress || 0)]);
    await logActivity({ companyId, actorUserId: req.user.id, action: 'PERFORMANCE_CREATED', entityType: 'performance', entityId: id });
    return res.status(201).json({ message: 'Performance item created.', data: { id } });
  } catch (error) { return next(error); }
});

router.put('/companies/:companyId/performance/:performanceId', async (req, res, next) => {
  try {
    const { companyId, performanceId } = req.params;
    if (!canAccessCompany(req, companyId)) return res.status(403).json({ message: 'Forbidden for this company.' });
    if (isDepartmentScopedManager(req)) return res.status(403).json({ message: 'Managers cannot update performance items.' });
    const { title, progress } = req.body || {};
    await db.query(`UPDATE performance_cycles SET title=COALESCE(?,title), progress_percent=COALESCE(?,progress_percent) WHERE id=? AND company_id=?`, [title || null, progress == null ? null : Number(progress), performanceId, companyId]);
    await logActivity({ companyId, actorUserId: req.user.id, action: 'PERFORMANCE_UPDATED', entityType: 'performance', entityId: performanceId });
    return res.status(200).json({ message: 'Performance item updated.' });
  } catch (error) { return next(error); }
});

router.delete('/companies/:companyId/performance/:performanceId', async (req, res, next) => {
  try {
    const { companyId, performanceId } = req.params;
    if (!canAccessCompany(req, companyId)) return res.status(403).json({ message: 'Forbidden for this company.' });
    if (isDepartmentScopedManager(req)) return res.status(403).json({ message: 'Managers cannot delete performance items.' });
    await db.query(`DELETE FROM performance_cycles WHERE id=? AND company_id=?`, [performanceId, companyId]);
    await logActivity({ companyId, actorUserId: req.user.id, action: 'PERFORMANCE_DELETED', entityType: 'performance', entityId: performanceId });
    return res.status(200).json({ message: 'Performance item deleted.' });
  } catch (error) { return next(error); }
});

module.exports = router;
