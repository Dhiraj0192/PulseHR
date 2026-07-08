const state = {
  token: localStorage.getItem('smartoffice_admin_token') || null,
  user: null,
  companies: [],
  activeCompanyId: null,
  users: [],
  departments: [],
  sops: [],
  leaves: [],
  payroll: [],
  performance: [],
  announcements: [],
  activities: [],
  analytics: [],
  attendance: []
};

async function api(path, options = {}) {
  const res = await fetch(`/api${path}`, {
    ...options,
    headers: {
      'Content-Type': 'application/json',
      ...(state.token ? { Authorization: `Bearer ${state.token}` } : {}),
      ...(options.headers || {})
    }
  });
  const body = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(body.message || 'Request failed');
  return body;
}

const $ = (sel) => document.querySelector(sel);
const loginView = $('#loginView');
const adminView = $('#adminView');
const adminIdentity = $('#adminIdentity');
const companySelect = $('#companySelect');

function showLogin() {
  adminView.classList.add('hidden');
  loginView.classList.remove('hidden');
}

function showAdmin() {
  loginView.classList.add('hidden');
  adminView.classList.remove('hidden');
}

function currentCompanyId() {
  return state.activeCompanyId;
}

function setStatus(elId, message, ok = true) {
  const el = document.getElementById(elId);
  if (!el) return;
  el.textContent = message;
  el.style.color = ok ? '#1d7d47' : '#b8332a';
}

function money(value) {
  return `NPR ${Number(value || 0).toLocaleString()}`;
}

function safeJson(value) {
  if (!value) return {};
  if (typeof value === 'object') return value;
  try { return JSON.parse(value); } catch { return {}; }
}

function confirmDelete(label) {
  return window.confirm(`Delete this ${label}? This cannot be undone.`);
}

function promptRecord(title, fields, initial = {}) {
  const next = {};
  for (const field of fields) {
    const current = initial[field.name] ?? '';
    const value = window.prompt(`${title}\n${field.label}`, current);
    if (value === null) return null;
    next[field.name] = value.trim();
  }
  return next;
}

function bindTabs() {
  document.querySelectorAll('.menu-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      document.querySelectorAll('.menu-btn').forEach((x) => x.classList.remove('active'));
      document.querySelectorAll('.tab').forEach((x) => x.classList.remove('active'));
      btn.classList.add('active');
      document.getElementById(btn.dataset.tab).classList.add('active');
    });
  });
}

function renderStats(data) {
  const grid = $('#statsGrid');
  grid.innerHTML = `
    <div class="stat"><p>Companies</p><h4>${data.companiesCount}</h4></div>
    <div class="stat"><p>Active Users</p><h4>${data.activeUsers}</h4></div>
    <div class="stat"><p>Pending Leaves</p><h4>${data.pendingLeaves}</h4></div>
    <div class="stat"><p>Monthly Payroll</p><h4>${money(data.monthlyPayroll)}</h4></div>
  `;
}

function renderAnalytics(data) {
  const summary = data.summary || {};
  const cards = [
    ['Active Users', summary.activeUsers || 0],
    ['Departments', summary.departments || 0],
    ['SOPs', summary.sops || 0],
    ['Present Today', summary.presentToday || 0],
    ['Pending Leaves', summary.pendingLeaves || 0],
    ['Monthly Payroll', money(summary.monthlyPayroll || 0)],
    ['Performance Items', summary.performanceItems || 0]
  ];
  const html = cards.map(([label, value]) => `<div class="stat"><p>${label}</p><h4>${value}</h4></div>`).join('');
  $('#analyticsGrid').innerHTML = html;
  $('#analyticsMini').innerHTML = html;
}

function renderActivities(rows) {
  const html = rows.map((row) => {
    const details = safeJson(row.details);
    const detailText = details && Object.keys(details).length ? JSON.stringify(details) : 'No extra details';
    return `<div class="feed-item"><strong>${row.action}</strong><div>${row.actorName || 'System'} - ${row.entityType}</div><p>${detailText}</p></div>`;
  }).join('') || '<div class="feed-item">No recent activity yet.</div>';
  $('#activityFeed').innerHTML = html;
  $('#activityMini').innerHTML = html;
}

