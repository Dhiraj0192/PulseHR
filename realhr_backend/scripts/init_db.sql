CREATE DATABASE IF NOT EXISTS realhr CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
USE realhr;

CREATE TABLE IF NOT EXISTS companies (
  id CHAR(36) PRIMARY KEY,
  name VARCHAR(150) NOT NULL,
  office_latitude DECIMAL(10, 7) NULL,
  office_longitude DECIMAL(10, 7) NULL,
  office_radius_meters INT NULL DEFAULT 200,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS users (
  id CHAR(36) PRIMARY KEY,
  company_id CHAR(36) NOT NULL,
  employee_code VARCHAR(30) NOT NULL,
  full_name VARCHAR(120) NOT NULL,
  email VARCHAR(150) NOT NULL UNIQUE,
  password_hash VARCHAR(255) NOT NULL,
  role VARCHAR(50) NOT NULL,
  department VARCHAR(100) DEFAULT 'Human Resources',
  designation VARCHAR(100) DEFAULT 'HR Manager',
  phone VARCHAR(30) DEFAULT '-',
  is_active TINYINT(1) DEFAULT 1,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_users_company FOREIGN KEY (company_id) REFERENCES companies(id)
);

CREATE TABLE IF NOT EXISTS refresh_tokens (
  id CHAR(36) PRIMARY KEY,
  user_id CHAR(36) NOT NULL,
  jti CHAR(36) NOT NULL UNIQUE,
  expires_at DATETIME NOT NULL,
  revoked_at DATETIME NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_refresh_user FOREIGN KEY (user_id) REFERENCES users(id)
);

CREATE TABLE IF NOT EXISTS attendance (
  id CHAR(36) PRIMARY KEY,
  company_id CHAR(36) NOT NULL,
  user_id CHAR(36) NOT NULL,
  attendance_date DATE NOT NULL,
  check_in DATETIME NULL,
  check_out DATETIME NULL,
  check_in_lat DECIMAL(10, 7) NULL,
  check_in_lng DECIMAL(10, 7) NULL,
  late_arrival_minutes INT NULL DEFAULT 0,
  overtime_minutes INT NULL DEFAULT 0,
  status VARCHAR(30) NOT NULL DEFAULT 'Present',
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  UNIQUE KEY uniq_attendance_user_date (user_id, attendance_date),
  KEY idx_attendance_company_date (company_id, attendance_date),
  CONSTRAINT fk_attendance_company FOREIGN KEY (company_id) REFERENCES companies(id),
  CONSTRAINT fk_attendance_user FOREIGN KEY (user_id) REFERENCES users(id)
);

CREATE TABLE IF NOT EXISTS leaves (
  id CHAR(36) PRIMARY KEY,
  company_id CHAR(36) NOT NULL,
  user_id CHAR(36) NOT NULL,
  leave_type VARCHAR(50) NOT NULL,
  start_date DATE NOT NULL,
  end_date DATE NOT NULL,
  reason TEXT,
  status VARCHAR(30) NOT NULL DEFAULT 'Pending',
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  KEY idx_leaves_company_user (company_id, user_id),
  CONSTRAINT fk_leaves_company FOREIGN KEY (company_id) REFERENCES companies(id),
  CONSTRAINT fk_leaves_user FOREIGN KEY (user_id) REFERENCES users(id)
);

CREATE TABLE IF NOT EXISTS leave_balances (
  id CHAR(36) PRIMARY KEY,
  company_id CHAR(36) NOT NULL,
  user_id CHAR(36) NOT NULL UNIQUE,
  annual_balance INT NOT NULL DEFAULT 0,
  sick_balance INT NOT NULL DEFAULT 0,
  casual_balance INT NOT NULL DEFAULT 0,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT fk_leave_bal_company FOREIGN KEY (company_id) REFERENCES companies(id),
  CONSTRAINT fk_leave_bal_user FOREIGN KEY (user_id) REFERENCES users(id)
);

CREATE TABLE IF NOT EXISTS payroll_history (
  id CHAR(36) PRIMARY KEY,
  company_id CHAR(36) NOT NULL,
  user_id CHAR(36) NOT NULL,
  salary_month DATE NOT NULL,
  month_label VARCHAR(40) NOT NULL,
  gross_amount DECIMAL(12,2) NOT NULL,
  deduction_amount DECIMAL(12,2) NOT NULL,
  net_amount DECIMAL(12,2) NOT NULL,
  payment_type VARCHAR(50) NULL,
  payment_proof LONGTEXT NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  KEY idx_payroll_company_user (company_id, user_id),
  CONSTRAINT fk_payroll_company FOREIGN KEY (company_id) REFERENCES companies(id),
  CONSTRAINT fk_payroll_user FOREIGN KEY (user_id) REFERENCES users(id)
);

CREATE TABLE IF NOT EXISTS performance_cycles (
  id CHAR(36) PRIMARY KEY,
  company_id CHAR(36) NOT NULL,
  user_id CHAR(36) NOT NULL,
  title VARCHAR(150) NOT NULL,
  progress_percent INT NOT NULL DEFAULT 0,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  KEY idx_perf_company_user (company_id, user_id),
  CONSTRAINT fk_perf_company FOREIGN KEY (company_id) REFERENCES companies(id),
  CONSTRAINT fk_perf_user FOREIGN KEY (user_id) REFERENCES users(id)
);

CREATE TABLE IF NOT EXISTS announcements (
  id CHAR(36) PRIMARY KEY,
  company_id CHAR(36) NOT NULL,
  created_by_user_id CHAR(36) NULL,
  title VARCHAR(180) NOT NULL,
  message TEXT,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  KEY idx_announce_company (company_id),
  CONSTRAINT fk_ann_company FOREIGN KEY (company_id) REFERENCES companies(id)
);

ALTER TABLE companies
  ADD COLUMN IF NOT EXISTS code VARCHAR(30) NULL UNIQUE,
  ADD COLUMN IF NOT EXISTS industry VARCHAR(80) NULL,
  ADD COLUMN IF NOT EXISTS contact_email VARCHAR(150) NULL,
  ADD COLUMN IF NOT EXISTS contact_phone VARCHAR(30) NULL,
  ADD COLUMN IF NOT EXISTS address VARCHAR(255) NULL,
  ADD COLUMN IF NOT EXISTS required_documents_json LONGTEXT NULL,
  ADD COLUMN IF NOT EXISTS office_latitude DECIMAL(10, 7) NULL,
  ADD COLUMN IF NOT EXISTS office_longitude DECIMAL(10, 7) NULL,
  ADD COLUMN IF NOT EXISTS office_radius_meters INT NULL DEFAULT 200;

ALTER TABLE users
  ADD COLUMN IF NOT EXISTS department_id CHAR(36) NULL,
  ADD COLUMN IF NOT EXISTS manager_user_id CHAR(36) NULL,
  ADD COLUMN IF NOT EXISTS avatar_image LONGTEXT NULL,
  ADD COLUMN IF NOT EXISTS shift_name VARCHAR(80) NULL,
  ADD COLUMN IF NOT EXISTS shift_start_time TIME NULL,
  ADD COLUMN IF NOT EXISTS shift_end_time TIME NULL;

ALTER TABLE announcements
  ADD COLUMN IF NOT EXISTS created_by_user_id CHAR(36) NULL;

ALTER TABLE attendance
  ADD COLUMN IF NOT EXISTS late_arrival_minutes INT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS overtime_minutes INT NULL DEFAULT 0;

ALTER TABLE payroll_history
  ADD COLUMN IF NOT EXISTS payment_type VARCHAR(50) NULL,
  ADD COLUMN IF NOT EXISTS payment_proof LONGTEXT NULL;

CREATE TABLE IF NOT EXISTS departments (
  id CHAR(36) PRIMARY KEY,
  company_id CHAR(36) NOT NULL,
  name VARCHAR(120) NOT NULL,
  manager_user_id CHAR(36) NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  UNIQUE KEY uniq_department_name_per_company (company_id, name),
  KEY idx_departments_company (company_id),
  CONSTRAINT fk_departments_company FOREIGN KEY (company_id) REFERENCES companies(id)
);

CREATE TABLE IF NOT EXISTS sops (
  id CHAR(36) PRIMARY KEY,
  company_id CHAR(36) NOT NULL,
  title VARCHAR(180) NOT NULL,
  objective TEXT,
  scope TEXT,
  owner_department_id CHAR(36) NULL,
  owner_manager_id CHAR(36) NULL,
  status VARCHAR(40) NOT NULL DEFAULT 'Draft',
  version VARCHAR(20) NOT NULL DEFAULT '1.0',
  created_by CHAR(36) NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  KEY idx_sops_company (company_id),
  CONSTRAINT fk_sops_company FOREIGN KEY (company_id) REFERENCES companies(id)
);

CREATE TABLE IF NOT EXISTS activity_logs (
  id CHAR(36) PRIMARY KEY,
  company_id CHAR(36) NOT NULL,
  actor_user_id CHAR(36) NULL,
  action VARCHAR(80) NOT NULL,
  entity_type VARCHAR(80) NOT NULL,
  entity_id CHAR(36) NULL,
  details TEXT NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  KEY idx_activity_company_time (company_id, created_at),
  CONSTRAINT fk_activity_company FOREIGN KEY (company_id) REFERENCES companies(id)
);

CREATE TABLE IF NOT EXISTS employee_documents (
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
);

CREATE TABLE IF NOT EXISTS tasks (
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
);

CREATE TABLE IF NOT EXISTS task_checklist_items (
  id CHAR(36) PRIMARY KEY,
  task_id CHAR(36) NOT NULL,
  title VARCHAR(255) NOT NULL,
  sort_order INT NOT NULL DEFAULT 0,
  is_completed TINYINT(1) NOT NULL DEFAULT 0,
  completed_at DATETIME NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  KEY idx_task_checklist_task (task_id, sort_order),
  CONSTRAINT fk_task_checklist_task FOREIGN KEY (task_id) REFERENCES tasks(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS task_activity_logs (
  id CHAR(36) PRIMARY KEY,
  task_id CHAR(36) NOT NULL,
  actor_user_id CHAR(36) NULL,
  activity_type VARCHAR(80) NOT NULL,
  details TEXT NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  KEY idx_task_activity_task (task_id, created_at),
  CONSTRAINT fk_task_activity_task FOREIGN KEY (task_id) REFERENCES tasks(id) ON DELETE CASCADE
);

ALTER TABLE tasks
  ADD COLUMN IF NOT EXISTS task_attachment_name VARCHAR(255) NULL,
  ADD COLUMN IF NOT EXISTS task_attachment_data LONGTEXT NULL,
  ADD COLUMN IF NOT EXISTS task_attachment_mime_type VARCHAR(120) NULL,
  ADD COLUMN IF NOT EXISTS requires_submission_attachment TINYINT(1) NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS submission_attachment_name VARCHAR(255) NULL,
  ADD COLUMN IF NOT EXISTS submission_attachment_data LONGTEXT NULL,
  ADD COLUMN IF NOT EXISTS submission_attachment_mime_type VARCHAR(120) NULL;
