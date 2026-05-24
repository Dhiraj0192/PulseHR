const express = require('express');
const bcrypt = require('bcrypt');
const { v4: uuidv4 } = require('uuid');
const db = require('../config/db');
const { authRequired, requireRoles } = require('../middleware/auth');

const router = express.Router();

router.use(authRequired);
router.use(requireRoles('super_admin', 'hr_manager', 'manager'));

function canAccessCompany(req, companyId) {
  return req.user.role === 'super_admin' || req.user.companyId === companyId;
}

function isDepartmentScopedManager(req) {
  return req.user.role === 'manager';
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

async function ensureAnnouncementOwnerColumn() {
  await db.query(
    `ALTER TABLE announcements
     ADD COLUMN IF NOT EXISTS created_by_user_id CHAR(36) NULL`
  );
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

function extractSqlFromResponse(text) {
  if (!text) return '';
  try {
    const parsed = JSON.parse(text);
    if (parsed && typeof parsed.sql === 'string') return parsed.sql.trim();
  } catch (_) {}
  const raw = String(text);
  const jsonBlock = raw.match(/```json\s*([\s\S]*?)```/i);
  if (jsonBlock) {
    try {
      const parsed = JSON.parse(jsonBlock[1]);
      if (parsed && typeof parsed.sql === 'string') return parsed.sql.trim();
    } catch (_) {}
  }
  const codeBlock = raw.match(/```sql\s*([\s\S]*?)```/i);
  if (codeBlock) return codeBlock[1].trim();
  const genericBlock = raw.match(/```([\s\S]*?)```/);
  if (genericBlock) {
    const possible = genericBlock[1].trim();
    if (possible.toLowerCase().includes('select')) return possible;
  }
  const inlineJson = raw.match(/\{\s*"sql"\s*:\s*"([\s\S]*?)"\s*\}/i);
  if (inlineJson) {
    return inlineJson[1].replace(/\\"/g, '"').trim();
  }
  const selectMatch = raw.match(/select[\s\S]*/i);
  if (selectMatch) {
    const cleaned = selectMatch[0].split('```')[0].trim();
    return cleaned;
  }
  const lines = raw.split('\n').map((line) => line.trim()).filter(Boolean);
  const firstSelect = lines.find((line) => line.toLowerCase().startsWith('select'));
  return firstSelect || lines[0] || '';
}

function normalizeSql(sql) {
  let value = String(sql || '').trim();
  if (value.endsWith(';')) value = value.slice(0, -1).trim();
  return value.replace(/\s+/g, ' ');
}

function normalizeCompanyToken(sql) {
  if (!sql) return sql;
  return sql
    .replace(/\[\s*company_id\s*\]/gi, '?')
    .replace(/\{\s*company_id\s*\}/gi, '?')
    .replace(/\$\s*company_id\s*/gi, '?')
    .replace(/\[\s*COMPANY_ID\s*\]/gi, '?')
    .replace(/\{\s*COMPANY_ID\s*\}/gi, '?')
    .replace(/'your_company_id'/gi, '?');
}

function validateReadOnlySql(sql) {
  const normalized = normalizeSql(sql).toLowerCase();
  if (!normalized.startsWith('select')) return 'Only SELECT queries are allowed.';
  if (!/\bfrom\b/i.test(normalized)) return 'Query must include a FROM clause.';
  if (/--|\/\*/.test(sql)) return 'SQL contains forbidden tokens.';
  const forbidden = ['insert ', 'update ', 'delete ', 'drop ', 'alter ', 'truncate ', 'create '];
  if (forbidden.some((kw) => normalized.includes(kw))) return 'SQL contains forbidden statement.';
  return null;
}

function extractTables(sql) {
  const tables = [];
  const regex = /\b(from|join)\s+([a-zA-Z0-9_]+)/gi;
  let match;
  while ((match = regex.exec(sql))) {
    tables.push(match[2]);
  }
  return tables;
}

function enforceCompanyFilter(sql, params, companyId) {
  const normalized = normalizeSql(sql);
  const fromMatch = normalized.match(/\bfrom\s+([a-zA-Z0-9_]+)(?:\s+([a-zA-Z0-9_]+))?/i);
  const tableName = fromMatch?.[1] || '';
  const aliasCandidate = (fromMatch?.[2] || '').toLowerCase();
  const reserved = new Set(['where', 'inner', 'left', 'right', 'join', 'order', 'limit', 'group', 'having', 'on']);
  const alias = aliasCandidate && !reserved.has(aliasCandidate) ? fromMatch?.[2] : '';
  const companyRef = alias ? `${alias}.company_id` : tableName ? `${tableName}.company_id` : 'company_id';
  const placeholderMatches = normalized.match(/company_id\s*=\s*\?/gi) || [];
  if (placeholderMatches.length) {
    const nextParams = [...params, ...Array(placeholderMatches.length).fill(companyId)];
    return { sql, params: nextParams };
  }
  const literalMatches = normalized.match(/company_id\s*=\s*'[^']*'/gi) || [];
  if (literalMatches.length) {
    let updatedSql = sql.replace(/company_id\s*=\s*'[^']*'/gi, 'company_id=?');
    const nextParams = [...params, ...Array(literalMatches.length).fill(companyId)];
    return { sql: updatedSql, params: nextParams };
  }

  const orderMatch = normalized.match(/\border\s+by\b/i);
  const limitMatch = normalized.match(/\blimit\b/i);
  const insertAt = orderMatch ? orderMatch.index : limitMatch ? limitMatch.index : normalized.length;
  const head = sql.slice(0, insertAt).trimEnd();
  const tail = sql.slice(insertAt).trimStart();

  if (/\bwhere\b/i.test(head)) {
    const nextSql = `${head} AND ${companyRef}=? ${tail}`.trim();
    return { sql: nextSql, params: [...params, companyId] };
  }
  const nextSql = `${head} WHERE ${companyRef}=? ${tail}`.trim();
  return { sql: nextSql, params: [...params, companyId] };
}

function enforceLimit(sql, limit = 200) {
  if (/\blimit\b/i.test(sql)) return sql;
  return `${sql} LIMIT ${limit}`;
}

function appendDateFilter(sql, params, fromDate, toDate) {
  if (!fromDate && !toDate) return { sql, params };
  const normalized = normalizeSql(sql).toLowerCase();
  const dateColumn = normalized.includes('attendance_date')
    ? 'attendance_date'
    : normalized.includes('salary_month')
      ? 'salary_month'
      : normalized.includes('start_date')
        ? 'start_date'
        : normalized.includes('created_at')
          ? 'created_at'
          : null;
  if (!dateColumn) return { sql, params };
  const orderMatch = normalized.match(/\border\s+by\b/i);
  const limitMatch = normalized.match(/\blimit\b/i);
  const insertAt = orderMatch ? orderMatch.index : limitMatch ? limitMatch.index : normalized.length;
  const head = sql.slice(0, insertAt).trimEnd();
  const tail = sql.slice(insertAt).trimStart();
  let nextSql;
  if (!/where/i.test(head)) {
    nextSql = `${head} WHERE ${dateColumn} >= ? ${tail}`.trim();
  } else {
    nextSql = `${head} AND ${dateColumn} >= ? ${tail}`.trim();
  }
  params.push(fromDate || toDate);
  if (toDate && toDate !== fromDate) {
    nextSql = `${nextSql} AND ${dateColumn} <= ?`;
    params.push(toDate);
  }
  return { sql: nextSql, params };
}

function appendDepartmentFilter(sql, params, departmentId) {
  if (!departmentId) return { sql, params };
  if (!/\bdepartment_id\b/i.test(sql)) return { sql, params };
  const normalized = normalizeSql(sql);
  const orderMatch = normalized.match(/\border\s+by\b/i);
  const limitMatch = normalized.match(/\blimit\b/i);
  const insertAt = orderMatch ? orderMatch.index : limitMatch ? limitMatch.index : normalized.length;
  const head = sql.slice(0, insertAt).trimEnd();
  const tail = sql.slice(insertAt).trimStart();
  if (/where/i.test(head)) {
    return { sql: `${head} AND department_id=? ${tail}`.trim(), params: [...params, departmentId] };
  }
  return { sql: `${head} WHERE department_id=? ${tail}`.trim(), params: [...params, departmentId] };
}

async function callGemini({ apiKey, prompt }) {
  const configuredModel = process.env.GEMINI_MODEL || 'gemini-2.5-flash';
  const modelsToTry = [configuredModel, 'gemini-2.5-flash'];

  let lastError = null;
  for (const model of modelsToTry) {
    const res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${apiKey}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        contents: [{ role: 'user', parts: [{ text: prompt }] }],
        generationConfig: { temperature: 0.2, maxOutputTokens: 600 },
      }),
    });
    const data = await res.json();
    if (!res.ok) {
      lastError = data?.error?.message || `Gemini API error for model ${model}`;
      const err = new Error(lastError);
      err.status = res.status || 502;
      throw err;
    }
    const text = data?.candidates?.[0]?.content?.parts?.map((p) => p.text).join('\n') || '';
    return text;
  }

  const err = new Error(lastError || 'Gemini API error');
  err.status = 502;
  throw err;
}

async function callOllama({ prompt }) {
  const baseUrl = process.env.OLLAMA_BASE_URL || 'http://localhost:11434';
  const model = process.env.OLLAMA_MODEL || 'llama3.1';
  const res = await fetch(`${baseUrl.replace(/\/$/, '')}/api/generate`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      model,
      prompt,
      stream: false,
      options: { temperature: 0.2 },
    }),
  });
  if (!res.ok) {
    const text = await res.text();
    const err = new Error(text || 'Ollama API error');
    err.status = res.status || 502;
    throw err;
  }
  const data = await res.json();
  return data?.response || '';
}

async function callLLM({ apiKey, prompt }) {
  const provider = (process.env.AI_PROVIDER || 'gemini').toLowerCase();
  if (provider === 'ollama') {
    return callOllama({ prompt });
  }
  try {
    return await callGemini({ apiKey, prompt });
  } catch (error) {
    const message = String(error?.message || '').toLowerCase();
    if ((error?.status === 429 || message.includes('quota')) && process.env.OLLAMA_BASE_URL) {
      return callOllama({ prompt });
    }
    throw error;
  }
}