function renderAttendance(rows) {
  const tbody = $('#attendanceTable tbody');
  tbody.innerHTML = '';
  rows.forEach((row) => {
    const tr = document.createElement('tr');
    tr.innerHTML = `<td>${row.date}</td><td>${row.employee}</td><td>${row.department || '-'}</td><td>${row.checkIn}</td><td>${row.checkOut}</td><td>${row.status}</td>`;
    tbody.appendChild(tr);
  });
}

function renderCompanies(companies) {
  const tbody = $('#companiesTable tbody');
  tbody.innerHTML = '';
  companies.forEach((c) => {
    const tr = document.createElement('tr');
    const office = c.officeLatitude != null && c.officeLongitude != null
      ? `${Number(c.officeLatitude).toFixed(4)}, ${Number(c.officeLongitude).toFixed(4)}`
      : 'Not set';
    const radius = c.officeRadiusMeters != null ? `${c.officeRadiusMeters}m` : '200m';
    tr.innerHTML = `
      <td>${c.name}</td>
      <td>${c.code || '-'}</td>
      <td>${c.industry || '-'}</td>
      <td>${office}</td>
      <td>${radius}</td>
      <td>${c.contactEmail || '-'}</td>
      <td>
        <button class="action-btn" data-company-action="edit" data-id="${c.id}">Edit</button>
        <button class="action-btn danger" data-company-action="delete" data-id="${c.id}">Delete</button>
      </td>`;
    tbody.appendChild(tr);
  });

  const options = companies.map((c) => `<option value="${c.id}">${c.name} (${c.code || 'N/A'})</option>`).join('');
  companySelect.innerHTML = options;
  if (!state.activeCompanyId && companies.length > 0) state.activeCompanyId = companies[0].id;
  if (state.activeCompanyId) companySelect.value = state.activeCompanyId;
}

function renderUsers(users) {
  const tbody = $('#usersTable tbody');
  tbody.innerHTML = '';
  users.forEach((u) => {
    const tr = document.createElement('tr');
    tr.innerHTML = `
      <td>${u.fullName}</td>
      <td>${u.email}</td>
      <td>${u.role}</td>
      <td>${u.department || '-'}</td>
      <td><span class="badge ${u.isActive ? 'ok' : 'off'}">${u.isActive ? 'Active' : 'Inactive'}</span></td>
      <td>
        <button class="action-btn" data-user-action="edit" data-id="${u.id}">Edit</button>
        <button class="action-btn" data-user-action="status" data-id="${u.id}" data-active="${u.isActive ? 1 : 0}">${u.isActive ? 'Disable' : 'Enable'}</button>
        <button class="action-btn danger" data-user-action="delete" data-id="${u.id}">Delete</button>
      </td>`;
    tbody.appendChild(tr);
  });

  const managers = users.filter((u) => ['department_manager', 'hr_manager', 'super_admin'].includes(u.role));
  const managerOpts = ['<option value="">No manager</option>']
    .concat(managers.map((u) => `<option value="${u.id}">${u.fullName} (${u.role})</option>`))
    .join('');
  $('#userManagerSelect').innerHTML = managerOpts;
  $('#sopManagerSelect').innerHTML = managerOpts;
  $('#departmentManagerSelect').innerHTML = managerOpts;
}

function renderDepartments(departments) {
  const tbody = $('#departmentsTable tbody');
  tbody.innerHTML = '';
  departments.forEach((d) => {
    const tr = document.createElement('tr');
    tr.innerHTML = `
      <td>${d.name}</td>
      <td>${d.managerName || '-'}</td>
      <td>
        <button class="action-btn" data-dept-action="edit" data-id="${d.id}">Edit</button>
        <button class="action-btn danger" data-dept-action="delete" data-id="${d.id}">Delete</button>
      </td>`;
    tbody.appendChild(tr);
  });

  const deptOpts = ['<option value="">No department</option>']
    .concat(departments.map((d) => `<option value="${d.id}">${d.name}</option>`))
    .join('');
  $('#userDepartmentSelect').innerHTML = deptOpts;
  $('#sopDepartmentSelect').innerHTML = deptOpts;
}

