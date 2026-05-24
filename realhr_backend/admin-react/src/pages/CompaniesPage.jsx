import { useEffect, useMemo, useState } from 'react';

const initialForm = {
  name: '',
  code: '',
  industry: '',
  contactEmail: '',
  contactPhone: '',
  address: '',
  officeLatitude: '',
  officeLongitude: '',
  officeRadiusMeters: '200',
  requiredDocumentsInput: '',
};

const industryOptions = [
  'Information Technology',
  'Banking & Finance',
  'Healthcare',
  'Education',
  'Manufacturing',
  'Retail & E-commerce',
  'Telecommunications',
  'Hospitality',
  'Construction',
  'Logistics',
  'Consulting',
  'Government',
  'Other',
];

const SHIFT_OPTIONS = [
  { value: 'Morning', label: 'Morning', start: '06:00', end: '14:00' },
  { value: 'Day', label: 'Day', start: '09:00', end: '17:00' },
];

function SummaryCard({ label, value, tone }) {
  return (
    <div className={`rounded-xl border p-3 ${tone}`}>
      <p className="text-xs font-semibold uppercase tracking-wide opacity-80">{label}</p>
      <p className="mt-1 text-2xl font-semibold">{value}</p>
    </div>
  );
}

function normalizeRequiredDocumentsInput(input) {
  return String(input || '')
    .split(',')
    .map((item) => item.trim())
    .filter(Boolean);
}

