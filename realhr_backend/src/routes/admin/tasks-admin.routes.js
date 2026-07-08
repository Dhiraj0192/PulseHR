const express = require('express');
const { v4: uuidv4 } = require('uuid');
const db = require('../../config/db');
const { canAccessCompany, isDepartmentScopedManager, ensureManagerDepartmentScope, logActivity } = require('../../lib/admin-helpers');
const { ensureTaskSchema, findTaskForScope, validateTaskAssigneeForScope, validateTaskReviewerForScope, replaceTaskChecklist, logTaskActivity, normalizeTaskAttachment, buildTaskFilter } = require('../../lib/task-helpers');

const router = express.Router();
const largeBody = express.json({ limit: '12mb' });

router.get('/companies/:companyId/tasks/metrics', async (req, res, next) => {
  try {
    await ensureTaskSchema();
    const { companyId } = req.params;
    if (!canAccessCompany(req, companyId)) return res.status(403).json({ message: 'Forbidden for this company.' });
    if (isDepartmentScopedManager(req) && !ensureManagerDepartmentScope(req, res)) return;
    const { filters, params } = buildTaskFilter(req);
    const [summary] = await db.query(`SELECT COUNT(*) AS total, SUM(CASE WHEN t.status = 'To Do' THEN 1 ELSE 0 END) AS todoCount, SUM(CASE WHEN t.status = 'In Progress' THEN 1 ELSE 0 END) AS inProgressCount, SUM(CASE WHEN t.status = 'Submitted' THEN 1 ELSE 0 END) AS submittedCount, SUM(CASE WHEN t.status = 'Completed' THEN 1 ELSE 0 END) AS completedCount, SUM(CASE WHEN t.status = 'Cancelled' THEN 1 ELSE 0 END) AS cancelledCount, SUM(CASE WHEN t.due_at IS NOT NULL AND t.due_at < NOW() AND t.status NOT IN ('Completed', 'Cancelled') THEN 1 ELSE 0 END) AS overdueCount, ROUND(AVG(CASE WHEN t.quality_rating IS NOT NULL THEN t.quality_rating END), 1) AS avgQualityRating FROM tasks t WHERE ${filters.join(' AND ')}`, params);
    const workload = await db.query(`SELECT u.id AS userId, u.full_name AS assigneeName, COUNT(*) AS totalTasks, SUM(CASE WHEN t.status IN ('To Do', 'In Progress', 'Submitted') THEN 1 ELSE 0 END) AS activeTasks, SUM(CASE WHEN t.due_at IS NOT NULL AND t.due_at < NOW() AND t.status NOT IN ('Completed', 'Cancelled') THEN 1 ELSE 0 END) AS overdueTasks FROM tasks t INNER JOIN users u ON u.id = t.assignee_user_id WHERE ${filters.join(' AND ')} GROUP BY u.id, u.full_name ORDER BY activeTasks DESC, overdueTasks DESC, u.full_name ASC LIMIT 8`, params);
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
      `SELECT t.id, t.department_id AS departmentId, d.name AS departmentName, t.creator_user_id AS creatorUserId, cu.full_name AS creatorName, t.assignee_user_id AS assigneeUserId, au.full_name AS assigneeName, t.reviewer_user_id AS reviewerUserId, ru.full_name AS reviewerName, t.title, t.description, t.priority, t.due_at AS dueAt, t.status, t.progress_percent AS progressPercent, t.task_attachment_name AS taskAttachmentName, t.task_attachment_data AS taskAttachmentData, t.task_attachment_mime_type AS taskAttachmentMimeType, t.requires_submission_attachment AS requiresSubmissionAttachment, t.submission_note AS submissionNote, t.submission_attachment_name AS submissionAttachmentName, t.submission_attachment_data AS submissionAttachmentData, t.submission_attachment_mime_type AS submissionAttachmentMimeType, t.submitted_at AS submittedAt, t.completed_at AS completedAt, t.cancelled_at AS cancelledAt, t.quality_rating AS qualityRating, t.quality_feedback AS qualityFeedback, t.created_at AS createdAt, t.updated_at AS updatedAt, COUNT(ci.id) AS checklistTotal, SUM(CASE WHEN ci.is_completed = 1 THEN 1 ELSE 0 END) AS checklistCompleted FROM tasks t INNER JOIN departments d ON d.id = t.department_id INNER JOIN users cu ON cu.id = t.creator_user_id INNER JOIN users au ON au.id = t.assignee_user_id LEFT JOIN users ru ON ru.id = t.reviewer_user_id LEFT JOIN task_checklist_items ci ON ci.task_id = t.id WHERE ${filters.join(' AND ')} GROUP BY t.id, d.name, cu.full_name, au.full_name, ru.full_name ORDER BY CASE t.status WHEN 'Submitted' THEN 1 WHEN 'In Progress' THEN 2 WHEN 'To Do' THEN 3 WHEN 'Completed' THEN 4 ELSE 5 END, t.due_at IS NULL, t.due_at ASC, t.updated_at DESC`, params);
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
      `SELECT t.id, t.department_id AS departmentId, d.name AS departmentName, t.creator_user_id AS creatorUserId, cu.full_name AS creatorName, t.assignee_user_id AS assigneeUserId, au.full_name AS assigneeName, t.reviewer_user_id AS reviewerUserId, ru.full_name AS reviewerName, t.title, t.description, t.priority, t.due_at AS dueAt, t.status, t.progress_percent AS progressPercent, t.task_attachment_name AS taskAttachmentName, t.task_attachment_data AS taskAttachmentData, t.task_attachment_mime_type AS taskAttachmentMimeType, t.requires_submission_attachment AS requiresSubmissionAttachment, t.submission_note AS submissionNote, t.submission_attachment_name AS submissionAttachmentName, t.submission_attachment_data AS submissionAttachmentData, t.submission_attachment_mime_type AS submissionAttachmentMimeType, t.submitted_at AS submittedAt, t.completed_at AS completedAt, t.cancelled_at AS cancelledAt, t.quality_rating AS qualityRating, t.quality_feedback AS qualityFeedback, t.created_at AS createdAt, t.updated_at AS updatedAt FROM tasks t INNER JOIN departments d ON d.id = t.department_id INNER JOIN users cu ON cu.id = t.creator_user_id INNER JOIN users au ON au.id = t.assignee_user_id LEFT JOIN users ru ON ru.id = t.reviewer_user_id WHERE t.id=? AND t.company_id=? LIMIT 1`, [taskId, companyId]);
    const task = taskRows[0];
    if (!task) return res.status(404).json({ message: 'Task not found.' });
    if (isDepartmentScopedManager(req) && task.departmentId !== req.user.departmentId) return res.status(403).json({ message: 'Managers can access only department tasks.' });
    const checklist = await db.query(`SELECT id, title, sort_order AS sortOrder, is_completed AS isCompleted, completed_at AS completedAt FROM task_checklist_items WHERE task_id=? ORDER BY sort_order ASC, created_at ASC`, [taskId]);
    const activity = await db.query(`SELECT l.id, l.activity_type AS activityType, l.details, l.created_at AS createdAt, u.full_name AS actorName FROM task_activity_logs l LEFT JOIN users u ON u.id = l.actor_user_id WHERE l.task_id=? ORDER BY l.created_at DESC LIMIT 40`, [taskId]);
    return res.status(200).json({ data: { ...task, checklist, activity } });
  } catch (error) { return next(error); }
});

