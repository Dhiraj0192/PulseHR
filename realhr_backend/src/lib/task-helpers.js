const { v4: uuidv4 } = require('uuid');
const db = require('../config/db');
const { isDepartmentScopedManager } = require('./admin-helpers');

let taskSchemaEnsured = false;
async function ensureTaskSchema() {
  if (taskSchemaEnsured) return;
  await db.query(
    `CREATE TABLE IF NOT EXISTS tasks (
      id CHAR(36) PRIMARY KEY, company_id CHAR(36) NOT NULL, department_id CHAR(36) NOT NULL,
      creator_user_id CHAR(36) NOT NULL, assignee_user_id CHAR(36) NOT NULL, reviewer_user_id CHAR(36) NULL,
      title VARCHAR(180) NOT NULL, description TEXT NULL, priority VARCHAR(30) NOT NULL DEFAULT 'Medium',
      due_at DATETIME NULL, status VARCHAR(30) NOT NULL DEFAULT 'To Do', progress_percent INT NOT NULL DEFAULT 0,
      task_attachment_name VARCHAR(255) NULL, task_attachment_data LONGTEXT NULL, task_attachment_mime_type VARCHAR(120) NULL,
      requires_submission_attachment TINYINT(1) NOT NULL DEFAULT 0, submission_note TEXT NULL,
      submission_attachment_name VARCHAR(255) NULL, submission_attachment_data LONGTEXT NULL,
      submission_attachment_mime_type VARCHAR(120) NULL, submitted_at DATETIME NULL, completed_at DATETIME NULL,
      cancelled_at DATETIME NULL, quality_rating INT NULL, quality_feedback TEXT NULL,
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP, updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
      KEY idx_tasks_company_department (company_id, department_id), KEY idx_tasks_assignee (assignee_user_id),
      CONSTRAINT fk_tasks_company FOREIGN KEY (company_id) REFERENCES companies(id),
      CONSTRAINT fk_tasks_department FOREIGN KEY (department_id) REFERENCES departments(id),
      CONSTRAINT fk_tasks_creator FOREIGN KEY (creator_user_id) REFERENCES users(id),
      CONSTRAINT fk_tasks_assignee FOREIGN KEY (assignee_user_id) REFERENCES users(id)
    )`
  );
  await db.query(
    `CREATE TABLE IF NOT EXISTS task_checklist_items (
      id CHAR(36) PRIMARY KEY, task_id CHAR(36) NOT NULL, title VARCHAR(255) NOT NULL,
      sort_order INT NOT NULL DEFAULT 0, is_completed TINYINT(1) NOT NULL DEFAULT 0,
      completed_at DATETIME NULL, created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
      KEY idx_task_checklist_task (task_id, sort_order),
      CONSTRAINT fk_task_checklist_task FOREIGN KEY (task_id) REFERENCES tasks(id) ON DELETE CASCADE
    )`
  );
  await db.query(
    `CREATE TABLE IF NOT EXISTS task_activity_logs (
      id CHAR(36) PRIMARY KEY, task_id CHAR(36) NOT NULL, actor_user_id CHAR(36) NULL,
      activity_type VARCHAR(80) NOT NULL, details TEXT NULL, created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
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
    `SELECT t.id, t.title, t.company_id AS companyId, t.department_id AS departmentId,
            t.creator_user_id AS creatorUserId, t.assignee_user_id AS assigneeUserId,
            t.reviewer_user_id AS reviewerUserId, t.requires_submission_attachment AS requiresSubmissionAttachment, t.status
     FROM tasks t WHERE t.id=? AND t.company_id=? LIMIT 1`,
    [taskId, companyId]
  );
  const task = rows[0] || null;
  if (!task) return null;
  if (isDepartmentScopedManager(req) && task.departmentId !== req.user.departmentId) return null;
  return task;
}

async function findAssignedTask(companyId, userId, taskId) {
  const rows = await db.query(
    `SELECT t.id, t.company_id AS companyId, t.assignee_user_id AS assigneeUserId,
            t.creator_user_id AS creatorUserId, t.reviewer_user_id AS reviewerUserId,
            t.department_id AS departmentId, t.requires_submission_attachment AS requiresSubmissionAttachment, t.status
     FROM tasks t WHERE t.company_id=? AND t.id=? AND t.assignee_user_id=? LIMIT 1`,
    [companyId, taskId, userId]
  );
  return rows[0] || null;
}

async function validateTaskAssigneeForScope(req, companyId, departmentId, assigneeUserId) {
  if (!assigneeUserId) return false;
  const params = [companyId, assigneeUserId];
  let sql = `SELECT id, department_id AS departmentId FROM users WHERE company_id=? AND id=?`;
  if (isDepartmentScopedManager(req)) { sql += ` AND department_id=?`; params.push(req.user.departmentId); }
  const rows = await db.query(sql, params);
  if (!rows.length) return false;
  return rows[0].departmentId === departmentId;
}

async function validateTaskReviewerForScope(req, companyId, reviewerUserId) {
  if (!reviewerUserId) return true;
  const params = [companyId, reviewerUserId];
  let sql = `SELECT id, department_id AS departmentId FROM users WHERE company_id=? AND id=?`;
  if (isDepartmentScopedManager(req)) { sql += ` AND department_id=?`; params.push(req.user.departmentId); }
  const rows = await db.query(sql, params);
  return rows.length > 0;
}

async function replaceTaskChecklist(taskId, checklistItems = []) {
  await db.query(`DELETE FROM task_checklist_items WHERE task_id=?`, [taskId]);
  for (let i = 0; i < checklistItems.length; i++) {
    const item = checklistItems[i];
    const title = String(item?.title || '').trim();
    if (!title) continue;
    await db.query(
      `INSERT INTO task_checklist_items (id, task_id, title, sort_order, is_completed, completed_at) VALUES (?, ?, ?, ?, ?, ?)`,
      [uuidv4(), taskId, title, i, item?.isCompleted ? 1 : 0, item?.isCompleted ? new Date() : null]
    );
  }
}

async function logTaskActivity(taskId, actorUserId, activityType, details) {
  await db.query(
    `INSERT INTO task_activity_logs (id, task_id, actor_user_id, activity_type, details) VALUES (?, ?, ?, ?, ?)`,
    [uuidv4(), taskId, actorUserId || null, activityType, details ? JSON.stringify(details) : null]
  );
}

function normalizeTaskAttachment(name, data, mimeType) {
  const safeName = String(name || '').trim();
  const safeData = String(data || '').trim();
  const safeMimeType = String(mimeType || '').trim();
  if (!safeName || !safeData) return { name: null, data: null, mimeType: null };
  return { name: safeName, data: safeData, mimeType: safeMimeType || null };
}

function buildTaskFilter(req) {
  const { departmentId='', assigneeUserId='', creatorUserId='', priority='', status='', fromDate='', toDate='', overdue='', submitted='' } = req.query;
  const filters = ['t.company_id = ?'];
  const params = [req.params.companyId];
  if (isDepartmentScopedManager(req)) { filters.push('t.department_id = ?'); params.push(req.user.departmentId); }
  if (departmentId) { filters.push('t.department_id = ?'); params.push(departmentId); }
  if (assigneeUserId) { filters.push('t.assignee_user_id = ?'); params.push(assigneeUserId); }
  if (creatorUserId) { filters.push('t.creator_user_id = ?'); params.push(creatorUserId); }
  if (priority) { filters.push('LOWER(t.priority) = ?'); params.push(String(priority).toLowerCase()); }
  if (status) { filters.push('LOWER(t.status) = ?'); params.push(String(status).toLowerCase()); }
  if (fromDate) { filters.push('DATE(t.due_at) >= ?'); params.push(fromDate); }
  if (toDate) { filters.push('DATE(t.due_at) <= ?'); params.push(toDate); }
  if (String(overdue).toLowerCase() === 'true') filters.push(`t.due_at IS NOT NULL AND t.due_at < NOW() AND t.status NOT IN ('Completed', 'Cancelled')`);
  if (String(submitted).toLowerCase() === 'true') filters.push(`t.status = 'Submitted'`);
  return { filters, params };
}

module.exports = {
  ensureTaskSchema, findTaskForScope, findAssignedTask,
  validateTaskAssigneeForScope, validateTaskReviewerForScope,
  replaceTaskChecklist, logTaskActivity, normalizeTaskAttachment, buildTaskFilter,
};
