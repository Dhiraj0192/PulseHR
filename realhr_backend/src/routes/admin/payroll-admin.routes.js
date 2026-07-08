const express = require('express');
const { v4: uuidv4 } = require('uuid');
const db = require('../../config/db');
const { canAccessCompany, isDepartmentScopedManager, logActivity } = require('../../lib/admin-helpers');
const { ensurePayrollColumns } = require('../../lib/schema-helpers');

const router = express.Router();

router.get('/companies/:companyId/payroll', async (req, res, next) => {
  try {
    await ensurePayrollColumns();
    const { companyId } = req.params;
    if (!canAccessCompany(req, companyId)) return res.status(403).json({ message: 'Forbidden for this company.' });
    if (isDepartmentScopedManager(req)) return res.status(403).json({ message: 'Managers cannot access payroll management.' });
    const rows = await db.query(
      `SELECT p.id, p.user_id AS userId, u.full_name AS employee, p.salary_month AS salaryMonth, p.month_label AS monthLabel, p.gross_amount AS grossAmount, p.deduction_amount AS deductionAmount, p.net_amount AS netAmount, p.payment_type AS paymentType, p.payment_proof AS paymentProofImage FROM payroll_history p INNER JOIN users u ON u.id=p.user_id WHERE p.company_id=? ORDER BY p.salary_month DESC LIMIT 300`, [companyId]);
    return res.status(200).json({ data: rows });
  } catch (error) { return next(error); }
});

router.post('/companies/:companyId/payroll', async (req, res, next) => {
  try {
    await ensurePayrollColumns();
    const { companyId } = req.params;
    if (!canAccessCompany(req, companyId)) return res.status(403).json({ message: 'Forbidden for this company.' });
    if (isDepartmentScopedManager(req)) return res.status(403).json({ message: 'Managers cannot create payroll records.' });
    const { userId, salaryMonth, monthLabel, grossAmount, deductionAmount, paymentType, paymentProofImage } = req.body || {};
    if (!userId || !salaryMonth || grossAmount == null || deductionAmount == null) return res.status(400).json({ message: 'userId, salaryMonth, grossAmount and deductionAmount are required.' });
    const id = uuidv4();
    const netAmount = Number(grossAmount) - Number(deductionAmount);
    await db.query(`INSERT INTO payroll_history (id, company_id, user_id, salary_month, month_label, gross_amount, deduction_amount, net_amount, payment_type, payment_proof) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`, [id, companyId, userId, salaryMonth, monthLabel || salaryMonth, grossAmount, deductionAmount, netAmount, paymentType || null, paymentProofImage || null]);
    await logActivity({ companyId, actorUserId: req.user.id, action: 'PAYROLL_CREATED', entityType: 'payroll', entityId: id });
    return res.status(201).json({ message: 'Payroll created.', data: { id } });
  } catch (error) { return next(error); }
});

router.put('/companies/:companyId/payroll/:payrollId', async (req, res, next) => {
  try {
    const { companyId } = req.params;
    if (!canAccessCompany(req, companyId)) return res.status(403).json({ message: 'Forbidden for this company.' });
    if (isDepartmentScopedManager(req)) return res.status(403).json({ message: 'Managers cannot edit payroll records.' });
    return res.status(405).json({ message: 'Payroll records are locked after creation and cannot be edited.' });
  } catch (error) { return next(error); }
});

router.delete('/companies/:companyId/payroll/:payrollId', async (req, res, next) => {
  try {
    const { companyId, payrollId } = req.params;
    if (!canAccessCompany(req, companyId)) return res.status(403).json({ message: 'Forbidden for this company.' });
    if (isDepartmentScopedManager(req)) return res.status(403).json({ message: 'Managers cannot delete payroll records.' });
    await db.query(`DELETE FROM payroll_history WHERE id=? AND company_id=?`, [payrollId, companyId]);
    await logActivity({ companyId, actorUserId: req.user.id, action: 'PAYROLL_DELETED', entityType: 'payroll', entityId: payrollId });
    return res.status(200).json({ message: 'Payroll deleted.' });
  } catch (error) { return next(error); }
});

module.exports = router;