function isCredentialQuestion(question) {
  const q = String(question || '').toLowerCase();
  return q.includes('password') || q.includes('credential') || q.includes('login credentials');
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

async function ensureLeaveBalance(companyId, userId) {
  const rows = await db.query(
    `SELECT annual_balance AS annualBalance,
            sick_balance AS sickBalance,
            casual_balance AS casualBalance
     FROM leave_balances
     WHERE company_id=? AND user_id=?
     LIMIT 1`,
    [companyId, userId]
  );
  if (rows.length > 0) return rows[0];

  await db.query(
    `INSERT INTO leave_balances (id, company_id, user_id, annual_balance, sick_balance, casual_balance)
     VALUES (?, ?, ?, 10, 6, 4)`,
    [uuidv4(), companyId, userId]
  );
  return { annualBalance: 10, sickBalance: 6, casualBalance: 4 };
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

async function logActivity({ companyId, actorUserId, action, entityType, entityId, details }) {
  try {
    await db.query(
      `INSERT INTO activity_logs (id, company_id, actor_user_id, action, entity_type, entity_id, details)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
      [uuidv4(), companyId, actorUserId || null, action, entityType, entityId || null, details ? JSON.stringify(details) : null]
    );
  } catch (_error) {}
}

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

let employeeDocumentsEnsured = false;
async function ensureEmployeeDocumentsTable() {
  if (employeeDocumentsEnsured) return;
  await db.query(
    `CREATE TABLE IF NOT EXISTS employee_documents (
      id CHAR(36) PRIMARY KEY,
      company_id CHAR(36) NOT NULL,
      user_id CHAR(36) NOT NULL,
      document_type VARCHAR(120) NOT NULL,
      file_name VARCHAR(255) NULL,
      file_data LONGTEXT NOT NULL,
      uploaded_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
      KEY idx_emp_docs_company_user (company_id, user_id),
      CONSTRAINT fk_emp_docs_company FOREIGN KEY (company_id) REFERENCES companies(id),
      CONSTRAINT fk_emp_docs_user FOREIGN KEY (user_id) REFERENCES users(id)
    )`
  );
  employeeDocumentsEnsured = true;
}

let userScheduleColumnsEnsured = false;
async function ensureUserScheduleColumns() {
  if (userScheduleColumnsEnsured) return;
  await db.query(
    `ALTER TABLE users
     ADD COLUMN IF NOT EXISTS shift_name VARCHAR(80) NULL,
     ADD COLUMN IF NOT EXISTS shift_start_time TIME NULL,
     ADD COLUMN IF NOT EXISTS shift_end_time TIME NULL`
  );
  userScheduleColumnsEnsured = true;
}

let userAvatarColumnEnsured = false;
async function ensureUserAvatarColumn() {
  if (userAvatarColumnEnsured) return;
  await db.query(
    `ALTER TABLE users
     ADD COLUMN IF NOT EXISTS avatar_image LONGTEXT NULL`
  );
  userAvatarColumnEnsured = true;
}

let attendanceMetricsColumnsEnsured = false;
async function ensureAttendanceMetricsColumns() {
  if (attendanceMetricsColumnsEnsured) return;
  await db.query(
    `ALTER TABLE attendance
     ADD COLUMN IF NOT EXISTS late_arrival_minutes INT NULL DEFAULT 0,
     ADD COLUMN IF NOT EXISTS overtime_minutes INT NULL DEFAULT 0`
  );
  attendanceMetricsColumnsEnsured = true;
}

let taskSchemaEnsured = false;
async function ensureTaskSchema() {
  if (taskSchemaEnsured) return;
  await db.query(
    `CREATE TABLE IF NOT EXISTS tasks (
      id CHAR(36) PRIMARY KEY,
      company_id CHAR(36) NOT NULL,
      department_id CHAR(36) NOT NULL,
      creator_user_id CHAR(36) NOT NULL,
      assignee_user_id CHAR(36) NOT NULL,
      reviewer_user_id CHAR(36) NULL,
      title VARCHAR(180) NOT NULL,
      description TEXT NULL,
      priority VARCHAR(30) NOT NULL DEFAULT 'Medium',
      due_at DATETIME NULL,
      status VARCHAR(30) NOT NULL DEFAULT 'To Do',
      progress_percent INT NOT NULL DEFAULT 0,
      task_attachment_name VARCHAR(255) NULL,
      task_attachment_data LONGTEXT NULL,
      task_attachment_mime_type VARCHAR(120) NULL,
      requires_submission_attachment TINYINT(1) NOT NULL DEFAULT 0,
      submission_note TEXT NULL,
      submission_attachment_name VARCHAR(255) NULL,
      submission_attachment_data LONGTEXT NULL,
      submission_attachment_mime_type VARCHAR(120) NULL,
      submitted_at DATETIME NULL,
      completed_at DATETIME NULL,
      cancelled_at DATETIME NULL,
      quality_rating INT NULL,
      quality_feedback TEXT NULL,
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
      updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
      KEY idx_tasks_company_department (company_id, department_id),
      KEY idx_tasks_assignee (assignee_user_id),
      CONSTRAINT fk_tasks_company FOREIGN KEY (company_id) REFERENCES companies(id),
      CONSTRAINT fk_tasks_department FOREIGN KEY (department_id) REFERENCES departments(id),
      CONSTRAINT fk_tasks_creator FOREIGN KEY (creator_user_id) REFERENCES users(id),
      CONSTRAINT fk_tasks_assignee FOREIGN KEY (assignee_user_id) REFERENCES users(id)
    )`
  );
  await db.query(
    `CREATE TABLE IF NOT EXISTS task_checklist_items (
      id CHAR(36) PRIMARY KEY,
      task_id CHAR(36) NOT NULL,
      title VARCHAR(255) NOT NULL,
      sort_order INT NOT NULL DEFAULT 0,
      is_completed TINYINT(1) NOT NULL DEFAULT 0,
      completed_at DATETIME NULL,
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
      KEY idx_task_checklist_task (task_id, sort_order),
      CONSTRAINT fk_task_checklist_task FOREIGN KEY (task_id) REFERENCES tasks(id) ON DELETE CASCADE
    )`
  );
  await db.query(
    `CREATE TABLE IF NOT EXISTS task_activity_logs (
      id CHAR(36) PRIMARY KEY,
      task_id CHAR(36) NOT NULL,
      actor_user_id CHAR(36) NULL,
      activity_type VARCHAR(80) NOT NULL,
      details TEXT NULL,
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
      KEY idx_task_activity_task (task_id, created_at),
      CONSTRAINT fk_task_activity_task FOREIGN KEY (task_id) REFERENCES tasks(id) ON DELETE CASCADE
    )`
  );
  await db.query(
    `ALTER TABLE tasks
     ADD COLUMN IF NOT EXISTS task_attachment_name VARCHAR(255) NULL,
     ADD COLUMN IF NOT EXISTS task_attachment_data LONGTEXT NULL,
     ADD COLUMN IF NOT EXISTS task_attachment_mime_type VARCHAR(120) NULL,
     ADD COLUMN IF NOT EXISTS requires_submission_attachment TINYINT(1) NOT NULL DEFAULT 0,
     ADD COLUMN IF NOT EXISTS submission_attachment_name VARCHAR(255) NULL,
     ADD COLUMN IF NOT EXISTS submission_attachment_data LONGTEXT NULL,
     ADD COLUMN IF NOT EXISTS submission_attachment_mime_type VARCHAR(120) NULL`
  );
  taskSchemaEnsured = true;
}

async function findTaskForScope(req, companyId, taskId) {
  const rows = await db.query(
    `SELECT t.id,
            t.title,
            t.company_id AS companyId,
            t.department_id AS departmentId,
            t.creator_user_id AS creatorUserId,
            t.assignee_user_id AS assigneeUserId,
            t.reviewer_user_id AS reviewerUserId,
            t.requires_submission_attachment AS requiresSubmissionAttachment,
            t.status
     FROM tasks t
     WHERE t.id=? AND t.company_id=?
     LIMIT 1`,
    [taskId, companyId]
  );
  const task = rows[0] || null;
  if (!task) return null;
  if (isDepartmentScopedManager(req) && task.departmentId !== req.user.departmentId) {
    return null;
  }
  return task;
}

async function validateTaskAssigneeForScope(req, companyId, departmentId, assigneeUserId) {
  if (!assigneeUserId) return false;
  const params = [companyId, assigneeUserId];
  let sql = `SELECT id, department_id AS departmentId FROM users WHERE company_id=? AND id=?`;
  if (isDepartmentScopedManager(req)) {
    sql += ` AND department_id=?`;
    params.push(req.user.departmentId);
  }
  const rows = await db.query(sql, params);
  if (!rows.length) return false;
  return rows[0].departmentId === departmentId;
}

async function validateTaskReviewerForScope(req, companyId, reviewerUserId) {
  if (!reviewerUserId) return true;
  const params = [companyId, reviewerUserId];
  let sql = `SELECT id, department_id AS departmentId FROM users WHERE company_id=? AND id=?`;
  if (isDepartmentScopedManager(req)) {
    sql += ` AND department_id=?`;
    params.push(req.user.departmentId);
  }
  const rows = await db.query(sql, params);
  return rows.length > 0;
}

async function replaceTaskChecklist(taskId, checklistItems = []) {
  await db.query(`DELETE FROM task_checklist_items WHERE task_id=?`, [taskId]);
  for (let index = 0; index < checklistItems.length; index += 1) {
    const item = checklistItems[index];
    const title = String(item?.title || '').trim();
    if (!title) continue;
    await db.query(
      `INSERT INTO task_checklist_items (id, task_id, title, sort_order, is_completed, completed_at)
       VALUES (?, ?, ?, ?, ?, ?)`,
      [
        uuidv4(),
        taskId,
        title,
        index,
        item?.isCompleted ? 1 : 0,
        item?.isCompleted ? new Date() : null,
      ]
    );
  }
}

async function logTaskActivity(taskId, actorUserId, activityType, details) {
  await db.query(
    `INSERT INTO task_activity_logs (id, task_id, actor_user_id, activity_type, details)
     VALUES (?, ?, ?, ?, ?)`,
    [uuidv4(), taskId, actorUserId || null, activityType, details ? JSON.stringify(details) : null]
  );
}

function normalizeTaskAttachment(name, data, mimeType) {
  const safeName = String(name || '').trim();
  const safeData = String(data || '').trim();
  const safeMimeType = String(mimeType || '').trim();
  if (!safeName || !safeData) {
    return {
      name: null,
      data: null,
      mimeType: null,
    };
  }
  return {
    name: safeName,
    data: safeData,
    mimeType: safeMimeType || null,
  };
}

function buildTaskFilter(req) {
  const {
    departmentId = '',
    assigneeUserId = '',
    creatorUserId = '',
    priority = '',
    status = '',
    fromDate = '',
    toDate = '',
    overdue = '',
    submitted = '',
  } = req.query;
  const filters = ['t.company_id = ?'];
  const params = [req.params.companyId];

  if (isDepartmentScopedManager(req)) {
    filters.push('t.department_id = ?');
    params.push(req.user.departmentId);
  }
  if (departmentId) {
    filters.push('t.department_id = ?');
    params.push(departmentId);
  }
  if (assigneeUserId) {
    filters.push('t.assignee_user_id = ?');
    params.push(assigneeUserId);
  }
  if (creatorUserId) {
    filters.push('t.creator_user_id = ?');
    params.push(creatorUserId);
  }
  if (priority) {
    filters.push('LOWER(t.priority) = ?');
    params.push(String(priority).toLowerCase());
  }
  if (status) {
    filters.push('LOWER(t.status) = ?');
    params.push(String(status).toLowerCase());
  }
  if (fromDate) {
    filters.push('DATE(t.due_at) >= ?');
    params.push(fromDate);
  }
  if (toDate) {
    filters.push('DATE(t.due_at) <= ?');
    params.push(toDate);
  }
  if (String(overdue).toLowerCase() === 'true') {
    filters.push(`t.due_at IS NOT NULL AND t.due_at < NOW() AND t.status NOT IN ('Completed', 'Cancelled')`);
  }
  if (String(submitted).toLowerCase() === 'true') {
    filters.push(`t.status = 'Submitted'`);
  }

  return { filters, params };
}

router.get('/stats', async (req, res, next) => {
  try {
    if (isDepartmentScopedManager(req) && !ensureManagerDepartmentScope(req, res)) return;

    const rows = req.user.role === 'super_admin'
      ? await db.query(`SELECT
           (SELECT COUNT(*) FROM companies) AS companiesCount,
           (SELECT COUNT(*) FROM users WHERE is_active = 1) AS activeUsers,
           (SELECT COUNT(*) FROM leaves WHERE status IN ('Pending', 'Pending HR Approval')) AS pendingLeaves,
           (SELECT COALESCE(SUM(net_amount), 0) FROM payroll_history WHERE salary_month >= DATE_SUB(CURDATE(), INTERVAL 1 MONTH)) AS monthlyPayroll,
           (SELECT COUNT(*) FROM attendance WHERE attendance_date = CURDATE()) AS presentToday`)
      : isDepartmentScopedManager(req)
        ? await db.query(`SELECT
           1 AS companiesCount,
           (SELECT COUNT(*) FROM users WHERE company_id = ? AND department_id = ? AND is_active = 1) AS activeUsers,
           (SELECT COUNT(*) FROM leaves l INNER JOIN users u ON u.id=l.user_id WHERE l.company_id = ? AND u.department_id = ? AND l.status IN ('Pending', 'Pending HR Approval')) AS pendingLeaves,
           0 AS monthlyPayroll,
           (SELECT COUNT(*) FROM attendance a INNER JOIN users u ON u.id=a.user_id WHERE a.company_id = ? AND u.department_id = ? AND a.attendance_date = CURDATE()) AS presentToday`,
          [req.user.companyId, req.user.departmentId, req.user.companyId, req.user.departmentId, req.user.companyId, req.user.departmentId])
        : await db.query(`SELECT
           (SELECT COUNT(*) FROM companies WHERE id = ?) AS companiesCount,
           (SELECT COUNT(*) FROM users WHERE company_id = ? AND is_active = 1) AS activeUsers,
           (SELECT COUNT(*) FROM leaves WHERE company_id = ? AND status IN ('Pending', 'Pending HR Approval')) AS pendingLeaves,
           (SELECT COALESCE(SUM(net_amount), 0) FROM payroll_history WHERE company_id = ? AND salary_month >= DATE_SUB(CURDATE(), INTERVAL 1 MONTH)) AS monthlyPayroll,
           (SELECT COUNT(*) FROM attendance WHERE company_id = ? AND attendance_date = CURDATE()) AS presentToday`,
        [req.user.companyId, req.user.companyId, req.user.companyId, req.user.companyId, req.user.companyId]);

    const row = rows[0] || {};
    return res.status(200).json({ data: {
      companiesCount: Number(row.companiesCount || 0),
      activeUsers: Number(row.activeUsers || 0),
      pendingLeaves: Number(row.pendingLeaves || 0),
      monthlyPayroll: Number(row.monthlyPayroll || 0),
      presentToday: Number(row.presentToday || 0)
    }});
  } catch (error) { return next(error); }
});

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
    if (!canAccessCompany(req, companyId)) {
      return res.status(403).json({ message: 'Forbidden for this company.' });
    }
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

router.get('/companies/:companyId/analytics', async (req, res, next) => {
  try {
    const { companyId } = req.params;
    if (!canAccessCompany(req, companyId)) return res.status(403).json({ message: 'Forbidden for this company.' });
    if (isDepartmentScopedManager(req) && !ensureManagerDepartmentScope(req, res)) return;
    const [summary] = isDepartmentScopedManager(req)
      ? await db.query(`SELECT
      (SELECT COUNT(*) FROM users WHERE company_id=? AND department_id=? AND is_active=1) AS activeUsers,
      1 AS departments,
      0 AS sops,
      (SELECT COUNT(*) FROM attendance a INNER JOIN users u ON u.id=a.user_id WHERE a.company_id=? AND u.department_id=? AND a.attendance_date=CURDATE()) AS presentToday,
      (SELECT COUNT(*) FROM leaves l INNER JOIN users u ON u.id=l.user_id WHERE l.company_id=? AND u.department_id=? AND l.status IN ('Pending', 'Pending HR Approval')) AS pendingLeaves,
      0 AS monthlyPayroll,
      0 AS performanceItems`,
        [companyId, req.user.departmentId, companyId, req.user.departmentId, companyId, req.user.departmentId])
      : await db.query(`SELECT
      (SELECT COUNT(*) FROM users WHERE company_id=? AND is_active=1) AS activeUsers,
      (SELECT COUNT(*) FROM departments WHERE company_id=?) AS departments,
      (SELECT COUNT(*) FROM sops WHERE company_id=?) AS sops,
      (SELECT COUNT(*) FROM attendance WHERE company_id=? AND attendance_date=CURDATE()) AS presentToday,
      (SELECT COUNT(*) FROM leaves WHERE company_id=? AND status IN ('Pending', 'Pending HR Approval')) AS pendingLeaves,
      (SELECT COALESCE(SUM(net_amount),0) FROM payroll_history WHERE company_id=? AND salary_month>=DATE_SUB(CURDATE(), INTERVAL 1 MONTH)) AS monthlyPayroll,
      (SELECT COUNT(*) FROM performance_cycles WHERE company_id=?) AS performanceItems`, [companyId, companyId, companyId, companyId, companyId, companyId, companyId]);
    const attendanceTrend = isDepartmentScopedManager(req)
      ? await db.query(`SELECT DATE_FORMAT(a.attendance_date,'%Y-%m-%d') AS day, COUNT(*) AS count
         FROM attendance a
         INNER JOIN users u ON u.id=a.user_id
         WHERE a.company_id=? AND u.department_id=? AND a.attendance_date>=DATE_SUB(CURDATE(), INTERVAL 14 DAY)
         GROUP BY a.attendance_date
         ORDER BY a.attendance_date`, [companyId, req.user.departmentId])
      : await db.query(`SELECT DATE_FORMAT(attendance_date,'%Y-%m-%d') AS day, COUNT(*) AS count FROM attendance WHERE company_id=? AND attendance_date>=DATE_SUB(CURDATE(), INTERVAL 14 DAY) GROUP BY attendance_date ORDER BY attendance_date`, [companyId]);
    const recentLeaves = isDepartmentScopedManager(req)
      ? await db.query(`SELECT l.status, COUNT(*) AS count
         FROM leaves l
         INNER JOIN users u ON u.id=l.user_id
         WHERE l.company_id=? AND u.department_id=?
         GROUP BY l.status`, [companyId, req.user.departmentId])
      : await db.query(`SELECT status, COUNT(*) AS count FROM leaves WHERE company_id=? GROUP BY status`, [companyId]);
    return res.status(200).json({ data: { summary: summary || {}, attendanceTrend, recentLeaves } });
  } catch (error) { return next(error); }
});

router.get('/companies/:companyId/hr-intelligence/summary', async (req, res, next) => {
  try {
    await ensureEmployeeDocumentsTable();
    await ensureAttendanceMetricsColumns();
    await ensureTaskSchema();
    const { companyId } = req.params;
    if (!canAccessCompany(req, companyId)) return res.status(403).json({ message: 'Forbidden for this company.' });
    if (isDepartmentScopedManager(req) && !ensureManagerDepartmentScope(req, res)) return;

    const { fromDate, toDate } = resolveReportDateRange(req);
    const scopedDepartmentId = isDepartmentScopedManager(req)
      ? req.user.departmentId
      : (req.query.departmentId || null);

    const userFilters = ['company_id=?'];
    const userParams = [companyId];
    if (scopedDepartmentId) {
      userFilters.push('department_id=?');
      userParams.push(scopedDepartmentId);
    }

    const [headcount] = await db.query(
      `SELECT COUNT(*) AS total,
              SUM(CASE WHEN is_active=1 THEN 1 ELSE 0 END) AS active,
              SUM(CASE WHEN DATE(created_at) BETWEEN ? AND ? THEN 1 ELSE 0 END) AS newHires
       FROM users
       WHERE ${userFilters.join(' AND ')}`,
      [fromDate, toDate, ...userParams]
    );

    const attendanceParams = [companyId, fromDate, toDate];
    let attendanceFilter = 'a.company_id=? AND a.attendance_date BETWEEN ? AND ?';
    if (scopedDepartmentId) {
      attendanceFilter += ' AND u.department_id=?';
      attendanceParams.push(scopedDepartmentId);
    }
    const [attendance] = await db.query(
      `SELECT COUNT(*) AS total,
              SUM(CASE WHEN a.status IN ('Present','Checked Out') THEN 1 ELSE 0 END) AS presentCount,
              SUM(COALESCE(a.late_arrival_minutes,0)) AS lateMinutes,
              SUM(COALESCE(a.overtime_minutes,0)) AS overtimeMinutes
       FROM attendance a
       INNER JOIN users u ON u.id=a.user_id
       WHERE ${attendanceFilter}`,
      attendanceParams
    );

    const leaveParams = [companyId, fromDate, toDate];
    let leaveFilter = 'l.company_id=? AND DATE(l.created_at) BETWEEN ? AND ?';
    if (scopedDepartmentId) {
      leaveFilter += ' AND u.department_id=?';
      leaveParams.push(scopedDepartmentId);
    }
    const [leaves] = await db.query(
      `SELECT
          SUM(CASE WHEN l.status IN ('Pending','Pending HR Approval') THEN 1 ELSE 0 END) AS pending,
          SUM(CASE WHEN l.status='Approved' THEN 1 ELSE 0 END) AS approved,
          SUM(CASE WHEN l.status='Rejected' THEN 1 ELSE 0 END) AS rejected
       FROM leaves l
       INNER JOIN users u ON u.id=l.user_id
       WHERE ${leaveFilter}`,
      leaveParams
    );

    const payrollParams = [companyId, fromDate, toDate];
    let payrollFilter = 'p.company_id=? AND p.salary_month BETWEEN ? AND ?';
    if (scopedDepartmentId) {
      payrollFilter += ' AND u.department_id=?';
      payrollParams.push(scopedDepartmentId);
    }
    const [payroll] = await db.query(
      `SELECT COALESCE(SUM(p.net_amount),0) AS netTotal,
              COALESCE(SUM(p.gross_amount),0) AS grossTotal,
              ROUND(AVG(p.net_amount), 2) AS avgNet
       FROM payroll_history p
       INNER JOIN users u ON u.id=p.user_id
       WHERE ${payrollFilter}`,
      payrollParams
    );

    const taskParams = [companyId, fromDate, toDate];
    let taskFilter = 't.company_id=? AND DATE(t.created_at) BETWEEN ? AND ?';
    if (scopedDepartmentId) {
      taskFilter += ' AND t.department_id=?';
      taskParams.push(scopedDepartmentId);
    }
    const [tasks] = await db.query(
      `SELECT
          SUM(CASE WHEN t.status IN ('To Do','In Progress') THEN 1 ELSE 0 END) AS openCount,
          SUM(CASE WHEN t.status='Submitted' THEN 1 ELSE 0 END) AS submittedCount,
          SUM(CASE WHEN t.status='Completed' THEN 1 ELSE 0 END) AS completedCount,
          SUM(CASE WHEN t.due_at IS NOT NULL AND t.due_at < NOW() AND t.status NOT IN ('Completed','Cancelled') THEN 1 ELSE 0 END) AS overdueCount,
          ROUND(AVG(CASE WHEN t.quality_rating IS NOT NULL THEN t.quality_rating END), 1) AS avgQualityRating
       FROM tasks t
       WHERE ${taskFilter}`,
      taskParams
    );

    const performanceParams = [companyId, fromDate, toDate];
    let performanceFilter = 'p.company_id=? AND DATE(p.created_at) BETWEEN ? AND ?';
    if (scopedDepartmentId) {
      performanceFilter += ' AND u.department_id=?';
      performanceParams.push(scopedDepartmentId);
    }
    const [performance] = await db.query(
      `SELECT COUNT(*) AS total,
              ROUND(AVG(p.progress_percent), 1) AS avgProgress
       FROM performance_cycles p
       INNER JOIN users u ON u.id=p.user_id
       WHERE ${performanceFilter}`,
      performanceParams
    );

    const [companyDocs] = await db.query(
      `SELECT required_documents_json AS requiredDocumentsJson FROM companies WHERE id=? LIMIT 1`,
      [companyId]
    );
    let requiredDocs = [];
    try {
      requiredDocs = JSON.parse(companyDocs?.requiredDocumentsJson || '[]');
      if (!Array.isArray(requiredDocs)) requiredDocs = [];
    } catch (_) {
      requiredDocs = [];
    }
    const docsParams = [companyId, fromDate, toDate];
    let docsFilter = 'd.company_id=? AND DATE(d.uploaded_at) BETWEEN ? AND ?';
    if (scopedDepartmentId) {
      docsFilter += ' AND u.department_id=?';
      docsParams.push(scopedDepartmentId);
    }
    const [documents] = await db.query(
      `SELECT COUNT(*) AS uploadedCount
       FROM employee_documents d
       INNER JOIN users u ON u.id=d.user_id
       WHERE ${docsFilter}`,
      docsParams
    );
    const requiredTotal = (Number(headcount?.active || 0) || 0) * requiredDocs.length;
    const uploadedTotal = Number(documents?.uploadedCount || 0);
    const compliancePercent = requiredTotal > 0 ? Math.round((uploadedTotal / requiredTotal) * 100) : 0;

    const [announcements] = await db.query(
      `SELECT COUNT(*) AS total
       FROM announcements
       WHERE company_id=? AND DATE(created_at) BETWEEN ? AND ?`,
      [companyId, fromDate, toDate]
    );

    const attendanceTrend = await db.query(
      `SELECT DATE_FORMAT(a.attendance_date,'%Y-%m-%d') AS day, COUNT(*) AS count
       FROM attendance a
       INNER JOIN users u ON u.id=a.user_id
       WHERE a.company_id=? AND a.attendance_date>=DATE_SUB(CURDATE(), INTERVAL 14 DAY)
       ${scopedDepartmentId ? 'AND u.department_id=?' : ''}
       GROUP BY a.attendance_date
       ORDER BY a.attendance_date`,
      scopedDepartmentId ? [companyId, scopedDepartmentId] : [companyId]
    );

    const leaveStatus = await db.query(
      `SELECT l.status, COUNT(*) AS count
       FROM leaves l
       INNER JOIN users u ON u.id=l.user_id
       WHERE l.company_id=? AND DATE(l.created_at) BETWEEN ? AND ?
       ${scopedDepartmentId ? 'AND u.department_id=?' : ''}
       GROUP BY l.status`,
      scopedDepartmentId ? [companyId, fromDate, toDate, scopedDepartmentId] : [companyId, fromDate, toDate]
    );

    const payrollTrend = await db.query(
      `SELECT DATE_FORMAT(p.salary_month, '%Y-%m') AS month,
              SUM(p.net_amount) AS netTotal
       FROM payroll_history p
       INNER JOIN users u ON u.id=p.user_id
       WHERE p.company_id=? AND p.salary_month>=DATE_SUB(CURDATE(), INTERVAL 6 MONTH)
       ${scopedDepartmentId ? 'AND u.department_id=?' : ''}
       GROUP BY DATE_FORMAT(p.salary_month, '%Y-%m')
       ORDER BY month`,
      scopedDepartmentId ? [companyId, scopedDepartmentId] : [companyId]
    );

    const taskWorkload = await db.query(
      `SELECT u.id AS userId,
              u.full_name AS assigneeName,
              COUNT(*) AS totalTasks,
              SUM(CASE WHEN t.status IN ('To Do','In Progress','Submitted') THEN 1 ELSE 0 END) AS activeTasks,
              SUM(CASE WHEN t.due_at IS NOT NULL AND t.due_at < NOW() AND t.status NOT IN ('Completed','Cancelled') THEN 1 ELSE 0 END) AS overdueTasks
       FROM tasks t
       INNER JOIN users u ON u.id=t.assignee_user_id
       WHERE t.company_id=? AND DATE(t.created_at) BETWEEN ? AND ?
       ${scopedDepartmentId ? 'AND t.department_id=?' : ''}
       GROUP BY u.id, u.full_name
       ORDER BY activeTasks DESC, overdueTasks DESC
       LIMIT 8`,
      scopedDepartmentId ? [companyId, fromDate, toDate, scopedDepartmentId] : [companyId, fromDate, toDate]
    );

    const summary = {
      headcount: {
        total: Number(headcount?.total || 0),
        active: Number(headcount?.active || 0),
        newHires: Number(headcount?.newHires || 0),
      },
      attendance: {
        total: Number(attendance?.total || 0),
        presentCount: Number(attendance?.presentCount || 0),
        presentPercent: attendance?.total ? Math.round((Number(attendance.presentCount || 0) / Number(attendance.total || 1)) * 100) : 0,
        lateMinutes: Number(attendance?.lateMinutes || 0),
        overtimeMinutes: Number(attendance?.overtimeMinutes || 0),
      },
      leaves: {
        pending: Number(leaves?.pending || 0),
        approved: Number(leaves?.approved || 0),
        rejected: Number(leaves?.rejected || 0),
      },
      payroll: {
        netTotal: Number(payroll?.netTotal || 0),
        grossTotal: Number(payroll?.grossTotal || 0),
        avgNet: Number(payroll?.avgNet || 0),
      },
      tasks: {
        openCount: Number(tasks?.openCount || 0),
        submittedCount: Number(tasks?.submittedCount || 0),
        completedCount: Number(tasks?.completedCount || 0),
        overdueCount: Number(tasks?.overdueCount || 0),
        avgQualityRating: Number(tasks?.avgQualityRating || 0),
      },
      performance: {
        total: Number(performance?.total || 0),
        avgProgress: Number(performance?.avgProgress || 0),
      },
      documents: {
        requiredTypes: requiredDocs.length,
        requiredTotal,
        uploadedTotal,
        compliancePercent,
      },
      announcements: {
        total: Number(announcements?.total || 0),
      },
    };

    return res.status(200).json({
      data: {
        summary,
        attendanceTrend,
        leaveStatus,
        payrollTrend,
        taskWorkload,
        range: { fromDate, toDate },
      },
    });
  } catch (error) {
    return next(error);
  }
});

router.get('/companies/:companyId/hr-intelligence/report', async (req, res, next) => {
  try {
    await ensureEmployeeDocumentsTable();
    await ensureAttendanceMetricsColumns();
    await ensureTaskSchema();
    const { companyId } = req.params;
    if (!canAccessCompany(req, companyId)) return res.status(403).json({ message: 'Forbidden for this company.' });
    if (isDepartmentScopedManager(req) && !ensureManagerDepartmentScope(req, res)) return;

    const { fromDate, toDate } = resolveReportDateRange(req);
    const scopedDepartmentId = isDepartmentScopedManager(req)
      ? req.user.departmentId
      : (req.query.departmentId || null);
    const include = parseIncludeModules(req.query.include);
    const modules = include.length
      ? include
      : ['attendance', 'leaves', 'payroll', 'tasks', 'performance', 'documents', 'announcements'];
    const format = String(req.query.format || '').toLowerCase();

    const rows = [];

    if (modules.includes('attendance')) {
      const params = [companyId, fromDate, toDate];
      let filter = 'a.company_id=? AND a.attendance_date BETWEEN ? AND ?';
      if (scopedDepartmentId) {
        filter += ' AND u.department_id=?';
        params.push(scopedDepartmentId);
      }
      const data = await db.query(
        `SELECT a.attendance_date AS date,
                u.full_name AS employee,
                u.department AS department,
                a.status,
                COALESCE(TIME_FORMAT(a.check_in,'%H:%i'), '--') AS checkIn,
                COALESCE(TIME_FORMAT(a.check_out,'%H:%i'), '--') AS checkOut,
                COALESCE(a.late_arrival_minutes,0) AS lateMinutes,
                COALESCE(a.overtime_minutes,0) AS overtimeMinutes
         FROM attendance a
         INNER JOIN users u ON u.id=a.user_id
         WHERE ${filter}
         ORDER BY a.attendance_date DESC, u.full_name ASC
         LIMIT 200`,
        params
      );
      data.forEach((row) => rows.push({ module: 'Attendance', ...row }));
    }

    if (modules.includes('leaves')) {
      const params = [companyId, fromDate, toDate];
      let filter = 'l.company_id=? AND DATE(l.created_at) BETWEEN ? AND ?';
      if (scopedDepartmentId) {
        filter += ' AND u.department_id=?';
        params.push(scopedDepartmentId);
      }
      const data = await db.query(
        `SELECT u.full_name AS employee,
                l.leave_type AS leaveType,
                l.status,
                l.start_date AS startDate,
                l.end_date AS endDate,
                l.reason,
                l.created_at AS createdAt
         FROM leaves l
         INNER JOIN users u ON u.id=l.user_id
         WHERE ${filter}
         ORDER BY l.created_at DESC
         LIMIT 200`,
        params
      );
      data.forEach((row) => rows.push({ module: 'Leave', ...row }));
    }

    if (modules.includes('payroll')) {
      const params = [companyId, fromDate, toDate];
      let filter = 'p.company_id=? AND p.salary_month BETWEEN ? AND ?';
      if (scopedDepartmentId) {
        filter += ' AND u.department_id=?';
        params.push(scopedDepartmentId);
      }
      const data = await db.query(
        `SELECT u.full_name AS employee,
                p.salary_month AS salaryMonth,
                p.month_label AS monthLabel,
                p.gross_amount AS gross,
                p.net_amount AS net
         FROM payroll_history p
         INNER JOIN users u ON u.id=p.user_id
         WHERE ${filter}
         ORDER BY p.salary_month DESC
         LIMIT 200`,
        params
      );
      data.forEach((row) => rows.push({ module: 'Payroll', ...row }));
    }

    if (modules.includes('tasks')) {
      const params = [companyId, fromDate, toDate];
      let filter = 't.company_id=? AND DATE(t.created_at) BETWEEN ? AND ?';
      if (scopedDepartmentId) {
        filter += ' AND t.department_id=?';
        params.push(scopedDepartmentId);
      }
      const data = await db.query(
        `SELECT t.title,
                t.status,
                t.priority,
                t.due_at AS dueAt,
                au.full_name AS assignee,
                cu.full_name AS creator
         FROM tasks t
         INNER JOIN users au ON au.id=t.assignee_user_id
         INNER JOIN users cu ON cu.id=t.creator_user_id
         WHERE ${filter}
         ORDER BY t.created_at DESC
         LIMIT 200`,
        params
      );
      data.forEach((row) => rows.push({ module: 'Task', ...row }));
    }

    if (modules.includes('performance')) {
      const params = [companyId, fromDate, toDate];
      let filter = 'p.company_id=? AND DATE(p.created_at) BETWEEN ? AND ?';
      if (scopedDepartmentId) {
        filter += ' AND u.department_id=?';
        params.push(scopedDepartmentId);
      }
      const data = await db.query(
        `SELECT u.full_name AS employee,
                p.title,
                p.progress_percent AS progress,
                p.created_at AS createdAt
         FROM performance_cycles p
         INNER JOIN users u ON u.id=p.user_id
         WHERE ${filter}
         ORDER BY p.created_at DESC
         LIMIT 200`,
        params
      );
      data.forEach((row) => rows.push({ module: 'Performance', ...row }));
    }

    if (modules.includes('documents')) {
      const params = [companyId, fromDate, toDate];
      let filter = 'd.company_id=? AND DATE(d.uploaded_at) BETWEEN ? AND ?';
      if (scopedDepartmentId) {
        filter += ' AND u.department_id=?';
        params.push(scopedDepartmentId);
      }
      const data = await db.query(
        `SELECT u.full_name AS employee,
                d.document_type AS documentType,
                d.file_name AS fileName,
                d.uploaded_at AS uploadedAt
         FROM employee_documents d
         INNER JOIN users u ON u.id=d.user_id
         WHERE ${filter}
         ORDER BY d.uploaded_at DESC
         LIMIT 200`,
        params
      );
      data.forEach((row) => rows.push({ module: 'Document', ...row }));
    }

    if (modules.includes('announcements')) {
      const data = await db.query(
        `SELECT title, created_at AS createdAt
         FROM announcements
         WHERE company_id=? AND DATE(created_at) BETWEEN ? AND ?
         ORDER BY created_at DESC
         LIMIT 200`,
        [companyId, fromDate, toDate]
      );
      data.forEach((row) => rows.push({ module: 'Announcement', ...row }));
    }

    const meta = {
      fromDate,
      toDate,
      departmentId: scopedDepartmentId || null,
      include: modules,
      total: rows.length,
    };

    if (format === 'pdf') {
      const lines = [
        'PulseHR HR Intelligence Report',
        `Generated: ${new Date().toISOString()}`,
        `Range: ${fromDate} to ${toDate}`,
        '',
        'Module | Details',
      ];
      rows.forEach((row) => {
        lines.push(`${row.module} | ${JSON.stringify(row)}`);
      });
      res.setHeader('Content-Type', 'application/pdf');
      res.setHeader('Content-Disposition', 'attachment; filename="hr-intelligence-report.pdf"');
      return res.status(200).send(Buffer.from(lines.join('\n'), 'utf8'));
    }

    if (format === 'csv') {
      const csvLines = ['Module,Payload'];
      rows.forEach((row) => {
        const payload = JSON.stringify(row).replace(/"/g, '""');
        csvLines.push(`"${row.module}","${payload}"`);
      });
      res.setHeader('Content-Type', 'text/csv; charset=utf-8');
      res.setHeader('Content-Disposition', 'attachment; filename="hr-intelligence-report.csv"');
      return res.status(200).send(csvLines.join('\n'));
    }

    return res.status(200).json({ data: rows, meta });
  } catch (error) {
    return next(error);
  }
});

router.post('/companies/:companyId/ai-analyser/query', requireRoles('super_admin', 'hr_manager'), async (req, res, next) => {
  try {
    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey && (process.env.AI_PROVIDER || 'gemini').toLowerCase() === 'gemini') {
      return res.status(500).json({ message: 'GEMINI_API_KEY is not configured.' });
    }
    const { companyId } = req.params;
    if (!canAccessCompany(req, companyId)) return res.status(403).json({ message: 'Forbidden for this company.' });
    const question = String(req.body?.question || '').trim();
    if (!question) return res.status(400).json({ message: 'Question is required.' });
    const context = req.body?.context || {};
    const fromDate = normalizeDateInput(context.fromDate);
    const toDate = normalizeDateInput(context.toDate);
    const departmentId = context.departmentId || null;

    const schemaSummary = `
Tables:
- users(id, company_id, department_id, department, full_name, email, role, designation, phone, is_active, created_at)
- attendance(id, company_id, user_id, attendance_date, check_in, check_out, status, late_arrival_minutes, overtime_minutes)
- leaves(id, company_id, user_id, leave_type, start_date, end_date, status, created_at)
- payroll_history(id, company_id, user_id, salary_month, month_label, gross_amount, net_amount, deduction_amount, created_at)
- tasks(id, company_id, department_id, creator_user_id, assignee_user_id, status, priority, due_at, progress_percent, quality_rating, created_at)
- performance_cycles(id, company_id, user_id, title, progress_percent, created_at)
- employee_documents(id, company_id, user_id, document_type, file_name, uploaded_at)
- announcements(id, company_id, title, created_at)
- departments(id, company_id, name, manager_user_id)
Rules:
- Only SELECT queries.
- Always include company_id filter.
- Limit results to max 200 rows.
`;

    const sqlPrompt = `
You are an expert MySQL analyst. Convert the question into ONE SQL SELECT query.
You MUST return JSON: {"sql": "SELECT ..."} with no extra keys.
Question: ${question}
Context: fromDate=${fromDate || 'none'}, toDate=${toDate || 'none'}, departmentId=${departmentId || 'none'}
${schemaSummary}
Examples:
Q: total staff and staff data
{"sql":"SELECT u.full_name AS name, u.email, u.department, u.designation, u.is_active AS active, COUNT(*) OVER() AS totalStaff FROM users u ORDER BY u.created_at DESC"}
Q: how many late arrivals last month
{"sql":"SELECT COUNT(*) AS lateArrivals, SUM(a.late_arrival_minutes) AS totalLateMinutes FROM attendance a WHERE a.late_arrival_minutes > 0 AND a.attendance_date >= DATE_SUB(CURDATE(), INTERVAL 1 MONTH)"}
Return only the JSON object.`;

    const sqlResponse = await callLLM({ apiKey, prompt: sqlPrompt });
    let sql = extractSqlFromResponse(sqlResponse);
    sql = normalizeCompanyToken(normalizeSql(sql));
    let validationError = sql ? validateReadOnlySql(sql) : 'Unable to generate SQL.';
    if (validationError) {
      const retryPrompt = `
Return ONLY JSON: {"sql":"SELECT ..."}.
Question: ${question}
${schemaSummary}`;
      const retryResponse = await callLLM({ apiKey, prompt: retryPrompt });
      sql = extractSqlFromResponse(retryResponse);
      sql = normalizeCompanyToken(normalizeSql(sql));
      validationError = sql ? validateReadOnlySql(sql) : 'Unable to generate SQL.';
    }
    if (validationError) {
      return res.status(200).json({
        answer: "I couldn’t confidently build a safe query. Please rephrase or be more specific (e.g., 'show attendance for March 2026').",
        sql: '',
        rowsPreview: [],
        citations: [],
      });
    }

    const allowedTables = new Set([
      'users',
      'attendance',
      'leaves',
      'payroll_history',
      'tasks',
      'performance_cycles',
      'employee_documents',
      'announcements',
      'departments',
      'companies',
    ]);
    const tables = extractTables(sql);
    if (!tables.length || tables.some((t) => !allowedTables.has(t))) {
      return res.status(400).json({ message: 'Query references unsupported tables.' });
    }

    let params = [];
    let filtered = enforceCompanyFilter(sql, params, companyId);
    sql = filtered.sql;
    params = filtered.params;
    filtered = appendDateFilter(sql, params, fromDate, toDate);
    sql = filtered.sql;
    params = filtered.params;
    filtered = appendDepartmentFilter(sql, params, departmentId);
    sql = filtered.sql;
    params = filtered.params;
    sql = enforceLimit(sql, 200);

    const rows = await db.query(sql, params);
    const rowsPreview = rows.slice(0, 20);

    if (isCredentialQuestion(question)) {
      const answerText = rowsPreview.length
        ? `Passwords are stored securely and cannot be viewed. I can show account details for the user(s) found. If you need access, reset the password from Staffs or Departments.\n\nFound ${rowsPreview.length} matching account(s) in scope.`
        : `Passwords are stored securely and cannot be viewed. I did not find matching users in scope. You can reset credentials from Staffs or Departments.`;
      return res.status(200).json({
        answer: answerText,
        sql,
        rowsPreview,
        citations: tables.map((t) => ({ table: t })),
      });
    }

    const answerPrompt = `
You are a helpful HR analytics assistant. Answer in a natural, conversational chat tone.
Use ONLY the provided data. Do not invent facts.
Question: ${question}
SQL: ${sql}
Rows: ${JSON.stringify(rowsPreview)}
If the data is empty or insufficient, say so clearly.
Provide a short answer first, then a brief summary of the key numbers.`;

    const answerText = await callLLM({ apiKey, prompt: answerPrompt });
    return res.status(200).json({
      answer: answerText,
      sql,
      rowsPreview,
      citations: tables.map((t) => ({ table: t })),
    });
  } catch (error) {
    return next(error);
  }
});

router.get('/companies/:companyId/activities', async (req, res, next) => {
  try {
    const { companyId } = req.params;
    if (!canAccessCompany(req, companyId)) return res.status(403).json({ message: 'Forbidden for this company.' });
    if (isDepartmentScopedManager(req)) {
      return res.status(403).json({ message: 'Managers cannot access company-wide activity logs.' });
    }
    const rows = await db.query(`SELECT a.id,a.action,a.entity_type AS entityType,a.entity_id AS entityId,a.details,a.created_at AS createdAt,u.full_name AS actorName FROM activity_logs a LEFT JOIN users u ON u.id=a.actor_user_id WHERE a.company_id=? ORDER BY a.created_at DESC LIMIT 100`, [companyId]);
    return res.status(200).json({ data: rows });
  } catch (error) { return next(error); }
});

function buildAttendanceFilter(req) {
  const { period = 'today', name = '', department = '', fromDate, toDate } = req.query;
  const filters = ['a.company_id = ?'];
  const params = [req.params.companyId];
  appendManagerDepartmentFilter(req, filters, params, 'u');

  if (name) {
    filters.push('u.full_name LIKE ?');
    params.push(`%${name}%`);
  }
  if (department) {
    filters.push('u.department = ?');
    params.push(department);
  }
  if (period === 'today') {
    filters.push('a.attendance_date = CURDATE()');
  }
  if (period === 'monthly') {
    filters.push('YEAR(a.attendance_date)=YEAR(CURDATE()) AND MONTH(a.attendance_date)=MONTH(CURDATE())');
  }
  if (period === 'yearly') {
    filters.push('YEAR(a.attendance_date)=YEAR(CURDATE())');
  }
  if (period === 'custom') {
    if (fromDate && toDate) {
      filters.push('a.attendance_date BETWEEN ? AND ?');
      params.push(fromDate, toDate);
    } else if (fromDate) {
      filters.push('a.attendance_date >= ?');
      params.push(fromDate);
    } else if (toDate) {
      filters.push('a.attendance_date <= ?');
      params.push(toDate);
    }
  }

  return { filters, params };
}

function attendanceStatusChip(status) {
  const value = (status || '').toLowerCase();
  if (value.includes('out')) return 'Checked Out';
  if (value.includes('present')) return 'Present';
  if (value.includes('leave')) return 'Leave';
  if (value.includes('absent')) return 'Absent';
  return status || 'Unknown';
}

function buildLeaveFilter(req) {
  const {
    name = '',
    department = '',
    type = '',
    status = '',
    fromDate = '',
    toDate = '',
  } = req.query;

  const filters = ['l.company_id = ?'];
  const params = [req.params.companyId];
  appendManagerDepartmentFilter(req, filters, params, 'u');

  if (name) {
    filters.push('u.full_name LIKE ?');
    params.push(`%${name}%`);
  }
  if (department) {
    filters.push('COALESCE(u.department, \'\') LIKE ?');
    params.push(`%${department}%`);
  }
  if (type) {
    filters.push('l.leave_type LIKE ?');
    params.push(`%${type}%`);
  }
  if (status) {
    filters.push('LOWER(l.status) LIKE ?');
    params.push(`%${String(status).toLowerCase()}%`);
  }
  if (fromDate && toDate) {
    filters.push('DATE(l.start_date) >= ? AND DATE(l.end_date) <= ?');
    params.push(fromDate, toDate);
  } else if (fromDate) {
    filters.push('DATE(l.start_date) >= ?');
    params.push(fromDate);
  } else if (toDate) {
    filters.push('DATE(l.end_date) <= ?');
    params.push(toDate);
  }

  return { filters, params };
}

router.get('/companies/:companyId/attendance/export', async (req, res, next) => {
  try {
    await ensureUserScheduleColumns();
    await ensureAttendanceMetricsColumns();
    const { companyId } = req.params;
    if (!canAccessCompany(req, companyId)) {
      return res.status(403).json({ message: 'Forbidden for this company.' });
    }
    if (isDepartmentScopedManager(req) && !ensureManagerDepartmentScope(req, res)) return;

    const format = (req.query.format || 'csv').toString().toLowerCase();
    const { filters, params } = buildAttendanceFilter(req);
      const rows = await db.query(
        `SELECT DATE_FORMAT(a.attendance_date,'%Y-%m-%d') AS date,
                u.full_name AS employee,
                COALESCE(u.department, '-') AS department,
                COALESCE(u.shift_name, '-') AS shiftName,
                CASE
                  WHEN u.shift_start_time IS NOT NULL AND u.shift_end_time IS NOT NULL
                    THEN CONCAT(TIME_FORMAT(u.shift_start_time, '%H:%i'), ' - ', TIME_FORMAT(u.shift_end_time, '%H:%i'))
                  ELSE 'Timing not set'
                END AS shiftTiming,
                COALESCE(TIME_FORMAT(a.check_in,'%h:%i %p'),'--') AS checkIn,
                COALESCE(TIME_FORMAT(a.check_out,'%h:%i %p'),'--') AS checkOut,
                COALESCE(a.late_arrival_minutes, 0) AS lateArrivalMinutes,
                COALESCE(a.overtime_minutes, 0) AS overtimeMinutes,
                a.status
         FROM attendance a
         INNER JOIN users u ON u.id=a.user_id
       WHERE ${filters.join(' AND ')}
       ORDER BY a.attendance_date DESC, u.full_name ASC`,
      params
    );

    if (format === 'pdf') {
        const lines = [
          'PulseHR Attendance Report',
          `Generated: ${new Date().toISOString()}`,
          '',
          'Date | Employee | Department | Shift | Timing | Check In | Check Out | Late (min) | Overtime (min) | Status',
        ];
        for (const row of rows) {
          lines.push(
            `${row.date} | ${row.employee} | ${row.department || '-'} | ${row.shiftName} | ${row.shiftTiming} | ${row.checkIn} | ${row.checkOut} | ${row.lateArrivalMinutes} | ${row.overtimeMinutes} | ${attendanceStatusChip(row.status)}`
          );
        }
      res.setHeader('Content-Type', 'application/pdf');
      res.setHeader('Content-Disposition', 'attachment; filename="attendance-report.pdf"');
      return res.status(200).send(Buffer.from(lines.join('\n'), 'utf8'));
    }

      const csvLines = ['Date,Employee,Department,Shift,Shift Timing,Check In,Check Out,Late Arrival Minutes,Overtime Minutes,Status'];
      for (const row of rows) {
        const cols = [
          row.date,
          row.employee,
          row.department || '-',
          row.shiftName,
          row.shiftTiming,
          row.checkIn,
          row.checkOut,
          row.lateArrivalMinutes,
          row.overtimeMinutes,
          attendanceStatusChip(row.status),
        ].map((v) => `"${String(v).replace(/"/g, '""')}"`);
        csvLines.push(cols.join(','));
    }
    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', 'attachment; filename="attendance-report.csv"');
    return res.status(200).send(csvLines.join('\n'));
  } catch (error) {
    return next(error);
  }
});

