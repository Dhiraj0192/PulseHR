/* ─────────────────────────────────────────────────────────────────
   SmartOffice Admin Panel — app.js
   ─────────────────────────────────────────────────────────────── */

/* ── State ────────────────────────────────────────────────────── */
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
  attendance: []
};

/* ── Helpers ──────────────────────────────────────────────────── */
const $ = (sel) => document.querySelector(sel);
const $$ = (sel) => document.querySelectorAll(sel);

function currentCompanyId() { return state.activeCompanyId; }

function safe(value, fallback = '—') {
  if (value === null || value === undefined || value === '' || value === 'null') return fallback;
  return String(value);
}

function money(value) {
  const n = Number(value || 0);
  return `NPR ${n.toLocaleString('en-IN', { maximumFractionDigits: 2 })}`;
}

function safeJson(value) {
  if (!value) return {};
  if (typeof value === 'object') return value;
  try { return JSON.parse(value); } catch { return {}; }
}

function formatActivityDetails(details) {
  const obj = safeJson(details);
  if (!obj || !Object.keys(obj).length) return '';
  return Object.entries(obj)
    .map(([k, v]) => {
      const label = k.replace(/([A-Z])/g, ' $1').replace(/_/g, ' ').trim();
      const display = label.charAt(0).toUpperCase() + label.slice(1);
      return `${display}: ${safe(v)}`;
    })
    .join(' · ');
}

function statusChipClass(status) {
  const s = (status || '').toLowerCase();
  if (s === 'approved') return 'approved';
  if (s === 'rejected') return 'rejected';
  if (s.includes('pending')) return 'pending';
  return 'default';
}

function setFormBusy(btn, busy) {
  if (!btn) return;
  btn.disabled = busy;
  btn.classList.toggle('btn-loading', busy);
}

/* ── Toast System ─────────────────────────────────────────────── */
function showToast(message, type = 'info') {
  const icons = { success: '✅', error: '❌', warning: '⚠️', info: 'ℹ️' };
  const container = $('#toastContainer');
  if (!container) return;

  const toast = document.createElement('div');
  toast.className = `toast toast-${type}`;
  toast.innerHTML = `
    <span class="toast-icon">${icons[type] || icons.info}</span>
    <span class="toast-text">${message}</span>
    <button class="toast-dismiss" aria-label="Dismiss">✕</button>
  `;
  toast.querySelector('.toast-dismiss').addEventListener('click', () => toast.remove());
  container.appendChild(toast);
  setTimeout(() => { if (toast.parentNode) toast.remove(); }, 4500);
}

/* ── Confirm Dialog ───────────────────────────────────────────── */
function showConfirm(message, onConfirm, title = 'Confirm Action') {
  const overlay = $('#confirmOverlay');
  const msgEl = $('#confirmMessage');
  const titleEl = $('#confirmTitle');
  const okBtn = $('#confirmOkBtn');
  const cancelBtn = $('#confirmCancelBtn');

  titleEl.textContent = title;
  msgEl.textContent = message;
  overlay.classList.remove('hidden');

  const close = () => {
    overlay.classList.add('hidden');
    okBtn.replaceWith(okBtn.cloneNode(true));
    cancelBtn.replaceWith(cancelBtn.cloneNode(true));
  };

  document.getElementById('confirmOkBtn').addEventListener('click', () => { close(); onConfirm(); }, { once: true });
  document.getElementById('confirmCancelBtn').addEventListener('click', close, { once: true });
}

/* ── Modal Form System ────────────────────────────────────────── */
function openModal(title, fields, onSave) {
  const overlay = $('#modalOverlay');
  const titleEl = $('#modalTitle');
  const body = $('#modalBody');
  const saveBtn = $('#modalSaveBtn');
  const cancelBtn = $('#modalCancelBtn');
  const closeBtn = $('#modalCloseBtn');

  titleEl.textContent = title;

  const form = document.createElement('form');
  form.className = 'stack';
  form.id = 'modalForm';

  fields.forEach(field => {
    const wrapper = document.createElement('div');
    wrapper.className = 'field-group';

    const label = document.createElement('label');
    label.htmlFor = `mf_${field.name}`;
    label.textContent = field.label;

    let input;
    if (field.type === 'select') {
      input = document.createElement('select');
      (field.options || []).forEach(opt => {
        const o = document.createElement('option');
        o.value = opt.value;
        o.textContent = opt.label;
        input.appendChild(o);
      });
    } else if (field.type === 'textarea') {
      input = document.createElement('textarea');
      input.rows = 3;
    } else {
      input = document.createElement('input');
      input.type = field.type || 'text';
      if (field.min !== undefined) input.min = field.min;
      if (field.max !== undefined) input.max = field.max;
      if (field.step !== undefined) input.step = field.step;
    }

    input.id = `mf_${field.name}`;
    input.name = field.name;
    input.placeholder = field.placeholder || '';
    if (field.required) input.required = true;
    if (field.value !== undefined && field.value !== null) input.value = field.value;

    wrapper.appendChild(label);
    wrapper.appendChild(input);
    form.appendChild(wrapper);
  });

  body.innerHTML = '';
  body.appendChild(form);
  overlay.classList.remove('hidden');
  // focus first input
  setTimeout(() => form.querySelector('input,select,textarea')?.focus(), 50);

  const close = () => {
    overlay.classList.add('hidden');
    body.innerHTML = '';
  };

  const handleSave = async () => {
    if (!form.checkValidity()) { form.reportValidity(); return; }
    const data = {};
    fields.forEach(f => {
      const el = form.elements[f.name];
      data[f.name] = el ? el.value.trim() : '';
    });
    setFormBusy(saveBtn, true);
    try {
      await onSave(data);
      close();
    } catch (err) {
      showToast(err.message || 'Save failed.', 'error');
    } finally {
      setFormBusy(saveBtn, false);
    }
  };

  // replace listeners cleanly
  const newSave = saveBtn.cloneNode(true);
  const newCancel = cancelBtn.cloneNode(true);
  const newClose = closeBtn.cloneNode(true);
  saveBtn.parentNode.replaceChild(newSave, saveBtn);
  cancelBtn.parentNode.replaceChild(newCancel, cancelBtn);
  closeBtn.parentNode.replaceChild(newClose, closeBtn);

  document.getElementById('modalSaveBtn').addEventListener('click', handleSave);
  document.getElementById('modalCancelBtn').addEventListener('click', close);
  document.getElementById('modalCloseBtn').addEventListener('click', close);
  overlay.addEventListener('click', (e) => { if (e.target === overlay) close(); }, { once: true });
}

