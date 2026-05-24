import { useEffect, useMemo, useState } from 'react';

function statusBadgeClass(status) {
  const value = String(status || '').toLowerCase();
  if (value.includes('approve')) return 'bg-emerald-100 text-emerald-700 border-emerald-200';
  if (value.includes('reject')) return 'bg-rose-100 text-rose-700 border-rose-200';
  return 'bg-amber-100 text-amber-700 border-amber-200';
}

function StatCard({ label, value, tone }) {
  return (
    <div className={`rounded-2xl border p-4 ${tone}`}>
      <p className="text-xs font-semibold uppercase tracking-wide opacity-80">{label}</p>
      <p className="mt-2 text-2xl font-semibold">{value}</p>
    </div>
  );
}

function FilterModal({ open, filters, onChange, onApply, onClear, onClose }) {
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-50 grid place-items-center bg-slate-900/40 p-4">
      <div className="card w-full max-w-2xl p-5">
        <div className="mb-4 flex items-center justify-between">
          <h4 className="text-xl font-semibold">Leave Filters</h4>
          <button className="btn-secondary !py-1 !px-3" onClick={onClose}>Close</button>
        </div>
        <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
          <input className="input" placeholder="Employee name" value={filters.name} onChange={(e) => onChange((prev) => ({ ...prev, name: e.target.value }))} />
          <input className="input" placeholder="Department" value={filters.department} onChange={(e) => onChange((prev) => ({ ...prev, department: e.target.value }))} />
          <input className="input" placeholder="Leave type" value={filters.type} onChange={(e) => onChange((prev) => ({ ...prev, type: e.target.value }))} />
          <select className="input" value={filters.status} onChange={(e) => onChange((prev) => ({ ...prev, status: e.target.value }))}>
            <option value="">All Statuses</option>
            <option value="pending">Pending</option>
            <option value="approved">Approved</option>
            <option value="rejected">Rejected</option>
          </select>
          <input className="input" type="date" value={filters.fromDate} onChange={(e) => onChange((prev) => ({ ...prev, fromDate: e.target.value }))} />
          <input className="input" type="date" value={filters.toDate} onChange={(e) => onChange((prev) => ({ ...prev, toDate: e.target.value }))} />
        </div>
        <div className="mt-4 grid grid-cols-2 gap-2">
          <button className="btn-primary" onClick={onApply}>Apply Filters</button>
          <button className="btn-secondary" onClick={onClear}>Clear</button>
        </div>
      </div>
    </div>
  );
}