router.get('/companies/:companyId/attendance', async (req, res, next) => {
  try {
    await ensureUserScheduleColumns();
    await ensureAttendanceMetricsColumns();
    const { companyId } = req.params;
    if (!canAccessCompany(req, companyId)) return res.status(403).json({ message: 'Forbidden for this company.' });
    if (isDepartmentScopedManager(req) && !ensureManagerDepartmentScope(req, res)) return;
    const { filters, params } = buildAttendanceFilter(req);

    const sortMap = {
      date: 'a.attendance_date',
      employee: 'u.full_name',
      department: 'u.department',
      checkIn: 'a.check_in',
      checkOut: 'a.check_out',
      status: 'a.status',
    };
    const sortByRaw = (req.query.sortBy || 'date').toString();
    const sortDirRaw = (req.query.sortDir || 'desc').toString().toLowerCase();
    const sortBy = sortMap[sortByRaw] ? sortByRaw : 'date';
    const sortDir = sortDirRaw === 'asc' ? 'ASC' : 'DESC';

    const page = Math.max(1, Number(req.query.page || 1) || 1);
    const pageSize = Math.min(200, Math.max(1, Number(req.query.pageSize || 50) || 50));
    const offset = (page - 1) * pageSize;

    const countRows = await db.query(
      `SELECT COUNT(*) AS total
       FROM attendance a
       INNER JOIN users u ON u.id=a.user_id
       WHERE ${filters.join(' AND ')}`,
      params
    );
    const total = Number(countRows[0]?.total || 0);
    const totalPages = Math.max(1, Math.ceil(total / pageSize));
    const statusRows = await db.query(
      `SELECT LOWER(COALESCE(a.status, 'unknown')) AS statusKey, COUNT(*) AS total
       FROM attendance a
       INNER JOIN users u ON u.id=a.user_id
       WHERE ${filters.join(' AND ')}
       GROUP BY LOWER(COALESCE(a.status, 'unknown'))`,
      params
    );
      const statusStats = {
        present: 0,
        checkedOut: 0,
        absent: 0,
        leave: 0,
        other: 0,
        late: 0,
        overtime: 0,
      };
    for (const row of statusRows) {
      const key = String(row.statusKey || '').toLowerCase();
      const value = Number(row.total || 0);
      if (key.includes('checked out') || key.includes('out')) {
        statusStats.checkedOut += value;
      } else if (key.includes('present')) {
        statusStats.present += value;
      } else if (key.includes('absent')) {
        statusStats.absent += value;
      } else if (key.includes('leave')) {
        statusStats.leave += value;
        } else {
          statusStats.other += value;
        }
      }
      const metricRows = await db.query(
        `SELECT
            SUM(CASE WHEN COALESCE(a.late_arrival_minutes, 0) > 0 THEN 1 ELSE 0 END) AS lateCount,
            SUM(CASE WHEN COALESCE(a.overtime_minutes, 0) > 0 THEN 1 ELSE 0 END) AS overtimeCount,
            COALESCE(SUM(a.late_arrival_minutes), 0) AS totalLateMinutes,
            COALESCE(SUM(a.overtime_minutes), 0) AS totalOvertimeMinutes
         FROM attendance a
         INNER JOIN users u ON u.id=a.user_id
         WHERE ${filters.join(' AND ')}`,
        params
      );
      const metric = metricRows[0] || {};
      statusStats.late = Number(metric.lateCount || 0);
      statusStats.overtime = Number(metric.overtimeCount || 0);
      statusStats.totalLateMinutes = Number(metric.totalLateMinutes || 0);
      statusStats.totalOvertimeMinutes = Number(metric.totalOvertimeMinutes || 0);

      const rows = await db.query(
        `SELECT a.id,
                DATE_FORMAT(a.attendance_date,'%Y-%m-%d') AS date,
                u.employee_code AS employeeCode,
                u.full_name AS employee,
                u.department,
                u.designation,
                u.email,
                u.phone,
                COALESCE(u.shift_name, '-') AS shiftName,
                TIME_FORMAT(u.shift_start_time, '%H:%i') AS shiftStartTime,
                TIME_FORMAT(u.shift_end_time, '%H:%i') AS shiftEndTime,
                COALESCE(TIME_FORMAT(a.check_in,'%h:%i %p'),'--') AS checkIn,
                COALESCE(TIME_FORMAT(a.check_out,'%h:%i %p'),'--') AS checkOut,
                COALESCE(a.late_arrival_minutes, 0) AS lateArrivalMinutes,
                COALESCE(a.overtime_minutes, 0) AS overtimeMinutes,
                a.status
         FROM attendance a
       INNER JOIN users u ON u.id=a.user_id
       WHERE ${filters.join(' AND ')}
       ORDER BY ${sortMap[sortBy]} ${sortDir}, u.full_name ASC
       LIMIT ? OFFSET ?`,
      [...params, pageSize, offset]
    );

    return res.status(200).json({
      data: rows,
      meta: {
        page,
        pageSize,
        total,
        totalPages,
        sortBy,
        sortDir: sortDir.toLowerCase(),
        stats: statusStats,
      },
    });
  } catch (error) { return next(error); }
});