/* ── API Client ───────────────────────────────────────────────── */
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
  if (!res.ok) throw new Error(body.message || `Request failed (${res.status})`);
  return body;
}

/* ── Auth Views ───────────────────────────────────────────────── */
function showLogin() {
  $('#adminView').classList.add('hidden');
  $('#loginView').classList.remove('hidden');
}
function showAdmin() {
  $('#loginView').classList.add('hidden');
  $('#adminView').classList.remove('hidden');
}

/* ── Sidebar & Tabs ───────────────────────────────────────────── */
function bindTabs() {
  $$('.menu-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      $$('.menu-btn').forEach(x => x.classList.remove('active'));
      $$('.tab').forEach(x => x.classList.remove('active'));
      btn.classList.add('active');
      document.getElementById(btn.dataset.tab).classList.add('active');
      // close sidebar on mobile after navigation
      if (window.innerWidth <= 768) closeSidebar();
    });
  });
}

function openSidebar() {
  $('#sidebar').classList.add('open');
  $('#sidebarOverlay').classList.add('active');
  $('#hamburgerBtn').setAttribute('aria-expanded', 'true');
}
function closeSidebar() {
  $('#sidebar').classList.remove('open');
  $('#sidebarOverlay').classList.remove('active');
  $('#hamburgerBtn').setAttribute('aria-expanded', 'false');
}

/* ── Company Identity ─────────────────────────────────────────── */
function updateCompanyIdentity() {
  const company = state.companies.find(c => c.id === state.activeCompanyId);
  const displayName = state.user?.fullName || state.user?.name || 'Admin';
  const adminIdentity = $('#adminIdentity');
  if (adminIdentity) adminIdentity.textContent = company ? `${displayName} · ${company.name}` : displayName;
}

/* ═══════════════════════════════════════════════════════════════
   RENDER FUNCTIONS
   ═══════════════════════════════════════════════════════════════ */

function renderStats(data) {
  const grid = $('#statsGrid');
  if (!grid) return;
  const items = [
    ['Companies', safe(data.companiesCount, '0')],
    ['Active Users', safe(data.activeUsers, '0')],
    ['Pending Leaves', safe(data.pendingLeaves, '0')],
    ['Monthly Payroll', money(data.monthlyPayroll)],
    ['Present Today', safe(data.presentToday, '0')]
  ];
  grid.innerHTML = items.map(([label, value]) =>
    `<div class="stat"><p>${label}</p><h4>${value}</h4></div>`
  ).join('');
}

function renderAnalytics(data) {
  const summary = data.summary || {};
  const items = [
    ['Active Users', safe(summary.activeUsers, '0')],
    ['Departments', safe(summary.departments, '0')],
    ['SOPs', safe(summary.sops, '0')],
    ['Present Today', safe(summary.presentToday, '0')],
    ['Pending Leaves', safe(summary.pendingLeaves, '0')],
    ['Monthly Payroll', money(summary.monthlyPayroll)],
    ['Performance Items', safe(summary.performanceItems, '0')]
  ];
  const html = items.map(([label, value]) =>
    `<div class="mini-stat"><h5>${value}</h5><p>${label}</p></div>`
  ).join('');
  const fullHtml = items.map(([label, value]) =>
    `<div class="stat"><p>${label}</p><h4>${value}</h4></div>`
  ).join('');
  const mini = $('#analyticsMini');
  const full = $('#analyticsGrid');
  if (mini) mini.innerHTML = html;
  if (full) full.innerHTML = fullHtml;
}

function renderActivities(rows) {
  const feedHtml = rows.length
    ? rows.map(row => {
        const detail = formatActivityDetails(row.details);
        return `<div class="feed-item">
          <strong>${safe(row.action)}</strong>
          <div class="feed-meta">${safe(row.actorName, 'System')} · ${safe(row.entityType)}</div>
          ${detail ? `<div class="feed-detail">${detail}</div>` : ''}
        </div>`;
      }).join('')
    : '<div class="feed-item"><span style="color:var(--muted)">No recent activity yet.</span></div>';

  const feedEl = $('#activityFeed');
  const miniEl = $('#activityMini');
  if (feedEl) feedEl.innerHTML = feedHtml;
  if (miniEl) miniEl.innerHTML = feedHtml;
}

function renderAttendance(rows) {
  const tbody = $('#attendanceTable tbody');
  if (!tbody) return;
  const countEl = $('#attendanceCount');
  if (countEl) countEl.textContent = `${rows.length} record${rows.length !== 1 ? 's' : ''}`;

  if (!rows.length) {
    tbody.innerHTML = '<tr class="empty-row"><td colspan="6">No attendance records found.</td></tr>';
    return;
  }
  tbody.innerHTML = rows.map(row => {
    const chipClass = statusChipClass(row.status);
    return `<tr>
      <td>${safe(row.date)}</td>
      <td>${safe(row.employee)}</td>
      <td>${safe(row.department)}</td>
      <td>${safe(row.checkIn)}</td>
      <td>${safe(row.checkOut)}</td>
      <td><span class="status-chip ${chipClass}">${safe(row.status)}</span></td>
    </tr>`;
  }).join('');
}

