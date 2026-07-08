const express = require('express');
const { v4: uuidv4 } = require('uuid');
const db = require('../../config/db');
const { requireRoles } = require('../../middleware/auth');
const { canAccessCompany, logActivity, normalizeRequiredDocuments, toNumberOrNull } = require('../../lib/admin-helpers');

const router = express.Router();

router.get('/companies', async (req, res, next) => {
  try {
    const rows = req.user.role === 'super_admin'
      ? await db.query(`SELECT id,name,code,industry,contact_email AS contactEmail,contact_phone AS contactPhone,address,required_documents_json AS requiredDocumentsJson,office_latitude AS officeLatitude,office_longitude AS officeLongitude,office_radius_meters AS officeRadiusMeters,created_at AS createdAt FROM companies ORDER BY created_at DESC`)
      : await db.query(`SELECT id,name,code,industry,contact_email AS contactEmail,contact_phone AS contactPhone,address,required_documents_json AS requiredDocumentsJson,office_latitude AS officeLatitude,office_longitude AS officeLongitude,office_radius_meters AS officeRadiusMeters,created_at AS createdAt FROM companies WHERE id=?`, [req.user.companyId]);
    return res.status(200).json({ data: rows });
  } catch (error) { return next(error); }
});

router.post('/companies', requireRoles('super_admin'), async (req, res, next) => {
  try {
    const { name, code, industry, contactEmail, contactPhone, address, requiredDocuments, officeLatitude, officeLongitude, officeRadiusMeters } = req.body || {};
    if (!name || !code || !industry || !contactEmail || !contactPhone) return res.status(400).json({ message: 'name, code, industry, contactEmail and contactPhone are required.' });
    const existing = await db.query(`SELECT id FROM companies WHERE code=? LIMIT 1`, [code]);
    if (existing.length) return res.status(409).json({ message: 'Company code already exists.' });
    const id = uuidv4();
    await db.query(`INSERT INTO companies (id,name,code,industry,contact_email,contact_phone,address,required_documents_json,office_latitude,office_longitude,office_radius_meters) VALUES (?,?,?,?,?,?,?,?,?,?,?)`, [id, name, code, industry, contactEmail, contactPhone, address || null, normalizeRequiredDocuments(requiredDocuments), toNumberOrNull(officeLatitude), toNumberOrNull(officeLongitude), toNumberOrNull(officeRadiusMeters) ?? 200]);
    await logActivity({ companyId: id, actorUserId: req.user.id, action: 'COMPANY_CREATED', entityType: 'company', entityId: id, details: { name, code } });
    return res.status(201).json({ message: 'Company created successfully.', data: { id } });
  } catch (error) { return next(error); }
});

router.put('/companies/:companyId', requireRoles('super_admin', 'hr_manager'), async (req, res, next) => {
  try {
    const { companyId } = req.params;
    if (!canAccessCompany(req, companyId)) return res.status(403).json({ message: 'Forbidden for this company.' });
    const { name, code, industry, contactEmail, contactPhone, address, requiredDocuments, officeLatitude, officeLongitude, officeRadiusMeters } = req.body || {};
    await db.query(`UPDATE companies SET name=COALESCE(?,name), code=COALESCE(?,code), industry=COALESCE(?,industry), contact_email=COALESCE(?,contact_email), contact_phone=COALESCE(?,contact_phone), address=COALESCE(?,address), required_documents_json=COALESCE(?,required_documents_json) WHERE id=?`, [name || null, code || null, industry || null, contactEmail || null, contactPhone || null, address || null, normalizeRequiredDocuments(requiredDocuments), companyId]);
    await db.query(`UPDATE companies SET office_latitude=COALESCE(?,office_latitude), office_longitude=COALESCE(?,office_longitude), office_radius_meters=COALESCE(?,office_radius_meters) WHERE id=?`, [toNumberOrNull(officeLatitude), toNumberOrNull(officeLongitude), toNumberOrNull(officeRadiusMeters), companyId]);
    await logActivity({ companyId, actorUserId: req.user.id, action: 'COMPANY_UPDATED', entityType: 'company', entityId: companyId });
    return res.status(200).json({ message: 'Company updated.' });
  } catch (error) { return next(error); }
});

router.delete('/companies/:companyId', requireRoles('super_admin'), async (req, res, next) => {
  try {
    const { companyId } = req.params;
    const users = await db.query(`SELECT COUNT(*) AS total FROM users WHERE company_id=?`, [companyId]);
    if (Number(users[0]?.total || 0) > 0) return res.status(409).json({ message: 'Cannot delete company with users. Remove users first.' });
    await db.query(`DELETE FROM announcements WHERE company_id=?`, [companyId]);
    await db.query(`DELETE FROM sops WHERE company_id=?`, [companyId]);
    await db.query(`DELETE FROM departments WHERE company_id=?`, [companyId]);
    await db.query(`DELETE FROM attendance WHERE company_id=?`, [companyId]);
    await db.query(`DELETE FROM leaves WHERE company_id=?`, [companyId]);
    await db.query(`DELETE FROM payroll_history WHERE company_id=?`, [companyId]);
    await db.query(`DELETE FROM performance_cycles WHERE company_id=?`, [companyId]);
    await db.query(`DELETE FROM activity_logs WHERE company_id=?`, [companyId]);
    await db.query(`DELETE FROM companies WHERE id=?`, [companyId]);
    return res.status(200).json({ message: 'Company deleted.' });
  } catch (error) { return next(error); }
});

module.exports = router;
