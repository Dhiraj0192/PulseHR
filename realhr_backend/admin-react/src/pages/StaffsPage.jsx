import { useMemo, useState } from 'react';
import { StaffFormModal, defaultStaffForm } from '../components/StaffFormModal';

function formatCurrency(value) {
  return `NPR ${Number(value || 0).toLocaleString()}`;
}

function formatDate(value) {
  if (!value) return '-';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return date.toLocaleDateString();
}

function isImageDataUrl(value) {
  return typeof value === 'string' && value.startsWith('data:image');
}

function hasPreviewData(value) {
  return typeof value === 'string' && value.startsWith('data:');
}

function AvatarBadge({ row, size = 'md' }) {
  const sizeClass =
    size === 'lg'
      ? 'h-16 w-16 rounded-xl text-2xl'
      : size === 'sm'
        ? 'h-11 w-11 rounded-xl text-sm'
        : 'h-14 w-14 rounded-xl text-lg';
  const initials = (row.fullName || 'U')
    .split(' ')
    .map((part) => part[0] || '')
    .join('')
    .slice(0, 2)
    .toUpperCase();

  if (isImageDataUrl(row.avatarImage)) {
    return (
      <img
        src={row.avatarImage}
        alt={row.fullName || 'Staff avatar'}
        className={`${sizeClass} shrink-0 border border-white/70 object-cover shadow-lg`}
      />
    );
  }

  return (
    <div className={`${sizeClass} grid shrink-0 place-items-center bg-gradient-to-br from-brand-700 to-brand-400 font-semibold text-white shadow-lg`}>
      {initials}
    </div>
  );
}