function renderCompanies(companies) {
  const tbody = $('#companiesTable tbody');
  if (!tbody) return;
  if (!companies.length) {
    tbody.innerHTML = '<tr class="empty-row"><td colspan="7">No companies found.</td></tr>';
    return;
  }
  tbody.innerHTML = companies.map(c => {
    const office = c.officeLatitude != null && c.officeLongitude != null
      ? `${Number(c.officeLatitude).toFixed(4)}, ${Number(c.officeLongitude).toFixed(4)}`
      : '—';
    const radius = c.officeRadiusMeters != null ? `${c.officeRadiusMeters}m` : '200m';
    return `<tr>
      <td><strong>${safe(c.name)}</strong></td>
      <td>${safe(c.code)}</td>
      <td>${safe(c.industry)}</td>
      <td style="font-size:12px">${office}</td>
      <td>${radius}</td>
      <td>${safe(c.contactEmail)}</td>
      <td class="actions">
        <button class="action-btn" data-company-action="edit" data-id="${c.id}">Edit</button>
        <button class="action-btn danger" data-company-action="delete" data-id="${c.id}">Delete</button>
      </td>
    </tr>`;
  }).join('');

  // also populate company select
  const companySelect = $('#companySelect');
  if (companySelect) {
    companySelect.innerHTML = companies.map(c =>
      `<option value="${c.id}">${safe(c.name)} (${safe(c.code, 'N/A')})</option>`
    ).join('');
    if (!state.activeCompanyId && companies.length > 0) state.activeCompanyId = companies[0].id;
    if (state.activeCompanyId) companySelect.value = state.activeCompanyId;
  }
}

function renderUsers(users) {
  const tbody = $('#usersTable tbody');
  if (!tbody) return;
  if (!users.length) {
    tbody.innerHTML = '<tr class="empty-row"><td colspan="6">No users found.</td></tr>';
    return;
  }

  const roleLabels = {
    super_admin: 'Super Admin', hr_manager: 'HR Manager',
    department_manager: 'Dept. Manager', employee: 'Employee'
  };

  tbody.innerHTML = users.map(u => `<tr>
    <td><strong>${safe(u.fullName)}</strong><br><small style="color:var(--muted)">${safe(u.designation)}</small></td>
    <td>${safe(u.email)}</td>
    <td>${safe(roleLabels[u.role] || u.role)}</td>
    <td>${safe(u.department)}</td>
    <td><span class="badge ${u.isActive ? 'ok' : 'off'}">${u.isActive ? 'Active' : 'Inactive'}</span></td>
    <td class="actions">
      <button class="action-btn" data-user-action="edit" data-id="${u.id}">Edit</button>
      <button class="action-btn" data-user-action="status" data-id="${u.id}" data-active="${u.isActive ? 1 : 0}">
        ${u.isActive ? 'Disable' : 'Enable'}
      </button>
      <button class="action-btn danger" data-user-action="delete" data-id="${u.id}">Delete</button>
    </td>
  </tr>`).join('');

  // populate all manager/dept selects in forms
  const managers = users.filter(u => ['department_manager', 'hr_manager', 'super_admin'].includes(u.role));
  const roleLabelsShort = { super_admin: 'Super Admin', hr_manager: 'HR Mgr', department_manager: 'Dept. Mgr' };
  const managerOpts = '<option value="">— No manager —</option>'
    + managers.map(u => `<option value="${u.id}">${safe(u.fullName)} (${roleLabelsShort[u.role] || u.role})</option>`).join('');
  const allUserOpts = '<option value="">— Select user —</option>'
    + users.map(u => `<option value="${u.id}">${safe(u.fullName)} (${safe(u.email)})</option>`).join('');

  ['#userManagerSelect', '#sopManagerSelect', '#departmentManagerSelect'].forEach(sel => {
    const el = $(sel);
    if (el) el.innerHTML = managerOpts;
  });
  ['#payrollUserSelect', '#perfUserSelect'].forEach(sel => {
    const el = $(sel);
    if (el) el.innerHTML = allUserOpts;
  });
}

function renderDepartments(departments) {
  const tbody = $('#departmentsTable tbody');
  if (!tbody) return;
  if (!departments.length) {
    tbody.innerHTML = '<tr class="empty-row"><td colspan="3">No departments found.</td></tr>';
    return;
  }
  tbody.innerHTML = departments.map(d => `<tr>
    <td><strong>${safe(d.name)}</strong></td>
    <td>${safe(d.managerName)}</td>
    <td class="actions">
      <button class="action-btn" data-dept-action="edit" data-id="${d.id}">Edit</button>
      <button class="action-btn danger" data-dept-action="delete" data-id="${d.id}">Delete</button>
    </td>
  </tr>`).join('');

  // populate dept selects
  const deptOpts = '<option value="">— No department —</option>'
    + departments.map(d => `<option value="${d.id}">${safe(d.name)}</option>`).join('');
  ['#userDepartmentSelect', '#sopDepartmentSelect'].forEach(sel => {
    const el = $(sel);
    if (el) el.innerHTML = deptOpts;
  });

  // populate attendance department datalist
  const dl = $('#attendanceDepartmentList');
  if (dl) dl.innerHTML = departments.map(d => `<option value="${safe(d.name)}">`).join('');
}

function renderSops(sops) {
  const tbody = $('#sopTable tbody');
  if (!tbody) return;
  if (!sops.length) {
    tbody.innerHTML = '<tr class="empty-row"><td colspan="6">No SOPs found.</td></tr>';
    return;
  }
  const statusColors = { Draft: 'neutral', Review: 'warning', Published: 'ok' };
  tbody.innerHTML = sops.map(s => `<tr>
    <td><strong>${safe(s.title)}</strong></td>
    <td><span class="badge ${statusColors[s.status] || 'neutral'}">${safe(s.status)}</span></td>
    <td>${safe(s.version)}</td>
    <td>${safe(s.ownerDepartmentName)}</td>
    <td>${safe(s.ownerManagerName)}</td>
    <td class="actions">
      <button class="action-btn" data-sop-action="edit" data-id="${s.id}">Edit</button>
      <button class="action-btn danger" data-sop-action="delete" data-id="${s.id}">Delete</button>
    </td>
  </tr>`).join('');
}

