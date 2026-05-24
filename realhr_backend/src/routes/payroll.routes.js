const express = require('express');
const db = require('../config/db');
const { authRequired } = require('../middleware/auth');

const router = express.Router();

router.use(authRequired);

let payrollColumnsEnsured = false;
async function ensurePayrollColumns() {
  if (payrollColumnsEnsured) return;
  await db.query(
    `ALTER TABLE payroll_history
     ADD COLUMN IF NOT EXISTS payment_type VARCHAR(50) NULL,
     ADD COLUMN IF NOT EXISTS payment_proof LONGTEXT NULL`
  );
  payrollColumnsEnsured = true;
}

router.get('/history', async (req, res, next) => {
  try {
    await ensurePayrollColumns();
    const { month } = req.query || {};
    const filters = ['company_id = ?', 'user_id = ?'];
    const params = [req.user.companyId, req.user.id];
    if (month) {
      filters.push("DATE_FORMAT(salary_month, '%Y-%m') = ?");
      params.push(String(month));
    }

    const rows = await db.query(
      `SELECT id,
              DATE_FORMAT(salary_month, '%Y-%m') AS monthKey,
              month_label AS month,
              gross_amount AS gross,
              deduction_amount AS deductions,
              net_amount AS net,
              payment_type AS paymentType,
              payment_proof AS paymentProofImage
       FROM payroll_history
       WHERE ${filters.join(' AND ')}
       ORDER BY salary_month DESC
       LIMIT 24`,
      params
    );

    return res.status(200).json({ data: rows });
  } catch (error) {
    return next(error);
  }
});

router.get('/forecast', async (req, res, next) => {
  try {
    const rows = await db.query(
      `SELECT COALESCE(SUM(net_amount), 0) AS amount
       FROM payroll_history
       WHERE company_id = ?
         AND salary_month >= DATE_SUB(CURDATE(), INTERVAL 3 MONTH)`,
      [req.user.companyId]
    );

    const amount = Number(rows[0]?.amount || 0);
    return res.status(200).json({ data: { amount: `NPR ${amount.toLocaleString('en-US')}` } });
  } catch (error) {
    return next(error);
  }
});

module.exports = router;
