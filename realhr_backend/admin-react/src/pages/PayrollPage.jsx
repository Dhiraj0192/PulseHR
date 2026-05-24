import { useMemo, useState } from 'react';

function StatCard({ label, value, tone }) {
  return (
    <div className={`rounded-xl border p-3 ${tone}`}>
      <p className="text-xs font-semibold uppercase tracking-wide opacity-80">{label}</p>
      <p className="mt-1 text-2xl font-semibold">{value}</p>
    </div>
  );
}

function formatMoney(value) {
  const num = Number(value || 0);
  return Number.isFinite(num) ? num.toLocaleString() : '0';
}

function toMonthLabel(monthValue) {
  if (!monthValue) return '';
  const [year, month] = monthValue.split('-');
  const date = new Date(Number(year), Number(month) - 1, 1);
  return date.toLocaleString(undefined, { month: 'short', year: 'numeric' });
}

function toSalaryMonthDate(monthValue) {
  if (!monthValue) return '';
  return `${monthValue}-01`;
}

function fileToDataUrl(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ''));
    reader.onerror = () => reject(new Error('Failed to read image file.'));
    reader.readAsDataURL(file);
  });
}

function PayrollModal({ open, users, form, setForm, saving, onClose, onSubmit }) {
  if (!open) return null;
  const netPreview = Number(form.grossAmount || 0) - Number(form.deductionAmount || 0);
  return (
    <div className="fixed inset-0 z-50 grid place-items-center bg-slate-900/40 p-4">
      <div className="card w-full max-w-2xl p-5">
        <div className="mb-4 flex items-center justify-between">
          <h3 className="text-xl font-semibold">Create Payroll</h3>
          <button className="btn-secondary !py-1 !px-3" onClick={onClose} disabled={saving}>Close</button>
        </div>
        <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
          <select
            className="input md:col-span-2"
            value={form.userId}
            onChange={(e) => setForm((p) => ({ ...p, userId: e.target.value }))}
          >
            <option value="">Select Employee *</option>
            {users.map((user) => (
              <option key={user.id} value={user.id}>
                {user.fullName} ({user.employeeCode || user.role})
              </option>
            ))}
          </select>

          <input
            className="input"
            type="month"
            value={form.monthValue}
            onChange={(e) =>
              setForm((p) => ({
                ...p,
                monthValue: e.target.value,
                salaryMonth: toSalaryMonthDate(e.target.value),
                monthLabel: toMonthLabel(e.target.value),
              }))
            }
          />
          <input
            className="input"
            placeholder="Month Label"
            value={form.monthLabel}
            onChange={(e) => setForm((p) => ({ ...p, monthLabel: e.target.value }))}
          />
          <input
            className="input"
            type="number"
            min="0"
            placeholder="Gross Amount"
            value={form.grossAmount}
            onChange={(e) => setForm((p) => ({ ...p, grossAmount: e.target.value }))}
          />
          <input
            className="input"
            type="number"
            min="0"
            placeholder="Deduction Amount"
            value={form.deductionAmount}
            onChange={(e) => setForm((p) => ({ ...p, deductionAmount: e.target.value }))}
          />
          <select
            className="input"
            value={form.paymentType}
            onChange={(e) => setForm((p) => ({ ...p, paymentType: e.target.value }))}
          >
            <option value="">Select Payment Type</option>
            <option value="Bank Transfer">Bank Transfer</option>
            <option value="Cash">Cash</option>
            <option value="Cheque">Cheque</option>
            <option value="Digital Wallet">Digital Wallet</option>
            <option value="Other">Other</option>
          </select>
          <label className="input flex cursor-pointer items-center justify-between gap-2 py-2">
            <span className="truncate text-slate-500">{form.paymentProofImage ? 'Payment proof selected' : 'Upload Payment Proof'}</span>
            <input
              type="file"
              accept="image/*"
              className="hidden"
              onChange={async (e) => {
                const file = e.target.files?.[0];
                if (!file) return;
                const maxBytes = 4 * 1024 * 1024;
                if (file.size > maxBytes) {
                  window.alert('Image is too large. Please select an image under 4MB.');
                  e.target.value = '';
                  return;
                }
                try {
                  const dataUrl = await fileToDataUrl(file);
                  setForm((p) => ({ ...p, paymentProofImage: dataUrl }));
                } catch (error) {
                  window.alert(error.message || 'Unable to process image.');
                }
              }}
            />
            <span className="rounded-md border border-slate-300 px-2 py-1 text-xs font-semibold text-slate-600">Choose</span>
          </label>
          {form.paymentProofImage ? (
            <div className="md:col-span-2 rounded-xl border border-slate-200 p-2">
              <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-slate-500">Payment Proof Preview</p>
              <img src={form.paymentProofImage} alt="Payment proof" className="max-h-40 rounded-lg border border-slate-200 object-contain" />
            </div>
          ) : null}
          <div className="md:col-span-2 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800">
            Net Pay Preview: <span className="font-bold">{formatMoney(netPreview)}</span>
          </div>
        </div>
        <div className="mt-4 grid grid-cols-2 gap-2">
          <button className="btn-secondary" onClick={onClose} disabled={saving}>Cancel</button>
          <button className="btn-primary" onClick={onSubmit} disabled={saving}>
            {saving ? 'Saving...' : 'Create Payroll'}
          </button>
        </div>
      </div>
    </div>
  );
}