router.get('/companies/:companyId/departments', async (req, res, next) => {
  try {
    const { companyId } = req.params;
    if (!canAccessCompany(req, companyId)) return res.status(403).json({ message: 'Forbidden for this company.' });
    if (isDepartmentScopedManager(req) && !ensureManagerDepartmentScope(req, res)) return;
    const params = [companyId];
    let sql = `SELECT d.id,d.name,d.manager_user_id AS managerUserId,u.full_name AS managerName
      FROM departments d
      LEFT JOIN users u ON u.id=d.manager_user_id
      WHERE d.company_id=?`;
    if (isDepartmentScopedManager(req)) {
      sql += ` AND d.id=?`;
      params.push(req.user.departmentId);
    }
    sql += ` ORDER BY d.created_at DESC`;
    const rows = await db.query(sql, params);
    return res.status(200).json({ data: rows });
  } catch (error) { return next(error); }
});

router.post('/companies/:companyId/departments', async (req, res, next) => {
  try {
    const { companyId } = req.params;
    if (!canAccessCompany(req, companyId)) return res.status(403).json({ message: 'Forbidden for this company.' });
    if (isDepartmentScopedManager(req)) return res.status(403).json({ message: 'Managers cannot create departments.' });
    const { name, managerUserId } = req.body || {};
    if (!name) return res.status(400).json({ message: 'Department name is required.' });
    const id = uuidv4();
    await db.query(`INSERT INTO departments (id, company_id, name, manager_user_id) VALUES (?, ?, ?, ?)`, [id, companyId, name, managerUserId || null]);
    await logActivity({ companyId, actorUserId: req.user.id, action: 'DEPARTMENT_CREATED', entityType: 'department', entityId: id, details: { name } });
    return res.status(201).json({ message: 'Department created.', data: { id } });
  } catch (error) {
    if (String(error.message || '').includes('Duplicate')) return res.status(409).json({ message: 'Department already exists.' });
    return next(error);
  }
});