function renderSops(sops) {
  const tbody = $('#sopTable tbody');
  tbody.innerHTML = '';
  sops.forEach((s) => {
    const tr = document.createElement('tr');
    tr.innerHTML = `
      <td>${s.title}</td>
      <td>${s.status}</td>
      <td>${s.version}</td>
      <td>${s.ownerDepartmentName || '-'}</td>
      <td>${s.ownerManagerName || '-'}</td>
      <td>
        <button class="action-btn" data-sop-action="edit" data-id="${s.id}">Edit</button>
        <button class="action-btn danger" data-sop-action="delete" data-id="${s.id}">Delete</button>
      </td>`;
    tbody.appendChild(tr);
  });
}

function renderLeaves(leaves) {
  const tbody = $('#leavesTable tbody');
  tbody.innerHTML = '';
  leaves.forEach((l) => {
    const tr = document.createElement('tr');
    tr.innerHTML = `
      <td>${l.employee}</td>
      <td>${l.type}</td>
      <td>${l.startDate} - ${l.endDate}</td>
      <td>${l.status}</td>
      <td>
        <button class="action-btn" data-leave-action="approve" data-id="${l.id}">Approve</button>
        <button class="action-btn" data-leave-action="reject" data-id="${l.id}">Reject</button>
        <button class="action-btn danger" data-leave-action="delete" data-id="${l.id}">Delete</button>
      </td>`;
    tbody.appendChild(tr);
  });
}

function renderPayroll(rows) {
  const tbody = $('#payrollTable tbody');
  tbody.innerHTML = '';
  rows.forEach((p) => {
    const tr = document.createElement('tr');
    tr.innerHTML = `
      <td>${p.employee}</td>
      <td>${p.monthLabel}</td>
      <td>${money(p.grossAmount)}</td>
      <td>${money(p.deductionAmount)}</td>
      <td>${money(p.netAmount)}</td>
      <td>
        <button class="action-btn" data-payroll-action="edit" data-id="${p.id}">Edit</button>
        <button class="action-btn danger" data-payroll-action="delete" data-id="${p.id}">Delete</button>
      </td>`;
    tbody.appendChild(tr);
  });
}

function renderPerformance(rows) {
  const tbody = $('#performanceTable tbody');
  tbody.innerHTML = '';
  rows.forEach((p) => {
    const tr = document.createElement('tr');
    tr.innerHTML = `
      <td>${p.employee}</td>
      <td>${p.title}</td>
      <td>${p.progress}%</td>
      <td>
        <button class="action-btn" data-perf-action="edit" data-id="${p.id}">Edit</button>
        <button class="action-btn danger" data-perf-action="delete" data-id="${p.id}">Delete</button>
      </td>`;
    tbody.appendChild(tr);
  });
}

function renderAnnouncements(rows) {
  const tbody = $('#announcementsTable tbody');
  tbody.innerHTML = '';
  rows.forEach((a) => {
    const tr = document.createElement('tr');
    tr.innerHTML = `
      <td>${a.title}</td>
      <td>${a.message || '-'}</td>
      <td>${a.createdAt || '-'}</td>
      <td>
        <button class="action-btn" data-ann-action="edit" data-id="${a.id}">Edit</button>
        <button class="action-btn danger" data-ann-action="delete" data-id="${a.id}">Delete</button>
      </td>`;
    tbody.appendChild(tr);
  });
}

async function loadStats() {
  const res = await api('/admin/stats');
  renderStats(res.data);
}

async function loadCompanies() {
  const res = await api('/admin/companies');
  state.companies = res.data;
  renderCompanies(state.companies);
}

async function loadUsers() {
  if (!currentCompanyId()) return;
  const res = await api(`/admin/companies/${currentCompanyId()}/users`);
  state.users = res.data;
  renderUsers(state.users);
}

async function loadDepartments() {
  if (!currentCompanyId()) return;
  const res = await api(`/admin/companies/${currentCompanyId()}/departments`);
  state.departments = res.data;
  renderDepartments(state.departments);
}