function ProfileDrawer({ open, row, tab, onTabChange, onClose }) {
  if (!open || !row) return null;
  const tabs = ['overview', 'documents', 'payroll'];
  const statusTone = row.isActive
    ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
    : 'bg-slate-100 text-slate-600 border-slate-200';
  const timingLabel =
    row.shiftStartTime && row.shiftEndTime ? `${row.shiftStartTime} - ${row.shiftEndTime}` : 'Timing not set';

  return (
    <div className="fixed inset-0 z-40">
      <div className="absolute inset-0 bg-slate-900/35" onClick={onClose} />
      <aside className="absolute right-0 top-0 h-full w-full max-w-2xl overflow-y-auto border-l border-slate-200 bg-white shadow-xl">
        <div className="sticky top-0 z-10 border-b border-slate-200 bg-white p-4">
          <div className="flex items-start justify-between gap-2">
            <div className="min-w-0 flex-1">
              <div className="rounded-2xl border border-slate-200 bg-gradient-to-r from-slate-50 via-white to-brand-50 p-4 shadow-sm">
                <div className="flex items-start gap-4">
                  <AvatarBadge row={row} size="lg" />
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="truncate text-2xl font-semibold text-slate-900">{row.fullName}</h3>
                      <span className={`inline-flex rounded-full border px-3 py-1 text-xs font-semibold ${statusTone}`}>
                        {row.isActive ? 'Active' : 'Inactive'}
                      </span>
                    </div>
                    <p className="mt-1 text-sm font-medium text-slate-500">{row.email}</p>
                    <div className="mt-3 grid gap-2 sm:grid-cols-2">
                      <div className="rounded-2xl border border-white/70 bg-white/80 px-3 py-2">
                        <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-slate-400">Designation</p>
                        <p className="mt-1 text-sm font-semibold text-slate-900">{row.designation || 'Not assigned'}</p>
                      </div>
                      <div className="rounded-2xl border border-white/70 bg-white/80 px-3 py-2">
                        <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-slate-400">Department</p>
                        <p className="mt-1 text-sm font-semibold text-slate-900">{row.department || 'Not assigned'}</p>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </div>
            <button className="btn-secondary !py-1 !px-3" onClick={onClose}>
              Close
            </button>
          </div>
          <div className="mt-3 flex gap-2">
            {tabs.map((item) => (
              <button
                key={item}
                className={`rounded-xl px-3 py-1.5 text-sm font-semibold ${
                  tab === item
                    ? 'bg-brand-700 text-white'
                    : 'border border-slate-200 bg-white text-slate-600'
                }`}
                onClick={() => onTabChange(item)}
              >
                {item.charAt(0).toUpperCase() + item.slice(1)}
              </button>
            ))}
          </div>
        </div>

        <div className="p-4">
          {tab === 'overview' ? (
            <div className="space-y-4">
              <div className="grid gap-3 sm:grid-cols-3">
                <div className="rounded-2xl border border-brand-100 bg-brand-50/60 p-4">
                  <p className="text-xs font-semibold uppercase tracking-[0.18em] text-brand-700">Documents</p>
                  <p className="mt-2 text-3xl font-semibold text-slate-900">{Number(row.documentsCount || 0)}</p>
                  <p className="mt-1 text-xs text-slate-500">Uploaded employee files</p>
                </div>
                <div className="rounded-2xl border border-emerald-100 bg-emerald-50/70 p-4">
                  <p className="text-xs font-semibold uppercase tracking-[0.18em] text-emerald-700">Payroll Records</p>
                  <p className="mt-2 text-3xl font-semibold text-slate-900">{row.payroll?.totalRecords || 0}</p>
                  <p className="mt-1 text-xs text-slate-500">Processed salary entries</p>
                </div>
                <div className="rounded-2xl border border-violet-100 bg-violet-50/70 p-4">
                  <p className="text-xs font-semibold uppercase tracking-[0.18em] text-violet-700">Total Net Pay</p>
                  <p className="mt-2 text-xl font-semibold text-slate-900">{formatCurrency(row.payroll?.totalNetAmount || 0)}</p>
                  <p className="mt-1 text-xs text-slate-500">Combined payroll payout</p>
                </div>
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <div className="rounded-2xl border border-slate-200 bg-slate-50/80 p-4">
                  <p className="text-xs font-semibold uppercase tracking-[0.18em] text-slate-500">Role</p>
                  <p className="mt-2 text-lg font-bold capitalize text-slate-900">{String(row.role || '-').replaceAll('_', ' ')}</p>
                </div>
                <div className="rounded-2xl border border-slate-200 bg-slate-50/80 p-4">
                  <p className="text-xs font-semibold uppercase tracking-[0.18em] text-slate-500">Phone</p>
                  <p className="mt-2 text-lg font-bold text-slate-900">{row.phone || '-'}</p>
                </div>
                <div className="rounded-2xl border border-slate-200 bg-slate-50/80 p-4">
                  <p className="text-xs font-semibold uppercase tracking-[0.18em] text-slate-500">Shift</p>
                  <p className="mt-2 text-lg font-bold text-slate-900">{row.shiftName || 'Not assigned'}</p>
                  <p className="mt-1 text-sm text-slate-500">{timingLabel}</p>
                </div>
                <div className="rounded-2xl border border-slate-200 bg-slate-50/80 p-4">
                  <p className="text-xs font-semibold uppercase tracking-[0.18em] text-slate-500">Reporting Manager</p>
                  <p className="mt-2 text-lg font-bold text-slate-900">{row.managerName || 'Not assigned'}</p>
                </div>
              </div>

              <div className="rounded-3xl border border-slate-200 bg-white p-4 shadow-sm">
                <div className="mb-3 flex items-center justify-between">
                  <div>
                    <p className="text-xs font-semibold uppercase tracking-[0.18em] text-slate-500">Employment Snapshot</p>
                    <h4 className="mt-1 text-lg font-semibold text-slate-900">Professional Overview</h4>
                  </div>
                  <span className={`inline-flex rounded-full border px-3 py-1 text-xs font-semibold ${statusTone}`}>
                    {row.isActive ? 'Currently active' : 'Inactive account'}
                  </span>
                </div>
                <div className="grid gap-3 sm:grid-cols-2">
                  <div className="rounded-2xl border border-slate-100 bg-slate-50 p-4">
                    <p className="text-xs font-semibold uppercase tracking-[0.18em] text-slate-500">Joined On</p>
                    <p className="mt-2 text-lg font-bold text-slate-900">{formatDate(row.createdAt)}</p>
                  </div>
                  <div className="rounded-2xl border border-slate-100 bg-slate-50 p-4">
                    <p className="text-xs font-semibold uppercase tracking-[0.18em] text-slate-500">Last Updated</p>
                    <p className="mt-2 text-lg font-bold text-slate-900">{formatDate(row.updatedAt)}</p>
                  </div>
                </div>
              </div>
            </div>
          ) : null}

          {tab === 'documents' ? (
            <div className="rounded-xl border border-slate-200 bg-slate-50 p-3">
              <h4 className="text-sm font-bold text-slate-700">Uploaded Documents</h4>
              {row.documents?.length ? (
                <div className="mt-2 space-y-2">
                  {row.documents.map((doc) => (
                    <div key={doc.id} className="rounded-lg border border-slate-200 bg-white p-2">
                      <p className="text-sm font-semibold text-slate-700">{doc.documentType}</p>
                      <p className="text-xs text-slate-500">
                        {doc.fileName || 'File uploaded'} | {formatDate(doc.uploadedAt)}
                      </p>
                      {hasPreviewData(doc.fileData) ? (
                        <div className="mt-2">
                          {isImageDataUrl(doc.fileData) ? (
                            <img
                              src={doc.fileData}
                              alt={doc.documentType}
                              className="max-h-44 rounded-lg border border-slate-200 object-contain"
                            />
                          ) : (
                            <a
                              href={doc.fileData}
                              target="_blank"
                              rel="noreferrer"
                              className="text-xs font-semibold text-brand-700 hover:underline"
                            >
                              Preview Document
                            </a>
                          )}
                        </div>
                      ) : null}
                    </div>
                  ))}
                </div>
              ) : (
                <p className="mt-2 text-sm text-slate-500">No documents uploaded.</p>
              )}
            </div>
          ) : null}

          {tab === 'payroll' ? (
            <div className="space-y-3">
              <div className="rounded-xl border border-slate-200 bg-slate-50 p-3">
                <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">Total Net Amount</p>
                <p className="mt-1 text-2xl font-semibold text-slate-900">
                  {formatCurrency(row.payroll?.totalNetAmount || 0)}
                </p>
              </div>
              <div className="rounded-xl border border-slate-200 bg-slate-50 p-3">
                <h4 className="text-sm font-bold text-slate-700">Latest Payroll Records</h4>
                {row.payroll?.latest?.length ? (
                  <div className="mt-2 space-y-2">
                    {row.payroll.latest.map((pay) => (
                      <div
                        key={pay.id}
                        className="rounded-lg border border-slate-200 bg-white p-2"
                      >
                        <div className="flex items-center justify-between">
                          <div>
                            <p className="text-sm font-semibold text-slate-700">{pay.monthLabel || pay.salaryMonth}</p>
                            <p className="text-xs text-slate-500">{pay.paymentType || 'Payment'}</p>
                          </div>
                          <p className="text-sm font-bold text-slate-900">{formatCurrency(pay.netAmount)}</p>
                        </div>
                        {hasPreviewData(pay.paymentProofImage) ? (
                          <div className="mt-2">
                            {isImageDataUrl(pay.paymentProofImage) ? (
                              <img
                                src={pay.paymentProofImage}
                                alt="Payment proof"
                                className="max-h-40 rounded-lg border border-slate-200 object-contain"
                              />
                            ) : (
                              <a
                                href={pay.paymentProofImage}
                                target="_blank"
                                rel="noreferrer"
                                className="text-xs font-semibold text-brand-700 hover:underline"
                              >
                                View Payment Proof
                              </a>
                            )}
                          </div>
                        ) : (
                          <p className="mt-2 text-xs text-slate-500">No payment proof uploaded.</p>
                        )}
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="mt-2 text-sm text-slate-500">No payroll records yet.</p>
                )}
              </div>
            </div>
          ) : null}
        </div>
      </aside>
    </div>
  );
}

export default function StaffsPage({
  rows = [],
  departments = [],
  userRole = 'hr_manager',
  loading = false,
  onRefresh,
  onCreate,
  onUpdate,
  onToggleStatus,
  onDelete,
}) {
  const [query, setQuery] = useState('');
  const [modal, setModal] = useState({ open: false, mode: 'create', editingId: null });
  const [form, setForm] = useState(defaultStaffForm);
  const [saving, setSaving] = useState(false);
  const [drawer, setDrawer] = useState({ open: false, row: null, tab: 'overview' });
  const isManagerRole = userRole === 'manager';
  const assignableRoles = isManagerRole
    ? ['employee', 'department_manager']
    : ['employee', 'department_manager', 'manager', 'hr_manager'];

  const managers = useMemo(
    () =>
      rows.filter((user) => {
        const role = String(user.role || '').toLowerCase();
        return role.includes('manager') || role === 'super_admin';
      }),
    [rows]
  );

  const filteredRows = useMemo(() => {
    const keyword = query.trim().toLowerCase();
    if (!keyword) return rows;
    return rows.filter((row) => {
      const source = [row.fullName, row.email, row.employeeCode, row.department, row.designation, row.role]
        .join(' ')
        .toLowerCase();
      return source.includes(keyword);
    });
  }, [rows, query]);

  const stats = useMemo(() => {
    const total = rows.length;
    const active = rows.filter((row) => row.isActive).length;
    const docs = rows.reduce((sum, row) => sum + Number(row.documentsCount || 0), 0);
    const payroll = rows.reduce((sum, row) => sum + Number(row.payroll?.totalNetAmount || 0), 0);
    return { total, active, docs, payroll };
  }, [rows]);

  function openCreate() {
    setForm({
      ...defaultStaffForm,
      departmentId: departments[0]?.id || '',
      managerUserId: managers[0]?.id || '',
      shiftName: '',
      shiftStartTime: '',
      shiftEndTime: '',
    });
    setModal({ open: true, mode: 'create', editingId: null });
  }

  function openEdit(row) {
    setForm({
      fullName: row.fullName || '',
      email: row.email || '',
      password: '',
      role: row.role || 'employee',
      departmentId: row.departmentId || '',
      designation: row.designation || '',
      phone: row.phone || '',
      managerUserId: row.managerUserId || '',
      shiftName: row.shiftName || '',
      shiftStartTime: row.shiftStartTime || '',
      shiftEndTime: row.shiftEndTime || '',
    });
    setModal({ open: true, mode: 'edit', editingId: row.id });
  }

  async function submit() {
    if (!form.fullName.trim() || !form.email.trim()) {
      window.alert('Full name and email are required.');
      return;
    }
    if (modal.mode === 'create' && !form.password.trim()) {
      window.alert('Password is required for new staff.');
      return;
    }
    try {
      setSaving(true);
      const payload = {
        fullName: form.fullName.trim(),
        email: form.email.trim(),
        role: form.role,
        departmentId: form.departmentId || undefined,
        designation: form.designation.trim() || undefined,
        phone: form.phone.trim() || undefined,
        managerUserId: form.managerUserId || undefined,
        shiftName: form.shiftName.trim() || undefined,
        shiftStartTime: form.shiftStartTime || undefined,
        shiftEndTime: form.shiftEndTime || undefined,
      };
      if (form.password.trim()) payload.password = form.password.trim();
      if (modal.mode === 'create') {
        await onCreate(payload);
      } else {
        await onUpdate(modal.editingId, payload);
      }
      setModal({ open: false, mode: 'create', editingId: null });
      setForm(defaultStaffForm);
    } catch (error) {
      window.alert(error.message || 'Failed to save staff.');
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="">
      <div className="card overflow-hidden">
        <div className="bg-gradient-to-r from-brand-700 to-brand-500 p-5 text-white">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="text-2xl font-semibold">Staff Management</h3>
              <p className="mt-1 text-sm text-white/90">
                View all staff records, manage profiles, and track documents with payroll history.
              </p>
            </div>
            <div className="flex gap-2">
              <button
                className="rounded-xl border border-white/30 bg-white/10 px-4 py-2 font-semibold text-white hover:bg-white/20"
                onClick={onRefresh}
              >
                Refresh
              </button>
              <button
                className="rounded-xl border border-white/30 bg-white/10 px-4 py-2 font-semibold text-white hover:bg-white/20"
                onClick={openCreate}
              >
                + Staff
              </button>
            </div>
          </div>
        </div>
        <div className="grid grid-cols-1 gap-3 p-4 md:grid-cols-4">
          <div className="rounded-xl border border-slate-200 bg-white p-3">
            <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">Total Staff</p>
            <p className="mt-1 text-2xl font-semibold text-slate-900">{stats.total}</p>
          </div>
          <div className="rounded-xl border border-slate-200 bg-white p-3">
            <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">Active Staff</p>
            <p className="mt-1 text-2xl font-semibold text-slate-900">{stats.active}</p>
          </div>
          <div className="rounded-xl border border-slate-200 bg-white p-3">
            <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">Uploaded Documents</p>
            <p className="mt-1 text-2xl font-semibold text-slate-900">{stats.docs}</p>
          </div>
          <div className="rounded-xl border border-slate-200 bg-white p-3">
            <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">Total Payroll (Net)</p>
            <p className="mt-1 text-2xl font-semibold text-slate-900">{formatCurrency(stats.payroll)}</p>
          </div>
        </div>
      </div>

      <div className=" pt-4">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <h4 className="text-xl font-semibold">Staff Directory</h4>
          <input
            className="input max-w-sm"
            placeholder="Search name, email, role, department"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
        </div>

        <div className="overflow-auto rounded-xl border border-slate-200">
          <table className="min-w-full text-sm">
            <thead className="bg-slate-50">
              <tr>
                <th className="px-3 py-2 text-left font-semibold text-slate-600">Staff</th>
                <th className="px-3 py-2 text-left font-semibold text-slate-600">Role</th>
                <th className="px-3 py-2 text-left font-semibold text-slate-600">Department</th>
                <th className="px-3 py-2 text-left font-semibold text-slate-600">Shift</th>
                <th className="px-3 py-2 text-left font-semibold text-slate-600">Documents</th>
                <th className="px-3 py-2 text-left font-semibold text-slate-600">Payroll</th>
                <th className="px-3 py-2 text-left font-semibold text-slate-600">Status</th>
                <th className="px-3 py-2 text-left font-semibold text-slate-600">Actions</th>
              </tr>
            </thead>
            <tbody className="bg-white">
              {loading ? (
                <tr>
                  <td className="px-3 py-4 text-slate-500" colSpan={8}>
                    Loading staff...
                  </td>
                </tr>
              ) : filteredRows.length === 0 ? (
                <tr>
                  <td className="px-3 py-4 text-slate-500" colSpan={8}>
                    No staff found.
                  </td>
                </tr>
              ) : (
                filteredRows.map((row) => (
                  <tr key={row.id} className="border-t border-slate-100">
                    <td className="px-3 py-2 align-top">
                      <div className="flex items-start gap-3">
                        <AvatarBadge row={row} size="sm" />
                        <div className="min-w-0">
                          <p className="font-semibold text-slate-800">{row.fullName}</p>
                          <p className="text-xs text-slate-500">{row.email}</p>
                          <p className="text-xs text-slate-500">
                            {row.designation || 'No designation assigned'}
                          </p>
                        </div>
                      </div>
                    </td>
                    <td className="px-3 py-2 text-slate-700">{row.role}</td>
                    <td className="px-3 py-2 text-slate-700">{row.department || '-'}</td>
                    <td className="px-3 py-2 text-slate-700">
                      <p>{row.shiftName || '-'}</p>
                      <p className="text-xs text-slate-500">
                        {row.shiftStartTime && row.shiftEndTime ? `${row.shiftStartTime} - ${row.shiftEndTime}` : 'Timing not set'}
                      </p>
                    </td>
                    <td className="px-3 py-2 text-slate-700">{Number(row.documentsCount || 0)}</td>
                    <td className="px-3 py-2 text-slate-700">
                      <p>{row.payroll?.totalRecords || 0} records</p>
                      <p className="text-xs text-slate-500">{formatCurrency(row.payroll?.totalNetAmount || 0)}</p>
                    </td>
                    <td className="px-3 py-2">
                      <span
                        className={`inline-flex rounded-full px-2 py-1 text-xs font-semibold ${
                          row.isActive ? 'bg-emerald-50 text-emerald-700' : 'bg-slate-100 text-slate-600'
                        }`}
                      >
                        {row.isActive ? 'Active' : 'Inactive'}
                      </span>
                    </td>
                    <td className="px-3 py-2">
                      <div className="flex flex-wrap gap-2">
                        <button
                          className="btn-secondary !py-1 !px-2 text-xs"
                          onClick={() => setDrawer({ open: true, row, tab: 'overview' })}
                        >
                          Profile
                        </button>
                        <button className="btn-secondary !py-1 !px-2 text-xs" onClick={() => openEdit(row)}>
                          Edit
                        </button>
                        <button
                          className="btn-secondary !py-1 !px-2 text-xs"
                          onClick={() => onToggleStatus(row.id, !row.isActive)}
                        >
                          {row.isActive ? 'Disable' : 'Enable'}
                        </button>
                        {!isManagerRole ? (
                          <button
                            className="rounded-xl border border-rose-200 bg-rose-50 px-2 py-1 text-xs font-semibold text-rose-700"
                            onClick={async () => {
                              if (!window.confirm(`Delete staff "${row.fullName}"?`)) return;
                              await onDelete(row.id);
                            }}
                          >
                            Delete
                          </button>
                        ) : null}
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      <StaffFormModal
        open={modal.open}
        mode={modal.mode}
        form={form}
        setForm={setForm}
        departments={departments}
        managers={managers}
        allowedRoles={assignableRoles}
        saving={saving}
        onClose={() => {
          setModal({ open: false, mode: 'create', editingId: null });
          setForm(defaultStaffForm);
        }}
        onSubmit={submit}
      />

      <ProfileDrawer
        open={drawer.open}
        row={drawer.row}
        tab={drawer.tab}
        onTabChange={(tab) => setDrawer((prev) => ({ ...prev, tab }))}
        onClose={() => setDrawer({ open: false, row: null, tab: 'overview' })}
      />
    </div>
  );
}