router.put('/companies/:companyId/departments/:departmentId', async (req, res, next) => {
  try {
    const { companyId, departmentId } = req.params;
    if (!canAccessCompany(req, companyId)) return res.status(403).json({ message: 'Forbidden for this company.' });
    if (isDepartmentScopedManager(req)) {
      if (!ensureManagerDepartmentScope(req, res)) return;
      if (departmentId !== req.user.departmentId) return res.status(403).json({ message: 'Managers can update only their own department.' });
    }
    const { name, managerUserId } = req.body || {};
    await db.query(`UPDATE departments SET name=COALESCE(?,name), manager_user_id=COALESCE(?,manager_user_id) WHERE id=? AND company_id=?`, [name || null, managerUserId || null, departmentId, companyId]);
    await logActivity({ companyId, actorUserId: req.user.id, action: 'DEPARTMENT_UPDATED', entityType: 'department', entityId: departmentId });
    return res.status(200).json({ message: 'Department updated.' });
  } catch (error) { return next(error); }
});

router.delete('/companies/:companyId/departments/:departmentId', async (req, res, next) => {
  try {
    const { companyId, departmentId } = req.params;
    if (!canAccessCompany(req, companyId)) return res.status(403).json({ message: 'Forbidden for this company.' });
    if (isDepartmentScopedManager(req)) return res.status(403).json({ message: 'Managers cannot delete departments.' });
    await db.query(`UPDATE users SET department_id=NULL WHERE department_id=? AND company_id=?`, [departmentId, companyId]);
    await db.query(`DELETE FROM departments WHERE id=? AND company_id=?`, [departmentId, companyId]);
    await logActivity({ companyId, actorUserId: req.user.id, action: 'DEPARTMENT_DELETED', entityType: 'department', entityId: departmentId });
    return res.status(200).json({ message: 'Department deleted.' });
  } catch (error) { return next(error); }
});

router.get('/companies/:companyId/sops', async (req, res, next) => {
  try {
    const { companyId } = req.params;
    if (!canAccessCompany(req, companyId)) return res.status(403).json({ message: 'Forbidden for this company.' });
    if (isDepartmentScopedManager(req)) return res.status(403).json({ message: 'Managers cannot access SOP management.' });
    const rows = await db.query(`SELECT s.id,s.title,s.objective,s.scope,s.status,s.version,s.owner_department_id AS ownerDepartmentId,d.name AS ownerDepartmentName,s.owner_manager_id AS ownerManagerId,u.full_name AS ownerManagerName,s.created_at AS createdAt,s.updated_at AS updatedAt FROM sops s LEFT JOIN departments d ON d.id=s.owner_department_id LEFT JOIN users u ON u.id=s.owner_manager_id WHERE s.company_id=? ORDER BY s.updated_at DESC`, [companyId]);
    return res.status(200).json({ data: rows });
  } catch (error) { return next(error); }
});

router.post('/companies/:companyId/sops', async (req, res, next) => {
  try {
    const { companyId } = req.params;
    if (!canAccessCompany(req, companyId)) return res.status(403).json({ message: 'Forbidden for this company.' });
    if (isDepartmentScopedManager(req)) return res.status(403).json({ message: 'Managers cannot access SOP management.' });
    const { title, objective, scope, status, version, ownerDepartmentId, ownerManagerId } = req.body || {};
    if (!title || !objective || !scope) return res.status(400).json({ message: 'title, objective and scope are required.' });
    const id = uuidv4();
    await db.query(`INSERT INTO sops (id, company_id, title, objective, scope, owner_department_id, owner_manager_id, status, version, created_by) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`, [id, companyId, title, objective, scope, ownerDepartmentId || null, ownerManagerId || null, status || 'Draft', version || '1.0', req.user.id]);
    await logActivity({ companyId, actorUserId: req.user.id, action: 'SOP_CREATED', entityType: 'sop', entityId: id });
    return res.status(201).json({ message: 'SOP created.', data: { id } });
  } catch (error) { return next(error); }
});

router.put('/companies/:companyId/sops/:sopId', async (req, res, next) => {
  try {
    const { companyId, sopId } = req.params;
    if (!canAccessCompany(req, companyId)) return res.status(403).json({ message: 'Forbidden for this company.' });
    if (isDepartmentScopedManager(req)) return res.status(403).json({ message: 'Managers cannot access SOP management.' });
    const { title, objective, scope, status, version, ownerDepartmentId, ownerManagerId } = req.body || {};
    await db.query(`UPDATE sops SET title=COALESCE(?,title), objective=COALESCE(?,objective), scope=COALESCE(?,scope), status=COALESCE(?,status), version=COALESCE(?,version), owner_department_id=COALESCE(?,owner_department_id), owner_manager_id=COALESCE(?,owner_manager_id) WHERE id=? AND company_id=?`, [title || null, objective || null, scope || null, status || null, version || null, ownerDepartmentId || null, ownerManagerId || null, sopId, companyId]);
    await logActivity({ companyId, actorUserId: req.user.id, action: 'SOP_UPDATED', entityType: 'sop', entityId: sopId });
    return res.status(200).json({ message: 'SOP updated.' });
  } catch (error) { return next(error); }
});