function renderLeaves(leaves) {
  const tbody = $('#leavesTable tbody');
  if (!tbody) return;

  const pending = leaves.filter(l => String(l.status || '').toLowerCase().includes('pending'));
  const countEl = $('#pendingLeaveCount');
  if (countEl) {
    countEl.textContent = pending.length ? `${pending.length} pending` : '';
    countEl.style.display = pending.length ? '' : 'none';
  }

  if (!leaves.length) {
    tbody.innerHTML = '<tr class="empty-row"><td colspan="6">No leave requests found.</td></tr>';
    return;
  }

  tbody.innerHTML = leaves.map(l => {
    const chipClass = statusChipClass(l.status);
    const isPending = chipClass === 'pending';
    const approveBtn = isPending
      ? `<button class="action-btn" data-leave-action="approve" data-id="${l.id}">Approve</button>`
      : '';
    const rejectBtn = isPending
      ? `<button class="action-btn danger" data-leave-action="reject" data-id="${l.id}">Reject</button>`
      : '';
    return `<tr>
      <td><strong>${safe(l.employee)}</strong><br><small style="color:var(--muted)">${safe(l.department)}</small></td>
      <td>${safe(l.type)}</td>
      <td style="font-size:12px">${safe(l.startDate)} → ${safe(l.endDate)}</td>
      <td>${safe(l.days, '1')} day(s)</td>
      <td><span class="status-chip ${chipClass}">${safe(l.status)}</span></td>
      <td class="actions">
        ${approveBtn}
        ${rejectBtn}
        <button class="action-btn danger" data-leave-action="delete" data-id="${l.id}">Delete</button>
      </td>
    </tr>`;
  }).join('');
}

function renderPayroll(rows) {
  const tbody = $('#payrollTable tbody');
  if (!tbody) return;
  if (!rows.length) {
    tbody.innerHTML = '<tr class="empty-row"><td colspan="6">No payroll records found.</td></tr>';
    return;
  }
  tbody.innerHTML = rows.map(p => `<tr>
    <td><strong>${safe(p.employee)}</strong></td>
    <td>${safe(p.monthLabel)}</td>
    <td>${money(p.grossAmount)}</td>
    <td>${money(p.deductionAmount)}</td>
    <td><strong>${money(p.netAmount)}</strong></td>
    <td class="actions">
      <button class="action-btn danger" data-payroll-action="delete" data-id="${p.id}">Delete</button>
    </td>
  </tr>`).join('');
}

function renderPerformance(rows) {
  const tbody = $('#performanceTable tbody');
  if (!tbody) return;
  if (!rows.length) {
    tbody.innerHTML = '<tr class="empty-row"><td colspan="4">No performance items found.</td></tr>';
    return;
  }
  tbody.innerHTML = rows.map(p => {
    const pct = Math.min(100, Math.max(0, Number(p.progress || 0)));
    return `<tr>
      <td><strong>${safe(p.employee)}</strong></td>
      <td>${safe(p.title)}</td>
      <td>
        <div class="progress-bar-wrap">
          <div class="progress-bar"><div class="progress-bar-fill" style="width:${pct}%"></div></div>
          <span class="progress-label">${pct}%</span>
        </div>
      </td>
      <td class="actions">
        <button class="action-btn" data-perf-action="edit" data-id="${p.id}">Edit</button>
        <button class="action-btn danger" data-perf-action="delete" data-id="${p.id}">Delete</button>
      </td>
    </tr>`;
  }).join('');
}

function renderAnnouncements(rows) {
  const tbody = $('#announcementsTable tbody');
  if (!tbody) return;
  if (!rows.length) {
    tbody.innerHTML = '<tr class="empty-row"><td colspan="4">No announcements found.</td></tr>';
    return;
  }
  tbody.innerHTML = rows.map(a => `<tr>
    <td><strong>${safe(a.title)}</strong></td>
    <td style="max-width:260px;white-space:normal">${safe(a.message)}</td>
    <td style="font-size:12px">${safe(a.createdAt)}</td>
    <td class="actions">
      <button class="action-btn" data-ann-action="edit" data-id="${a.id}">Edit</button>
      <button class="action-btn danger" data-ann-action="delete" data-id="${a.id}">Delete</button>
    </td>
  </tr>`).join('');
}

/* ═══════════════════════════════════════════════════════════════
   LOAD FUNCTIONS
   ═══════════════════════════════════════════════════════════════ */

async function loadStats() {
  try {
    const res = await api('/admin/stats');
    renderStats(res.data || {});
  } catch (err) { console.error('loadStats:', err.message); }
}

async function loadCompanies() {
  try {
    const res = await api('/admin/companies');
    state.companies = res.data || [];
    renderCompanies(state.companies);
  } catch (err) { console.error('loadCompanies:', err.message); }
}

async function loadUsers() {
  if (!currentCompanyId()) return;
  try {
    const res = await api(`/admin/companies/${currentCompanyId()}/users`);
    state.users = res.data || [];
    renderUsers(state.users);
  } catch (err) { console.error('loadUsers:', err.message); }
}

async function loadDepartments() {
  if (!currentCompanyId()) return;
  try {
    const res = await api(`/admin/companies/${currentCompanyId()}/departments`);
    state.departments = res.data || [];
    renderDepartments(state.departments);
  } catch (err) { console.error('loadDepartments:', err.message); }
}

