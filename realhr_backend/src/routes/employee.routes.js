const express = require('express');
const db = require('../config/db');
const { authRequired } = require('../middleware/auth');
const { v4: uuidv4 } = require('uuid');

const router = express.Router();

router.use(authRequired);

const { ensureEmployeeSchema } = require('../lib/schema-helpers');
const { ensureTaskSchema, findAssignedTask, logTaskActivity, normalizeTaskAttachment } = require('../lib/task-helpers');

function parseRequiredDocuments(raw) {
  if (!raw) return [];
  try {
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed)) {
      return parsed
        .map((item) => String(item).trim())
        .filter((item) => item.length > 0);
    }
  } catch (_) {}
  return [];
}

router.get('/me', async (req, res, next) => {
  try {
    await ensureEmployeeSchema();
    const rows = await db.query(
      `SELECT id,
              company_id AS companyId,
              department_id AS departmentId,
              role,
              full_name AS name,
              employee_code AS employeeCode,
              department,
              designation,
              phone,
              email,
              avatar_image AS avatarImage,
              shift_name AS shiftName,
              TIME_FORMAT(shift_start_time, '%H:%i') AS shiftStartTime,
              TIME_FORMAT(shift_end_time, '%H:%i') AS shiftEndTime
       FROM users
       WHERE id = ? AND company_id = ?
       LIMIT 1`,
      [req.user.id, req.user.companyId]
    );

    if (rows.length === 0) {
      return res.status(404).json({ message: 'Profile not found.' });
    }

    const [company] = await db.query(
      `SELECT required_documents_json AS requiredDocumentsJson
       FROM companies
       WHERE id = ?
       LIMIT 1`,
      [req.user.companyId]
    );
    const requiredDocuments = parseRequiredDocuments(company?.requiredDocumentsJson);
    return res.status(200).json({
      data: {
        ...rows[0],
        requiredDocuments,
      },
    });
  } catch (error) {
    return next(error);
  }
});

router.put('/me/avatar', async (req, res, next) => {
  try {
    await ensureEmployeeSchema();
    const { avatarImage } = req.body || {};
    if (!avatarImage) {
      return res.status(400).json({ message: 'avatarImage is required.' });
    }
    await db.query(
      `UPDATE users
       SET avatar_image=?
       WHERE id=? AND company_id=?`,
      [avatarImage, req.user.id, req.user.companyId]
    );
    return res.status(200).json({ message: 'Avatar updated.' });
  } catch (error) {
    return next(error);
  }
});

router.get('/required-documents', async (req, res, next) => {
  try {
    await ensureEmployeeSchema();
    const [company] = await db.query(
      `SELECT required_documents_json AS requiredDocumentsJson
       FROM companies
       WHERE id = ?
       LIMIT 1`,
      [req.user.companyId]
    );
    const docs = parseRequiredDocuments(company?.requiredDocumentsJson);
    const fallback = ['Citizenship', 'CV', 'Certificates'];
    return res.status(200).json({ data: docs.length ? docs : fallback });
  } catch (error) {
    return next(error);
  }
});

router.get('/documents', async (req, res, next) => {
  try {
    await ensureEmployeeSchema();
    const rows = await db.query(
      `SELECT id,
              document_type AS documentType,
              file_name AS fileName,
              file_data AS fileData,
              uploaded_at AS uploadedAt
       FROM employee_documents
       WHERE company_id=? AND user_id=?
       ORDER BY uploaded_at DESC
       LIMIT 200`,
      [req.user.companyId, req.user.id]
    );
    return res.status(200).json({ data: rows });
  } catch (error) {
    return next(error);
  }
});

router.post('/documents', async (req, res, next) => {
  try {
    await ensureEmployeeSchema();
    const { documentType, fileName, fileData } = req.body || {};
    if (!documentType || !fileData) {
      return res.status(400).json({ message: 'documentType and fileData are required.' });
    }
    const id = uuidv4();
    await db.query(
      `INSERT INTO employee_documents (id, company_id, user_id, document_type, file_name, file_data)
       VALUES (?, ?, ?, ?, ?, ?)`,
      [id, req.user.companyId, req.user.id, documentType, fileName || null, fileData]
    );
    return res.status(201).json({ message: 'Document uploaded.', data: { id } });
  } catch (error) {
    return next(error);
  }
});