function CompanyFormModal({
  open,
  mode,
  step,
  setStep,
  form,
  setForm,
  saving,
  onClose,
  onSubmit,
}) {
  const isEdit = mode === 'edit';

  async function useCurrentLocation() {
    if (!navigator.geolocation) {
      window.alert('Geolocation is not supported in this browser.');
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (position) => {
        const lat = String(Number(position.coords.latitude).toFixed(7));
        const lng = String(Number(position.coords.longitude).toFixed(7));
        setForm((prev) => ({
          ...prev,
          officeLatitude: lat,
          officeLongitude: lng,
          address: prev.address || `GPS: ${lat}, ${lng}`,
        }));
      },
      (error) => {
        window.alert(error.message || 'Unable to fetch current location.');
      },
      { enableHighAccuracy: true, timeout: 10000, maximumAge: 0 }
    );
  }

  function validateStepOne() {
    if (!form.name || !form.code || !form.industry) {
      window.alert('Company name, code, and industry are required.');
      return false;
    }
    return true;
  }

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 grid place-items-center bg-slate-900/40 p-4">
      <div className="card w-full max-w-3xl overflow-hidden p-0">
        <div className="bg-gradient-to-r from-brand-700 to-brand-500 px-5 py-4 text-white">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="text-xl font-semibold">{isEdit ? 'Edit Company' : 'Create Company'}</h3>
              <p className="text-sm text-white/90">Step {step} of 2</p>
            </div>
            <button className="rounded-xl border border-white/30 bg-white/10 px-3 py-1 font-semibold text-white hover:bg-white/20" onClick={onClose} disabled={saving}>Close</button>
          </div>
          <div className="mt-3 grid grid-cols-2 gap-2 text-xs font-semibold">
            <div className={`rounded-lg px-3 py-2 ${step === 1 ? 'bg-white/20' : 'bg-white/10'}`}>1. Company Profile</div>
            <div className={`rounded-lg px-3 py-2 ${step === 2 ? 'bg-white/20' : 'bg-white/10'}`}>2. Contact & Location</div>
          </div>
        </div>

        <div className="p-5">
        <div className="mb-4 flex items-center justify-between">
          <div>
            <h4 className="text-lg font-bold text-slate-900">{step === 1 ? 'Company Profile' : 'Contact & Office Setup'}</h4>
            <p className="text-sm text-slate-500">
              {step === 1 ? 'Define the company identity.' : 'Set communication and office location details.'}
            </p>
          </div>
        </div>

        {step === 1 ? (
          <div className="space-y-3 rounded-2xl border border-slate-200 bg-slate-50/70 p-4">
            <label className="block">
              <span className="mb-1 block text-xs font-semibold uppercase tracking-wide text-slate-600">Company Name *</span>
              <input className="input bg-white" placeholder="e.g. Blue Orbit Pvt Ltd" value={form.name} onChange={(e) => setForm((p) => ({ ...p, name: e.target.value }))} />
            </label>
            <label className="block">
              <span className="mb-1 block text-xs font-semibold uppercase tracking-wide text-slate-600">Company Code *</span>
              <input className="input bg-white" placeholder="e.g. BLUE-ORB" value={form.code} onChange={(e) => setForm((p) => ({ ...p, code: e.target.value.toUpperCase() }))} />
            </label>
            <label className="block">
              <span className="mb-1 block text-xs font-semibold uppercase tracking-wide text-slate-600">Industry *</span>
              <select className="input bg-white" value={form.industry} onChange={(e) => setForm((p) => ({ ...p, industry: e.target.value }))}>
                <option value="">Select Industry</option>
                {industryOptions.map((item) => (
                  <option key={item} value={item}>{item}</option>
                ))}
              </select>
            </label>
            <label className="block">
              <span className="mb-1 block text-xs font-semibold uppercase tracking-wide text-slate-600">Required Document Templates</span>
              <textarea
                className="input min-h-24 bg-white"
                placeholder="Citizenship, CV, Academic Certificate, PAN"
                value={form.requiredDocumentsInput}
                onChange={(e) => setForm((p) => ({ ...p, requiredDocumentsInput: e.target.value }))}
              />
              <p className="mt-1 text-xs text-slate-500">Use comma-separated document names. Employees will be asked to upload these in Profile.</p>
              {normalizeRequiredDocumentsInput(form.requiredDocumentsInput).length ? (
                <div className="mt-2 flex flex-wrap gap-2">
                  {normalizeRequiredDocumentsInput(form.requiredDocumentsInput).map((doc) => (
                    <span key={doc} className="rounded-full bg-brand-50 px-2 py-1 text-xs font-semibold text-brand-700">
                      {doc}
                    </span>
                  ))}
                </div>
              ) : null}
            </label>
            <div className="grid grid-cols-2 gap-2">
              <button
                className="btn-primary"
                onClick={() => {
                  if (!validateStepOne()) return;
                  setStep(2);
                }}
              >
                Continue
              </button>
              <button className="btn-secondary" onClick={onClose}>Cancel</button>
            </div>
          </div>
        ) : (
          <div className="space-y-3 rounded-2xl border border-slate-200 bg-slate-50/70 p-4">
            <label className="block">
              <span className="mb-1 block text-xs font-semibold uppercase tracking-wide text-slate-600">Contact Email *</span>
              <input className="input bg-white" type="email" placeholder="hr@company.com" value={form.contactEmail} onChange={(e) => setForm((p) => ({ ...p, contactEmail: e.target.value }))} />
            </label>
            <label className="block">
              <span className="mb-1 block text-xs font-semibold uppercase tracking-wide text-slate-600">Contact Phone *</span>
              <input className="input bg-white" placeholder="+977-98XXXXXXXX" value={form.contactPhone} onChange={(e) => setForm((p) => ({ ...p, contactPhone: e.target.value }))} />
            </label>
            <label className="block">
              <span className="mb-1 block text-xs font-semibold uppercase tracking-wide text-slate-600">Address</span>
              <input className="input bg-white" placeholder="Office Address" value={form.address} onChange={(e) => setForm((p) => ({ ...p, address: e.target.value }))} />
            </label>
            <div className="grid grid-cols-1 gap-2 md:grid-cols-2">
              <label className="block">
                <span className="mb-1 block text-xs font-semibold uppercase tracking-wide text-slate-600">Office Latitude</span>
                <input className="input bg-white" placeholder="27.7172000" value={form.officeLatitude} onChange={(e) => setForm((p) => ({ ...p, officeLatitude: e.target.value }))} />
              </label>
              <label className="block">
                <span className="mb-1 block text-xs font-semibold uppercase tracking-wide text-slate-600">Office Longitude</span>
                <input className="input bg-white" placeholder="85.3240000" value={form.officeLongitude} onChange={(e) => setForm((p) => ({ ...p, officeLongitude: e.target.value }))} />
              </label>
            </div>
            <label className="block">
              <span className="mb-1 block text-xs font-semibold uppercase tracking-wide text-slate-600">Office Radius (meters)</span>
              <input className="input bg-white" type="number" min="10" placeholder="200" value={form.officeRadiusMeters} onChange={(e) => setForm((p) => ({ ...p, officeRadiusMeters: e.target.value }))} />
            </label>
            <button className="btn-secondary w-full" onClick={useCurrentLocation}>Use Current Location for Address + Office Coordinates</button>
            <div className="grid grid-cols-3 gap-2">
              <button className="btn-secondary" onClick={() => setStep(1)} disabled={saving}>Back</button>
              <button className="btn-secondary" onClick={onClose} disabled={saving}>Cancel</button>
              <button className="btn-primary" onClick={onSubmit} disabled={saving}>
                {saving ? 'Saving...' : isEdit ? 'Save Changes' : 'Create Company'}
              </button>
            </div>
          </div>
        )}
        </div>
      </div>
    </div>
  );
}