router.delete('/companies/:companyId/sops/:sopId', async (req, res, next) => {
  try {
    const { companyId, sopId } = req.params;
    if (!canAccessCompany(req, companyId)) return res.status(403).json({ message: 'Forbidden for this company.' });
    if (isDepartmentScopedManager(req)) return res.status(403).json({ message: 'Managers cannot access SOP management.' });
    await db.query(`DELETE FROM sops WHERE id=? AND company_id=?`, [sopId, companyId]);
    await logActivity({ companyId, actorUserId: req.user.id, action: 'SOP_DELETED', entityType: 'sop', entityId: sopId });
    return res.status(200).json({ message: 'SOP deleted.' });
  } catch (error) { return next(error); }
});

router.get('/companies/:companyId/users', async (req, res, next) => {
  try {
    await ensureUserAvatarColumn();
    await ensureUserScheduleColumns();
    const { companyId } = req.params;
    if (!canAccessCompany(req, companyId)) return res.status(403).json({ message: 'Forbidden for this company.' });
    if (isDepartmentScopedManager(req) && !ensureManagerDepartmentScope(req, res)) return;
    const params = [companyId];
    let sql = `SELECT u.id,u.employee_code AS employeeCode,u.full_name AS fullName,u.email,u.role,u.department,u.department_id AS departmentId,u.designation,u.phone,u.manager_user_id AS managerUserId,m.full_name AS managerName,u.avatar_image AS avatarImage,u.shift_name AS shiftName,TIME_FORMAT(u.shift_start_time, '%H:%i') AS shiftStartTime,TIME_FORMAT(u.shift_end_time, '%H:%i') AS shiftEndTime,u.is_active AS isActive FROM users u LEFT JOIN users m ON m.id=u.manager_user_id WHERE u.company_id=?`;
    if (isDepartmentScopedManager(req)) {
      sql += ` AND u.department_id=?`;
      params.push(req.user.departmentId);
    }
    sql += ` ORDER BY u.created_at DESC`;
    const rows = await db.query(sql, params);
    return res.status(200).json({ data: rows });
  } catch (error) { return next(error); }
});

router.get('/companies/:companyId/staffs', async (req, res, next) => {
  try {
    await ensureUserAvatarColumn();
    await ensurePayrollColumns();
    await ensureEmployeeDocumentsTable();
    await ensureUserScheduleColumns();
    const { companyId } = req.params;
    if (!canAccessCompany(req, companyId)) {
      return res.status(403).json({ message: 'Forbidden for this company.' });
    }
    if (isDepartmentScopedManager(req) && !ensureManagerDepartmentScope(req, res)) return;

    const userParams = [companyId];
    let userSql = 
      `SELECT u.id,
              u.employee_code AS employeeCode,
              u.full_name AS fullName,
              u.email,
              u.role,
              u.department,
              u.department_id AS departmentId,
                u.designation,
                u.phone,
                u.manager_user_id AS managerUserId,
                m.full_name AS managerName,
                u.avatar_image AS avatarImage,
                u.shift_name AS shiftName,
                TIME_FORMAT(u.shift_start_time, '%H:%i') AS shiftStartTime,
                TIME_FORMAT(u.shift_end_time, '%H:%i') AS shiftEndTime,
              u.is_active AS isActive,
              u.created_at AS createdAt,
              u.created_at AS updatedAt
       FROM users u
       LEFT JOIN users m ON m.id=u.manager_user_id
       WHERE u.company_id=?`;
    if (isDepartmentScopedManager(req)) {
      userSql += ` AND u.department_id=?`;
      userParams.push(req.user.departmentId);
    }
    userSql += ` ORDER BY u.created_at DESC`;
    const users = await db.query(userSql, userParams);

    const documents = await db.query(
      `SELECT id,
              user_id AS userId,
              document_type AS documentType,
              file_name AS fileName,
              file_data AS fileData,
              uploaded_at AS uploadedAt
       FROM employee_documents
       WHERE company_id=?
       ORDER BY uploaded_at DESC`,
      [companyId]
    );

    const payroll = await db.query(
      `SELECT p.id,
              p.user_id AS userId,
              p.salary_month AS salaryMonth,
              p.month_label AS monthLabel,
              p.net_amount AS netAmount,
              p.gross_amount AS grossAmount,
              p.deduction_amount AS deductionAmount,
              p.payment_type AS paymentType,
              p.payment_proof AS paymentProofImage,
              p.created_at AS createdAt
       FROM payroll_history p
       WHERE p.company_id=?
       ORDER BY p.salary_month DESC, p.created_at DESC`,
      [companyId]
    );

    const docsByUser = new Map();
    for (const item of documents) {
      if (!docsByUser.has(item.userId)) docsByUser.set(item.userId, []);
      docsByUser.get(item.userId).push(item);
    }

    const payrollByUser = new Map();
    for (const item of payroll) {
      if (!payrollByUser.has(item.userId)) payrollByUser.set(item.userId, []);
      payrollByUser.get(item.userId).push(item);
    }

    const data = users.map((user) => {
      const userDocs = docsByUser.get(user.id) || [];
      const userPayroll = payrollByUser.get(user.id) || [];
      const payrollTotalNet = userPayroll.reduce(
        (sum, row) => sum + Number(row.netAmount || 0),
        0
      );
      return {
        ...user,
        documents: userDocs.slice(0, 20),
        documentsCount: userDocs.length,
        payroll: {
          totalRecords: userPayroll.length,
          totalNetAmount: payrollTotalNet,
          latest: userPayroll.slice(0, 6),
        },
      };
    });

    return res.status(200).json({ data });
  } catch (error) {
    return next(error);
  }
});

router.post('/companies/:companyId/users', async (req, res, next) => {
  try {
    await ensureUserScheduleColumns();
    const { companyId } = req.params;
    if (!canAccessCompany(req, companyId)) return res.status(403).json({ message: 'Forbidden for this company.' });
    const { fullName, email, password, role, departmentId, designation, phone, managerUserId, shiftName, shiftStartTime, shiftEndTime } = req.body || {};
    if (!fullName || !email || !password || !role) return res.status(400).json({ message: 'fullName, email, password and role are required.' });
    if (isDepartmentScopedManager(req)) {
      if (!ensureManagerDepartmentScope(req, res)) return;
      if (departmentId !== req.user.departmentId) return res.status(403).json({ message: 'Managers can create staff only in their own department.' });
      const roleError = assertManagerRoleAssignment(req, role);
      if (roleError) return res.status(roleError.status || 403).json({ message: roleError.message });
    }
    const existing = await db.query(`SELECT id FROM users WHERE email=? LIMIT 1`, [email]);
    if (existing.length) return res.status(409).json({ message: 'Email already exists.' });
    let departmentName = 'General';
    if (departmentId) {
      const dep = await db.query(`SELECT name FROM departments WHERE id=? AND company_id=? LIMIT 1`, [departmentId, companyId]);
      if (dep.length) departmentName = dep[0].name;
    }
    const userId = uuidv4();
    const employeeCode = `RH-${Math.floor(Math.random() * 9000) + 1000}`;
    const passwordHash = await bcrypt.hash(password, 12);
    await db.query(`INSERT INTO users (id,company_id,employee_code,full_name,email,password_hash,role,department,department_id,designation,phone,manager_user_id,shift_name,shift_start_time,shift_end_time,is_active) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,1)`, [userId, companyId, employeeCode, fullName, email, passwordHash, role, departmentName, departmentId || null, designation || 'Staff', phone || '-', managerUserId || null, shiftName || null, shiftStartTime || null, shiftEndTime || null]);
    await db.query(`INSERT INTO leave_balances (id,company_id,user_id,annual_balance,sick_balance,casual_balance) VALUES (?,?,?,10,6,4) ON DUPLICATE KEY UPDATE annual_balance=VALUES(annual_balance),sick_balance=VALUES(sick_balance),casual_balance=VALUES(casual_balance)`, [uuidv4(), companyId, userId]);
    await logActivity({ companyId, actorUserId: req.user.id, action: 'USER_CREATED', entityType: 'user', entityId: userId, details: { fullName, role, shiftName, shiftStartTime, shiftEndTime } });
    return res.status(201).json({ message: 'User created.', data: { id: userId } });
  } catch (error) { return next(error); }
});

router.put('/companies/:companyId/users/:userId', async (req, res, next) => {
  try {
    await ensureUserScheduleColumns();
    const { companyId, userId } = req.params;
    if (!canAccessCompany(req, companyId)) return res.status(403).json({ message: 'Forbidden for this company.' });
    const { fullName, email, role, departmentId, designation, phone, managerUserId, password, shiftName, shiftStartTime, shiftEndTime } = req.body || {};
    if (isDepartmentScopedManager(req)) {
      if (!ensureManagerDepartmentScope(req, res)) return;
      if (!(await ensureUserWithinManagerScope(req, companyId, userId))) {
        return res.status(403).json({ message: 'Managers can update only staff in their own department.' });
      }
      if (departmentId && departmentId !== req.user.departmentId) {
        return res.status(403).json({ message: 'Managers cannot move staff outside their department.' });
      }
      const roleError = req.body?.role ? assertManagerRoleAssignment(req, req.body.role) : null;
      if (roleError) return res.status(roleError.status || 403).json({ message: roleError.message });
    }
    const exists = await db.query(`SELECT id FROM users WHERE id=? AND company_id=? LIMIT 1`, [userId, companyId]);
    if (!exists.length) return res.status(404).json({ message: 'User not found.' });
    let departmentName = null;
    if (departmentId) {
      const dep = await db.query(`SELECT name FROM departments WHERE id=? AND company_id=? LIMIT 1`, [departmentId, companyId]);
      departmentName = dep[0]?.name || null;
    }
    const passwordHash = password ? await bcrypt.hash(password, 12) : null;
    await db.query(`UPDATE users SET full_name=COALESCE(?,full_name), email=COALESCE(?,email), role=COALESCE(?,role), department=COALESCE(?,department), department_id=COALESCE(?,department_id), designation=COALESCE(?,designation), phone=COALESCE(?,phone), manager_user_id=COALESCE(?,manager_user_id), shift_name=COALESCE(?,shift_name), shift_start_time=COALESCE(?,shift_start_time), shift_end_time=COALESCE(?,shift_end_time), password_hash=COALESCE(?,password_hash) WHERE id=? AND company_id=?`, [fullName || null, email || null, role || null, departmentName, departmentId || null, designation || null, phone || null, managerUserId || null, shiftName || null, shiftStartTime || null, shiftEndTime || null, passwordHash, userId, companyId]);
    await logActivity({ companyId, actorUserId: req.user.id, action: 'USER_UPDATED', entityType: 'user', entityId: userId });
    return res.status(200).json({ message: 'User updated.' });
  } catch (error) { return next(error); }
});

router.put('/companies/:companyId/users/:userId/status', async (req, res, next) => {
  try {
    const { companyId, userId } = req.params;
    if (!canAccessCompany(req, companyId)) return res.status(403).json({ message: 'Forbidden for this company.' });
    if (isDepartmentScopedManager(req)) {
      if (!ensureManagerDepartmentScope(req, res)) return;
      if (!(await ensureUserWithinManagerScope(req, companyId, userId))) {
        return res.status(403).json({ message: 'Managers can update only staff in their own department.' });
      }
    }
    const { isActive } = req.body || {};
    await db.query(`UPDATE users SET is_active=? WHERE id=? AND company_id=?`, [isActive ? 1 : 0, userId, companyId]);
    await logActivity({ companyId, actorUserId: req.user.id, action: isActive ? 'USER_ENABLED' : 'USER_DISABLED', entityType: 'user', entityId: userId });
    return res.status(200).json({ message: 'User status updated.' });
  } catch (error) { return next(error); }
});

router.delete('/companies/:companyId/users/:userId', async (req, res, next) => {
  try {
    const { companyId, userId } = req.params;
    if (!canAccessCompany(req, companyId)) return res.status(403).json({ message: 'Forbidden for this company.' });
    if (isDepartmentScopedManager(req)) return res.status(403).json({ message: 'Managers cannot delete staff.' });
    await db.query(`DELETE FROM refresh_tokens WHERE user_id=?`, [userId]);
    await db.query(`DELETE FROM attendance WHERE user_id=? AND company_id=?`, [userId, companyId]);
    await db.query(`DELETE FROM leaves WHERE user_id=? AND company_id=?`, [userId, companyId]);
    await db.query(`DELETE FROM payroll_history WHERE user_id=? AND company_id=?`, [userId, companyId]);
    await db.query(`DELETE FROM performance_cycles WHERE user_id=? AND company_id=?`, [userId, companyId]);
    await db.query(`DELETE FROM leave_balances WHERE user_id=? AND company_id=?`, [userId, companyId]);
    await db.query(`DELETE FROM users WHERE id=? AND company_id=?`, [userId, companyId]);
    await logActivity({ companyId, actorUserId: req.user.id, action: 'USER_DELETED', entityType: 'user', entityId: userId });
    return res.status(200).json({ message: 'User deleted.' });
  } catch (error) { return next(error); }
});

router.get('/companies/:companyId/leaves', async (req, res, next) => {
  try {
    const { companyId } = req.params;
    if (!canAccessCompany(req, companyId)) return res.status(403).json({ message: 'Forbidden for this company.' });
    if (isDepartmentScopedManager(req) && !ensureManagerDepartmentScope(req, res)) return;
    const { filters, params } = buildLeaveFilter(req);
    const rows = await db.query(
      `SELECT l.id,
              l.user_id AS userId,
              u.employee_code AS employeeCode,
              u.full_name AS employee,
              u.department,
              u.designation,
              u.email,
              l.leave_type AS type,
              DATE_FORMAT(l.start_date, '%Y-%m-%d') AS startDate,
              DATE_FORMAT(l.end_date, '%Y-%m-%d') AS endDate,
              CASE
                WHEN l.start_date = l.end_date
                  THEN DATE_FORMAT(l.start_date, '%b %e, %Y')
                ELSE CONCAT(DATE_FORMAT(l.start_date, '%b %e, %Y'), ' - ', DATE_FORMAT(l.end_date, '%b %e, %Y'))
              END AS period,
              DATEDIFF(l.end_date, l.start_date) + 1 AS days,
              l.status,
              l.reason,
              DATE_FORMAT(l.created_at, '%Y-%m-%d %H:%i:%s') AS createdAt
       FROM leaves l
       INNER JOIN users u ON u.id=l.user_id
       WHERE ${filters.join(' AND ')}
       ORDER BY l.created_at DESC
       LIMIT 300`,
      params
    );
    const data = rows.map((row) => {
      const split = splitLeaveReason(row.reason);
      return {
        ...row,
        reason: split.reason,
        handoverDetails: split.handoverDetails,
      };
    });
    return res.status(200).json({ data });
  } catch (error) { return next(error); }
});