async function loadSops() {
  if (!currentCompanyId()) return;
  const res = await api(`/admin/companies/${currentCompanyId()}/sops`);
  state.sops = res.data;
  renderSops(state.sops);
}

async function loadLeaves() {
  if (!currentCompanyId()) return;
  const res = await api(`/admin/companies/${currentCompanyId()}/leaves`);
  state.leaves = res.data;
  renderLeaves(state.leaves);
}

async function loadPayroll() {
  if (!currentCompanyId()) return;
  const res = await api(`/admin/companies/${currentCompanyId()}/payroll`);
  state.payroll = res.data;
  renderPayroll(state.payroll);
}

async function loadPerformance() {
  if (!currentCompanyId()) return;
  const res = await api(`/admin/companies/${currentCompanyId()}/performance`);
  state.performance = res.data;
  renderPerformance(state.performance);
}

async function loadAnnouncements() {
  if (!currentCompanyId()) return;
  const res = await api(`/admin/companies/${currentCompanyId()}/announcements`);
  state.announcements = res.data;
  renderAnnouncements(state.announcements);
}

async function loadAttendance(filters = {}) {
  if (!currentCompanyId()) return;
  const params = new URLSearchParams(filters);
  const res = await api(`/admin/companies/${currentCompanyId()}/attendance?${params.toString()}`);
  state.attendance = res.data;
  renderAttendance(state.attendance);
}

async function loadAnalytics() {
  if (!currentCompanyId()) return;
  const res = await api(`/admin/companies/${currentCompanyId()}/analytics`);
  renderAnalytics(res.data);
}

async function loadActivities() {
  if (!currentCompanyId()) return;
  const res = await api(`/admin/companies/${currentCompanyId()}/activities`);
  renderActivities(res.data);
}

async function refreshCompanyScoped() {
  await Promise.all([
    loadUsers(),
    loadDepartments(),
    loadSops(),
    loadLeaves(),
    loadPayroll(),
    loadPerformance(),
    loadAnnouncements(),
    loadAnalytics(),
    loadActivities(),
    loadAttendance({
      period: $('#attendancePeriod').value,
      name: $('#attendanceName').value,
      department: $('#attendanceDepartment').value,
      fromDate: $('#attendanceFrom').value,
      toDate: $('#attendanceTo').value
    })
  ]);
}

function updateCompanyIdentity() {
  const company = state.companies.find((c) => c.id === state.activeCompanyId);
  const displayName = state.user?.fullName || state.user?.name || 'Admin';
  if (company) adminIdentity.textContent = `${displayName} - ${company.name}`;
}

async function editCompany(companyId) {
  const company = state.companies.find((c) => c.id === companyId);
  if (!company) return;
  const next = promptRecord('Edit Company', [
    { name: 'name', label: 'Company name' },
    { name: 'code', label: 'Company code' },
    { name: 'industry', label: 'Industry' },
    { name: 'contactEmail', label: 'Contact email' },
    { name: 'contactPhone', label: 'Contact phone' },
    { name: 'address', label: 'Address' },
    { name: 'officeLatitude', label: 'Office latitude' },
    { name: 'officeLongitude', label: 'Office longitude' },
    { name: 'officeRadiusMeters', label: 'Office radius (meters)' }
  ], company);
  if (!next) return;
  await api(`/admin/companies/${companyId}`, { method: 'PUT', body: JSON.stringify(next) });
  await loadCompanies();
  await loadStats();
}

async function deleteCompany(companyId) {
  if (!confirmDelete('company')) return;
  await api(`/admin/companies/${companyId}`, { method: 'DELETE' });
  await loadCompanies();
  await loadStats();
}

async function editDepartment(departmentId) {
  const dept = state.departments.find((d) => d.id === departmentId);
  if (!dept) return;
  const next = promptRecord('Edit Department', [
    { name: 'name', label: 'Department name' },
    { name: 'managerUserId', label: 'Manager user id' }
  ], dept);
  if (!next) return;
  await api(`/admin/companies/${currentCompanyId()}/departments/${departmentId}`, { method: 'PUT', body: JSON.stringify(next) });
  await refreshCompanyScoped();
}