async function loadSops() {
  if (!currentCompanyId()) return;
  try {
    const res = await api(`/admin/companies/${currentCompanyId()}/sops`);
    state.sops = res.data || [];
    renderSops(state.sops);
  } catch (err) { console.error('loadSops:', err.message); }
}

async function loadLeaves() {
  if (!currentCompanyId()) return;
  try {
    const res = await api(`/admin/companies/${currentCompanyId()}/leaves`);
    state.leaves = res.data || [];
    renderLeaves(state.leaves);
  } catch (err) { console.error('loadLeaves:', err.message); }
}

async function loadPayroll() {
  if (!currentCompanyId()) return;
  try {
    const res = await api(`/admin/companies/${currentCompanyId()}/payroll`);
    state.payroll = res.data || [];
    renderPayroll(state.payroll);
  } catch (err) { console.error('loadPayroll:', err.message); }
}

async function loadPerformance() {
  if (!currentCompanyId()) return;
  try {
    const res = await api(`/admin/companies/${currentCompanyId()}/performance`);
    state.performance = res.data || [];
    renderPerformance(state.performance);
  } catch (err) { console.error('loadPerformance:', err.message); }
}

async function loadAnnouncements() {
  if (!currentCompanyId()) return;
  try {
    const res = await api(`/admin/companies/${currentCompanyId()}/announcements`);
    state.announcements = res.data || [];
    renderAnnouncements(state.announcements);
  } catch (err) { console.error('loadAnnouncements:', err.message); }
}

async function loadAttendance(filters = {}) {
  if (!currentCompanyId()) return;
  try {
    const params = new URLSearchParams(filters);
    const res = await api(`/admin/companies/${currentCompanyId()}/attendance?${params}`);
    state.attendance = res.data || [];
    renderAttendance(state.attendance);
  } catch (err) {
    showToast(err.message || 'Failed to load attendance.', 'error');
  }
}

async function loadAnalytics() {
  if (!currentCompanyId()) return;
  try {
    const res = await api(`/admin/companies/${currentCompanyId()}/analytics`);
    renderAnalytics(res.data || {});
  } catch (err) { console.error('loadAnalytics:', err.message); }
}

async function loadActivities() {
  if (!currentCompanyId()) return;
  try {
    const res = await api(`/admin/companies/${currentCompanyId()}/activities`);
    renderActivities(res.data || []);
  } catch (err) { console.error('loadActivities:', err.message); }
}

async function refreshCompanyScoped() {
  await Promise.all([
    loadUsers(), loadDepartments(), loadSops(),
    loadLeaves(), loadPayroll(), loadPerformance(),
    loadAnnouncements(), loadAnalytics(), loadActivities(),
    loadAttendance({
      period: ($('#attendancePeriod') || {}).value || 'today',
      name: ($('#attendanceName') || {}).value || '',
      department: ($('#attendanceDepartment') || {}).value || '',
      fromDate: ($('#attendanceFrom') || {}).value || '',
      toDate: ($('#attendanceTo') || {}).value || ''
    })
  ]);
}

/* ═══════════════════════════════════════════════════════════════
   CRUD ACTIONS
   ═══════════════════════════════════════════════════════════════ */

/* ── Companies ── */
async function editCompany(companyId) {
  const c = state.companies.find(x => x.id === companyId);
  if (!c) return;
  openModal('Edit Company', [
    { name: 'name', label: 'Company Name', required: true, value: c.name },
    { name: 'code', label: 'Company Code', required: true, value: c.code },
    { name: 'industry', label: 'Industry', required: true, value: c.industry },
    { name: 'contactEmail', label: 'Contact Email', type: 'email', required: true, value: c.contactEmail },
    { name: 'contactPhone', label: 'Contact Phone', value: c.contactPhone },
    { name: 'address', label: 'Address', type: 'textarea', value: c.address },
    { name: 'officeLatitude', label: 'Office Latitude', type: 'number', step: 'any', value: c.officeLatitude },
    { name: 'officeLongitude', label: 'Office Longitude', type: 'number', step: 'any', value: c.officeLongitude },
    { name: 'officeRadiusMeters', label: 'Office Radius (meters)', type: 'number', min: 1, value: c.officeRadiusMeters || 200 }
  ], async (data) => {
    await api(`/admin/companies/${companyId}`, { method: 'PUT', body: JSON.stringify(data) });
    showToast('Company updated successfully.', 'success');
    await loadCompanies();
    await loadStats();
  });
}

async function deleteCompany(companyId) {
  showConfirm('Delete this company? This cannot be undone.', async () => {
    try {
      await api(`/admin/companies/${companyId}`, { method: 'DELETE' });
      showToast('Company deleted.', 'success');
      await loadCompanies();
      await loadStats();
    } catch (err) { showToast(err.message, 'error'); }
  }, 'Delete Company');
}

/* ── Departments ── */
async function editDepartment(deptId) {
  const d = state.departments.find(x => x.id === deptId);
  if (!d) return;
  const managerOptions = [{ value: '', label: '— No manager —' }].concat(
    state.users
      .filter(u => ['department_manager', 'hr_manager', 'super_admin'].includes(u.role))
      .map(u => ({ value: u.id, label: `${u.fullName} (${u.role})` }))
  );
  openModal('Edit Department', [
    { name: 'name', label: 'Department Name', required: true, value: d.name },
    { name: 'managerUserId', label: 'Manager', type: 'select', options: managerOptions, value: d.managerUserId }
  ], async (data) => {
    await api(`/admin/companies/${currentCompanyId()}/departments/${deptId}`, { method: 'PUT', body: JSON.stringify(data) });
    showToast('Department updated.', 'success');
    await refreshCompanyScoped();
  });
}

async function deleteDepartment(deptId) {
  showConfirm('Delete this department? Users in this department will be unassigned.', async () => {
    try {
      await api(`/admin/companies/${currentCompanyId()}/departments/${deptId}`, { method: 'DELETE' });
      showToast('Department deleted.', 'success');
      await refreshCompanyScoped();
    } catch (err) { showToast(err.message, 'error'); }
  }, 'Delete Department');
}