router.get('/companies/:companyId/leaves/export', async (req, res, next) => {
  try {
    const { companyId } = req.params;
    if (!canAccessCompany(req, companyId)) return res.status(403).json({ message: 'Forbidden for this company.' });
    if (isDepartmentScopedManager(req) && !ensureManagerDepartmentScope(req, res)) return;
    const format = (req.query.format || 'csv').toString().toLowerCase();
    const { filters, params } = buildLeaveFilter(req);

    const rows = await db.query(
      `SELECT u.full_name AS employee,
              u.department,
              l.leave_type AS type,
              DATE_FORMAT(l.start_date, '%Y-%m-%d') AS startDate,
              DATE_FORMAT(l.end_date, '%Y-%m-%d') AS endDate,
              l.status,
              l.reason
       FROM leaves l
       INNER JOIN users u ON u.id=l.user_id
       WHERE ${filters.join(' AND ')}
       ORDER BY l.created_at DESC`,
      params
    );

    if (format === 'pdf') {
      const lines = [
        'RealHR Leave Approvals Report',
        `Generated: ${new Date().toISOString()}`,
        '',
        'Employee | Department | Type | Start | End | Status | Reason',
      ];
      for (const row of rows) {
        const split = splitLeaveReason(row.reason);
        lines.push(
          `${row.employee} | ${row.department || '-'} | ${row.type} | ${row.startDate} | ${row.endDate} | ${row.status} | ${split.reason}`
        );
      }
      res.setHeader('Content-Type', 'application/pdf');
      res.setHeader('Content-Disposition', 'attachment; filename="leave-approvals.pdf"');
      return res.status(200).send(Buffer.from(lines.join('\n'), 'utf8'));
    }

    const csvLines = ['Employee,Department,Type,Start Date,End Date,Status,Reason,Handover'];
    for (const row of rows) {
      const split = splitLeaveReason(row.reason);
      const cols = [
        row.employee,
        row.department || '-',
        row.type,
        row.startDate,
        row.endDate,
        row.status,
        split.reason,
        split.handoverDetails || '-',
      ].map((v) => `"${String(v).replace(/"/g, '""')}"`);
      csvLines.push(cols.join(','));
    }
    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', 'attachment; filename="leave-approvals.csv"');
    return res.status(200).send(csvLines.join('\n'));
  } catch (error) { return next(error); }
});

router.get('/companies/:companyId/leave-balances', async (req, res, next) => {
  try {
    const { companyId } = req.params;
    if (!canAccessCompany(req, companyId)) return res.status(403).json({ message: 'Forbidden for this company.' });
    if (isDepartmentScopedManager(req)) return res.status(403).json({ message: 'Managers cannot access leave balance management.' });
    const rows = await db.query(
      `SELECT u.id AS userId,
              u.employee_code AS employeeCode,
              u.full_name AS employee,
              u.department,
              u.designation,
              lb.annual_balance AS annualBalance,
              lb.sick_balance AS sickBalance,
              lb.casual_balance AS casualBalance
       FROM users u
       LEFT JOIN leave_balances lb ON lb.user_id=u.id AND lb.company_id=u.company_id
       WHERE u.company_id=? AND u.is_active=1
       ORDER BY u.full_name ASC`,
      [companyId]
    );
    const data = [];
    for (const row of rows) {
      const ensured = row.annualBalance == null || row.sickBalance == null || row.casualBalance == null
        ? await ensureLeaveBalance(companyId, row.userId)
        : row;
      data.push({
        ...row,
        annualBalance: Number(ensured.annualBalance || 0),
        sickBalance: Number(ensured.sickBalance || 0),
        casualBalance: Number(ensured.casualBalance || 0),
      });
    }
    return res.status(200).json({ data });
  } catch (error) { return next(error); }
});

router.put('/companies/:companyId/leave-balances/:userId', async (req, res, next) => {
  try {
    const { companyId, userId } = req.params;
    if (!canAccessCompany(req, companyId)) return res.status(403).json({ message: 'Forbidden for this company.' });
    if (isDepartmentScopedManager(req)) return res.status(403).json({ message: 'Managers cannot update leave balances.' });
    const annual = toNumberOrNull(req.body?.annualBalance);
    const sick = toNumberOrNull(req.body?.sickBalance);
    const casual = toNumberOrNull(req.body?.casualBalance);
    if (annual == null || sick == null || casual == null) {
      return res.status(400).json({ message: 'annualBalance, sickBalance and casualBalance are required numbers.' });
    }
    await ensureLeaveBalance(companyId, userId);
    await db.query(
      `UPDATE leave_balances
       SET annual_balance=?, sick_balance=?, casual_balance=?
       WHERE company_id=? AND user_id=?`,
      [annual, sick, casual, companyId, userId]
    );
    await logActivity({
      companyId,
      actorUserId: req.user.id,
      action: 'LEAVE_BALANCE_UPDATED',
      entityType: 'leave_balance',
      entityId: userId,
      details: { annual, sick, casual },
    });
    return res.status(200).json({ message: 'Leave balances updated.' });
  } catch (error) { return next(error); }
});

router.put('/companies/:companyId/leaves/:leaveId/status', async (req, res, next) => {
  try {
    const { companyId, leaveId } = req.params;
    if (!canAccessCompany(req, companyId)) return res.status(403).json({ message: 'Forbidden for this company.' });
    if (isDepartmentScopedManager(req)) {
      if (!ensureManagerDepartmentScope(req, res)) return;
      if (!(await ensureLeaveWithinManagerScope(req, companyId, leaveId))) {
        return res.status(403).json({ message: 'Managers can update only leave requests from their own department.' });
      }
    }
    const { status } = req.body || {};
    if (!status) return res.status(400).json({ message: 'status is required.' });
    await db.query(`UPDATE leaves SET status=? WHERE id=? AND company_id=?`, [status, leaveId, companyId]);
    await logActivity({ companyId, actorUserId: req.user.id, action: 'LEAVE_STATUS_UPDATED', entityType: 'leave', entityId: leaveId, details: { status } });
    return res.status(200).json({ message: 'Leave status updated.' });
  } catch (error) { return next(error); }
});

router.delete('/companies/:companyId/leaves/:leaveId', async (req, res, next) => {
  try {
    const { companyId, leaveId } = req.params;
    if (!canAccessCompany(req, companyId)) return res.status(403).json({ message: 'Forbidden for this company.' });
    if (isDepartmentScopedManager(req)) {
      if (!ensureManagerDepartmentScope(req, res)) return;
      if (!(await ensureLeaveWithinManagerScope(req, companyId, leaveId))) {
        return res.status(403).json({ message: 'Managers can delete only leave requests from their own department.' });
      }
    }
    await db.query(`DELETE FROM leaves WHERE id=? AND company_id=?`, [leaveId, companyId]);
    await logActivity({ companyId, actorUserId: req.user.id, action: 'LEAVE_DELETED', entityType: 'leave', entityId: leaveId });
    return res.status(200).json({ message: 'Leave deleted.' });
  } catch (error) { return next(error); }
});

router.get('/companies/:companyId/tasks/metrics', async (req, res, next) => {
  try {
    await ensureTaskSchema();
    const { companyId } = req.params;
    if (!canAccessCompany(req, companyId)) return res.status(403).json({ message: 'Forbidden for this company.' });
    if (isDepartmentScopedManager(req) && !ensureManagerDepartmentScope(req, res)) return;
    const { filters, params } = buildTaskFilter(req);
    const [summary] = await db.query(
      `SELECT COUNT(*) AS total,
              SUM(CASE WHEN t.status = 'To Do' THEN 1 ELSE 0 END) AS todoCount,
              SUM(CASE WHEN t.status = 'In Progress' THEN 1 ELSE 0 END) AS inProgressCount,
              SUM(CASE WHEN t.status = 'Submitted' THEN 1 ELSE 0 END) AS submittedCount,
              SUM(CASE WHEN t.status = 'Completed' THEN 1 ELSE 0 END) AS completedCount,
              SUM(CASE WHEN t.status = 'Cancelled' THEN 1 ELSE 0 END) AS cancelledCount,
              SUM(CASE WHEN t.due_at IS NOT NULL AND t.due_at < NOW() AND t.status NOT IN ('Completed', 'Cancelled') THEN 1 ELSE 0 END) AS overdueCount,
              ROUND(AVG(CASE WHEN t.quality_rating IS NOT NULL THEN t.quality_rating END), 1) AS avgQualityRating
       FROM tasks t
       WHERE ${filters.join(' AND ')}`,
      params
    );
    const workload = await db.query(
      `SELECT u.id AS userId,
              u.full_name AS assigneeName,
              COUNT(*) AS totalTasks,
              SUM(CASE WHEN t.status IN ('To Do', 'In Progress', 'Submitted') THEN 1 ELSE 0 END) AS activeTasks,
              SUM(CASE WHEN t.due_at IS NOT NULL AND t.due_at < NOW() AND t.status NOT IN ('Completed', 'Cancelled') THEN 1 ELSE 0 END) AS overdueTasks
       FROM tasks t
       INNER JOIN users u ON u.id = t.assignee_user_id
       WHERE ${filters.join(' AND ')}
       GROUP BY u.id, u.full_name
       ORDER BY activeTasks DESC, overdueTasks DESC, u.full_name ASC
       LIMIT 8`,
      params
    );
    return res.status(200).json({ data: { summary: summary || {}, workload } });
  } catch (error) { return next(error); }
});

router.get('/companies/:companyId/tasks', async (req, res, next) => {
  try {
    await ensureTaskSchema();
    const { companyId } = req.params;
    if (!canAccessCompany(req, companyId)) return res.status(403).json({ message: 'Forbidden for this company.' });
    if (isDepartmentScopedManager(req) && !ensureManagerDepartmentScope(req, res)) return;
    const { filters, params } = buildTaskFilter(req);
    const rows = await db.query(
      `SELECT t.id,
              t.department_id AS departmentId,
              d.name AS departmentName,
              t.creator_user_id AS creatorUserId,
              cu.full_name AS creatorName,
              t.assignee_user_id AS assigneeUserId,
              au.full_name AS assigneeName,
              t.reviewer_user_id AS reviewerUserId,
              ru.full_name AS reviewerName,
              t.title,
              t.description,
              t.priority,
              t.due_at AS dueAt,
              t.status,
              t.progress_percent AS progressPercent,
              t.task_attachment_name AS taskAttachmentName,
              t.task_attachment_data AS taskAttachmentData,
              t.task_attachment_mime_type AS taskAttachmentMimeType,
              t.requires_submission_attachment AS requiresSubmissionAttachment,
              t.submission_note AS submissionNote,
              t.submission_attachment_name AS submissionAttachmentName,
              t.submission_attachment_data AS submissionAttachmentData,
              t.submission_attachment_mime_type AS submissionAttachmentMimeType,
              t.submitted_at AS submittedAt,
              t.completed_at AS completedAt,
              t.cancelled_at AS cancelledAt,
              t.quality_rating AS qualityRating,
              t.quality_feedback AS qualityFeedback,
              t.created_at AS createdAt,
              t.updated_at AS updatedAt,
              COUNT(ci.id) AS checklistTotal,
              SUM(CASE WHEN ci.is_completed = 1 THEN 1 ELSE 0 END) AS checklistCompleted
       FROM tasks t
       INNER JOIN departments d ON d.id = t.department_id
       INNER JOIN users cu ON cu.id = t.creator_user_id
       INNER JOIN users au ON au.id = t.assignee_user_id
       LEFT JOIN users ru ON ru.id = t.reviewer_user_id
       LEFT JOIN task_checklist_items ci ON ci.task_id = t.id
       WHERE ${filters.join(' AND ')}
       GROUP BY t.id, d.name, cu.full_name, au.full_name, ru.full_name
       ORDER BY
         CASE t.status
           WHEN 'Submitted' THEN 1
           WHEN 'In Progress' THEN 2
           WHEN 'To Do' THEN 3
           WHEN 'Completed' THEN 4
           ELSE 5
         END,
         t.due_at IS NULL,
         t.due_at ASC,
         t.updated_at DESC`,
      params
    );
    return res.status(200).json({ data: rows });
  } catch (error) { return next(error); }
});

router.get('/companies/:companyId/tasks/:taskId', async (req, res, next) => {
  try {
    await ensureTaskSchema();
    const { companyId, taskId } = req.params;
    if (!canAccessCompany(req, companyId)) return res.status(403).json({ message: 'Forbidden for this company.' });
    if (isDepartmentScopedManager(req) && !ensureManagerDepartmentScope(req, res)) return;
    const taskRows = await db.query(
      `SELECT t.id,
              t.department_id AS departmentId,
              d.name AS departmentName,
              t.creator_user_id AS creatorUserId,
              cu.full_name AS creatorName,
              t.assignee_user_id AS assigneeUserId,
              au.full_name AS assigneeName,
              t.reviewer_user_id AS reviewerUserId,
              ru.full_name AS reviewerName,
              t.title,
              t.description,
              t.priority,
              t.due_at AS dueAt,
              t.status,
              t.progress_percent AS progressPercent,
              t.task_attachment_name AS taskAttachmentName,
              t.task_attachment_data AS taskAttachmentData,
              t.task_attachment_mime_type AS taskAttachmentMimeType,
              t.requires_submission_attachment AS requiresSubmissionAttachment,
              t.submission_note AS submissionNote,
              t.submission_attachment_name AS submissionAttachmentName,
              t.submission_attachment_data AS submissionAttachmentData,
              t.submission_attachment_mime_type AS submissionAttachmentMimeType,
              t.submitted_at AS submittedAt,
              t.completed_at AS completedAt,
              t.cancelled_at AS cancelledAt,
              t.quality_rating AS qualityRating,
              t.quality_feedback AS qualityFeedback,
              t.created_at AS createdAt,
              t.updated_at AS updatedAt
       FROM tasks t
       INNER JOIN departments d ON d.id = t.department_id
       INNER JOIN users cu ON cu.id = t.creator_user_id
       INNER JOIN users au ON au.id = t.assignee_user_id
       LEFT JOIN users ru ON ru.id = t.reviewer_user_id
       WHERE t.id=? AND t.company_id=? LIMIT 1`,
      [taskId, companyId]
    );
    const task = taskRows[0];
    if (!task) return res.status(404).json({ message: 'Task not found.' });
    if (isDepartmentScopedManager(req) && task.departmentId !== req.user.departmentId) {
      return res.status(403).json({ message: 'Managers can access only department tasks.' });
    }
    const checklist = await db.query(
      `SELECT id, title, sort_order AS sortOrder, is_completed AS isCompleted, completed_at AS completedAt
       FROM task_checklist_items
       WHERE task_id=?
       ORDER BY sort_order ASC, created_at ASC`,
      [taskId]
    );
    const activity = await db.query(
      `SELECT l.id,
              l.activity_type AS activityType,
              l.details,
              l.created_at AS createdAt,
              u.full_name AS actorName
       FROM task_activity_logs l
       LEFT JOIN users u ON u.id = l.actor_user_id
       WHERE l.task_id=?
       ORDER BY l.created_at DESC
       LIMIT 40`,
      [taskId]
    );
    return res.status(200).json({ data: { ...task, checklist, activity } });
  } catch (error) { return next(error); }
});