router.post('/companies/:companyId/tasks', largeBody, async (req, res, next) => {
  try {
    await ensureTaskSchema();
    const { companyId } = req.params;
    if (!canAccessCompany(req, companyId)) return res.status(403).json({ message: 'Forbidden for this company.' });
    if (isDepartmentScopedManager(req) && !ensureManagerDepartmentScope(req, res)) return;
    const { departmentId, assigneeUserId, reviewerUserId, title, description, priority, dueAt, checklistItems = [], taskAttachmentName, taskAttachmentData, taskAttachmentMimeType, requiresSubmissionAttachment = false } = req.body || {};
    if (!departmentId || !assigneeUserId || !title) return res.status(400).json({ message: 'departmentId, assigneeUserId, and title are required.' });
    const taskAttachment = normalizeTaskAttachment(taskAttachmentName, taskAttachmentData, taskAttachmentMimeType);
    const reviewerId = reviewerUserId || req.user.id;
    const assigneeAllowed = await validateTaskAssigneeForScope(req, companyId, departmentId, assigneeUserId);
    const reviewerAllowed = await validateTaskReviewerForScope(req, companyId, reviewerId);
    if (!assigneeAllowed || !reviewerAllowed) return res.status(403).json({ message: 'Task assignee must belong to the selected department, and reviewer must be a valid scoped user.' });
    if (isDepartmentScopedManager(req) && departmentId !== req.user.departmentId) return res.status(403).json({ message: 'Managers can create tasks only for their own department.' });
    const id = uuidv4();
    await db.query(`INSERT INTO tasks (id, company_id, department_id, creator_user_id, assignee_user_id, reviewer_user_id, title, description, priority, due_at, status, progress_percent, task_attachment_name, task_attachment_data, task_attachment_mime_type, requires_submission_attachment) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'To Do', 0, ?, ?, ?, ?)`, [id, companyId, departmentId, req.user.id, assigneeUserId, reviewerId, title, description || null, priority || 'Medium', dueAt || null, taskAttachment.name, taskAttachment.data, taskAttachment.mimeType, requiresSubmissionAttachment ? 1 : 0]);
    await replaceTaskChecklist(id, Array.isArray(checklistItems) ? checklistItems : []);
    await logTaskActivity(id, req.user.id, 'TASK_CREATED', { title, assigneeUserId, reviewerUserId: reviewerId });
    await logActivity({ companyId, actorUserId: req.user.id, action: 'TASK_CREATED', entityType: 'task', entityId: id });
    return res.status(201).json({ message: 'Task created.', data: { id } });
  } catch (error) { return next(error); }
});

