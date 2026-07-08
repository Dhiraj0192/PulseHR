const bcrypt = require('bcrypt');
const { v4: uuidv4 } = require('uuid');
const db = require('../src/config/db');

async function seed() {
  const companyId = '11111111-1111-1111-1111-111111111111';
  const userId = '22222222-2222-2222-2222-222222222222';
  const adminId = '33333333-3333-3333-3333-333333333333';
  const managerId = '44444444-4444-4444-4444-444444444444';
  const hrDepartmentId = '55555555-5555-5555-5555-555555555555';

  const passwordHash = await bcrypt.hash('Password@123', 12);
  const adminPasswordHash = await bcrypt.hash('Admin@123', 12);
  const managerPasswordHash = await bcrypt.hash('Manager@123', 12);

  await db.query(
     `INSERT INTO companies (id, name, office_latitude, office_longitude, office_radius_meters)
     VALUES (?, ?, ?, ?, ?)
     ON DUPLICATE KEY UPDATE name = VALUES(name), office_latitude = VALUES(office_latitude), office_longitude = VALUES(office_longitude), office_radius_meters = VALUES(office_radius_meters)`,
    [companyId, 'SmartOffice Demo Company', 27.7172, 85.324, 200]
  );

  await db.query(
    `INSERT INTO users
      (id, company_id, employee_code, full_name, email, password_hash, role, department, designation, phone, is_active)
     VALUES
      (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1)
     ON DUPLICATE KEY UPDATE
      full_name = VALUES(full_name),
      email = VALUES(email),
      employee_code = VALUES(employee_code),
      password_hash = VALUES(password_hash),
      role = VALUES(role),
      department = VALUES(department),
      designation = VALUES(designation),
      phone = VALUES(phone),
      is_active = VALUES(is_active)`,
    [
      adminId,
      companyId,
      'RH-0001',
      'System Admin',
      'admin@smartoffice.com',
      adminPasswordHash,
      'super_admin',
      'Administration',
      'Platform Administrator',
      '+977-9811111111'
    ]
  );

  await db.query(
    `INSERT INTO users
      (id, company_id, employee_code, full_name, email, password_hash, role, department, designation, phone, is_active)
     VALUES
      (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1)
     ON DUPLICATE KEY UPDATE
      full_name = VALUES(full_name),
      email = VALUES(email),
      employee_code = VALUES(employee_code),
      password_hash = VALUES(password_hash),
      role = VALUES(role),
      department = VALUES(department),
      designation = VALUES(designation),
      phone = VALUES(phone),
      is_active = VALUES(is_active)`,
    [
      userId,
      companyId,
      'RH-1182',
      'Aarav Sharma',
      'hr.manager@smartoffice.com',
      passwordHash,
      'hr_manager',
      'Human Resources',
      'HR Manager',
      '+977-9800000000'
    ]
  );

  await db.query(
    `INSERT INTO users
      (id, company_id, employee_code, full_name, email, password_hash, role, department, designation, phone, is_active)
     VALUES
      (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1)
     ON DUPLICATE KEY UPDATE
      full_name = VALUES(full_name),
      email = VALUES(email),
      employee_code = VALUES(employee_code),
      password_hash = VALUES(password_hash),
      role = VALUES(role),
      department = VALUES(department),
      designation = VALUES(designation),
      phone = VALUES(phone),
      is_active = VALUES(is_active)`,
    [
      managerId,
      companyId,
      'RH-2201',
      'Maya Thapa',
      'manager@smartoffice.com',
      managerPasswordHash,
      'manager',
      'Human Resources',
      'Department Manager',
      '+977-9822222222'
    ]
  );

  await db.query(
    `INSERT INTO departments (id, company_id, name, manager_user_id)
     VALUES (?, ?, ?, ?)
     ON DUPLICATE KEY UPDATE
      manager_user_id = VALUES(manager_user_id)`,
    [hrDepartmentId, companyId, 'Human Resources', managerId]
  );

  await db.query(
    `UPDATE users
     SET department_id = ?, manager_user_id = ?
     WHERE id = ?`,
    [hrDepartmentId, managerId, userId]
  );

  await db.query(
    `UPDATE users
     SET department_id = ?
     WHERE id = ?`,
    [hrDepartmentId, managerId]
  );

  await db.query(
    `INSERT INTO leave_balances (id, company_id, user_id, annual_balance, sick_balance, casual_balance)
     VALUES (?, ?, ?, 10, 6, 4)
     ON DUPLICATE KEY UPDATE
      annual_balance = VALUES(annual_balance),
      sick_balance = VALUES(sick_balance),
      casual_balance = VALUES(casual_balance)`,
    [uuidv4(), companyId, userId]
  );

  await db.query(`DELETE FROM attendance WHERE user_id = ?`, [userId]);
  await db.query(
    `INSERT INTO attendance (id, company_id, user_id, attendance_date, check_in, check_out, check_in_lat, check_in_lng, status)
     VALUES
      (?, ?, ?, DATE_SUB(CURDATE(), INTERVAL 2 DAY), DATE_SUB(NOW(), INTERVAL 2 DAY) + INTERVAL 9 HOUR, DATE_SUB(NOW(), INTERVAL 2 DAY) + INTERVAL 18 HOUR, 27.7172, 85.3240, 'Present'),
      (?, ?, ?, DATE_SUB(CURDATE(), INTERVAL 1 DAY), DATE_SUB(NOW(), INTERVAL 1 DAY) + INTERVAL 9 HOUR, DATE_SUB(NOW(), INTERVAL 1 DAY) + INTERVAL 18 HOUR, 27.7172, 85.3240, 'Present')`,
    [uuidv4(), companyId, userId, uuidv4(), companyId, userId]
  );

  await db.query(`DELETE FROM sops WHERE company_id = ?`, [companyId]);
  await db.query(
    `INSERT INTO sops
      (id, company_id, title, objective, scope, owner_department_id, owner_manager_id, status, version, created_by)
     VALUES
      (?, ?, 'Attendance Process SOP', 'Ensure accurate daily attendance', 'All full-time staff', ?, ?, 'Published', '1.0', ?),
      (?, ?, 'Leave Approval SOP', 'Standardize leave processing', 'Managers and HR approvers', ?, ?, 'Draft', '0.9', ?)`,
    [
      uuidv4(),
      companyId,
      hrDepartmentId,
      managerId,
      adminId,
      uuidv4(),
      companyId,
      hrDepartmentId,
      managerId,
      adminId
    ]
  );

  await db.query(`DELETE FROM leaves WHERE user_id = ?`, [userId]);
  await db.query(
    `INSERT INTO leaves (id, company_id, user_id, leave_type, start_date, end_date, reason, status)
     VALUES
      (?, ?, ?, 'Sick Leave', DATE_ADD(CURDATE(), INTERVAL 7 DAY), DATE_ADD(CURDATE(), INTERVAL 7 DAY), 'Medical appointment', 'Pending HR Approval'),
      (?, ?, ?, 'Annual Leave', DATE_ADD(CURDATE(), INTERVAL 20 DAY), DATE_ADD(CURDATE(), INTERVAL 22 DAY), 'Family event', 'Approved')`,
    [uuidv4(), companyId, userId, uuidv4(), companyId, userId]
  );

  await db.query(`DELETE FROM payroll_history WHERE user_id = ?`, [userId]);
  await db.query(
    `INSERT INTO payroll_history (id, company_id, user_id, salary_month, month_label, gross_amount, deduction_amount, net_amount)
     VALUES
      (?, ?, ?, DATE_SUB(CURDATE(), INTERVAL 1 MONTH), DATE_FORMAT(DATE_SUB(CURDATE(), INTERVAL 1 MONTH), '%M %Y'), 108000, 16280, 91720),
      (?, ?, ?, DATE_SUB(CURDATE(), INTERVAL 2 MONTH), DATE_FORMAT(DATE_SUB(CURDATE(), INTERVAL 2 MONTH), '%M %Y'), 105000, 15860, 89140)`,
    [uuidv4(), companyId, userId, uuidv4(), companyId, userId]
  );

  await db.query(`DELETE FROM performance_cycles WHERE user_id = ?`, [userId]);
  await db.query(
    `INSERT INTO performance_cycles (id, company_id, user_id, title, progress_percent)
     VALUES
      (?, ?, ?, 'Recruitment Cycle Time', 72),
      (?, ?, ?, 'Attendance Compliance', 88),
      (?, ?, ?, 'Training Completion', 63)`,
    [
      uuidv4(),
      companyId,
      userId,
      uuidv4(),
      companyId,
      userId,
      uuidv4(),
      companyId,
      userId
    ]
  );

  await db.query(`DELETE FROM announcements WHERE company_id = ?`, [companyId]);
  await db.query(
    `INSERT INTO announcements (id, company_id, created_by_user_id, title, message)
     VALUES
      (?, ?, ?, 'Holiday policy update', 'Holiday policy update effective from April 2026.'),
      (?, ?, ?, 'Performance cycle reminder', 'Complete your KPI updates before the month end.')`,
    [uuidv4(), companyId, adminId, uuidv4(), companyId, userId]
  );

  console.log('Seed completed.');
  console.log('Login email: hr.manager@smartoffice.com');
  console.log('Login password: Password@123');
  console.log('Admin email: admin@smartoffice.com');
  console.log('Admin password: Admin@123');
  console.log('Manager email: manager@smartoffice.com');
  console.log('Manager password: Manager@123');
  process.exit(0);
}

seed().catch((error) => {
  console.error(error);
  process.exit(1);
});
