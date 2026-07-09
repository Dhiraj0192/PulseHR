const { v4: uuidv4 } = require('uuid');
const db = require('../config/db');

function canAccessCompany(req, companyId) {
  return req.user.role === 'super_admin' || req.user.companyId === companyId;
}

function isDepartmentScopedManager(req) {
  return req.user.role === 'department_manager';
}

function hasManagerDepartmentScope(req) {
  return Boolean(req.user.departmentId);
}

function ensureManagerDepartmentScope(req, res) {
  if (!isDepartmentScopedManager(req)) return true;
  if (hasManagerDepartmentScope(req)) return true;
  res.status(403).json({ message: 'Manager account is not assigned to a department.' });
  return false;
}

function appendManagerDepartmentFilter(req, filters, params, alias = 'u') {
  if (!isDepartmentScopedManager(req)) return;
  filters.push(`${alias}.department_id = ?`);
  params.push(req.user.departmentId);
}

function assertManagerRoleAssignment(req, role) {
  if (!isDepartmentScopedManager(req)) return null;
  const allowedRoles = new Set(['employee', 'department_manager']);
  if (allowedRoles.has(role)) return null;
  const err = new Error('Managers can only create or update employee and department_manager roles.');
  err.status = 403;
  return err;
}

async function ensureUserWithinManagerScope(req, companyId, userId) {
  if (!isDepartmentScopedManager(req)) return true;
  const rows = await db.query(
    `SELECT department_id AS departmentId
     FROM users
     WHERE id=? AND company_id=?
     LIMIT 1`,
    [userId, companyId]
  );
  return rows.length > 0 && rows[0].departmentId === req.user.departmentId;
}

async function ensureLeaveWithinManagerScope(req, companyId, leaveId) {
  if (!isDepartmentScopedManager(req)) return true;
  const rows = await db.query(
    `SELECT u.department_id AS departmentId
     FROM leaves l
     INNER JOIN users u ON u.id = l.user_id
     WHERE l.id=? AND l.company_id=?
     LIMIT 1`,
    [leaveId, companyId]
  );
  return rows.length > 0 && rows[0].departmentId === req.user.departmentId;
}

async function logActivity({ companyId, actorUserId, action, entityType, entityId, details }) {
  try {
    await db.query(
      `INSERT INTO activity_logs (id, company_id, actor_user_id, action, entity_type, entity_id, details)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
      [uuidv4(), companyId, actorUserId || null, action, entityType, entityId || null, details ? JSON.stringify(details) : null]
    );
  } catch (_error) {}
}

function toNumberOrNull(value) {
  if (value === null || value === undefined || value === '') return null;
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : null;
}

function normalizeRequiredDocuments(value) {
  if (value == null) return null;
  if (Array.isArray(value)) {
    const cleaned = value.map((item) => String(item).trim()).filter((item) => item.length > 0);
    return JSON.stringify(cleaned);
  }
  if (typeof value === 'string') {
    const trimmed = value.trim();
    if (!trimmed) return JSON.stringify([]);
    try {
      const parsed = JSON.parse(trimmed);
      if (Array.isArray(parsed)) {
        const cleaned = parsed.map((item) => String(item).trim()).filter((item) => item.length > 0);
        return JSON.stringify(cleaned);
      }
    } catch (_) {}
    const csv = trimmed.split(',').map((item) => item.trim()).filter((item) => item.length > 0);
    return JSON.stringify(csv);
  }
  return null;
}

function normalizeDateInput(value) {
  if (!value) return null;
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return null;
  return date.toISOString().slice(0, 10);
}

function resolveReportDateRange(req) {
  const today = new Date();
  const toDate = normalizeDateInput(req.query.toDate) || today.toISOString().slice(0, 10);
  const fromDate = normalizeDateInput(req.query.fromDate) || new Date(today.getTime() - 29 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10);
  return { fromDate, toDate };
}

function parseIncludeModules(raw) {
  if (!raw) return [];
  if (Array.isArray(raw)) return raw.map((item) => String(item).trim()).filter(Boolean);
  return String(raw)
    .split(',')
    .map((item) => item.trim())
    .filter(Boolean);
}

function splitLeaveReason(rawReason) {
  const reasonText = (rawReason || '').toString();
  const marker = '\nHandover:';
  const idx = reasonText.indexOf(marker);
  if (idx < 0) {
    return { reason: reasonText || '-', handoverDetails: '' };
  }
  return {
    reason: reasonText.substring(0, idx).trim() || '-',
    handoverDetails: reasonText.substring(idx + marker.length).trim(),
  };
}

module.exports = {
  canAccessCompany,
  isDepartmentScopedManager,
  hasManagerDepartmentScope,
  ensureManagerDepartmentScope,
  appendManagerDepartmentFilter,
  assertManagerRoleAssignment,
  ensureUserWithinManagerScope,
  ensureLeaveWithinManagerScope,
  logActivity,
  toNumberOrNull,
  normalizeRequiredDocuments,
  normalizeDateInput,
  resolveReportDateRange,
  parseIncludeModules,
  splitLeaveReason,
};
