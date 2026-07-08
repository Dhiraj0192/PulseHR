const db = require('../config/db');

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

let announcementOwnerColumnEnsured = false;
async function ensureAnnouncementOwnerColumn() {
  if (announcementOwnerColumnEnsured) return;
  await db.query(
    `ALTER TABLE announcements
     ADD COLUMN IF NOT EXISTS created_by_user_id CHAR(36) NULL`
  );
  announcementOwnerColumnEnsured = true;
}

let employeeSchemaEnsured = false;
async function ensureEmployeeSchema() {
  if (employeeSchemaEnsured) return;
  await db.query(
    `ALTER TABLE users
     ADD COLUMN IF NOT EXISTS avatar_image LONGTEXT NULL,
     ADD COLUMN IF NOT EXISTS shift_name VARCHAR(80) NULL,
     ADD COLUMN IF NOT EXISTS shift_start_time TIME NULL,
     ADD COLUMN IF NOT EXISTS shift_end_time TIME NULL`
  );
  await db.query(
    `ALTER TABLE companies
     ADD COLUMN IF NOT EXISTS required_documents_json LONGTEXT NULL`
  );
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