/* ── Users ── */
async function editUser(userId) {
  const u = state.users.find(x => x.id === userId);
  if (!u) return;
  const deptOptions = [{ value: '', label: '— No department —' }].concat(
    state.departments.map(d => ({ value: d.id, label: d.name }))
  );
  const managerOptions = [{ value: '', label: '— No manager —' }].concat(
    state.users
      .filter(x => ['department_manager', 'hr_manager', 'super_admin'].includes(x.role) && x.id !== userId)
      .map(x => ({ value: x.id, label: `${x.fullName} (${x.role})` }))
  );
  const roleOptions = [
    { value: 'employee', label: 'Employee' },
    { value: 'department_manager', label: 'Department Manager' },
    { value: 'hr_manager', label: 'HR Manager' },
    { value: 'super_admin', label: 'Super Admin' }
  ];
  openModal('Edit User', [
    { name: 'fullName', label: 'Full Name', required: true, value: u.fullName },
    { name: 'email', label: 'Email', type: 'email', required: true, value: u.email },
    { name: 'role', label: 'Role', type: 'select', options: roleOptions, value: u.role },
    { name: 'departmentId', label: 'Department', type: 'select', options: deptOptions, value: u.departmentId },
    { name: 'managerUserId', label: 'Manager', type: 'select', options: managerOptions, value: u.managerUserId },
    { name: 'designation', label: 'Designation', value: u.designation },
    { name: 'phone', label: 'Phone', value: u.phone },
    { name: 'password', label: 'New Password (leave blank to keep current)', type: 'password', placeholder: '••••••••' }
  ], async (data) => {
    if (!data.password) delete data.password;
    await api(`/admin/companies/${currentCompanyId()}/users/${userId}`, { method: 'PUT', body: JSON.stringify(data) });
    showToast('User updated.', 'success');
    await refreshCompanyScoped();
    await loadStats();
  });
}

async function deleteUser(userId) {
  const u = state.users.find(x => x.id === userId);
  showConfirm(`Delete user "${u?.fullName || userId}"? All their records will be removed.`, async () => {
    try {
      await api(`/admin/companies/${currentCompanyId()}/users/${userId}`, { method: 'DELETE' });
      showToast('User deleted.', 'success');
      await refreshCompanyScoped();
      await loadStats();
    } catch (err) { showToast(err.message, 'error'); }
  }, 'Delete User');
}

async function toggleUserStatus(userId, currentlyActive) {
  const u = state.users.find(x => x.id === userId);
  const action = currentlyActive ? 'Disable' : 'Enable';
  showConfirm(`${action} user "${u?.fullName || userId}"?`, async () => {
    try {
      await api(`/admin/companies/${currentCompanyId()}/users/${userId}/status`, {
        method: 'PUT',
        body: JSON.stringify({ isActive: !currentlyActive })
      });
      showToast(`User ${action.toLowerCase()}d.`, 'success');
      await refreshCompanyScoped();
      await loadStats();
    } catch (err) { showToast(err.message, 'error'); }
  });
}

/* ── SOPs ── */
async function editSop(sopId) {
  const s = state.sops.find(x => x.id === sopId);
  if (!s) return;
  const deptOptions = [{ value: '', label: '— No department —' }].concat(
    state.departments.map(d => ({ value: d.id, label: d.name }))
  );
  const managerOptions = [{ value: '', label: '— No manager —' }].concat(
    state.users
      .filter(u => ['department_manager', 'hr_manager', 'super_admin'].includes(u.role))
      .map(u => ({ value: u.id, label: u.fullName }))
  );
  openModal('Edit SOP', [
    { name: 'title', label: 'Title', required: true, value: s.title },
    { name: 'objective', label: 'Objective', type: 'textarea', required: true, value: s.objective },
    { name: 'scope', label: 'Scope', type: 'textarea', required: true, value: s.scope },
    { name: 'status', label: 'Status', type: 'select', options: [
      { value: 'Draft', label: 'Draft' },
      { value: 'Review', label: 'In Review' },
      { value: 'Published', label: 'Published' }
    ], value: s.status },
    { name: 'version', label: 'Version', value: s.version },
    { name: 'ownerDepartmentId', label: 'Owner Department', type: 'select', options: deptOptions, value: s.ownerDepartmentId },
    { name: 'ownerManagerId', label: 'Owner Manager', type: 'select', options: managerOptions, value: s.ownerManagerId }
  ], async (data) => {
    await api(`/admin/companies/${currentCompanyId()}/sops/${sopId}`, { method: 'PUT', body: JSON.stringify(data) });
    showToast('SOP updated.', 'success');
    await loadSops();
  });
}

async function deleteSop(sopId) {
  showConfirm('Delete this SOP? This cannot be undone.', async () => {
    try {
      await api(`/admin/companies/${currentCompanyId()}/sops/${sopId}`, { method: 'DELETE' });
      showToast('SOP deleted.', 'success');
      await loadSops();
    } catch (err) { showToast(err.message, 'error'); }
  }, 'Delete SOP');
}

/* ── Leaves ── */
async function handleLeaveAction(leaveId, action, btn) {
  if (action === 'delete') {
    showConfirm('Delete this leave request?', async () => {
      try {
        if (btn) btn.disabled = true;
        await api(`/admin/companies/${currentCompanyId()}/leaves/${leaveId}`, { method: 'DELETE' });
        showToast('Leave request deleted.', 'success');
        await refreshCompanyScoped();
        await loadStats();
      } catch (err) {
        showToast(err.message, 'error');
        if (btn) btn.disabled = false;
      }
    }, 'Delete Leave');
    return;
  }
  const status = action === 'approve' ? 'Approved' : 'Rejected';
  const label = action === 'approve' ? 'Approve' : 'Reject';
  showConfirm(`${label} this leave request?`, async () => {
    try {
      if (btn) { btn.disabled = true; btn.textContent = '…'; }
      await api(`/admin/companies/${currentCompanyId()}/leaves/${leaveId}/status`, {
        method: 'PUT',
        body: JSON.stringify({ status })
      });
      showToast(`Leave ${status.toLowerCase()}.`, 'success');
      await refreshCompanyScoped();
      await loadStats();
    } catch (err) {
      showToast(err.message, 'error');
      if (btn) { btn.disabled = false; btn.textContent = label; }
    }
  });
}