router.post('/companies/:companyId/tasks', async (req, res, next) => {
  try {
    await ensureTaskSchema();
    const { companyId } = req.params;
    if (!canAccessCompany(req, companyId)) return res.status(403).json({ message: 'Forbidden for this company.' });
    if (isDepartmentScopedManager(req) && !ensureManagerDepartmentScope(req, res)) return;
    const {
      departmentId,
      assigneeUserId,
      reviewerUserId,
      title,
      description,
      priority,
      dueAt,
      checklistItems = [],
      taskAttachmentName,
      taskAttachmentData,
      taskAttachmentMimeType,
      requiresSubmissionAttachment = false,
    } = req.body || {};
    if (!departmentId || !assigneeUserId || !title) {
      return res.status(400).json({ message: 'departmentId, assigneeUserId, and title are required.' });
    }
    const taskAttachment = normalizeTaskAttachment(
      taskAttachmentName,
      taskAttachmentData,
      taskAttachmentMimeType
    );
    const reviewerId = reviewerUserId || req.user.id;
      const assigneeAllowed = await validateTaskAssigneeForScope(req, companyId, departmentId, assigneeUserId);
      const reviewerAllowed = await validateTaskReviewerForScope(req, companyId, reviewerId);
      if (!assigneeAllowed || !reviewerAllowed) {
        return res.status(403).json({ message: 'Task assignee must belong to the selected department, and reviewer must be a valid scoped user.' });
      }
    if (isDepartmentScopedManager(req) && departmentId !== req.user.departmentId) {
      return res.status(403).json({ message: 'Managers can create tasks only for their own department.' });
    }
    const id = uuidv4();
    await db.query(
      `INSERT INTO tasks (
        id, company_id, department_id, creator_user_id, assignee_user_id, reviewer_user_id,
        title, description, priority, due_at, status, progress_percent,
        task_attachment_name, task_attachment_data, task_attachment_mime_type, requires_submission_attachment
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'To Do', 0, ?, ?, ?, ?)`,
      [
        id,
        companyId,
        departmentId,
        req.user.id,
        assigneeUserId,
        reviewerId,
        title,
        description || null,
        priority || 'Medium',
        dueAt || null,
        taskAttachment.name,
        taskAttachment.data,
        taskAttachment.mimeType,
        requiresSubmissionAttachment ? 1 : 0,
      ]
    );
    await replaceTaskChecklist(id, Array.isArray(checklistItems) ? checklistItems : []);
    await logTaskActivity(id, req.user.id, 'TASK_CREATED', { title, assigneeUserId, reviewerUserId: reviewerId });
    await logActivity({ companyId, actorUserId: req.user.id, action: 'TASK_CREATED', entityType: 'task', entityId: id });
    return res.status(201).json({ message: 'Task created.', data: { id } });
  } catch (error) { return next(error); }
});

router.put('/companies/:companyId/tasks/:taskId', async (req, res, next) => {
  try {
    await ensureTaskSchema();
    const { companyId, taskId } = req.params;
    if (!canAccessCompany(req, companyId)) return res.status(403).json({ message: 'Forbidden for this company.' });
    if (isDepartmentScopedManager(req) && !ensureManagerDepartmentScope(req, res)) return;
    const existing = await findTaskForScope(req, companyId, taskId);
    if (!existing) return res.status(404).json({ message: 'Task not found.' });
    const {
      departmentId,
      assigneeUserId,
      reviewerUserId,
      title,
      description,
      priority,
      dueAt,
      status,
      checklistItems,
      taskAttachmentName,
      taskAttachmentData,
      taskAttachmentMimeType,
      clearTaskAttachment,
      requiresSubmissionAttachment,
    } = req.body || {};
    const nextDepartmentId = departmentId || existing.departmentId;
    const nextAssigneeUserId = assigneeUserId || existing.assigneeUserId;
    const nextReviewerUserId = reviewerUserId || existing.reviewerUserId || existing.creatorUserId;
    if (isDepartmentScopedManager(req) && nextDepartmentId !== req.user.departmentId) {
      return res.status(403).json({ message: 'Managers can update only tasks in their own department.' });
    }
      const assigneeAllowed = await validateTaskAssigneeForScope(req, companyId, nextDepartmentId, nextAssigneeUserId);
      const reviewerAllowed = await validateTaskReviewerForScope(req, companyId, nextReviewerUserId);
      if (!assigneeAllowed || !reviewerAllowed) {
        return res.status(403).json({ message: 'Task assignee must stay inside the task department, and reviewer must remain a valid scoped user.' });
      }
    const taskAttachment = normalizeTaskAttachment(
      taskAttachmentName,
      taskAttachmentData,
      taskAttachmentMimeType
    );
    const nextTaskAttachmentName = clearTaskAttachment
      ? null
      : taskAttachment.data
          ? taskAttachment.name
          : undefined;
    const nextTaskAttachmentData = clearTaskAttachment
      ? null
      : taskAttachment.data
          ? taskAttachment.data
          : undefined;
    const nextTaskAttachmentMimeType = clearTaskAttachment
      ? null
      : taskAttachment.data
          ? taskAttachment.mimeType
          : undefined;
    await db.query(
      `UPDATE tasks
       SET department_id=COALESCE(?, department_id),
           assignee_user_id=COALESCE(?, assignee_user_id),
           reviewer_user_id=?,
           title=COALESCE(?, title),
           description=COALESCE(?, description),
           priority=COALESCE(?, priority),
           due_at=?,
           status=COALESCE(?, status),
           task_attachment_name=COALESCE(?, task_attachment_name),
           task_attachment_data=COALESCE(?, task_attachment_data),
           task_attachment_mime_type=COALESCE(?, task_attachment_mime_type),
           requires_submission_attachment=COALESCE(?, requires_submission_attachment)
       WHERE id=? AND company_id=?`,
      [
        departmentId || null,
        assigneeUserId || null,
        nextReviewerUserId,
        title || null,
        description ?? null,
        priority || null,
        dueAt ?? existing.dueAt ?? null,
        status || null,
        nextTaskAttachmentName,
        nextTaskAttachmentData,
        nextTaskAttachmentMimeType,
        typeof requiresSubmissionAttachment === 'boolean'
          ? (requiresSubmissionAttachment ? 1 : 0)
          : null,
        taskId,
        companyId,
      ]
    );
    if (Array.isArray(checklistItems)) {
      await replaceTaskChecklist(taskId, checklistItems);
    }
    await logTaskActivity(taskId, req.user.id, 'TASK_UPDATED', { title: title || existing.title, status: status || existing.status });
    await logActivity({ companyId, actorUserId: req.user.id, action: 'TASK_UPDATED', entityType: 'task', entityId: taskId });
    return res.status(200).json({ message: 'Task updated.' });
  } catch (error) { return next(error); }
});

router.delete('/companies/:companyId/tasks/:taskId', async (req, res, next) => {
  try {
    await ensureTaskSchema();
    const { companyId, taskId } = req.params;
    if (!canAccessCompany(req, companyId)) {
      return res.status(403).json({ message: 'Forbidden for this company.' });
    }
    if (isDepartmentScopedManager(req) && !ensureManagerDepartmentScope(req, res)) return;
    const existing = await findTaskForScope(req, companyId, taskId);
    if (!existing) {
      return res.status(404).json({ message: 'Task not found.' });
    }
    if (existing.creatorUserId !== req.user.id) {
      return res.status(403).json({ message: 'Only the task creator can delete this task.' });
    }
    await logTaskActivity(taskId, req.user.id, 'TASK_DELETED', { title: existing.title || null });
    await db.query(`DELETE FROM tasks WHERE id=? AND company_id=?`, [taskId, companyId]);
    await logActivity({
      companyId,
      actorUserId: req.user.id,
      action: 'TASK_DELETED',
      entityType: 'task',
      entityId: taskId,
    });
    return res.status(200).json({ message: 'Task deleted.' });
  } catch (error) {
    return next(error);
  }
});

router.post('/companies/:companyId/tasks/:taskId/submit', async (req, res, next) => {
  try {
    await ensureTaskSchema();
    const { companyId, taskId } = req.params;
    if (!canAccessCompany(req, companyId)) return res.status(403).json({ message: 'Forbidden for this company.' });
    const existing = await findTaskForScope(req, companyId, taskId);
    if (!existing) return res.status(404).json({ message: 'Task not found.' });
    const {
      submissionNote,
      submissionAttachmentName,
      submissionAttachmentData,
      submissionAttachmentMimeType,
    } = req.body || {};
    const submissionAttachment = normalizeTaskAttachment(
      submissionAttachmentName,
      submissionAttachmentData,
      submissionAttachmentMimeType
    );
    if (
      Number(existing.requiresSubmissionAttachment || 0) === 1 &&
      !submissionAttachment.data
    ) {
      return res.status(400).json({ message: 'A submission attachment is required for this task.' });
    }
    await db.query(
      `UPDATE tasks
       SET status='Submitted',
           progress_percent=100,
           submission_note=?,
           submission_attachment_name=?,
           submission_attachment_data=?,
           submission_attachment_mime_type=?,
           submitted_at=NOW(),
           cancelled_at=NULL
       WHERE id=? AND company_id=?`,
      [
        submissionNote || null,
        submissionAttachment.name,
        submissionAttachment.data,
        submissionAttachment.mimeType,
        taskId,
        companyId,
      ]
    );
    await logTaskActivity(taskId, req.user.id, 'TASK_SUBMITTED', { submissionNote: submissionNote || '' });
    return res.status(200).json({ message: 'Task submitted for review.' });
  } catch (error) { return next(error); }
});

router.post('/companies/:companyId/tasks/:taskId/review', async (req, res, next) => {
  try {
    await ensureTaskSchema();
    const { companyId, taskId } = req.params;
    if (!canAccessCompany(req, companyId)) return res.status(403).json({ message: 'Forbidden for this company.' });
    const existing = await findTaskForScope(req, companyId, taskId);
    if (!existing) return res.status(404).json({ message: 'Task not found.' });
    if (![existing.creatorUserId, existing.reviewerUserId].includes(req.user.id) && req.user.role === 'manager') {
      return res.status(403).json({ message: 'Only the task creator or reviewer can review this task.' });
    }
    const { action = 'complete', qualityRating, qualityFeedback } = req.body || {};
    if (existing.status !== 'Submitted') {
      return res.status(400).json({ message: 'Only submitted tasks can be reviewed.' });
    }
    if (String(action).toLowerCase() === 'cancel') {
      await db.query(
        `UPDATE tasks
         SET status='Cancelled', cancelled_at=NOW()
         WHERE id=? AND company_id=?`,
        [taskId, companyId]
      );
      await logTaskActivity(taskId, req.user.id, 'TASK_CANCELLED', { qualityFeedback: qualityFeedback || '' });
      return res.status(200).json({ message: 'Task cancelled.' });
    }
    await db.query(
      `UPDATE tasks
       SET status='Completed',
           completed_at=NOW(),
           quality_rating=?,
           quality_feedback=?,
           cancelled_at=NULL
       WHERE id=? AND company_id=?`,
      [
        qualityRating == null || qualityRating === '' ? null : Number(qualityRating),
        qualityFeedback || null,
        taskId,
        companyId,
      ]
    );
    await logTaskActivity(taskId, req.user.id, 'TASK_COMPLETED', { qualityRating: qualityRating ?? null, qualityFeedback: qualityFeedback || '' });
    return res.status(200).json({ message: 'Task reviewed and completed.' });
  } catch (error) { return next(error); }
});

router.get('/companies/:companyId/payroll', async (req, res, next) => {
  try {
    await ensurePayrollColumns();
    const { companyId } = req.params;
    if (!canAccessCompany(req, companyId)) return res.status(403).json({ message: 'Forbidden for this company.' });
    if (isDepartmentScopedManager(req)) return res.status(403).json({ message: 'Managers cannot access payroll management.' });
    const rows = await db.query(
      `SELECT p.id,
              p.user_id AS userId,
              u.full_name AS employee,
              p.salary_month AS salaryMonth,
              p.month_label AS monthLabel,
              p.gross_amount AS grossAmount,
              p.deduction_amount AS deductionAmount,
              p.net_amount AS netAmount,
              p.payment_type AS paymentType,
              p.payment_proof AS paymentProofImage
       FROM payroll_history p
       INNER JOIN users u ON u.id=p.user_id
       WHERE p.company_id=?
       ORDER BY p.salary_month DESC
       LIMIT 300`,
      [companyId]
    );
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
    await db.query(
      `INSERT INTO payroll_history (id, company_id, user_id, salary_month, month_label, gross_amount, deduction_amount, net_amount, payment_type, payment_proof)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [id, companyId, userId, salaryMonth, monthLabel || salaryMonth, grossAmount, deductionAmount, netAmount, paymentType || null, paymentProofImage || null]
    );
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
      if (!rows.length || rows[0].createdByUserId !== req.user.id) {
        return res.status(403).json({ message: 'Managers can edit only their own announcements.' });
      }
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
      if (!rows.length || rows[0].createdByUserId !== req.user.id) {
        return res.status(403).json({ message: 'Managers can delete only their own announcements.' });
      }
    }
    await db.query(`DELETE FROM announcements WHERE id=? AND company_id=?`, [announcementId, companyId]);
    await logActivity({ companyId, actorUserId: req.user.id, action: 'ANNOUNCEMENT_DELETED', entityType: 'announcement', entityId: announcementId });
    return res.status(200).json({ message: 'Announcement deleted.' });
  } catch (error) { return next(error); }
});

module.exports = router;
