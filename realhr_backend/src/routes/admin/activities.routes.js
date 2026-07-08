const express = require('express');
const db = require('../../config/db');
const { canAccessCompany, isDepartmentScopedManager } = require('../../lib/admin-helpers');

const router = express.Router();

router.get('/companies/:companyId/activities', async (req, res, next) => {
  try {
    const { companyId } = req.params;
    if (!canAccessCompany(req, companyId)) return res.status(403).json({ message: 'Forbidden for this company.' });
    if (isDepartmentScopedManager(req)) return res.status(403).json({ message: 'Managers cannot access company-wide activity logs.' });
    const rows = await db.query(`SELECT a.id,a.action,a.entity_type AS entityType,a.entity_id AS entityId,a.details,a.created_at AS createdAt,u.full_name AS actorName FROM activity_logs a LEFT JOIN users u ON u.id=a.actor_user_id WHERE a.company_id=? ORDER BY a.created_at DESC LIMIT 100`, [companyId]);
    return res.status(200).json({ data: rows });
  } catch (error) { return next(error); }
});

module.exports = router;
