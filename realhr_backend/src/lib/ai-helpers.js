function extractSqlFromResponse(text) {
  if (!text) return '';
  try { const p = JSON.parse(text); if (p && typeof p.sql === 'string') return p.sql.trim(); } catch (_) {}
  const raw = String(text);
  const jsonBlock = raw.match(/```json\s*([\s\S]*?)```/i);
  if (jsonBlock) { try { const p = JSON.parse(jsonBlock[1]); if (p && typeof p.sql === 'string') return p.sql.trim(); } catch (_) {} }
  const codeBlock = raw.match(/```sql\s*([\s\S]*?)```/i);
  if (codeBlock) return codeBlock[1].trim();
  const genericBlock = raw.match(/```([\s\S]*?)```/);
  if (genericBlock) { const possible = genericBlock[1].trim(); if (possible.toLowerCase().includes('select')) return possible; }
  const inlineJson = raw.match(/\{\s*"sql"\s*:\s*"([\s\S]*?)"\s*\}/i);
  if (inlineJson) return inlineJson[1].replace(/\\"/g, '"').trim();
  const selectMatch = raw.match(/select[\s\S]*/i);
  if (selectMatch) return selectMatch[0].split('```')[0].trim();
  const lines = raw.split('\n').map((l) => l.trim()).filter(Boolean);
  const firstSelect = lines.find((l) => l.toLowerCase().startsWith('select'));
  return firstSelect || lines[0] || '';
}

function normalizeSql(sql) {
  let value = String(sql || '').trim();
  if (value.endsWith(';')) value = value.slice(0, -1).trim();
  return value.replace(/\s+/g, ' ');
}

function normalizeCompanyToken(sql) {
  if (!sql) return sql;
  return sql.replace(/\[\s*company_id\s*\]/gi, '?').replace(/\{\s*company_id\s*\}/gi, '?')
    .replace(/\$\s*company_id\s*/gi, '?').replace(/\[\s*COMPANY_ID\s*\]/gi, '?')
    .replace(/\{\s*COMPANY_ID\s*\}/gi, '?').replace(/'your_company_id'/gi, '?');
}

function validateReadOnlySql(sql) {
  const normalized = normalizeSql(sql).toLowerCase();
  if (!normalized.startsWith('select')) return 'Only SELECT queries are allowed.';
  if (!/\bfrom\b/i.test(normalized)) return 'Query must include a FROM clause.';
  if (/--|\/\*/.test(sql)) return 'SQL contains forbidden tokens.';
  if (/;/.test(sql)) return 'Multi-statement queries are not allowed.';
  const forbidden = ['insert ', 'update ', 'delete ', 'drop ', 'alter ', 'truncate ', 'create ', 'union '];
  if (forbidden.some((kw) => normalized.includes(kw))) return 'SQL contains forbidden statement.';
  return null;
}

function extractTables(sql) {
  const tables = [];
  const regex = /\b(from|join)\s+([a-zA-Z0-9_]+)/gi;
  let match;
  while ((match = regex.exec(sql))) tables.push(match[2]);
  return tables;
}

const ALLOWED_TABLES = new Set([
  'users', 'attendance', 'leaves', 'payroll_history', 'tasks',
  'performance_cycles', 'employee_documents', 'announcements', 'departments', 'companies',
]);

const BLOCKED_TABLES = new Set([
  'information_schema', 'performance_schema', 'mysql', 'sys',
  'refresh_tokens', 'activity_logs',
]);

function validateTables(tables) {
  if (!tables.length) return 'Query references no tables.';
  for (const t of tables) {
    const lower = t.toLowerCase();
    if (BLOCKED_TABLES.has(lower)) return `Access to table '${t}' is not allowed.`;
    if (!ALLOWED_TABLES.has(lower)) return `Query references unsupported table '${t}'.`;
  }
  return null;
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
  if (placeholderMatches.length) return { sql, params: [...params, ...Array(placeholderMatches.length).fill(companyId)] };
  const literalMatches = normalized.match(/company_id\s*=\s*'[^']*'/gi) || [];
  if (literalMatches.length) {
    let updatedSql = sql.replace(/company_id\s*=\s*'[^']*'/gi, 'company_id=?');
    return { sql: updatedSql, params: [...params, ...Array(literalMatches.length).fill(companyId)] };
  }
  const orderMatch = normalized.match(/\border\s+by\b/i);
  const limitMatch = normalized.match(/\blimit\b/i);
  const insertAt = orderMatch ? orderMatch.index : limitMatch ? limitMatch.index : normalized.length;
  const head = sql.slice(0, insertAt).trimEnd();
  const tail = sql.slice(insertAt).trimStart();
  if (/\bwhere\b/i.test(head)) return { sql: `${head} AND ${companyRef}=? ${tail}`.trim(), params: [...params, companyId] };
  return { sql: `${head} WHERE ${companyRef}=? ${tail}`.trim(), params: [...params, companyId] };
}

function enforceLimit(sql, limit = 200) {
  if (/\blimit\b/i.test(sql)) return sql;
  return `${sql} LIMIT ${limit}`;
}

function appendDateFilter(sql, params, fromDate, toDate) {
  if (!fromDate && !toDate) return { sql, params };
  const normalized = normalizeSql(sql).toLowerCase();
  const dateColumn = normalized.includes('attendance_date') ? 'attendance_date'
    : normalized.includes('salary_month') ? 'salary_month'
    : normalized.includes('start_date') ? 'start_date'
    : normalized.includes('created_at') ? 'created_at' : null;
  if (!dateColumn) return { sql, params };
  const orderMatch = normalized.match(/\border\s+by\b/i);
  const limitMatch = normalized.match(/\blimit\b/i);
  const insertAt = orderMatch ? orderMatch.index : limitMatch ? limitMatch.index : normalized.length;
  const head = sql.slice(0, insertAt).trimEnd();
  const tail = sql.slice(insertAt).trimStart();
  let nextSql = !/where/i.test(head) ? `${head} WHERE ${dateColumn} >= ? ${tail}`.trim() : `${head} AND ${dateColumn} >= ? ${tail}`.trim();
  params.push(fromDate || toDate);
  if (toDate && toDate !== fromDate) { nextSql = `${nextSql} AND ${dateColumn} <= ?`; params.push(toDate); }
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
  if (/where/i.test(head)) return { sql: `${head} AND department_id=? ${tail}`.trim(), params: [...params, departmentId] };
  return { sql: `${head} WHERE department_id=? ${tail}`.trim(), params: [...params, departmentId] };
}

function isCredentialQuestion(question) {
  const q = String(question || '').toLowerCase();
  return q.includes('password') || q.includes('credential') || q.includes('login credentials');
}

async function callGemini({ apiKey, prompt }) {
  const model = process.env.GEMINI_MODEL || 'gemini-2.5-flash';
  const res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${apiKey}`, {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ contents: [{ role: 'user', parts: [{ text: prompt }] }], generationConfig: { temperature: 0.2, maxOutputTokens: 600 } }),
  });
  const data = await res.json();
  if (!res.ok) { const err = new Error(data?.error?.message || 'Gemini API error'); err.status = res.status || 502; throw err; }
  return data?.candidates?.[0]?.content?.parts?.map((p) => p.text).join('\n') || '';
}

async function callOllama({ prompt }) {
  const baseUrl = process.env.OLLAMA_BASE_URL || 'http://localhost:11434';
  const model = process.env.OLLAMA_MODEL || 'llama3.1';
  const res = await fetch(`${baseUrl.replace(/\/$/, '')}/api/generate`, {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ model, prompt, stream: false, options: { temperature: 0.2 } }),
  });
  if (!res.ok) { const text = await res.text(); const err = new Error(text || 'Ollama API error'); err.status = res.status || 502; throw err; }
  const data = await res.json();
  return data?.response || '';
}

async function callLLM({ apiKey, prompt }) {
  const provider = (process.env.AI_PROVIDER || 'gemini').toLowerCase();
  if (provider === 'ollama') return callOllama({ prompt });
  try { return await callGemini({ apiKey, prompt }); } catch (error) {
    const message = String(error?.message || '').toLowerCase();
    if ((error?.status === 429 || message.includes('quota')) && process.env.OLLAMA_BASE_URL) return callOllama({ prompt });
    throw error;
  }
}

module.exports = {
  extractSqlFromResponse, normalizeSql, normalizeCompanyToken, validateReadOnlySql,
  extractTables, ALLOWED_TABLES, BLOCKED_TABLES, validateTables,
  enforceCompanyFilter, enforceLimit, appendDateFilter, appendDepartmentFilter,
  isCredentialQuestion, callGemini, callOllama, callLLM,
};
