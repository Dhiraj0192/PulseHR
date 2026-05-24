const express = require('express');
const db = require('../config/db');
const { authRequired } = require('../middleware/auth');

const router = express.Router();

router.use(authRequired);

router.get('/cycles', async (req, res, next) => {
  try {
    const rows = await db.query(
      `SELECT title,
              progress_percent AS progress
       FROM performance_cycles
       WHERE company_id = ? AND user_id = ?
       ORDER BY created_at DESC
       LIMIT 20`,
      [req.user.companyId, req.user.id]
    );

    return res.status(200).json({ data: rows });
  } catch (error) {
    return next(error);
  }
});

module.exports = router;