async function deleteDepartment(departmentId) {
  if (!confirmDelete('department')) return;
  await api(`/admin/companies/${currentCompanyId()}/departments/${departmentId}`, { method: 'DELETE' });
  await refreshCompanyScoped();
}

async function editSop(sopId) {
  const sop = state.sops.find((s) => s.id === sopId);
  if (!sop) return;
  const next = promptRecord('Edit SOP', [
    { name: 'title', label: 'Title' },
    { name: 'objective', label: 'Objective' },
    { name: 'scope', label: 'Scope' },
    { name: 'status', label: 'Status' },
    { name: 'version', label: 'Version' },
    { name: 'ownerDepartmentId', label: 'Owner department id' },
    { name: 'ownerManagerId', label: 'Owner manager id' }
  ], sop);
  if (!next) return;
  await api(`/admin/companies/${currentCompanyId()}/sops/${sopId}`, { method: 'PUT', body: JSON.stringify(next) });
  await loadSops();
}

async function deleteSop(sopId) {
  if (!confirmDelete('SOP')) return;
  await api(`/admin/companies/${currentCompanyId()}/sops/${sopId}`, { method: 'DELETE' });
  await loadSops();
}

async function editUser(userId) {
  const user = state.users.find((u) => u.id === userId);
  if (!user) return;
  const next = promptRecord('Edit User', [
    { name: 'fullName', label: 'Full name' },
    { name: 'email', label: 'Email' },
    { name: 'role', label: 'Role' },
    { name: 'departmentId', label: 'Department id' },
    { name: 'designation', label: 'Designation' },
    { name: 'phone', label: 'Phone' },
    { name: 'managerUserId', label: 'Manager user id' },
    { name: 'password', label: 'New password (leave blank if unchanged)' }
  ], user);
  if (!next) return;
  if (!next.password) delete next.password;
  await api(`/admin/companies/${currentCompanyId()}/users/${userId}`, { method: 'PUT', body: JSON.stringify(next) });
  await refreshCompanyScoped();
  await loadStats();
}

async function deleteUser(userId) {
  if (!confirmDelete('user')) return;
  await api(`/admin/companies/${currentCompanyId()}/users/${userId}`, { method: 'DELETE' });
  await refreshCompanyScoped();
  await loadStats();
}

async function toggleUserStatus(userId, active) {
  await api(`/admin/companies/${currentCompanyId()}/users/${userId}/status`, {
    method: 'PUT',
    body: JSON.stringify({ isActive: !active })
  });
  await refreshCompanyScoped();
  await loadStats();
}

async function handleLeaveAction(leaveId, action) {
  if (action === 'delete') {
    if (!confirmDelete('leave')) return;
    await api(`/admin/companies/${currentCompanyId()}/leaves/${leaveId}`, { method: 'DELETE' });
  } else {
    const status = action === 'approve' ? 'Approved' : 'Rejected';
    await api(`/admin/companies/${currentCompanyId()}/leaves/${leaveId}/status`, {
      method: 'PUT',
      body: JSON.stringify({ status })
    });
  }
  await refreshCompanyScoped();
  await loadStats();
}

async function editPayroll(payrollId) {
  const row = state.payroll.find((p) => p.id === payrollId);
  if (!row) return;
  const next = promptRecord('Edit Payroll', [
    { name: 'userId', label: 'User id' },
    { name: 'salaryMonth', label: 'Salary month (YYYY-MM-DD)' },
    { name: 'monthLabel', label: 'Month label' },
    { name: 'grossAmount', label: 'Gross amount' },
    { name: 'deductionAmount', label: 'Deduction amount' }
  ], row);
  if (!next) return;
  await api(`/admin/companies/${currentCompanyId()}/payroll/${payrollId}`, { method: 'PUT', body: JSON.stringify(next) });
  await loadPayroll();
}

async function deletePayroll(payrollId) {
  if (!confirmDelete('payroll record')) return;
  await api(`/admin/companies/${currentCompanyId()}/payroll/${payrollId}`, { method: 'DELETE' });
  await loadPayroll();
}