export default function PayrollPage({
  rows,
  users,
  loading,
  onRefresh,
  onCreate,
  onDelete,
}) {
  const [search, setSearch] = useState('');
  const [monthFilter, setMonthFilter] = useState('');
  const [modal, setModal] = useState({ open: false });
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState({
    userId: '',
    employee: '',
    salaryMonth: '',
    monthValue: '',
    monthLabel: '',
    grossAmount: '',
    deductionAmount: '',
    paymentType: '',
    paymentProofImage: '',
  });

  const monthOptions = useMemo(() => {
    const set = new Set(rows.map((row) => row.monthLabel).filter(Boolean));
    return Array.from(set);
  }, [rows]);

  const filteredRows = useMemo(() => {
    return rows.filter((row) => {
      const matchSearch = !search.trim() || String(row.employee || '').toLowerCase().includes(search.trim().toLowerCase());
      const matchMonth = !monthFilter || row.monthLabel === monthFilter;
      return matchSearch && matchMonth;
    });
  }, [rows, search, monthFilter]);

  const stats = useMemo(() => {
    const gross = filteredRows.reduce((sum, row) => sum + Number(row.grossAmount || 0), 0);
    const deduction = filteredRows.reduce((sum, row) => sum + Number(row.deductionAmount || 0), 0);
    const net = filteredRows.reduce((sum, row) => sum + Number(row.netAmount || 0), 0);
    return { count: filteredRows.length, gross, deduction, net };
  }, [filteredRows]);

  function openCreate() {
    setForm({
      userId: '',
      salaryMonth: '',
      monthValue: '',
      monthLabel: '',
      grossAmount: '',
      deductionAmount: '',
      paymentType: '',
      paymentProofImage: '',
    });
    setModal({ open: true });
  }

  async function submitModal() {
    if (!form.salaryMonth && !form.monthValue) {
      window.alert('Salary month is required.');
      return;
    }
    if (!form.userId) {
      window.alert('Please select employee.');
      return;
    }
    try {
      setSaving(true);
      const salaryMonth = form.salaryMonth || toSalaryMonthDate(form.monthValue);
      const payload = {
        salaryMonth,
        monthLabel: form.monthLabel || toMonthLabel(form.monthValue),
        grossAmount: Number(form.grossAmount || 0),
        deductionAmount: Number(form.deductionAmount || 0),
        paymentType: form.paymentType || null,
        paymentProofImage: form.paymentProofImage || null,
      };
      await onCreate({ ...payload, userId: form.userId });
      setModal({ open: false });
    } catch (error) {
      window.alert(error.message || 'Failed to save payroll.');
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
              <h3 className="text-2xl font-semibold">Payroll Management</h3>
              <p className="mt-1 text-sm text-white/90">Generate payroll, monitor payouts, and maintain monthly salary records with real backend flow.</p>
            </div>
            <div className="flex gap-2">
              <button className="rounded-xl border border-white/30 bg-white/10 px-4 py-2 font-semibold text-white hover:bg-white/20" onClick={onRefresh}>
                Refresh
              </button>
              <button className="rounded-xl border border-white/30 bg-white/10 px-4 py-2 font-semibold text-white hover:bg-white/20" onClick={openCreate}>
                + Create Payroll
              </button>
            </div>
          </div>
        </div>
        <div className="grid grid-cols-1 gap-3 p-4 md:grid-cols-4">
          <StatCard label="Records" value={stats.count} tone="border-slate-200 bg-white text-slate-900" />
          <StatCard label="Gross" value={formatMoney(stats.gross)} tone="border-sky-200 bg-sky-50 text-sky-900" />
          <StatCard label="Deduction" value={formatMoney(stats.deduction)} tone="border-amber-200 bg-amber-50 text-amber-900" />
          <StatCard label="Net Pay" value={formatMoney(stats.net)} tone="border-emerald-200 bg-emerald-50 text-emerald-900" />
        </div>
      </div>

      <div className=" pt-4">
        <div className="mb-4 space-y-3">
          <h4 className="text-xl font-semibold">Payroll List</h4>
          <div className="grid grid-cols-1 gap-2 md:grid-cols-[minmax(220px,1fr)_220px_auto]">
            <input className="input w-full" placeholder="Search employee" value={search} onChange={(e) => setSearch(e.target.value)} />
            <select className="input w-full" value={monthFilter} onChange={(e) => setMonthFilter(e.target.value)}>
              <option value="">All Months</option>
              {monthOptions.map((item) => (
                <option key={item} value={item}>{item}</option>
              ))}
            </select>
            <button className="btn-secondary w-full md:w-auto" onClick={() => { setSearch(''); setMonthFilter(''); }}>Clear</button>
          </div>
        </div>

        <div className="overflow-auto rounded-xl border border-slate-200">
          <table className="min-w-full text-sm">
            <thead className="bg-slate-50">
              <tr>
                <th className="px-3 py-2 text-left font-semibold text-slate-600">Employee</th>
                <th className="px-3 py-2 text-left font-semibold text-slate-600">Month</th>
                <th className="px-3 py-2 text-left font-semibold text-slate-600">Gross</th>
                <th className="px-3 py-2 text-left font-semibold text-slate-600">Deduction</th>
                <th className="px-3 py-2 text-left font-semibold text-slate-600">Net</th>
                <th className="px-3 py-2 text-left font-semibold text-slate-600">Payment Type</th>
                <th className="px-3 py-2 text-left font-semibold text-slate-600">Proof</th>
                <th className="px-3 py-2 text-left font-semibold text-slate-600">Actions</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr><td className="px-3 py-3 text-slate-500" colSpan={8}>Loading payroll...</td></tr>
              ) : filteredRows.length === 0 ? (
                <tr><td className="px-3 py-3 text-slate-500" colSpan={8}>No payroll records found.</td></tr>
              ) : (
                filteredRows.map((row) => (
                  <tr key={row.id} className="border-t border-slate-100">
                    <td className="px-3 py-2 text-slate-700">{row.employee}</td>
                    <td className="px-3 py-2 text-slate-700">{row.monthLabel || row.salaryMonth}</td>
                    <td className="px-3 py-2 text-slate-700">{formatMoney(row.grossAmount)}</td>
                    <td className="px-3 py-2 text-slate-700">{formatMoney(row.deductionAmount)}</td>
                    <td className="px-3 py-2 font-semibold text-emerald-700">{formatMoney(row.netAmount)}</td>
                    <td className="px-3 py-2 text-slate-700">{row.paymentType || '-'}</td>
                    <td className="px-3 py-2 text-slate-700">
                      {row.paymentProofImage ? (
                        <a href={row.paymentProofImage} target="_blank" rel="noreferrer" className="text-xs font-semibold text-brand-700 hover:underline">
                          View Proof
                        </a>
                      ) : (
                        '-'
                      )}
                    </td>
                    <td className="px-3 py-2">
                      <div className="flex gap-2">
                        <button
                          className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-1 text-xs font-semibold text-rose-700"
                          onClick={async () => {
                            if (!window.confirm(`Delete payroll for ${row.employee}?`)) return;
                            await onDelete(row.id);
                          }}
                        >
                          Delete
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      <PayrollModal
        open={modal.open}
        users={users}
        form={form}
        setForm={setForm}
        saving={saving}
        onClose={() => setModal({ open: false })}
        onSubmit={submitModal}
      />
    </div>
  );
}