router.get('/directory', async (req, res, next) => {
  try {
    await ensureEmployeeSchema();
    const rows = await db.query(
      `SELECT u.id,
              u.full_name AS name,
              u.avatar_image AS avatarImage,
              u.email,
              u.phone,
              COALESCE(u.department, '-') AS department,
              u.designation,
              m.full_name AS managerName,
              CASE
                WHEN a.check_in_lat IS NOT NULL AND a.check_in_lng IS NOT NULL
                  THEN CONCAT(a.check_in_lat, ', ', a.check_in_lng)
                ELSE '-'
              END AS location
       FROM users u
       LEFT JOIN users m ON m.id = u.manager_user_id
       LEFT JOIN attendance a
         ON a.user_id = u.id
        AND a.company_id = u.company_id
        AND a.attendance_date = (
          SELECT MAX(a2.attendance_date)
          FROM attendance a2
          WHERE a2.user_id = u.id AND a2.company_id = u.company_id
        )
       WHERE u.company_id=? AND u.is_active=1
       ORDER BY u.full_name ASC`,
      [req.user.companyId]
    );
    return res.status(200).json({ data: rows });
  } catch (error) {
    return next(error);
  }
});

router.get('/tasks', async (req, res, next) => {
  try {
    await ensureTaskSchema();
    const rows = await db.query(
      `SELECT t.id,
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
              t.quality_rating AS qualityRating,
              t.quality_feedback AS qualityFeedback,
              t.created_at AS createdAt,
              d.name AS departmentName,
              cu.full_name AS creatorName,
              ru.full_name AS reviewerName,
              COUNT(ci.id) AS checklistTotal,
              SUM(CASE WHEN ci.is_completed = 1 THEN 1 ELSE 0 END) AS checklistCompleted
       FROM tasks t
       INNER JOIN departments d ON d.id = t.department_id
       INNER JOIN users cu ON cu.id = t.creator_user_id
       LEFT JOIN users ru ON ru.id = t.reviewer_user_id
       LEFT JOIN task_checklist_items ci ON ci.task_id = t.id
       WHERE t.company_id=? AND t.assignee_user_id=?
       GROUP BY t.id, d.name, cu.full_name, ru.full_name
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
      [req.user.companyId, req.user.id]
    );
    return res.status(200).json({ data: rows });
  } catch (error) {
    return next(error);
  }
});

router.get('/tasks/:taskId', async (req, res, next) => {
  try {
    await ensureTaskSchema();
    const task = await findAssignedTask(req.user.companyId, req.user.id, req.params.taskId);
    if (!task) return res.status(404).json({ message: 'Task not found.' });
    const [detail] = await db.query(
      `SELECT t.id,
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
              t.quality_rating AS qualityRating,
              t.quality_feedback AS qualityFeedback,
              t.created_at AS createdAt,
              d.name AS departmentName,
              cu.full_name AS creatorName,
              ru.full_name AS reviewerName
       FROM tasks t
       INNER JOIN departments d ON d.id = t.department_id
       INNER JOIN users cu ON cu.id = t.creator_user_id
       LEFT JOIN users ru ON ru.id = t.reviewer_user_id
       WHERE t.id=? AND t.company_id=? LIMIT 1`,
      [req.params.taskId, req.user.companyId]
    );
    const checklist = await db.query(
      `SELECT id,
              title,
              sort_order AS sortOrder,
              is_completed AS isCompleted,
              completed_at AS completedAt
       FROM task_checklist_items
       WHERE task_id=?
       ORDER BY sort_order ASC, created_at ASC`,
      [req.params.taskId]
    );
    return res.status(200).json({ data: { ...detail, checklist } });
  } catch (error) {
    return next(error);
  }
});

router.put('/tasks/:taskId/start', async (req, res, next) => {
  try {
    await ensureTaskSchema();
    const task = await findAssignedTask(req.user.companyId, req.user.id, req.params.taskId);
    if (!task) return res.status(404).json({ message: 'Task not found.' });
    if (['Completed', 'Cancelled', 'Submitted'].includes(task.status)) {
      return res.status(400).json({ message: 'This task cannot be started from its current status.' });
    }
    await db.query(
      `UPDATE tasks
       SET status='In Progress',
           progress_percent=GREATEST(progress_percent, 10),
           cancelled_at=NULL
       WHERE id=? AND company_id=?`,
      [req.params.taskId, req.user.companyId]
    );
    await logTaskActivity(req.params.taskId, req.user.id, 'TASK_STARTED', {});
    return res.status(200).json({ message: 'Task marked in progress.' });
  } catch (error) {
    return next(error);
  }
});

router.put('/tasks/:taskId/checklist/:itemId', async (req, res, next) => {
  try {
    await ensureTaskSchema();
    const task = await findAssignedTask(req.user.companyId, req.user.id, req.params.taskId);
    if (!task) return res.status(404).json({ message: 'Task not found.' });
    if (['Completed', 'Cancelled', 'Submitted'].includes(task.status)) {
      return res.status(400).json({ message: 'Checklist is read-only for this task status.' });
    }
    const { isCompleted } = req.body || {};
    await db.query(
      `UPDATE task_checklist_items
       SET is_completed=?, completed_at=?
       WHERE id=? AND task_id=?`,
      [isCompleted ? 1 : 0, isCompleted ? new Date() : null, req.params.itemId, req.params.taskId]
    );
    const [totals] = await db.query(
      `SELECT COUNT(*) AS total,
              SUM(CASE WHEN is_completed = 1 THEN 1 ELSE 0 END) AS completed
       FROM task_checklist_items
       WHERE task_id=?`,
      [req.params.taskId]
    );
    const total = Number(totals?.total || 0);
    const completed = Number(totals?.completed || 0);
    const progressPercent = total > 0 ? Math.round((completed / total) * 100) : 0;
    await db.query(
      `UPDATE tasks SET progress_percent=? WHERE id=? AND company_id=?`,
      [progressPercent, req.params.taskId, req.user.companyId]
    );
    await logTaskActivity(req.params.taskId, req.user.id, 'CHECKLIST_UPDATED', { itemId: req.params.itemId, isCompleted: Boolean(isCompleted) });
    return res.status(200).json({ message: 'Checklist updated.', data: { progressPercent } });
  } catch (error) {
    return next(error);
  }
});

router.put('/tasks/:taskId/submit', async (req, res, next) => {
  try {
    await ensureTaskSchema();
    const task = await findAssignedTask(req.user.companyId, req.user.id, req.params.taskId);
    if (!task) return res.status(404).json({ message: 'Task not found.' });
    if (['Completed', 'Cancelled', 'Submitted'].includes(task.status)) {
      return res.status(400).json({ message: 'This task cannot be submitted from its current status.' });
    }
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
      Number(task.requiresSubmissionAttachment || 0) === 1 &&
      !submissionAttachment.data
    ) {
      return res.status(400).json({ message: 'This task requires a submission attachment.' });
    }
    await db.query(
      `UPDATE tasks
       SET status='Submitted',
           progress_percent=100,
           submission_note=?,
           submission_attachment_name=?,
           submission_attachment_data=?,
           submission_attachment_mime_type=?,
           submitted_at=NOW()
       WHERE id=? AND company_id=?`,
      [
        submissionNote || null,
        submissionAttachment.name,
        submissionAttachment.data,
        submissionAttachment.mimeType,
        req.params.taskId,
        req.user.companyId,
      ]
    );
    await logTaskActivity(req.params.taskId, req.user.id, 'TASK_SUBMITTED', { submissionNote: submissionNote || '' });
    return res.status(200).json({ message: 'Task submitted for review.' });
  } catch (error) {
    return next(error);
  }
});

module.exports = router;