function CompanyDetailsDrawer({
  open,
  company,
  analytics,
  managers,
  departments,
  staffs,
  loadingAnalytics,
  loadingOrgData,
  loadingStaffData,
  onSaveStaffAssignment,
  onClose,
  onEdit,
}) {
  const [assignmentDrafts, setAssignmentDrafts] = useState({});
  const [savingStaffId, setSavingStaffId] = useState(null);

  useEffect(() => {
    const next = {};
    for (const staff of staffs) {
      next[staff.id] = {
        departmentId: staff.departmentId || '',
        managerUserId: staff.managerUserId || '',
      };
    }
    setAssignmentDrafts(next);
  }, [staffs]);

  async function saveStaff(staffId) {
    const draft = assignmentDrafts[staffId] || {};
    try {
      setSavingStaffId(staffId);
      await onSaveStaffAssignment(staffId, {
        departmentId: draft.departmentId || null,
        managerUserId: draft.managerUserId || null,
      });
    } catch (error) {
      window.alert(error.message || 'Failed to update staff assignment.');
    } finally {
      setSavingStaffId(null);
    }
  }

  function updateDraft(staffId, key, value) {
    setAssignmentDrafts((prev) => ({
      ...prev,
      [staffId]: {
        ...(prev[staffId] || {}),
        [key]: value,
      },
    }));
  }

  return (
    <div className={`fixed inset-0 z-50 ${open ? 'pointer-events-auto' : 'pointer-events-none'}`}>
      <div
        className={`absolute inset-0 bg-slate-900/35 transition-opacity duration-300 ${open ? 'opacity-100' : 'opacity-0'}`}
        onClick={onClose}
      />
      <aside
        className={`absolute right-0 top-0 h-full w-full overflow-auto border-l border-slate-200 bg-white shadow-2xl transition-transform duration-300 md:w-1/2 ${
          open ? 'translate-x-0' : 'translate-x-full'
        }`}
      >
        <div className="sticky top-0 z-10 border-b border-slate-200 bg-white p-4">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h3 className="text-2xl font-semibold">{company?.name || 'Company Details'}</h3>
              <p className="text-sm text-slate-500">{company?.code || '-'}</p>
            </div>
            <div className="flex gap-2">
              {company ? <button className="btn-secondary !py-1 !px-3" onClick={() => onEdit(company)}>Edit</button> : null}
              <button className="btn-secondary !py-1 !px-3" onClick={onClose}>Close</button>
            </div>
          </div>
        </div>

        {!company ? (
          <div className="p-4 text-slate-500">Select a company to view details.</div>
        ) : (
          <div className="space-y-4 p-4">
            <section className="card p-4">
              <h4 className="mb-3 text-lg font-bold">Company Profile</h4>
              <div className="grid grid-cols-1 gap-3 text-sm md:grid-cols-2">
                <p><span className="font-semibold text-slate-700">Name:</span> <span className="text-slate-600">{company.name}</span></p>
                <p><span className="font-semibold text-slate-700">Code:</span> <span className="text-slate-600">{company.code}</span></p>
                <p><span className="font-semibold text-slate-700">Industry:</span> <span className="text-slate-600">{company.industry || '-'}</span></p>
                <p><span className="font-semibold text-slate-700">Contact Email:</span> <span className="text-slate-600">{company.contactEmail || '-'}</span></p>
                <p><span className="font-semibold text-slate-700">Contact Phone:</span> <span className="text-slate-600">{company.contactPhone || '-'}</span></p>
                <p><span className="font-semibold text-slate-700">Address:</span> <span className="text-slate-600">{company.address || '-'}</span></p>
                <p><span className="font-semibold text-slate-700">Office Latitude:</span> <span className="text-slate-600">{company.officeLatitude ?? '-'}</span></p>
                <p><span className="font-semibold text-slate-700">Office Longitude:</span> <span className="text-slate-600">{company.officeLongitude ?? '-'}</span></p>
                <p><span className="font-semibold text-slate-700">Office Radius:</span> <span className="text-slate-600">{company.officeRadiusMeters || 200} m</span></p>
                <p className="md:col-span-2">
                  <span className="font-semibold text-slate-700">Required Documents:</span>{' '}
                  <span className="text-slate-600">
                    {company.requiredDocuments?.length ? company.requiredDocuments.join(', ') : '-'}
                  </span>
                </p>
              </div>
            </section>

            <section className="card p-4">
              <h4 className="mb-3 text-lg font-bold">Analytics Snapshot</h4>
              {loadingAnalytics ? (
                <p className="text-sm text-slate-500">Loading analytics...</p>
              ) : (
                <div className="grid grid-cols-2 gap-3 xl:grid-cols-3">
                  <SummaryCard label="Active Users" value={analytics?.summary?.activeUsers ?? 0} tone="border-slate-200 bg-slate-50 text-slate-900" />
                  <SummaryCard label="Departments" value={analytics?.summary?.departments ?? 0} tone="border-slate-200 bg-slate-50 text-slate-900" />
                  <SummaryCard label="Present Today" value={analytics?.summary?.presentToday ?? 0} tone="border-sky-200 bg-sky-50 text-sky-900" />
                  <SummaryCard label="Pending Leaves" value={analytics?.summary?.pendingLeaves ?? 0} tone="border-amber-200 bg-amber-50 text-amber-900" />
                  <SummaryCard label="SOPs" value={analytics?.summary?.sops ?? 0} tone="border-slate-200 bg-slate-50 text-slate-900" />
                  <SummaryCard label="Monthly Payroll" value={analytics?.summary?.monthlyPayroll ?? 0} tone="border-emerald-200 bg-emerald-50 text-emerald-900" />
                </div>
              )}
            </section>

            <section className="card p-4">
              <h4 className="mb-3 text-lg font-bold">Company Managers</h4>
              {loadingOrgData ? (
                <p className="text-sm text-slate-500">Loading managers...</p>
              ) : managers.length === 0 ? (
                <p className="text-sm text-slate-500">No managers found.</p>
              ) : (
                <div className="overflow-auto rounded-xl border border-slate-200">
                  <table className="min-w-full text-sm">
                    <thead className="bg-slate-50">
                      <tr>
                        <th className="px-3 py-2 text-left font-semibold text-slate-600">Name</th>
                        <th className="px-3 py-2 text-left font-semibold text-slate-600">Role</th>
                        <th className="px-3 py-2 text-left font-semibold text-slate-600">Email</th>
                        <th className="px-3 py-2 text-left font-semibold text-slate-600">Phone</th>
                      </tr>
                    </thead>
                    <tbody>
                      {managers.map((manager) => (
                        <tr key={manager.id} className="border-t border-slate-100">
                          <td className="px-3 py-2 text-slate-700">{manager.fullName}</td>
                          <td className="px-3 py-2 text-slate-700">{manager.role}</td>
                          <td className="px-3 py-2 text-slate-700">{manager.email || '-'}</td>
                          <td className="px-3 py-2 text-slate-700">{manager.phone || '-'}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </section>

            <section className="card p-4">
              <h4 className="mb-3 text-lg font-bold">Company Departments</h4>
              {loadingOrgData ? (
                <p className="text-sm text-slate-500">Loading departments...</p>
              ) : departments.length === 0 ? (
                <p className="text-sm text-slate-500">No departments found.</p>
              ) : (
                <div className="overflow-auto rounded-xl border border-slate-200">
                  <table className="min-w-full text-sm">
                    <thead className="bg-slate-50">
                      <tr>
                        <th className="px-3 py-2 text-left font-semibold text-slate-600">Department</th>
                        <th className="px-3 py-2 text-left font-semibold text-slate-600">Assigned Manager</th>
                      </tr>
                    </thead>
                    <tbody>
                      {departments.map((department) => (
                        <tr key={department.id} className="border-t border-slate-100">
                          <td className="px-3 py-2 text-slate-700">{department.name}</td>
                          <td className="px-3 py-2 text-slate-700">{department.managerName || '-'}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </section>

            <section className="card p-4">
              <h4 className="mb-3 text-lg font-bold">Company Staff Assignment</h4>
              {loadingStaffData ? (
                <p className="text-sm text-slate-500">Loading staff...</p>
              ) : staffs.length === 0 ? (
                <p className="text-sm text-slate-500">No staff found.</p>
              ) : (
                <div className="overflow-auto rounded-xl border border-slate-200">
                  <table className="min-w-full text-sm">
                    <thead className="bg-slate-50">
                      <tr>
                        <th className="px-3 py-2 text-left font-semibold text-slate-600">Staff</th>
                        <th className="px-3 py-2 text-left font-semibold text-slate-600">Role</th>
                        <th className="px-3 py-2 text-left font-semibold text-slate-600">Department</th>
                        <th className="px-3 py-2 text-left font-semibold text-slate-600">Manager</th>
                        <th className="px-3 py-2 text-left font-semibold text-slate-600">Action</th>
                      </tr>
                    </thead>
                    <tbody>
                      {staffs.map((staff) => {
                        const draft = assignmentDrafts[staff.id] || { departmentId: '', managerUserId: '' };
                        return (
                          <tr key={staff.id} className="border-t border-slate-100">
                            <td className="px-3 py-2 text-slate-700">
                              <p className="font-semibold">{staff.fullName}</p>
                              <p className="text-xs text-slate-500">{staff.email}</p>
                            </td>
                            <td className="px-3 py-2 text-slate-700">{staff.role}</td>
                            <td className="px-3 py-2">
                              <select
                                className="input !py-1"
                                value={draft.departmentId}
                                onChange={(e) => updateDraft(staff.id, 'departmentId', e.target.value)}
                              >
                                <option value="">Unassigned</option>
                                {departments.map((department) => (
                                  <option key={department.id} value={department.id}>{department.name}</option>
                                ))}
                              </select>
                            </td>
                            <td className="px-3 py-2">
                              <select
                                className="input !py-1"
                                value={draft.managerUserId}
                                onChange={(e) => updateDraft(staff.id, 'managerUserId', e.target.value)}
                              >
                                <option value="">No manager</option>
                                {managers.filter((manager) => manager.id !== staff.id).map((manager) => (
                                  <option key={manager.id} value={manager.id}>{manager.fullName}</option>
                                ))}
                              </select>
                            </td>
                            <td className="px-3 py-2">
                              <button
                                className="btn-secondary !py-1 !px-3 text-xs"
                                onClick={() => saveStaff(staff.id)}
                                disabled={savingStaffId === staff.id}
                              >
                                {savingStaffId === staff.id ? 'Saving...' : 'Save'}
                              </button>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}
            </section>
          </div>
        )}
      </aside>
    </div>
  );
}

export default function CompaniesPage({
  companies,
  loading,
  userRole,
  onCreate,
  onUpdate,
  onDelete,
  onCreateDepartment,
  onCreateManager,
  onRefresh,
  loadCompanyManagers,
  loadCompanyDepartments,
  loadCompanyStaff,
  onUpdateStaffAssignment,
  loadCompanyAnalytics,
}) {
  const [openForm, setOpenForm] = useState(false);
  const [formMode, setFormMode] = useState('create');
  const [formStep, setFormStep] = useState(1);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState(initialForm);

  const [selectedCompany, setSelectedCompany] = useState(null);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [drawerAnalytics, setDrawerAnalytics] = useState(null);
  const [loadingAnalytics, setLoadingAnalytics] = useState(false);
  const [drawerManagers, setDrawerManagers] = useState([]);
  const [drawerDepartments, setDrawerDepartments] = useState([]);
  const [drawerStaffs, setDrawerStaffs] = useState([]);
  const [loadingOrgData, setLoadingOrgData] = useState(false);
  const [loadingStaffData, setLoadingStaffData] = useState(false);
  const [departmentModal, setDepartmentModal] = useState({ open: false, company: null });
  const [departmentName, setDepartmentName] = useState('');
  const [departmentManagerUserId, setDepartmentManagerUserId] = useState('');
  const [savingDepartment, setSavingDepartment] = useState(false);
  const [departmentManagers, setDepartmentManagers] = useState([]);
  const [loadingDepartmentManagers, setLoadingDepartmentManagers] = useState(false);

  const [managerModal, setManagerModal] = useState({ open: false, company: null, continueDepartmentFlow: false });
  const [managerDepartments, setManagerDepartments] = useState([]);
  const [loadingManagerDepartments, setLoadingManagerDepartments] = useState(false);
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
  const [savingManager, setSavingManager] = useState(false);

  const canCreateDelete = userRole === 'super_admin';

  const stats = useMemo(() => {
    return {
      total: companies.length,
      withLocation: companies.filter((c) => c.officeLatitude != null && c.officeLongitude != null).length,
      withContact: companies.filter((c) => c.contactEmail || c.contactPhone).length,
    };
  }, [companies]);

  function openCreate() {
    setFormMode('create');
    setFormStep(1);
    setForm(initialForm);
    setOpenForm(true);
  }

  function openEdit(company) {
    setFormMode('edit');
    setFormStep(1);
    setForm({
      name: company.name || '',
      code: company.code || '',
      industry: company.industry || '',
      contactEmail: company.contactEmail || '',
      contactPhone: company.contactPhone || '',
      address: company.address || '',
      officeLatitude: company.officeLatitude == null ? '' : String(company.officeLatitude),
      officeLongitude: company.officeLongitude == null ? '' : String(company.officeLongitude),
      officeRadiusMeters: company.officeRadiusMeters == null ? '200' : String(company.officeRadiusMeters),
      requiredDocumentsInput: (company.requiredDocuments || []).join(', '),
      id: company.id,
    });
    setOpenForm(true);
  }

  async function submitForm() {
    if (!form.contactEmail || !form.contactPhone) {
      window.alert('Contact email and phone are required.');
      return;
    }
    try {
      setSaving(true);
      const payload = {
        name: form.name.trim(),
        code: form.code.trim(),
        industry: form.industry.trim(),
        contactEmail: form.contactEmail.trim(),
        contactPhone: form.contactPhone.trim(),
        address: form.address.trim(),
        officeLatitude: form.officeLatitude.trim(),
        officeLongitude: form.officeLongitude.trim(),
        officeRadiusMeters: form.officeRadiusMeters.trim() || '200',
        requiredDocuments: normalizeRequiredDocumentsInput(form.requiredDocumentsInput),
      };
      if (formMode === 'create') {
        const created = await onCreate(payload);
        const createdCompanyId = created?.data?.id;
        const createdCompanyName = payload.name;
        if (createdCompanyId && window.confirm(`Company "${createdCompanyName}" created. Create manager now before departments?`)) {
          openManagerCreate({ id: createdCompanyId, name: createdCompanyName }, true);
        }
      } else {
        await onUpdate(form.id, payload);
      }
      setOpenForm(false);
      setForm(initialForm);
    } catch (error) {
      window.alert(error.message || 'Failed to save company.');
    } finally {
      setSaving(false);
    }
  }

  async function viewCompany(company) {
    setSelectedCompany(company);
    setDrawerOpen(true);
    setLoadingAnalytics(true);
    setLoadingOrgData(true);
    setLoadingStaffData(true);
    setDrawerAnalytics(null);
    setDrawerManagers([]);
    setDrawerDepartments([]);
    setDrawerStaffs([]);
    try {
      const [analytics, managers, departments, staffs] = await Promise.all([
        loadCompanyAnalytics(company.id),
        loadCompanyManagers(company.id),
        loadCompanyDepartments(company.id),
        loadCompanyStaff(company.id),
      ]);
      setDrawerAnalytics(analytics);
      setDrawerManagers(managers || []);
      setDrawerDepartments(departments || []);
      setDrawerStaffs(staffs || []);
    } catch (error) {
      window.alert(error.message || 'Failed to load company analytics.');
    } finally {
      setLoadingAnalytics(false);
      setLoadingOrgData(false);
      setLoadingStaffData(false);
    }
  }

  async function confirmDelete(company) {
    if (!window.confirm(`Delete "${company.name}"?`)) return;
    try {
      await onDelete(company.id);
    } catch (error) {
      window.alert(error.message || 'Delete failed.');
    }
  }

  async function submitDepartment() {
    if (!departmentModal.company?.id) return;
    if (!departmentName.trim()) {
      window.alert('Department name is required.');
      return;
    }
    try {
      setSavingDepartment(true);
      await onCreateDepartment(departmentModal.company.id, {
        name: departmentName.trim(),
        managerUserId: departmentManagerUserId || null,
      });
      setDepartmentModal({ open: false, company: null });
      setDepartmentName('');
      setDepartmentManagerUserId('');
    } catch (error) {
      window.alert(error.message || 'Failed to create department.');
    } finally {
      setSavingDepartment(false);
    }
  }

  async function openDepartmentCreate(company) {
    setLoadingDepartmentManagers(true);
    setDepartmentManagers([]);
    try {
      const managers = await loadCompanyManagers(company.id);
      setDepartmentManagers(managers);
      setDepartmentName('');
      setDepartmentManagerUserId('');
      setDepartmentModal({ open: true, company });
    } catch (error) {
      window.alert(error.message || 'Failed to load managers.');
    } finally {
      setLoadingDepartmentManagers(false);
    }
  }

  async function openManagerCreate(company, continueDepartmentFlow = false) {
    setManagerForm({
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
    setManagerModal({
      open: true,
      company,
      continueDepartmentFlow,
    });
    if (!company?.id) return;
    setLoadingManagerDepartments(true);
    try {
      const list = await loadCompanyDepartments(company.id);
      setManagerDepartments(list || []);
      if (list?.length === 1) {
        setManagerForm((prev) => ({ ...prev, departmentId: list[0].id }));
      }
    } catch (error) {
      window.alert(error.message || 'Failed to load departments.');
    } finally {
      setLoadingManagerDepartments(false);
    }
  }

  async function submitManager() {
    if (!managerModal.company?.id) return;
    if (!managerForm.fullName || !managerForm.email || !managerForm.password) {
      window.alert('Full name, email and password are required.');
      return;
    }
    if (!managerForm.departmentId) {
      window.alert('Department is required for manager assignment.');
      return;
    }
    try {
      setSavingManager(true);
      await onCreateManager(managerModal.company.id, {
        fullName: managerForm.fullName.trim(),
        email: managerForm.email.trim(),
        password: managerForm.password,
        role: managerForm.role || 'manager',
        phone: managerForm.phone.trim(),
        designation: managerForm.designation.trim() || 'Department Manager',
        departmentId: managerForm.departmentId,
        shiftName: managerForm.shiftName?.trim() || undefined,
        shiftStartTime: managerForm.shiftStartTime || undefined,
        shiftEndTime: managerForm.shiftEndTime || undefined,
      });
      const company = managerModal.company;
      const continueDepartmentFlow = managerModal.continueDepartmentFlow;
      setManagerModal({ open: false, company: null, continueDepartmentFlow: false });
      if (continueDepartmentFlow && window.confirm('Manager created. Create department now?')) {
        await openDepartmentCreate(company);
      }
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
              <h3 className="text-2xl font-semibold">Companies Management</h3>
              <p className="mt-1 text-sm text-white/90">Multi-company setup, location mapping, and operational profile governance.</p>
            </div>
            <div className="flex flex-wrap gap-2">
              <button className="rounded-xl border border-white/30 bg-white/10 px-4 py-2 font-semibold text-white hover:bg-white/20" onClick={onRefresh}>
                Refresh
              </button>
              {canCreateDelete ? (
                <button className="rounded-xl border border-white/30 bg-white/10 px-4 py-2 font-semibold text-white hover:bg-white/20" onClick={openCreate}>
                  + Create Company
                </button>
              ) : null}
            </div>
          </div>
        </div>
        <div className="grid grid-cols-1 gap-3 p-4 md:grid-cols-3">
          <SummaryCard label="Total Companies" value={stats.total} tone="border-slate-200 bg-white text-slate-900" />
          <SummaryCard label="Location Configured" value={stats.withLocation} tone="border-sky-200 bg-sky-50 text-sky-900" />
          <SummaryCard label="Contact Ready" value={stats.withContact} tone="border-emerald-200 bg-emerald-50 text-emerald-900" />
        </div>
      </div>

      {loading ? (
        <div className=" pt-5 text-slate-500">Loading companies...</div>
      ) : companies.length === 0 ? (
        <div className=" pt-6 text-center text-slate-500">No companies available.</div>
      ) : (
        <div className="grid grid-cols-1 gap-4 xl:grid-cols-3 pt-4">
          {companies.map((company) => (
            <div key={company.id} className="card p-4">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <h4 className="text-xl font-semibold text-slate-900">{company.name}</h4>
                  <p className="text-sm text-slate-500">{company.code}</p>
                </div>
                <span className="rounded-full bg-brand-50 px-3 py-1 text-xs font-semibold text-brand-700">{company.industry || 'Industry N/A'}</span>
              </div>
              <div className="mt-4 grid grid-cols-1 gap-2 text-sm text-slate-600 md:grid-cols-2">
                <p><span className="font-semibold text-slate-700">Email:</span> {company.contactEmail || '-'}</p>
                <p><span className="font-semibold text-slate-700">Phone:</span> {company.contactPhone || '-'}</p>
                <p className="md:col-span-2"><span className="font-semibold text-slate-700">Address:</span> {company.address || '-'}</p>
                <p><span className="font-semibold text-slate-700">Latitude:</span> {company.officeLatitude ?? '-'}</p>
                <p><span className="font-semibold text-slate-700">Longitude:</span> {company.officeLongitude ?? '-'}</p>
                <p className="md:col-span-2">
                  <span className="font-semibold text-slate-700">Required Docs:</span>{' '}
                  {company.requiredDocuments?.length ? company.requiredDocuments.join(', ') : 'Not configured'}
                </p>
              </div>
              <div className="mt-4 flex flex-wrap gap-2">
                <button className="btn-secondary !py-1 !px-3 text-xs" onClick={() => viewCompany(company)}>View</button>
                <button className="btn-secondary !py-1 !px-3 text-xs" onClick={() => openEdit(company)}>Edit</button>
                <button className="btn-secondary !py-1 !px-3 text-xs" onClick={() => openEdit(company)}>
                  Doc Templates
                </button>
                <button
                  className="btn-secondary !py-1 !px-3 text-xs"
                  onClick={() => openManagerCreate(company, false)}
                >
                  Create Manager
                </button>
                <button
                  className="btn-secondary !py-1 !px-3 text-xs"
                  onClick={() => openDepartmentCreate(company)}
                >
                  Create Department
                </button>
                {canCreateDelete ? (
                  <button className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-1 text-xs font-semibold text-rose-700" onClick={() => confirmDelete(company)}>
                    Delete
                  </button>
                ) : null}
              </div>
            </div>
          ))}
        </div>
      )}

      <CompanyFormModal
        open={openForm}
        mode={formMode}
        step={formStep}
        setStep={setFormStep}
        form={form}
        setForm={setForm}
        saving={saving}
        onClose={() => setOpenForm(false)}
        onSubmit={submitForm}
      />

      <CompanyDetailsDrawer
        open={drawerOpen}
        company={selectedCompany}
        analytics={drawerAnalytics}
        managers={drawerManagers}
        departments={drawerDepartments}
        staffs={drawerStaffs}
        loadingAnalytics={loadingAnalytics}
        loadingOrgData={loadingOrgData}
        loadingStaffData={loadingStaffData}
        onSaveStaffAssignment={async (staffId, payload) => {
          if (!selectedCompany?.id) return;
          await onUpdateStaffAssignment(selectedCompany.id, staffId, payload);
          const freshStaff = await loadCompanyStaff(selectedCompany.id);
          setDrawerStaffs(freshStaff || []);
        }}
        onClose={() => setDrawerOpen(false)}
        onEdit={(company) => {
          setDrawerOpen(false);
          openEdit(company);
        }}
      />

      {departmentModal.open ? (
        <div className="fixed inset-0 z-50 grid place-items-center bg-slate-900/40 p-4">
          <div className="card w-full max-w-lg p-5">
            <div className="mb-4 flex items-center justify-between">
              <div>
                <h3 className="text-xl font-semibold">Create Department</h3>
                <p className="text-sm text-slate-500">{departmentModal.company?.name || '-'}</p>
              </div>
              <button
                className="btn-secondary !py-1 !px-3"
                onClick={() => setDepartmentModal({ open: false, company: null })}
                disabled={savingDepartment}
              >
                Close
              </button>
            </div>
            <div className="space-y-3">
              <input
                className="input"
                placeholder="Department Name *"
                value={departmentName}
                onChange={(e) => setDepartmentName(e.target.value)}
              />
              {loadingDepartmentManagers ? (
                <div className="rounded-xl border border-slate-200 px-3 py-2 text-sm text-slate-500">Loading managers...</div>
              ) : (
                <select
                  className="input"
                  value={departmentManagerUserId}
                  onChange={(e) => setDepartmentManagerUserId(e.target.value)}
                >
                  <option value="">Select Manager</option>
                  {departmentManagers.map((manager) => (
                    <option key={manager.id} value={manager.id}>
                      {manager.fullName} ({manager.role})
                    </option>
                  ))}
                </select>
              )}
              <div className="grid grid-cols-2 gap-2">
                <button className="btn-secondary" onClick={() => setDepartmentModal({ open: false, company: null })} disabled={savingDepartment}>
                  Cancel
                </button>
                <button className="btn-primary" onClick={submitDepartment} disabled={savingDepartment}>
                  {savingDepartment ? 'Saving...' : 'Create Department'}
                </button>
              </div>
            </div>
          </div>
        </div>
      ) : null}

      {managerModal.open ? (
        <div className="fixed inset-0 z-50 grid place-items-center bg-slate-900/40 p-4">
          <div className="card w-full max-w-lg p-5">
            <div className="mb-4 flex items-center justify-between">
              <div>
                <h3 className="text-xl font-semibold">Create Manager</h3>
                <p className="text-sm text-slate-500">{managerModal.company?.name || '-'}</p>
              </div>
              <button
                className="btn-secondary !py-1 !px-3"
                onClick={() => setManagerModal({ open: false, company: null, continueDepartmentFlow: false })}
                disabled={savingManager}
              >
                Close
              </button>
            </div>
            <div className="space-y-3">
              <input className="input" placeholder="Full Name *" value={managerForm.fullName} onChange={(e) => setManagerForm((p) => ({ ...p, fullName: e.target.value }))} />
              <input className="input" type="email" placeholder="Email *" value={managerForm.email} onChange={(e) => setManagerForm((p) => ({ ...p, email: e.target.value }))} />
              <input className="input" type="password" placeholder="Password *" value={managerForm.password} onChange={(e) => setManagerForm((p) => ({ ...p, password: e.target.value }))} />
              <input className="input" placeholder="Phone" value={managerForm.phone} onChange={(e) => setManagerForm((p) => ({ ...p, phone: e.target.value }))} />
              <input className="input" placeholder="Designation" value={managerForm.designation} onChange={(e) => setManagerForm((p) => ({ ...p, designation: e.target.value }))} />
              {loadingManagerDepartments ? (
                <div className="rounded-xl border border-slate-200 px-3 py-2 text-sm text-slate-500">Loading departments...</div>
              ) : (
                <select className="input" value={managerForm.departmentId} onChange={(e) => setManagerForm((p) => ({ ...p, departmentId: e.target.value }))}>
                  <option value="">Select Department</option>
                  {managerDepartments.map((dept) => (
                    <option key={dept.id} value={dept.id}>{dept.name}</option>
                  ))}
                </select>
              )}
              <select
                className="input"
                value={managerForm.shiftName}
                onChange={(e) => {
                  const option = SHIFT_OPTIONS.find((item) => item.value === e.target.value);
                  setManagerForm((prev) => ({
                    ...prev,
                    shiftName: e.target.value,
                    shiftStartTime: option?.start || prev.shiftStartTime,
                    shiftEndTime: option?.end || prev.shiftEndTime,
                  }));
                }}
              >
                <option value="">Select Shift</option>
                {SHIFT_OPTIONS.map((shift) => (
                  <option key={shift.value} value={shift.value}>{shift.label}</option>
                ))}
              </select>
              <div className="grid grid-cols-2 gap-2">
                <input className="input" type="time" value={managerForm.shiftStartTime} onChange={(e) => setManagerForm((p) => ({ ...p, shiftStartTime: e.target.value }))} />
                <input className="input" type="time" value={managerForm.shiftEndTime} onChange={(e) => setManagerForm((p) => ({ ...p, shiftEndTime: e.target.value }))} />
              </div>
              <div className="grid grid-cols-2 gap-2">
                <button className="btn-secondary" onClick={() => setManagerModal({ open: false, company: null, continueDepartmentFlow: false })} disabled={savingManager}>
                  Cancel
                </button>
                <button className="btn-primary" onClick={submitManager} disabled={savingManager}>
                  {savingManager ? 'Saving...' : 'Create Manager'}
                </button>
              </div>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}
