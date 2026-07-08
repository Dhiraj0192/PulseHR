const express = require('express');
const db = require('../../config/db');
const { requireRoles } = require('../../middleware/auth');
const { canAccessCompany, normalizeDateInput } = require('../../lib/admin-helpers');
const { extractSqlFromResponse, normalizeSql, normalizeCompanyToken, validateReadOnlySql, extractTables, validateTables, enforceCompanyFilter, enforceLimit, appendDateFilter, appendDepartmentFilter, isCredentialQuestion, callLLM } = require('../../lib/ai-helpers');

const router = express.Router();

router.post('/companies/:companyId/ai-analyser/query', requireRoles('super_admin', 'hr_manager'), async (req, res, next) => {
  try {
    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey && (process.env.AI_PROVIDER || 'gemini').toLowerCase() === 'gemini') return res.status(500).json({ message: 'GEMINI_API_KEY is not configured.' });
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
      const retryPrompt = `\nReturn ONLY JSON: {"sql":"SELECT ..."}.\nQuestion: ${question}\n${schemaSummary}`;
      const retryResponse = await callLLM({ apiKey, prompt: retryPrompt });
      sql = extractSqlFromResponse(retryResponse);
      sql = normalizeCompanyToken(normalizeSql(sql));
      validationError = sql ? validateReadOnlySql(sql) : 'Unable to generate SQL.';
    }
    if (validationError) return res.status(200).json({ answer: "I couldn't confidently build a safe query. Please rephrase or be more specific (e.g., 'show attendance for March 2026').", sql: '', rowsPreview: [], citations: [] });

    const tables = extractTables(sql);
    const tableError = validateTables(tables);
    if (tableError) return res.status(400).json({ message: tableError });

    let params = [];
    let filtered = enforceCompanyFilter(sql, params, companyId);
    sql = filtered.sql; params = filtered.params;
    filtered = appendDateFilter(sql, params, fromDate, toDate);
    sql = filtered.sql; params = filtered.params;
    filtered = appendDepartmentFilter(sql, params, departmentId);
    sql = filtered.sql; params = filtered.params;
    sql = enforceLimit(sql, 200);

    const queryRows = await db.query(sql, params);
    const rowsPreview = queryRows.slice(0, 20);

    if (isCredentialQuestion(question)) {
      const answerText = rowsPreview.length
        ? `Passwords are stored securely and cannot be viewed. I can show account details for the user(s) found. If you need access, reset the password from Staffs or Departments.\n\nFound ${rowsPreview.length} matching account(s) in scope.`
        : `Passwords are stored securely and cannot be viewed. I did not find matching users in scope. You can reset credentials from Staffs or Departments.`;
      return res.status(200).json({ answer: answerText, sql, rowsPreview, citations: tables.map((t) => ({ table: t })) });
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
    return res.status(200).json({ answer: answerText, sql, rowsPreview, citations: tables.map((t) => ({ table: t })) });
  } catch (error) { return next(error); }
});

module.exports = router;