/* ── Performance ── */
async function editPerformance(perfId) {
  const p = state.performance.find(x => x.id === perfId);
  if (!p) return;
  openModal('Edit Performance Item', [
    { name: 'title', label: 'KPI / Goal Title', required: true, value: p.title },
    { name: 'progress', label: 'Progress (%)', type: 'number', min: 0, max: 100, value: p.progress }
  ], async (data) => {
    await api(`/admin/companies/${currentCompanyId()}/performance/${perfId}`, { method: 'PUT', body: JSON.stringify(data) });
    showToast('Performance item updated.', 'success');
    await loadPerformance();
  });
}

async function deletePerformance(perfId) {
  showConfirm('Delete this performance item?', async () => {
    try {
      await api(`/admin/companies/${currentCompanyId()}/performance/${perfId}`, { method: 'DELETE' });
      showToast('Performance item deleted.', 'success');
      await loadPerformance();
    } catch (err) { showToast(err.message, 'error'); }
  });
}

/* ── Payroll ── */
async function deletePayroll(payrollId) {
  showConfirm('Delete this payroll record? This cannot be undone.', async () => {
    try {
      await api(`/admin/companies/${currentCompanyId()}/payroll/${payrollId}`, { method: 'DELETE' });
      showToast('Payroll record deleted.', 'success');
      await loadPayroll();
    } catch (err) { showToast(err.message, 'error'); }
  }, 'Delete Payroll Record');
}

/* ── Announcements ── */
async function editAnnouncement(annId) {
  const a = state.announcements.find(x => x.id === annId);
  if (!a) return;
  openModal('Edit Announcement', [
    { name: 'title', label: 'Title', required: true, value: a.title },
    { name: 'message', label: 'Message', type: 'textarea', value: a.message }
  ], async (data) => {
    await api(`/admin/companies/${currentCompanyId()}/announcements/${annId}`, { method: 'PUT', body: JSON.stringify(data) });
    showToast('Announcement updated.', 'success');
    await loadAnnouncements();
  });
}

async function deleteAnnouncement(annId) {
  showConfirm('Delete this announcement?', async () => {
    try {
      await api(`/admin/companies/${currentCompanyId()}/announcements/${annId}`, { method: 'DELETE' });
      showToast('Announcement deleted.', 'success');
      await loadAnnouncements();
    } catch (err) { showToast(err.message, 'error'); }
  });
}

/* ═══════════════════════════════════════════════════════════════
   FORM SUBMIT HANDLERS
   ═══════════════════════════════════════════════════════════════ */

function wireForm(formId, btnId, msgId, handler) {
  const form = document.getElementById(formId);
  if (!form) return;
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const btn = document.getElementById(btnId);
    const msgEl = document.getElementById(msgId);
    if (msgEl) { msgEl.textContent = ''; msgEl.className = 'form-msg'; }
    setFormBusy(btn, true);
    try {
      await handler(form);
      if (msgEl) { msgEl.textContent = 'Success!'; msgEl.className = 'form-msg success'; }
      form.reset();
    } catch (err) {
      if (msgEl) { msgEl.textContent = err.message; msgEl.className = 'form-msg error'; }
      showToast(err.message, 'error');
    } finally {
      setFormBusy(btn, false);
    }
  });
}

/* Login */
document.getElementById('loginForm').addEventListener('submit', async (e) => {
  e.preventDefault();
  const btn = document.getElementById('loginBtn');
  const errEl = $('#loginError');
  errEl.textContent = '';
  setFormBusy(btn, true);
  try {
    const res = await api('/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email: $('#email').value, password: $('#password').value })
    });
    state.token = res.data.accessToken;
    state.user = res.data.user;
    localStorage.setItem('smartoffice_admin_token', state.token);
    showAdmin();
    await loadCompanies();
    updateCompanyIdentity();
    await refreshCompanyScoped();
    await loadStats();
  } catch (err) {
    errEl.textContent = err.message;
  } finally {
    setFormBusy(btn, false);
  }
});

/* Logout */
document.getElementById('logoutBtn').addEventListener('click', () => {
  localStorage.removeItem('smartoffice_admin_token');
  state.token = null;
  state.user = null;
  showLogin();
});

/* Company select change */
$('#companySelect').addEventListener('change', async (e) => {
  state.activeCompanyId = e.target.value;
  updateCompanyIdentity();
  await refreshCompanyScoped();
  await loadStats();
});

/* Hamburger / sidebar */
$('#hamburgerBtn').addEventListener('click', () => {
  const isOpen = $('#sidebar').classList.contains('open');
  isOpen ? closeSidebar() : openSidebar();
});
$('#sidebarOverlay').addEventListener('click', closeSidebar);

/* Company form */
wireForm('companyForm', 'companySubmitBtn', 'companyMsg', async (form) => {
  const data = Object.fromEntries(new FormData(form));
  await api('/admin/companies', { method: 'POST', body: JSON.stringify(data) });
  showToast('Company created successfully.', 'success');
  await loadCompanies();
  await loadStats();
});

/* Department form */
wireForm('departmentForm', 'deptSubmitBtn', 'departmentMsg', async (form) => {
  const data = Object.fromEntries(new FormData(form));
  await api(`/admin/companies/${currentCompanyId()}/departments`, { method: 'POST', body: JSON.stringify(data) });
  showToast('Department created.', 'success');
  await refreshCompanyScoped();
});