async function editPerformance(performanceId) {
  const row = state.performance.find((p) => p.id === performanceId);
  if (!row) return;
  const next = promptRecord('Edit Performance', [
    { name: 'title', label: 'Title' },
    { name: 'progress', label: 'Progress percent' }
  ], row);
  if (!next) return;
  await api(`/admin/companies/${currentCompanyId()}/performance/${performanceId}`, { method: 'PUT', body: JSON.stringify(next) });
  await loadPerformance();
}

async function deletePerformance(performanceId) {
  if (!confirmDelete('performance item')) return;
  await api(`/admin/companies/${currentCompanyId()}/performance/${performanceId}`, { method: 'DELETE' });
  await loadPerformance();
}

async function editAnnouncement(announcementId) {
  const row = state.announcements.find((a) => a.id === announcementId);
  if (!row) return;
  const next = promptRecord('Edit Announcement', [
    { name: 'title', label: 'Title' },
    { name: 'message', label: 'Message' }
  ], row);
  if (!next) return;
  await api(`/admin/companies/${currentCompanyId()}/announcements/${announcementId}`, { method: 'PUT', body: JSON.stringify(next) });
  await loadAnnouncements();
}

async function deleteAnnouncement(announcementId) {
  if (!confirmDelete('announcement')) return;
  await api(`/admin/companies/${currentCompanyId()}/announcements/${announcementId}`, { method: 'DELETE' });
  await loadAnnouncements();
}

document.getElementById('loginForm').addEventListener('submit', async (e) => {
  e.preventDefault();
  $('#loginError').textContent = '';
  try {
    const email = $('#email').value;
    const password = $('#password').value;
    const res = await api('/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email, password })
    });
    state.token = res.data.accessToken;
    state.user = res.data.user;
    localStorage.setItem('smartoffice_admin_token', state.token);
    showAdmin();
    await loadCompanies();
    adminIdentity.textContent = `${state.user.fullName} (${state.user.role})`;
    await refreshCompanyScoped();
    await loadStats();
  } catch (err) {
    $('#loginError').textContent = err.message;
  }
});

companySelect.addEventListener('change', async (e) => {
  state.activeCompanyId = e.target.value;
  updateCompanyIdentity();
  await refreshCompanyScoped();
});

document.getElementById('logoutBtn').addEventListener('click', () => {
  localStorage.removeItem('smartoffice_admin_token');
  state.token = null;
  showLogin();
});

document.getElementById('companyForm').addEventListener('submit', async (e) => {
  e.preventDefault();
  const data = Object.fromEntries(new FormData(e.target).entries());
  try {
    await api('/admin/companies', { method: 'POST', body: JSON.stringify(data) });
    setStatus('companyMsg', 'Company created successfully.', true);
    e.target.reset();
    await loadCompanies();
    await loadStats();
  } catch (err) {
    setStatus('companyMsg', err.message, false);
  }
});

document.getElementById('departmentForm').addEventListener('submit', async (e) => {
  e.preventDefault();
  const data = Object.fromEntries(new FormData(e.target).entries());
  try {
    await api(`/admin/companies/${currentCompanyId()}/departments`, { method: 'POST', body: JSON.stringify(data) });
    setStatus('departmentMsg', 'Department created.', true);
    e.target.reset();
    await refreshCompanyScoped();
  } catch (err) {
    setStatus('departmentMsg', err.message, false);
  }
});

document.getElementById('sopForm').addEventListener('submit', async (e) => {
  e.preventDefault();
  const data = Object.fromEntries(new FormData(e.target).entries());
  try {
    await api(`/admin/companies/${currentCompanyId()}/sops`, { method: 'POST', body: JSON.stringify(data) });
    setStatus('sopMsg', 'SOP created.', true);
    e.target.reset();
    await loadSops();
  } catch (err) {
    setStatus('sopMsg', err.message, false);
  }
});

document.getElementById('createUserForm').addEventListener('submit', async (e) => {
  e.preventDefault();
  const data = Object.fromEntries(new FormData(e.target).entries());
  try {
    await api(`/admin/companies/${currentCompanyId()}/users`, { method: 'POST', body: JSON.stringify(data) });
    setStatus('createUserMsg', 'User created.', true);
    e.target.reset();
    await refreshCompanyScoped();
    await loadStats();
  } catch (err) {
    setStatus('createUserMsg', err.message, false);
  }
});

