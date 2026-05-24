import { useMemo, useState } from 'react';
import { StaffFormModal, defaultStaffForm } from '../components/StaffFormModal';

const SHIFT_OPTIONS = [
  { value: 'Morning', label: 'Morning', start: '06:00', end: '14:00' },
  { value: 'Day', label: 'Day', start: '09:00', end: '17:00' },
];

function StatCard({ label, value, tone }) {
  return (
    <div className={`rounded-xl border p-3 ${tone}`}>
      <p className="text-xs font-semibold uppercase tracking-wide opacity-80">{label}</p>
      <p className="mt-1 text-2xl font-semibold">{value}</p>
    </div>
  );
}

function DepartmentModal({ open, mode, form, setForm, managers, saving, onClose, onSubmit }) {
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-50 grid place-items-center bg-slate-900/40 p-4">
      <div className="card w-full max-w-xl p-5">
        <div className="mb-4 flex items-center justify-between">
          <h3 className="text-xl font-semibold">{mode === 'edit' ? 'Edit Department' : 'Create Department'}</h3>
          <button className="btn-secondary !py-1 !px-3" onClick={onClose} disabled={saving}>Close</button>
        </div>
        <div className="space-y-3">
          <input
            className="input"
            placeholder="Department Name *"
            value={form.name}
            onChange={(e) => setForm((p) => ({ ...p, name: e.target.value }))}
          />
          <select
            className="input"
            value={form.managerUserId}
            onChange={(e) => setForm((p) => ({ ...p, managerUserId: e.target.value }))}
          >
            <option value="">Select Manager</option>
            {managers.map((manager) => (
              <option key={manager.id} value={manager.id}>
                {manager.fullName} ({manager.role})
              </option>
            ))}
          </select>
          <div className="grid grid-cols-2 gap-2">
            <button className="btn-secondary" onClick={onClose} disabled={saving}>Cancel</button>
            <button className="btn-primary" onClick={onSubmit} disabled={saving}>
              {saving ? 'Saving...' : mode === 'edit' ? 'Save Changes' : 'Create Department'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

export default function DepartmentsPage({
  departments,
  users,
  userRole = 'hr_manager',
  loadingDepartments,
  loadingUsers,
  onRefresh,
  onCreateDepartment,
  onUpdateDepartment,
  onDeleteDepartment,
  onCreateStaff,
  onUpdateStaff,
}) {
  const isManagerRole = userRole === 'manager';
  const assignableRoles = isManagerRole
    ? ['employee', 'department_manager']
    : ['employee', 'department_manager', 'manager', 'hr_manager'];
  const [departmentModal, setDepartmentModal] = useState({ open: false, mode: 'create', editingId: null });
  const [departmentForm, setDepartmentForm] = useState({ name: '', managerUserId: '' });
  const [savingDepartment, setSavingDepartment] = useState(false);

  const [staffModal, setStaffModal] = useState({ open: false, mode: 'create', editingId: null });
  const [staffForm, setStaffForm] = useState(defaultStaffForm);
  const [savingStaff, setSavingStaff] = useState(false);
  const [selectedDepartmentId, setSelectedDepartmentId] = useState('');
  const [credentialsByUserId, setCredentialsByUserId] = useState({});
  const [managerModal, setManagerModal] = useState({ open: false, mode: 'create', editingId: null });
  const [savingManager, setSavingManager] = useState(false);
  const [managerForm, setManagerForm] = useState({
    fullName: '',
    email: '',
    password: '',
    phone: '',
    designation: 'Department Manager',
    departmentId: '',
    shiftName: '',
    shiftStartTime: '',
    shiftEndTime: '',
    role: 'manager',
  });

  const managers = useMemo(() => {
    return users.filter((user) => {
      const role = String(user.role || '').toLowerCase();
      return user.isActive && (role.includes('manager') || role === 'super_admin');
    });
  }, [users]);

  const staffByDepartment = useMemo(() => {
    const usersById = new Map(users.map((user) => [user.id, user]));
    const map = new Map();
    for (const department of departments) {
      map.set(department.id, []);
    }
    for (const user of users) {
      if (!user.departmentId) continue;
      if (!map.has(user.departmentId)) map.set(user.departmentId, []);
      map.get(user.departmentId).push(user);
    }
    for (const department of departments) {
      if (!department.managerUserId) continue;
      const managerUser = usersById.get(department.managerUserId);
      if (!managerUser) continue;
      const list = map.get(department.id) || [];
      if (!list.some((item) => item.id === managerUser.id)) {
        list.unshift(managerUser);
      }
      map.set(department.id, list);
    }
    return map;
  }, [departments, users]);

  const selectedDepartment = useMemo(
    () => departments.find((department) => department.id === selectedDepartmentId) || null,
    [departments, selectedDepartmentId]
  );

  const visibleDepartments = selectedDepartment ? [selectedDepartment] : departments;

  const stats = useMemo(() => {
    const totalStaff = users.length;
    const totalDepartments = departments.length;
    const managersCount = managers.length;
    return { totalStaff, totalDepartments, managersCount };
  }, [users, departments, managers]);

  function openCreateDepartment() {
    setDepartmentForm({ name: '', managerUserId: managers[0]?.id || '' });
    setDepartmentModal({ open: true, mode: 'create', editingId: null });
  }

  function openEditDepartment(row) {
    setDepartmentForm({ name: row.name || '', managerUserId: row.managerUserId || '' });
    setDepartmentModal({ open: true, mode: 'edit', editingId: row.id });
  }

  async function submitDepartment() {
    if (!departmentForm.name.trim()) {
      window.alert('Department name is required.');
      return;
    }
    try {
      setSavingDepartment(true);
      const payload = {
        name: departmentForm.name.trim(),
        managerUserId: departmentForm.managerUserId || null,
      };
      if (departmentModal.mode === 'create') {
        await onCreateDepartment(payload);
      } else {
        await onUpdateDepartment(departmentModal.editingId, payload);
      }
      setDepartmentModal({ open: false, mode: 'create', editingId: null });
    } catch (error) {
      window.alert(error.message || 'Failed to save department.');
    } finally {
      setSavingDepartment(false);
    }
  }

  function openCreateStaff(departmentId = '') {
    setStaffForm({
      ...defaultStaffForm,
      designation: 'Staff',
      role: 'employee',
      departmentId: departmentId || selectedDepartmentId || departments[0]?.id || '',
      managerUserId: managers[0]?.id || '',
    });
    setStaffModal({ open: true, mode: 'create', editingId: null });
  }

  function openCreateManager(departmentId = '') {
    setManagerForm({
      fullName: '',
      email: '',
      password: '',
      phone: '',
      designation: 'Department Manager',
      departmentId: departmentId || selectedDepartmentId || departments[0]?.id || '',
      shiftName: '',
      shiftStartTime: '',
      shiftEndTime: '',
      role: 'manager',
    });
    setManagerModal({ open: true, mode: 'create', editingId: null });
  }

  function openEditManager(user) {
    setManagerForm({
      fullName: user.fullName || '',
      email: user.email || '',
      password: '',
      phone: user.phone || '',
      designation: user.designation || 'Department Manager',
      departmentId: user.departmentId || '',
      shiftName: user.shiftName || '',
      shiftStartTime: user.shiftStartTime || '',
      shiftEndTime: user.shiftEndTime || '',
      role: user.role || 'manager',
    });
    setManagerModal({ open: true, mode: 'edit', editingId: user.id });
  }

  function openEditStaff(user) {
    if (user.role === 'manager' || user.role === 'department_manager') {
      openEditManager(user);
      return;
    }
    setStaffForm({
      fullName: user.fullName || '',
      email: user.email || '',
      phone: user.phone || '',
      designation: user.designation || 'Staff',
      role: user.role || 'employee',
      departmentId: user.departmentId || '',
      managerUserId: user.managerUserId || '',
      password: '',
      shiftName: user.shiftName || '',
      shiftStartTime: user.shiftStartTime || '',
      shiftEndTime: user.shiftEndTime || '',
    });
    setStaffModal({ open: true, mode: 'edit', editingId: user.id });
  }

  async function submitStaff() {
    if (!staffForm.fullName.trim() || !staffForm.email.trim()) {
      window.alert('Full name and email are required.');
      return;
    }
    if (!staffForm.departmentId) {
      window.alert('Department is required.');
      return;
    }
    if (staffModal.mode === 'create' && !staffForm.password) {
      window.alert('Password is required for new staff.');
      return;
    }
    try {
      setSavingStaff(true);
      const payload = {
        fullName: staffForm.fullName.trim(),
        email: staffForm.email.trim(),
        phone: staffForm.phone.trim(),
        designation: staffForm.designation.trim(),
        role: staffForm.role,
        departmentId: staffForm.departmentId,
        managerUserId: staffForm.managerUserId || undefined,
        shiftName: staffForm.shiftName?.trim() || undefined,
        shiftStartTime: staffForm.shiftStartTime || undefined,
        shiftEndTime: staffForm.shiftEndTime || undefined,
      };
      if (staffModal.mode === 'create') {
        payload.password = staffForm.password;
        const created = await onCreateStaff(payload);
        const createdId = created?.data?.id;
        if (createdId) {
          setCredentialsByUserId((prev) => ({
            ...prev,
            [createdId]: { email: payload.email, password: staffForm.password },
          }));
        }
      } else {
        if (staffForm.password) payload.password = staffForm.password;
        await onUpdateStaff(staffModal.editingId, payload);
        if (staffForm.password) {
          setCredentialsByUserId((prev) => ({
            ...prev,
            [staffModal.editingId]: { email: payload.email, password: staffForm.password },
          }));
        }
      }
      setStaffModal({ open: false, mode: 'create', editingId: null });
    } catch (error) {
      window.alert(error.message || 'Failed to save staff.');
    } finally {
      setSavingStaff(false);
    }
  }

  async function submitManager() {
    if (!managerForm.fullName.trim() || !managerForm.email.trim()) {
      window.alert('Full name and email are required.');
      return;
    }
    if (!managerForm.departmentId) {
      window.alert('Department is required.');
      return;
    }
    if (managerModal.mode === 'create' && !managerForm.password.trim()) {
      window.alert('Password is required for new manager.');
      return;
    }
    try {
      setSavingManager(true);
      const payload = {
        fullName: managerForm.fullName.trim(),
        email: managerForm.email.trim(),
        phone: managerForm.phone.trim(),
        designation: managerForm.designation.trim() || 'Department Manager',
        role: managerForm.role || 'manager',
        departmentId: managerForm.departmentId,
        shiftName: managerForm.shiftName?.trim() || undefined,
        shiftStartTime: managerForm.shiftStartTime || undefined,
        shiftEndTime: managerForm.shiftEndTime || undefined,
      };
      if (managerModal.mode === 'create') {
        payload.password = managerForm.password;
        const created = await onCreateStaff(payload);
        const createdId = created?.data?.id;
        if (createdId) {
          setCredentialsByUserId((prev) => ({
            ...prev,
            [createdId]: { email: payload.email, password: managerForm.password },
          }));
        }
      } else {
        if (managerForm.password) payload.password = managerForm.password;
        await onUpdateStaff(managerModal.editingId, payload);
        if (managerForm.password) {
          setCredentialsByUserId((prev) => ({
            ...prev,
            [managerModal.editingId]: { email: payload.email, password: managerForm.password },
          }));
        }
      }
      setManagerModal({ open: false, mode: 'create', editingId: null });
    } catch (error) {
      window.alert(error.message || 'Failed to create manager.');
    } finally {
      setSavingManager(false);
    }
  }

  return (
    <div className="">
      <div className="card overflow-hidden">
        <div className="bg-gradient-to-r from-brand-700 to-brand-500 p-5 text-white">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="text-2xl font-semibold">Department & Staff Management</h3>
              <p className="mt-1 text-sm text-white/90">Manage departments, assign managers, and create staff app login credentials in one flow.</p>
            </div>
            <div className="flex gap-2">
              <button className="rounded-xl border border-white/30 bg-white/10 px-4 py-2 font-semibold text-white hover:bg-white/20" onClick={onRefresh}>
                Refresh
              </button>
              {!isManagerRole ? (
                <button className="rounded-xl border border-white/30 bg-white/10 px-4 py-2 font-semibold text-white hover:bg-white/20" onClick={() => openCreateManager()}>
                  + Manager
                </button>
              ) : null}
              {!isManagerRole ? (
                <button className="rounded-xl border border-white/30 bg-white/10 px-4 py-2 font-semibold text-white hover:bg-white/20" onClick={openCreateDepartment}>
                  + Department
                </button>
              ) : null}
              <button className="rounded-xl border border-white/30 bg-white/10 px-4 py-2 font-semibold text-white hover:bg-white/20" onClick={() => openCreateStaff()}>
                + Staff
              </button>
            </div>
          </div>
        </div>
        <div className="grid grid-cols-1 gap-3 p-4 md:grid-cols-3">
          <StatCard label="Departments" value={stats.totalDepartments} tone="border-slate-200 bg-white text-slate-900" />
          <StatCard label="Managers" value={stats.managersCount} tone="border-sky-200 bg-sky-50 text-sky-900" />
          <StatCard label="Total Staff" value={stats.totalStaff} tone="border-emerald-200 bg-emerald-50 text-emerald-900" />
        </div>
      </div>

      <div className=" pt-4">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <h4 className="text-xl font-semibold">Department List</h4>
          <select
            className="input max-w-xs"
            value={selectedDepartmentId}
            onChange={(e) => setSelectedDepartmentId(e.target.value)}
          >
            <option value="">All Departments</option>
            {departments.map((department) => (
              <option key={department.id} value={department.id}>{department.name}</option>
            ))}
          </select>
        </div>

        {loadingDepartments ? (
          <p className="text-slate-500">Loading departments...</p>
        ) : visibleDepartments.length === 0 ? (
          <p className="text-slate-500">No departments found.</p>
        ) : (
          <div className="space-y-3">
            {visibleDepartments.map((department) => {
              const staff = staffByDepartment.get(department.id) || [];
              return (
                <div key={department.id} className="rounded-2xl border border-slate-200 bg-white p-4">
                  <div className="mb-3 flex flex-wrap items-start justify-between gap-2">
                    <div>
                      <h5 className="text-lg font-bold text-slate-900">{department.name}</h5>
                      <p className="text-sm text-slate-500">Manager: {department.managerName || '-'}</p>
                    </div>
                    <div className="flex flex-wrap gap-2">
                      <button className="btn-secondary !py-1 !px-3 text-xs" onClick={() => openCreateStaff(department.id)}>Add Staff</button>
                      <button className="btn-secondary !py-1 !px-3 text-xs" onClick={() => openEditDepartment(department)}>Edit</button>
                      {!isManagerRole ? (
                        <button
                          className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-1 text-xs font-semibold text-rose-700"
                          onClick={async () => {
                            if (!window.confirm(`Delete department "${department.name}"?`)) return;
                            await onDeleteDepartment(department.id);
                          }}
                        >
                          Delete
                        </button>
                      ) : null}
                    </div>
                  </div>

                  <div className="overflow-auto rounded-xl border border-slate-200">
                    <table className="min-w-full text-sm">
                      <thead className="bg-slate-50">
                        <tr>
                          <th className="px-3 py-2 text-left font-semibold text-slate-600">Staff</th>
                          <th className="px-3 py-2 text-left font-semibold text-slate-600">Role</th>
                          <th className="px-3 py-2 text-left font-semibold text-slate-600">Designation</th>
                          <th className="px-3 py-2 text-left font-semibold text-slate-600">Login Email</th>
                          <th className="px-3 py-2 text-left font-semibold text-slate-600">Login Password</th>
                          <th className="px-3 py-2 text-left font-semibold text-slate-600">Actions</th>
                        </tr>
                      </thead>
                      <tbody>
                        {loadingUsers ? (
                          <tr><td className="px-3 py-3 text-slate-500" colSpan={6}>Loading staff...</td></tr>
                        ) : staff.length === 0 ? (
                          <tr><td className="px-3 py-3 text-slate-500" colSpan={6}>No staff in this department.</td></tr>
                        ) : (
                          staff.map((user) => {
                            const loginCred = credentialsByUserId[user.id];
                            return (
                              <tr key={user.id} className="border-t border-slate-100">
                                <td className="px-3 py-2">
                                  <p className="font-semibold text-slate-800">{user.fullName}</p>
                                  <p className="text-xs text-slate-500">{user.phone || '-'} • {user.employeeCode || 'N/A'}</p>
                                </td>
                                <td className="px-3 py-2 text-slate-700">{user.role}</td>
                                <td className="px-3 py-2 text-slate-700">{user.designation || '-'}</td>
                                <td className="px-3 py-2 text-slate-700">{user.email}</td>
                                <td className="px-3 py-2 text-slate-700">
                                  {loginCred?.password ? (
                                    <code className="rounded bg-emerald-50 px-2 py-1 text-xs text-emerald-700">{loginCred.password}</code>
                                  ) : (
                                    <span className="text-xs text-slate-500">Hidden. Use reset in Edit.</span>
                                  )}
                                </td>
                                <td className="px-3 py-2">
                                  <button className="btn-secondary !py-1 !px-3 text-xs" onClick={() => openEditStaff(user)}>Edit</button>
                                </td>
                              </tr>
                            );
                          })
                        )}
                      </tbody>
                    </table>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      <DepartmentModal
        open={departmentModal.open}
        mode={departmentModal.mode}
        form={departmentForm}
        setForm={setDepartmentForm}
        managers={managers}
        saving={savingDepartment}
        onClose={() => setDepartmentModal({ open: false, mode: 'create', editingId: null })}
        onSubmit={submitDepartment}
      />

      <StaffFormModal
        open={staffModal.open}
        mode={staffModal.mode}
        form={staffForm}
        setForm={setStaffForm}
        departments={departments}
        managers={managers}
        allowedRoles={assignableRoles}
        saving={savingStaff}
        onClose={() => setStaffModal({ open: false, mode: 'create', editingId: null })}
        onSubmit={submitStaff}
      />

      {managerModal.open ? (
        <div className="fixed inset-0 z-50 grid place-items-center bg-slate-900/40 p-4">
          <div className="card w-full max-w-2xl p-5">
            <div className="mb-4 flex items-center justify-between">
              <h3 className="text-xl font-black">{managerModal.mode === 'edit' ? 'Edit Manager' : 'Create Manager'}</h3>
              <button className="btn-secondary !px-3 !py-1" onClick={() => setManagerModal({ open: false, mode: 'create', editingId: null })} disabled={savingManager}>
                Close
              </button>
            </div>
            <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
              <input className="input" placeholder="Full Name *" value={managerForm.fullName} onChange={(e) => setManagerForm((p) => ({ ...p, fullName: e.target.value }))} />
              <input className="input" type="email" placeholder="Email *" value={managerForm.email} onChange={(e) => setManagerForm((p) => ({ ...p, email: e.target.value }))} />
              <input className="input" placeholder="Phone" value={managerForm.phone} onChange={(e) => setManagerForm((p) => ({ ...p, phone: e.target.value }))} />
              <input className="input" placeholder="Designation" value={managerForm.designation} onChange={(e) => setManagerForm((p) => ({ ...p, designation: e.target.value }))} />
              <select className="input" value={managerForm.departmentId} onChange={(e) => setManagerForm((p) => ({ ...p, departmentId: e.target.value }))}>
                <option value="">Select Department</option>
                {departments.map((department) => (
                  <option key={department.id} value={department.id}>{department.name}</option>
                ))}
              </select>
              <select className="input" value={managerForm.shiftName} onChange={(e) => {
                const option = SHIFT_OPTIONS.find((item) => item.value === e.target.value);
                setManagerForm((p) => ({
                  ...p,
                  shiftName: e.target.value,
                  shiftStartTime: option?.start || '',
                  shiftEndTime: option?.end || '',
                }));
              }}>
                <option value="">Select Shift</option>
                {SHIFT_OPTIONS.map((shift) => (
                  <option key={shift.value} value={shift.value}>{shift.label}</option>
                ))}
              </select>
              <div className="space-y-1">
                <label className="text-xs font-semibold text-slate-500">Choose Start Time</label>
                <input className="input" type="time" value={managerForm.shiftStartTime} onChange={(e) => setManagerForm((p) => ({ ...p, shiftStartTime: e.target.value }))} />
              </div>
              <div className="space-y-1">
                <label className="text-xs font-semibold text-slate-500">Choose End Time</label>
                <input className="input" type="time" value={managerForm.shiftEndTime} onChange={(e) => setManagerForm((p) => ({ ...p, shiftEndTime: e.target.value }))} />
              </div>
              <input className="input md:col-span-2" type="password" placeholder={managerModal.mode === 'edit' ? 'Reset Password (optional)' : 'Password *'} value={managerForm.password} onChange={(e) => setManagerForm((p) => ({ ...p, password: e.target.value }))} />
            </div>
            <div className="mt-4 grid grid-cols-2 gap-2">
              <button className="btn-secondary" onClick={() => setManagerModal({ open: false, mode: 'create', editingId: null })} disabled={savingManager}>Cancel</button>
              <button className="btn-primary" onClick={submitManager} disabled={savingManager}>
                {savingManager ? 'Saving...' : managerModal.mode === 'edit' ? 'Save Changes' : 'Create Manager'}
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}