/* SOP form */
wireForm('sopForm', 'sopSubmitBtn', 'sopMsg', async (form) => {
  const data = Object.fromEntries(new FormData(form));
  await api(`/admin/companies/${currentCompanyId()}/sops`, { method: 'POST', body: JSON.stringify(data) });
  showToast('SOP created.', 'success');
  await loadSops();
});

/* Create user form */
wireForm('createUserForm', 'createUserBtn', 'createUserMsg', async (form) => {
  const data = Object.fromEntries(new FormData(form));
  await api(`/admin/companies/${currentCompanyId()}/users`, { method: 'POST', body: JSON.stringify(data) });
  showToast('User created successfully.', 'success');
  await refreshCompanyScoped();
  await loadStats();
});

/* Payroll form */
wireForm('payrollForm', 'payrollSubmitBtn', 'payrollMsg', async (form) => {
  const data = Object.fromEntries(new FormData(form));
  if (!data.userId) throw new Error('Please select a user.');
  await api(`/admin/companies/${currentCompanyId()}/payroll`, { method: 'POST', body: JSON.stringify(data) });
  showToast('Payroll record added.', 'success');
  await loadPayroll();
});

/* Performance form */
wireForm('performanceForm', 'perfSubmitBtn', 'performanceMsg', async (form) => {
  const data = Object.fromEntries(new FormData(form));
  if (!data.userId) throw new Error('Please select a user.');
  await api(`/admin/companies/${currentCompanyId()}/performance`, { method: 'POST', body: JSON.stringify(data) });
  showToast('Performance item added.', 'success');
  await loadPerformance();
});

/* Announcement form */
wireForm('announcementForm', 'announcementSubmitBtn', 'announcementMsg', async (form) => {
  const data = Object.fromEntries(new FormData(form));
  await api(`/admin/companies/${currentCompanyId()}/announcements`, { method: 'POST', body: JSON.stringify(data) });
  showToast('Announcement published.', 'success');
  await loadAnnouncements();
  await loadActivities();
});

/* Attendance filter form */
document.getElementById('attendanceFilterForm').addEventListener('submit', async (e) => {
  e.preventDefault();
  const filters = Object.fromEntries(new FormData(e.target));
  await loadAttendance(filters);
});

/* Attendance clear & refresh */
document.getElementById('attendanceClearBtn').addEventListener('click', () => {
  document.getElementById('attendanceFilterForm').reset();
  loadAttendance({ period: 'today' });
});
document.getElementById('attendanceRefreshBtn').addEventListener('click', () => {
  const filters = Object.fromEntries(new FormData(document.getElementById('attendanceFilterForm')));
  loadAttendance(filters);
});

/* ═══════════════════════════════════════════════════════════════
   EVENT DELEGATION — Table action buttons
   ═══════════════════════════════════════════════════════════════ */

document.querySelector('#companiesTable tbody').addEventListener('click', (e) => {
  const btn = e.target.closest('button[data-company-action]');
  if (!btn) return;
  if (btn.dataset.companyAction === 'edit') editCompany(btn.dataset.id);
  if (btn.dataset.companyAction === 'delete') deleteCompany(btn.dataset.id);
});

document.querySelector('#departmentsTable tbody').addEventListener('click', (e) => {
  const btn = e.target.closest('button[data-dept-action]');
  if (!btn) return;
  if (btn.dataset.deptAction === 'edit') editDepartment(btn.dataset.id);
  if (btn.dataset.deptAction === 'delete') deleteDepartment(btn.dataset.id);
});

document.querySelector('#sopTable tbody').addEventListener('click', (e) => {
  const btn = e.target.closest('button[data-sop-action]');
  if (!btn) return;
  if (btn.dataset.sopAction === 'edit') editSop(btn.dataset.id);
  if (btn.dataset.sopAction === 'delete') deleteSop(btn.dataset.id);
});

document.querySelector('#usersTable tbody').addEventListener('click', (e) => {
  const btn = e.target.closest('button[data-user-action]');
  if (!btn) return;
  if (btn.dataset.userAction === 'edit') editUser(btn.dataset.id);
  if (btn.dataset.userAction === 'status') toggleUserStatus(btn.dataset.id, btn.dataset.active === '1');
  if (btn.dataset.userAction === 'delete') deleteUser(btn.dataset.id);
});

document.querySelector('#leavesTable tbody').addEventListener('click', (e) => {
  const btn = e.target.closest('button[data-leave-action]');
  if (!btn) return;
  handleLeaveAction(btn.dataset.id, btn.dataset.leaveAction, btn);
});

document.querySelector('#payrollTable tbody').addEventListener('click', (e) => {
  const btn = e.target.closest('button[data-payroll-action]');
  if (!btn) return;
  if (btn.dataset.payrollAction === 'delete') deletePayroll(btn.dataset.id);
});

document.querySelector('#performanceTable tbody').addEventListener('click', (e) => {
  const btn = e.target.closest('button[data-perf-action]');
  if (!btn) return;
  if (btn.dataset.perfAction === 'edit') editPerformance(btn.dataset.id);
  if (btn.dataset.perfAction === 'delete') deletePerformance(btn.dataset.id);
});

document.querySelector('#announcementsTable tbody').addEventListener('click', (e) => {
  const btn = e.target.closest('button[data-ann-action]');
  if (!btn) return;
  if (btn.dataset.annAction === 'edit') editAnnouncement(btn.dataset.id);
  if (btn.dataset.annAction === 'delete') deleteAnnouncement(btn.dataset.id);
});

/* ═══════════════════════════════════════════════════════════════
   INIT
   ═══════════════════════════════════════════════════════════════ */
bindTabs();

(async () => {
  if (!state.token) { showLogin(); return; }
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