document.getElementById('announcementForm').addEventListener('submit', async (e) => {
  e.preventDefault();
  const data = Object.fromEntries(new FormData(e.target).entries());
  try {
    await api(`/admin/companies/${currentCompanyId()}/announcements`, { method: 'POST', body: JSON.stringify(data) });
    setStatus('announcementMsg', 'Announcement published.', true);
    e.target.reset();
    await loadAnnouncements();
    await loadActivities();
  } catch (err) {
    setStatus('announcementMsg', err.message, false);
  }
});

document.getElementById('attendanceFilterForm').addEventListener('submit', async (e) => {
  e.preventDefault();
  const filters = Object.fromEntries(new FormData(e.target).entries());
  try {
    await loadAttendance(filters);
  } catch (err) {
    alert(err.message);
  }
});

document.querySelector('#companiesTable tbody').addEventListener('click', async (e) => {
  const btn = e.target.closest('button[data-company-action]');
  if (!btn) return;
  if (btn.dataset.companyAction === 'edit') return editCompany(btn.dataset.id);
  if (btn.dataset.companyAction === 'delete') return deleteCompany(btn.dataset.id);
});

document.querySelector('#departmentsTable tbody').addEventListener('click', async (e) => {
  const btn = e.target.closest('button[data-dept-action]');
  if (!btn) return;
  if (btn.dataset.deptAction === 'edit') return editDepartment(btn.dataset.id);
  if (btn.dataset.deptAction === 'delete') return deleteDepartment(btn.dataset.id);
});

document.querySelector('#sopTable tbody').addEventListener('click', async (e) => {
  const btn = e.target.closest('button[data-sop-action]');
  if (!btn) return;
  if (btn.dataset.sopAction === 'edit') return editSop(btn.dataset.id);
  if (btn.dataset.sopAction === 'delete') return deleteSop(btn.dataset.id);
});

document.querySelector('#usersTable tbody').addEventListener('click', async (e) => {
  const btn = e.target.closest('button[data-user-action]');
  if (!btn) return;
  if (btn.dataset.userAction === 'edit') return editUser(btn.dataset.id);
  if (btn.dataset.userAction === 'status') return toggleUserStatus(btn.dataset.id, btn.dataset.active === '1');
  if (btn.dataset.userAction === 'delete') return deleteUser(btn.dataset.id);
});

document.querySelector('#leavesTable tbody').addEventListener('click', async (e) => {
  const btn = e.target.closest('button[data-leave-action]');
  if (!btn) return;
  return handleLeaveAction(btn.dataset.id, btn.dataset.leaveAction);
});

document.querySelector('#payrollTable tbody').addEventListener('click', async (e) => {
  const btn = e.target.closest('button[data-payroll-action]');
  if (!btn) return;
  if (btn.dataset.payrollAction === 'edit') return editPayroll(btn.dataset.id);
  if (btn.dataset.payrollAction === 'delete') return deletePayroll(btn.dataset.id);
});

document.querySelector('#performanceTable tbody').addEventListener('click', async (e) => {
  const btn = e.target.closest('button[data-perf-action]');
  if (!btn) return;
  if (btn.dataset.perfAction === 'edit') return editPerformance(btn.dataset.id);
  if (btn.dataset.perfAction === 'delete') return deletePerformance(btn.dataset.id);
});

document.querySelector('#announcementsTable tbody').addEventListener('click', async (e) => {
  const btn = e.target.closest('button[data-ann-action]');
  if (!btn) return;
  if (btn.dataset.annAction === 'edit') return editAnnouncement(btn.dataset.id);
  if (btn.dataset.annAction === 'delete') return deleteAnnouncement(btn.dataset.id);
});

bindTabs();

(async () => {
  if (!state.token) {
    showLogin();
    return;
  }
  try {
    const me = await api('/employees/me');
    state.user = me.data;
    showAdmin();
    await loadCompanies();
    await loadStats();
    await refreshCompanyScoped();
    updateCompanyIdentity();
  } catch (_err) {
    localStorage.removeItem('smartoffice_admin_token');
    state.token = null;
    showLogin();
  }
})();