router.put('/companies/:companyId/tasks/:taskId', largeBody, async (req, res, next) => {
  try {
    await ensureTaskSchema();
    const { companyId, taskId } = req.params;
    if (!canAccessCompany(req, companyId)) return res.status(403).json({ message: 'Forbidden for this company.' });
    if (isDepartmentScopedManager(req) && !ensureManagerDepartmentScope(req, res)) return;
    const existing = await findTaskForScope(req, companyId, taskId);
    if (!existing) return res.status(404).json({ message: 'Task not found.' });
    const { departmentId, assigneeUserId, reviewerUserId, title, description, priority, dueAt, status, checklistItems, taskAttachmentName, taskAttachmentData, taskAttachmentMimeType, clearTaskAttachment, requiresSubmissionAttachment } = req.body || {};
    const nextDepartmentId = departmentId || existing.departmentId;
    const nextAssigneeUserId = assigneeUserId || existing.assigneeUserId;
    const nextReviewerUserId = reviewerUserId || existing.reviewerUserId || existing.creatorUserId;
    if (isDepartmentScopedManager(req) && nextDepartmentId !== req.user.departmentId) return res.status(403).json({ message: 'Managers can update only tasks in their own department.' });
    const assigneeAllowed = await validateTaskAssigneeForScope(req, companyId, nextDepartmentId, nextAssigneeUserId);
    const reviewerAllowed = await validateTaskReviewerForScope(req, companyId, nextReviewerUserId);
    if (!assigneeAllowed || !reviewerAllowed) return res.status(403).json({ message: 'Task assignee must stay inside the task department, and reviewer must remain a valid scoped user.' });
    const taskAttachment = normalizeTaskAttachment(taskAttachmentName, taskAttachmentData, taskAttachmentMimeType);
    const nextName = clearTaskAttachment ? null : taskAttachment.data ? taskAttachment.name : undefined;
    const nextData = clearTaskAttachment ? null : taskAttachment.data ? taskAttachment.data : undefined;
    const nextMime = clearTaskAttachment ? null : taskAttachment.data ? taskAttachment.mimeType : undefined;
    await db.query(`UPDATE tasks SET department_id=COALESCE(?, department_id), assignee_user_id=COALESCE(?, assignee_user_id), reviewer_user_id=?, title=COALESCE(?, title), description=COALESCE(?, description), priority=COALESCE(?, priority), due_at=?, status=COALESCE(?, status), task_attachment_name=COALESCE(?, task_attachment_name), task_attachment_data=COALESCE(?, task_attachment_data), task_attachment_mime_type=COALESCE(?, task_attachment_mime_type), requires_submission_attachment=COALESCE(?, requires_submission_attachment) WHERE id=? AND company_id=?`, [departmentId || null, assigneeUserId || null, nextReviewerUserId, title || null, description ?? null, priority || null, dueAt ?? existing.dueAt ?? null, status || null, nextName, nextData, nextMime, typeof requiresSubmissionAttachment === 'boolean' ? (requiresSubmissionAttachment ? 1 : 0) : null, taskId, companyId]);
    if (Array.isArray(checklistItems)) await replaceTaskChecklist(taskId, checklistItems);
    await logTaskActivity(taskId, req.user.id, 'TASK_UPDATED', { title: title || existing.title, status: status || existing.status });
    await logActivity({ companyId, actorUserId: req.user.id, action: 'TASK_UPDATED', entityType: 'task', entityId: taskId });
    return res.status(200).json({ message: 'Task updated.' });
  } catch (error) { return next(error); }
});

