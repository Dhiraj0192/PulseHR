const express = require('express');
const db = require('../config/db');
const { authRequired } = require('../middleware/auth');

const router = express.Router();

router.use(authRequired);

router.get('/', async (req, res, next) => {
  try {
    const rows = await db.query(
      `SELECT title, message, created_at AS createdAt
       FROM announcements
       WHERE company_id = ?
       ORDER BY created_at DESC
       LIMIT 20`,
      [req.user.companyId]
    );

    return res.status(200).json({ data: rows });
  } catch (error) {
    return next(error);
  }
});

module.exports = router;
