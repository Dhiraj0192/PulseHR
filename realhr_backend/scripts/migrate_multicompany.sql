USE realhr;

ALTER TABLE companies
  ADD COLUMN IF NOT EXISTS code VARCHAR(30) NULL UNIQUE,
  ADD COLUMN IF NOT EXISTS industry VARCHAR(80) NULL,
  ADD COLUMN IF NOT EXISTS contact_email VARCHAR(150) NULL,
  ADD COLUMN IF NOT EXISTS contact_phone VARCHAR(30) NULL,
  ADD COLUMN IF NOT EXISTS address VARCHAR(255) NULL,
  ADD COLUMN IF NOT EXISTS office_latitude DECIMAL(10, 7) NULL,
  ADD COLUMN IF NOT EXISTS office_longitude DECIMAL(10, 7) NULL,
  ADD COLUMN IF NOT EXISTS office_radius_meters INT NULL DEFAULT 200;

ALTER TABLE users
  ADD COLUMN IF NOT EXISTS department_id CHAR(36) NULL,
  ADD COLUMN IF NOT EXISTS manager_user_id CHAR(36) NULL;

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