router.delete('/companies/:companyId/tasks/:taskId', async (req, res, next) => {
  try {
    await ensureTaskSchema();
    const { companyId, taskId } = req.params;
    if (!canAccessCompany(req, companyId)) return res.status(403).json({ message: 'Forbidden for this company.' });
    if (isDepartmentScopedManager(req) && !ensureManagerDepartmentScope(req, res)) return;
    const existing = await findTaskForScope(req, companyId, taskId);
    if (!existing) return res.status(404).json({ message: 'Task not found.' });
    if (existing.creatorUserId !== req.user.id) return res.status(403).json({ message: 'Only the task creator can delete this task.' });
    await logTaskActivity(taskId, req.user.id, 'TASK_DELETED', { title: existing.title || null });
    await db.query(`DELETE FROM tasks WHERE id=? AND company_id=?`, [taskId, companyId]);
    await logActivity({ companyId, actorUserId: req.user.id, action: 'TASK_DELETED', entityType: 'task', entityId: taskId });
    return res.status(200).json({ message: 'Task deleted.' });
  } catch (error) { return next(error); }
});

router.post('/companies/:companyId/tasks/:taskId/submit', largeBody, async (req, res, next) => {
  try {
    await ensureTaskSchema();
    const { companyId, taskId } = req.params;
    if (!canAccessCompany(req, companyId)) return res.status(403).json({ message: 'Forbidden for this company.' });
    const existing = await findTaskForScope(req, companyId, taskId);
    if (!existing) return res.status(404).json({ message: 'Task not found.' });
    const { submissionNote, submissionAttachmentName, submissionAttachmentData, submissionAttachmentMimeType } = req.body || {};
    const submissionAttachment = normalizeTaskAttachment(submissionAttachmentName, submissionAttachmentData, submissionAttachmentMimeType);
    if (Number(existing.requiresSubmissionAttachment || 0) === 1 && !submissionAttachment.data) return res.status(400).json({ message: 'A submission attachment is required for this task.' });
    await db.query(`UPDATE tasks SET status='Submitted', progress_percent=100, submission_note=?, submission_attachment_name=?, submission_attachment_data=?, submission_attachment_mime_type=?, submitted_at=NOW(), cancelled_at=NULL WHERE id=? AND company_id=?`, [submissionNote || null, submissionAttachment.name, submissionAttachment.data, submissionAttachment.mimeType, taskId, companyId]);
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
    if (![existing.creatorUserId, existing.reviewerUserId].includes(req.user.id) && req.user.role === 'manager') return res.status(403).json({ message: 'Only the task creator or reviewer can review this task.' });
    const { action = 'complete', qualityRating, qualityFeedback } = req.body || {};
    if (existing.status !== 'Submitted') return res.status(400).json({ message: 'Only submitted tasks can be reviewed.' });
    if (String(action).toLowerCase() === 'cancel') {
      await db.query(`UPDATE tasks SET status='Cancelled', cancelled_at=NOW() WHERE id=? AND company_id=?`, [taskId, companyId]);
      await logTaskActivity(taskId, req.user.id, 'TASK_CANCELLED', { qualityFeedback: qualityFeedback || '' });
      return res.status(200).json({ message: 'Task cancelled.' });
    }
    await db.query(`UPDATE tasks SET status='Completed', completed_at=NOW(), quality_rating=?, quality_feedback=?, cancelled_at=NULL WHERE id=? AND company_id=?`, [qualityRating == null || qualityRating === '' ? null : Number(qualityRating), qualityFeedback || null, taskId, companyId]);
    await logTaskActivity(taskId, req.user.id, 'TASK_COMPLETED', { qualityRating: qualityRating ?? null, qualityFeedback: qualityFeedback || '' });
    return res.status(200).json({ message: 'Task reviewed and completed.' });
  } catch (error) { return next(error); }
});

module.exports = router;
