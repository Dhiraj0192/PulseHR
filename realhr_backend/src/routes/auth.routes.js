const express = require('express');
const bcrypt = require('bcrypt');
const jwt = require('jsonwebtoken');
const { v4: uuidv4 } = require('uuid');
const db = require('../config/db');
const env = require('../config/env');
const { authRequired } = require('../middleware/auth');

const router = express.Router();

function signAccessToken(user) {
  return jwt.sign(
    {
      companyId: user.company_id,
      departmentId: user.department_id || null,
      role: user.role,
      email: user.email,
      fullName: user.full_name
    },
    env.jwt.accessSecret,
    {
      subject: user.id,
      expiresIn: env.jwt.accessExpiresIn
    }
  );
}

function signRefreshToken(user, jti) {
  return jwt.sign(
    {
      companyId: user.company_id,
      departmentId: user.department_id || null,
      role: user.role,
      typ: 'refresh'
    },
    env.jwt.refreshSecret,
    {
      subject: user.id,
      jwtid: jti,
      expiresIn: env.jwt.refreshExpiresIn
    }
  );
}

function getSecondsFromAccessExpiry() {
  const raw = env.jwt.accessExpiresIn;
  if (raw.endsWith('m')) return Number(raw.slice(0, -1)) * 60;
  if (raw.endsWith('h')) return Number(raw.slice(0, -1)) * 3600;
  return 900;
}

router.post('/login', async (req, res, next) => {
  try {
    const { email, password } = req.body;
    if (!email || !password) {
      return res.status(400).json({ message: 'Email and password are required.' });
    }

    const users = await db.query(
      `SELECT id, company_id, department_id, full_name, email, role, password_hash
       FROM users
       WHERE email = ? AND is_active = 1
       LIMIT 1`,
      [email]
    );

    if (users.length === 0) {
      return res.status(401).json({ message: 'Invalid credentials.' });
    }

    const user = users[0];
    const ok = await bcrypt.compare(password, user.password_hash);
    if (!ok) {
      return res.status(401).json({ message: 'Invalid credentials.' });
    }

    const jti = uuidv4();
    const accessToken = signAccessToken(user);
    const refreshToken = signRefreshToken(user, jti);

    await db.query(
      `INSERT INTO refresh_tokens (id, user_id, jti, expires_at)
       VALUES (?, ?, ?, DATE_ADD(NOW(), INTERVAL 7 DAY))`,
      [uuidv4(), user.id, jti]
    );

    return res.status(200).json({
      data: {
        accessToken,
        refreshToken,
        expiresIn: getSecondsFromAccessExpiry(),
        user: {
          id: user.id,
          companyId: user.company_id,
          departmentId: user.department_id,
          fullName: user.full_name,
          email: user.email,
          role: user.role
        }
      }
    });
  } catch (error) {
    return next(error);
  }
});

router.post('/refresh', async (req, res, next) => {
  try {
    const { refreshToken } = req.body;
    if (!refreshToken) {
      return res.status(400).json({ message: 'Refresh token is required.' });
    }

    let payload;
    try {
      payload = jwt.verify(refreshToken, env.jwt.refreshSecret);
    } catch (_err) {
      return res.status(401).json({ message: 'Invalid refresh token.' });
    }

    if (payload.typ !== 'refresh') {
      return res.status(401).json({ message: 'Invalid token type.' });
    }

    const tokenRows = await db.query(
      `SELECT id, user_id
       FROM refresh_tokens
       WHERE jti = ? AND user_id = ? AND revoked_at IS NULL AND expires_at > NOW()
       LIMIT 1`,
      [payload.jti, payload.sub]
    );

    if (tokenRows.length === 0) {
      return res.status(401).json({ message: 'Refresh token expired or revoked.' });
    }

    const users = await db.query(
      `SELECT id, company_id, department_id, full_name, email, role
       FROM users
       WHERE id = ? AND is_active = 1
       LIMIT 1`,
      [payload.sub]
    );

    if (users.length === 0) {
      return res.status(401).json({ message: 'User not found.' });
    }

    const user = users[0];
    await db.query(
      `UPDATE refresh_tokens SET revoked_at = NOW() WHERE id = ?`,
      [tokenRows[0].id]
    );

    const nextJti = uuidv4();
    const accessToken = signAccessToken(user);
    const nextRefreshToken = signRefreshToken(user, nextJti);

    await db.query(
      `INSERT INTO refresh_tokens (id, user_id, jti, expires_at)
       VALUES (?, ?, ?, DATE_ADD(NOW(), INTERVAL 7 DAY))`,
      [uuidv4(), user.id, nextJti]
    );

    return res.status(200).json({
      data: {
        accessToken,
        refreshToken: nextRefreshToken,
        expiresIn: getSecondsFromAccessExpiry(),
        user: {
          id: user.id,
          companyId: user.company_id,
          departmentId: user.department_id,
          fullName: user.full_name,
          email: user.email,
          role: user.role
        }
      }
    });
  } catch (error) {
    return next(error);
  }
});

router.post('/logout', authRequired, async (req, res, next) => {
  try {
    const { refreshToken } = req.body || {};
    if (refreshToken) {
      try {
        const payload = jwt.verify(refreshToken, env.jwt.refreshSecret);
        if (payload.jti) {
          await db.query(
            `UPDATE refresh_tokens
             SET revoked_at = NOW()
             WHERE jti = ? AND user_id = ? AND revoked_at IS NULL`,
            [payload.jti, req.user.id]
          );
        }
      } catch (_err) {
        // Token already invalid. We still return success to complete logout UX.
      }
    }

    return res.status(200).json({ message: 'Logged out.' });
  } catch (error) {
    return next(error);
  }
});

module.exports = router;
