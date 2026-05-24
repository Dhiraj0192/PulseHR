const SHIFT_OPTIONS = [
  { value: 'Morning', label: 'Morning', start: '06:00', end: '14:00' },
  { value: 'Day', label: 'Day', start: '09:00', end: '17:00' },
];

export const defaultStaffForm = {
  fullName: '',
  email: '',
  password: '',
  role: 'employee',
  departmentId: '',
  designation: '',
  phone: '',
  managerUserId: '',
  shiftName: '',
  shiftStartTime: '',
  shiftEndTime: '',
};

export function StaffFormModal({
  open,
  mode,
  form,
  setForm,
  departments,
  managers,
  allowedRoles = ['employee', 'department_manager', 'manager', 'hr_manager'],
  saving,
  onClose,
  onSubmit,
}) {
  if (!open) return null;

  const handleShiftChange = (value) => {
    const option = SHIFT_OPTIONS.find((item) => item.value === value);
    setForm((prev) => ({
      ...prev,
      shiftName: value,
      shiftStartTime: option?.start || '',
      shiftEndTime: option?.end || '',
    }));
  };

  return (
    <div className="fixed inset-0 z-50 grid place-items-center overflow-y-auto bg-slate-900/40 p-4">
      <div className="card w-full max-w-2xl max-h-[90vh] overflow-y-auto p-5">
        <div className="mb-4 flex items-center justify-between">
          <h3 className="text-xl font-black">{mode === 'edit' ? 'Edit Staff' : 'Create Staff'}</h3>
          <button className="btn-secondary !px-3 !py-1" onClick={onClose} disabled={saving}>
            Close
          </button>
        </div>
        <form
          className="grid grid-cols-1 gap-3 md:grid-cols-2"
          autoComplete="off"
          onSubmit={(e) => e.preventDefault()}
        >
          <input className="input" name="staff_full_name" autoComplete="off" placeholder="Full Name *" value={form.fullName} onChange={(e) => setForm((p) => ({ ...p, fullName: e.target.value }))} />
          <input className="input" type="email" name="staff_email" autoComplete="off" placeholder="Email *" value={form.email} onChange={(e) => setForm((p) => ({ ...p, email: e.target.value }))} />
          <input className="input" name="staff_phone" autoComplete="off" placeholder="Phone" value={form.phone} onChange={(e) => setForm((p) => ({ ...p, phone: e.target.value }))} />
          <input className="input" name="staff_designation" autoComplete="off" placeholder="Designation" value={form.designation} onChange={(e) => setForm((p) => ({ ...p, designation: e.target.value }))} />
          <select className="input" name="staff_department" autoComplete="off" value={form.departmentId} onChange={(e) => setForm((p) => ({ ...p, departmentId: e.target.value }))}>
            <option value="">Select Department</option>
            {departments.map((department) => (
              <option key={department.id} value={department.id}>{department.name}</option>
            ))}
          </select>
          <select className="input" name="staff_manager" autoComplete="off" value={form.managerUserId} onChange={(e) => setForm((p) => ({ ...p, managerUserId: e.target.value }))}>
            <option value="">Reporting Manager (optional)</option>
            {managers.map((manager) => (
              <option key={manager.id} value={manager.id}>{manager.fullName}</option>
            ))}
          </select>
          <select className="input" name="staff_shift" autoComplete="off" value={form.shiftName} onChange={(e) => handleShiftChange(e.target.value)}>
            <option value="">Select Shift</option>
            {SHIFT_OPTIONS.map((shift) => (
              <option key={shift.value} value={shift.value}>{shift.label}</option>
            ))}
          </select>
          <div className="space-y-1">
            <label className="text-xs font-semibold text-slate-500">Choose Start Time</label>
            <input className="input" type="time" name="staff_shift_start" autoComplete="off" value={form.shiftStartTime} onChange={(e) => setForm((p) => ({ ...p, shiftStartTime: e.target.value }))} />
          </div>
          <div className="space-y-1">
            <label className="text-xs font-semibold text-slate-500">Choose End Time</label>
            <input className="input" type="time" name="staff_shift_end" autoComplete="off" value={form.shiftEndTime} onChange={(e) => setForm((p) => ({ ...p, shiftEndTime: e.target.value }))} />
          </div>
          <input
            className="input md:col-span-2"
            type="password"
            name="staff_password"
            autoComplete="new-password"
            placeholder={mode === 'edit' ? 'New Password (optional)' : 'Password *'}
            value={form.password}
            onChange={(e) => setForm((p) => ({ ...p, password: e.target.value }))}
          />
        </form>
        <div className="mt-4 grid grid-cols-2 gap-2">
          <button className="btn-secondary" onClick={onClose} disabled={saving}>Cancel</button>
          <button className="btn-primary" onClick={onSubmit} disabled={saving}>
            {saving ? 'Saving...' : mode === 'edit' ? 'Save Staff' : 'Create Staff'}
          </button>
        </div>
      </div>
    </div>
  );
}