export default function LeaveApprovalsPage({
  rows,
  balances,
  userRole = 'hr_manager',
  loadingLeaves,
  loadingBalances,
  filters,
  onFilterChange,
  onApplyFilters,
  onClearFilters,
  onRefresh,
  onApprove,
  onReject,
  onDelete,
  onUpdateBalance,
  onExportCsv,
  onExportPdf,
}) {
  const isManagerRole = userRole === 'manager';
  const [showFilterModal, setShowFilterModal] = useState(false);
  const [localFilters, setLocalFilters] = useState(filters);
  const [expandedLeaveId, setExpandedLeaveId] = useState(null);
  const [editingBalanceUserId, setEditingBalanceUserId] = useState(null);
  const [balanceDraft, setBalanceDraft] = useState({ annualBalance: '', sickBalance: '', casualBalance: '' });
  const [balanceSearch, setBalanceSearch] = useState('');

  useEffect(() => {
    setLocalFilters(filters);
  }, [filters]);

  const stats = useMemo(() => {
    const total = rows.length;
    let pending = 0;
    let approved = 0;
    let rejected = 0;
    for (const row of rows) {
      const status = String(row.status || '').toLowerCase();
      if (status.includes('approve')) approved += 1;
      else if (status.includes('reject')) rejected += 1;
      else pending += 1;
    }
    return { total, pending, approved, rejected };
  }, [rows]);

  const filteredBalances = useMemo(() => {
    if (!balanceSearch.trim()) return balances;
    const needle = balanceSearch.trim().toLowerCase();
    return balances.filter((row) =>
      [row.employee, row.employeeCode, row.department, row.designation]
        .filter(Boolean)
        .some((value) => String(value).toLowerCase().includes(needle))
    );
  }, [balances, balanceSearch]);

  function openBalanceEditor(row) {
    setEditingBalanceUserId(row.userId);
    setBalanceDraft({
      annualBalance: String(row.annualBalance ?? 0),
      sickBalance: String(row.sickBalance ?? 0),
      casualBalance: String(row.casualBalance ?? 0),
    });
  }

  async function saveBalance(userId) {
    const payload = {
      annualBalance: Number(balanceDraft.annualBalance || 0),
      sickBalance: Number(balanceDraft.sickBalance || 0),
      casualBalance: Number(balanceDraft.casualBalance || 0),
    };
    await onUpdateBalance(userId, payload);
    setEditingBalanceUserId(null);
  }

  return (
    <div className="">
      <div className="card overflow-hidden">
        <div className="bg-gradient-to-r from-brand-700 to-brand-500 p-5 text-white">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="text-2xl font-semibold">Leave Management</h3>
              <p className="mt-1 text-sm text-white/90">
                Approvals, detailed request view, and leave-balance governance.
              </p>
            </div>
            <button className="rounded-xl border border-white/30 bg-white/10 px-4 py-2 font-semibold text-white hover:bg-white/20" onClick={onRefresh}>
              Refresh
            </button>
          </div>
        </div>
        <div className="grid grid-cols-1 gap-3 p-4 md:grid-cols-2 xl:grid-cols-4">
          <StatCard label="Total Requests" value={stats.total} tone="border-slate-200 bg-white text-slate-900" />
          <StatCard label="Pending" value={stats.pending} tone="border-amber-200 bg-amber-50 text-amber-900" />
          <StatCard label="Approved" value={stats.approved} tone="border-emerald-200 bg-emerald-50 text-emerald-900" />
          <StatCard label="Rejected" value={stats.rejected} tone="border-rose-200 bg-rose-50 text-rose-900" />
        </div>
      </div>

      <div className=" pt-4">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
          <div>
            <h4 className="text-xl font-semibold">Leave Requests</h4>
            <p className="text-sm text-slate-500">{rows.length} records from backend</p>
          </div>
          <div className="flex flex-wrap gap-2">
            <button className="btn-secondary" onClick={() => setShowFilterModal(true)}>Filters</button>
            <button className="btn-secondary" onClick={onExportCsv}>Export CSV</button>
            <button className="btn-secondary" onClick={onExportPdf}>Export PDF</button>
          </div>
        </div>

        {loadingLeaves ? (
          <div className="rounded-xl border border-slate-200 p-5 text-slate-500">Loading leave requests...</div>
        ) : rows.length === 0 ? (
          <div className="rounded-xl border border-dashed border-slate-300 p-6 text-center text-slate-500">No leave requests found.</div>
        ) : (
          <div className="space-y-3">
            {rows.map((row) => {
              const isExpanded = expandedLeaveId === row.id;
              return (
                <div key={row.id} className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <h5 className="text-lg font-bold text-slate-900">{row.employee}</h5>
                        <span className={`rounded-full border px-2 py-1 text-xs font-semibold ${statusBadgeClass(row.status)}`}>{row.status}</span>
                      </div>
                      <p className="mt-1 text-sm text-slate-600">
                        {row.type} â€¢ {row.period || `${row.startDate} - ${row.endDate}`} â€¢ {row.days || 1} day(s)
                      </p>
                      <p className="mt-1 text-xs text-slate-500">
                        {row.department || 'No department'} â€¢ {row.designation || 'Staff'} â€¢ {row.employeeCode || 'N/A'}
                      </p>
                    </div>
                    <div className="flex flex-wrap gap-2">
                      <button className="btn-secondary !py-1 !px-3 text-xs" onClick={() => setExpandedLeaveId(isExpanded ? null : row.id)}>
                        {isExpanded ? 'Collapse' : 'View'}
                      </button>
                      <button className="btn-secondary !py-1 !px-3 text-xs" onClick={() => onApprove(row.id)}>Approve</button>
                      <button className="btn-secondary !py-1 !px-3 text-xs" onClick={() => onReject(row.id)}>Reject</button>
                      <button className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-1 text-xs font-semibold text-rose-700" onClick={() => onDelete(row.id)}>
                        Delete
                      </button>
                    </div>
                  </div>
                  {isExpanded ? (
                    <div className="mt-3 grid grid-cols-1 gap-3 border-t border-slate-100 pt-3 text-sm md:grid-cols-2">
                      <div className="space-y-2">
                        <p><span className="font-semibold text-slate-700">Reason:</span> <span className="text-slate-600">{row.reason || '-'}</span></p>
                        <p><span className="font-semibold text-slate-700">Handover:</span> <span className="text-slate-600">{row.handoverDetails || '-'}</span></p>
                      </div>
                      <div className="space-y-2">
                        <p><span className="font-semibold text-slate-700">From:</span> <span className="text-slate-600">{row.startDate}</span></p>
                        <p><span className="font-semibold text-slate-700">To:</span> <span className="text-slate-600">{row.endDate}</span></p>
                        <p><span className="font-semibold text-slate-700">Submitted:</span> <span className="text-slate-600">{row.createdAt || '-'}</span></p>
                        <p><span className="font-semibold text-slate-700">Email:</span> <span className="text-slate-600">{row.email || '-'}</span></p>
                      </div>
                    </div>
                  ) : null}
                </div>
              );
            })}
          </div>
        )}
      </div>

      {!isManagerRole ? (
        <div className=" pt-6">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
            <div>
              <h4 className="text-xl font-semibold">Leave Balance Management</h4>
              <p className="text-sm text-slate-500">Manage annual, sick, and casual leave balances by employee.</p>
            </div>
            <input
              className="input max-w-xs"
              placeholder="Search employee / department"
              value={balanceSearch}
              onChange={(e) => setBalanceSearch(e.target.value)}
            />
          </div>

          {loadingBalances ? (
            <div className="rounded-xl border border-slate-200 p-5 text-slate-500">Loading leave balances...</div>
          ) : filteredBalances.length === 0 ? (
            <div className="rounded-xl border border-dashed border-slate-300 p-6 text-center text-slate-500">No balance records found.</div>
          ) : (
            <div className="overflow-auto rounded-xl border border-slate-200">
              <table className="min-w-full text-sm">
                <thead className="bg-slate-50">
                  <tr>
                    <th className="px-3 py-2 text-left font-semibold text-slate-600">Employee</th>
                    <th className="px-3 py-2 text-left font-semibold text-slate-600">Department</th>
                    <th className="px-3 py-2 text-left font-semibold text-slate-600">Annual</th>
                    <th className="px-3 py-2 text-left font-semibold text-slate-600">Sick</th>
                    <th className="px-3 py-2 text-left font-semibold text-slate-600">Casual</th>
                    <th className="px-3 py-2 text-left font-semibold text-slate-600">Total</th>
                    <th className="px-3 py-2 text-left font-semibold text-slate-600">Actions</th>
                  </tr>
                </thead>
                <tbody className="bg-white">
                  {filteredBalances.map((row) => {
                    const isEditing = editingBalanceUserId === row.userId;
                    const annual = isEditing ? Number(balanceDraft.annualBalance || 0) : Number(row.annualBalance || 0);
                    const sick = isEditing ? Number(balanceDraft.sickBalance || 0) : Number(row.sickBalance || 0);
                    const casual = isEditing ? Number(balanceDraft.casualBalance || 0) : Number(row.casualBalance || 0);
                    return (
                      <tr key={row.userId} className="border-t border-slate-100">
                        <td className="px-3 py-2 align-top">
                          <p className="font-semibold text-slate-800">{row.employee}</p>
                          <p className="text-xs text-slate-500">{row.designation || 'Staff'} â€¢ {row.employeeCode || 'N/A'}</p>
                        </td>
                        <td className="px-3 py-2 text-slate-700">{row.department || '-'}</td>
                        <td className="px-3 py-2">
                          {isEditing ? <input className="input !py-1" type="number" value={balanceDraft.annualBalance} onChange={(e) => setBalanceDraft((prev) => ({ ...prev, annualBalance: e.target.value }))} /> : <span className="font-semibold text-slate-700">{row.annualBalance}</span>}
                        </td>
                        <td className="px-3 py-2">
                          {isEditing ? <input className="input !py-1" type="number" value={balanceDraft.sickBalance} onChange={(e) => setBalanceDraft((prev) => ({ ...prev, sickBalance: e.target.value }))} /> : <span className="font-semibold text-slate-700">{row.sickBalance}</span>}
                        </td>
                        <td className="px-3 py-2">
                          {isEditing ? <input className="input !py-1" type="number" value={balanceDraft.casualBalance} onChange={(e) => setBalanceDraft((prev) => ({ ...prev, casualBalance: e.target.value }))} /> : <span className="font-semibold text-slate-700">{row.casualBalance}</span>}
                        </td>
                        <td className="px-3 py-2 font-bold text-slate-900">{annual + sick + casual}</td>
                        <td className="px-3 py-2">
                          {isEditing ? (
                            <div className="flex gap-2">
                              <button className="btn-primary !py-1 !px-3 text-xs" onClick={() => saveBalance(row.userId)}>Save</button>
                              <button className="btn-secondary !py-1 !px-3 text-xs" onClick={() => setEditingBalanceUserId(null)}>Cancel</button>
                            </div>
                          ) : (
                            <button className="btn-secondary !py-1 !px-3 text-xs" onClick={() => openBalanceEditor(row)}>Edit</button>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      ) : null}

      <FilterModal
        open={showFilterModal}
        filters={localFilters}
        onChange={setLocalFilters}
        onApply={() => {
          onFilterChange(localFilters);
          onApplyFilters(localFilters);
          setShowFilterModal(false);
        }}
        onClear={() => {
          const cleared = { name: '', department: '', type: '', status: '', fromDate: '', toDate: '' };
          setLocalFilters(cleared);
          onClearFilters(cleared);
          setShowFilterModal(false);
        }}
        onClose={() => setShowFilterModal(false)}
      />
    </div>
  );
}
