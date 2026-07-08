const express = require('express');
const { v4: uuidv4 } = require('uuid');
const db = require('../../config/db');
const { canAccessCompany, isDepartmentScopedManager, ensureManagerDepartmentScope, logActivity } = require('../../lib/admin-helpers');
const { ensureAnnouncementOwnerColumn } = require('../../lib/schema-helpers');

const router = express.Router();

router.get('/companies/:companyId/announcements', async (req, res, next) => {
  try {
    await ensureAnnouncementOwnerColumn();
    const { companyId } = req.params;
    if (!canAccessCompany(req, companyId)) return res.status(403).json({ message: 'Forbidden for this company.' });
    const rows = await db.query(`SELECT id, created_by_user_id AS createdByUserId, title, message, created_at AS createdAt FROM announcements WHERE company_id=? ORDER BY created_at DESC`, [companyId]);
    return res.status(200).json({ data: rows });
  } catch (error) { return next(error); }
});

router.post('/companies/:companyId/announcements', async (req, res, next) => {
  try {
    await ensureAnnouncementOwnerColumn();
    const { companyId } = req.params;
    if (!canAccessCompany(req, companyId)) return res.status(403).json({ message: 'Forbidden for this company.' });
    const { title, message } = req.body || {};
    if (!title) return res.status(400).json({ message: 'title is required.' });
    const id = uuidv4();
    await db.query(`INSERT INTO announcements (id, company_id, created_by_user_id, title, message) VALUES (?, ?, ?, ?, ?)`, [id, companyId, req.user.id, title, message || null]);
    await logActivity({ companyId, actorUserId: req.user.id, action: 'ANNOUNCEMENT_CREATED', entityType: 'announcement', entityId: id });
    return res.status(201).json({ message: 'Announcement created.', data: { id } });
  } catch (error) { return next(error); }
});

router.put('/companies/:companyId/announcements/:announcementId', async (req, res, next) => {
  try {
    await ensureAnnouncementOwnerColumn();
    const { companyId, announcementId } = req.params;
    if (!canAccessCompany(req, companyId)) return res.status(403).json({ message: 'Forbidden for this company.' });
    if (isDepartmentScopedManager(req)) {
      const rows = await db.query(`SELECT created_by_user_id AS createdByUserId FROM announcements WHERE id=? AND company_id=? LIMIT 1`, [announcementId, companyId]);
      if (!rows.length || rows[0].createdByUserId !== req.user.id) return res.status(403).json({ message: 'Managers can edit only their own announcements.' });
    }
    const { title, message } = req.body || {};
    await db.query(`UPDATE announcements SET title=COALESCE(?,title), message=COALESCE(?,message) WHERE id=? AND company_id=?`, [title || null, message || null, announcementId, companyId]);
    await logActivity({ companyId, actorUserId: req.user.id, action: 'ANNOUNCEMENT_UPDATED', entityType: 'announcement', entityId: announcementId });
    return res.status(200).json({ message: 'Announcement updated.' });
  } catch (error) { return next(error); }
});

router.delete('/companies/:companyId/announcements/:announcementId', async (req, res, next) => {
  try {
    await ensureAnnouncementOwnerColumn();
    const { companyId, announcementId } = req.params;
    if (!canAccessCompany(req, companyId)) return res.status(403).json({ message: 'Forbidden for this company.' });
    if (isDepartmentScopedManager(req)) {
      const rows = await db.query(`SELECT created_by_user_id AS createdByUserId FROM announcements WHERE id=? AND company_id=? LIMIT 1`, [announcementId, companyId]);
      if (!rows.length || rows[0].createdByUserId !== req.user.id) return res.status(403).json({ message: 'Managers can delete only their own announcements.' });
    }
    await db.query(`DELETE FROM announcements WHERE id=? AND company_id=?`, [announcementId, companyId]);
    await logActivity({ companyId, actorUserId: req.user.id, action: 'ANNOUNCEMENT_DELETED', entityType: 'announcement', entityId: announcementId });
    return res.status(200).json({ message: 'Announcement deleted.' });
  } catch (error) { return next(error); }
});

module.exports = router;
