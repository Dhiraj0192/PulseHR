const db = require('../config/db');

// Helper: add a column only if it doesn't already exist
async function addColumnIfMissing(table, column, definition) {
  try {
    const rows = await db.query(
      `SELECT COLUMN_NAME FROM INFORMATION_SCHEMA.COLUMNS
       WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = ? AND COLUMN_NAME = ?`,
      [table, column]
    );
    if (rows.length === 0) {
      await db.query(`ALTER TABLE \`${table}\` ADD COLUMN \`${column}\` ${definition}`);
    }
  } catch (err) {
    console.warn(`[schema] Could not add ${table}.${column}:`, err.message);
  }
}

let payrollColumnsEnsured = false;
async function ensurePayrollColumns() {
  if (payrollColumnsEnsured) return;
  await addColumnIfMissing('payroll_history', 'payment_type', 'VARCHAR(50) NULL');
  await addColumnIfMissing('payroll_history', 'payment_proof', 'LONGTEXT NULL');
  payrollColumnsEnsured = true;
}

let employeeDocumentsEnsured = false;
async function ensureEmployeeDocumentsTable() {
  if (employeeDocumentsEnsured) return;
  try {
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
  } catch (err) {
    console.warn('[schema] ensureEmployeeDocumentsTable:', err.message);
  }
  employeeDocumentsEnsured = true;
}

let userScheduleColumnsEnsured = false;
async function ensureUserScheduleColumns() {
  if (userScheduleColumnsEnsured) return;
  await addColumnIfMissing('users', 'shift_name', 'VARCHAR(80) NULL');
  await addColumnIfMissing('users', 'shift_start_time', 'TIME NULL');
  await addColumnIfMissing('users', 'shift_end_time', 'TIME NULL');
  userScheduleColumnsEnsured = true;
}

let userAvatarColumnEnsured = false;
async function ensureUserAvatarColumn() {
  if (userAvatarColumnEnsured) return;
  await addColumnIfMissing('users', 'avatar_image', 'LONGTEXT NULL');
  userAvatarColumnEnsured = true;
}

let attendanceMetricsColumnsEnsured = false;
async function ensureAttendanceMetricsColumns() {
  if (attendanceMetricsColumnsEnsured) return;
  await addColumnIfMissing('attendance', 'late_arrival_minutes', 'INT NULL DEFAULT 0');
  await addColumnIfMissing('attendance', 'overtime_minutes', 'INT NULL DEFAULT 0');
  attendanceMetricsColumnsEnsured = true;
}

let announcementOwnerColumnEnsured = false;
async function ensureAnnouncementOwnerColumn() {
  if (announcementOwnerColumnEnsured) return;
  await addColumnIfMissing('announcements', 'created_by_user_id', 'CHAR(36) NULL');
  announcementOwnerColumnEnsured = true;
}

let employeeSchemaEnsured = false;
async function ensureEmployeeSchema() {
  if (employeeSchemaEnsured) return;
  await addColumnIfMissing('users', 'avatar_image', 'LONGTEXT NULL');
  await addColumnIfMissing('users', 'shift_name', 'VARCHAR(80) NULL');
  await addColumnIfMissing('users', 'shift_start_time', 'TIME NULL');
  await addColumnIfMissing('users', 'shift_end_time', 'TIME NULL');
  await addColumnIfMissing('companies', 'required_documents_json', 'LONGTEXT NULL');
  await ensureEmployeeDocumentsTable();
  employeeSchemaEnsured = true;
}

module.exports = {
  ensurePayrollColumns,
  ensureEmployeeDocumentsTable,
  ensureUserScheduleColumns,
  ensureUserAvatarColumn,
  ensureAttendanceMetricsColumns,
  ensureAnnouncementOwnerColumn,
  ensureEmployeeSchema,
};
