import { useEffect, useMemo, useState } from 'react';
import DataTable from '../components/DataTable';

function statusClass(status) {
  const value = String(status || '').toLowerCase();
  if (value.includes('out')) return 'bg-emerald-100 text-emerald-700';
  if (value.includes('late')) return 'bg-amber-100 text-amber-700';
  if (value.includes('present')) return 'bg-sky-100 text-sky-700';
  if (value.includes('leave') || value.includes('absent')) return 'bg-rose-100 text-rose-700';
  return 'bg-slate-100 text-slate-700';
}

function Sortable({ label, value, onSort }) {
  return (
    <button className="font-semibold text-slate-600 hover:text-slate-900" onClick={() => onSort(value)}>
      {label}
    </button>
  );
}

function StatCard({ label, value, tone, helper }) {
  return (
    <div className={`rounded-xl border p-4 ${tone}`}>
      <p className="text-xs font-semibold uppercase tracking-wide opacity-80">{label}</p>
      <h3 className="mt-2 text-2xl font-semibold">{value}</h3>
      {helper ? <p className="mt-1 text-xs font-medium opacity-70">{helper}</p> : null}
    </div>
  );
}

export default function AttendancePage({
  rows,
  meta,
  loading,
  filters,
  onFilterChange,
  onApply,
  onClear,
  onSort,
  onPage,
  onExportCsv,
  onExportPdf,
  onRefresh,
}) {
  const [localFilters, setLocalFilters] = useState(filters);
  const [showFilterModal, setShowFilterModal] = useState(false);

  useEffect(() => {
    setLocalFilters(filters);
  }, [filters]);

  const stats = meta?.stats || {};

  const columns = useMemo(
    () => [
      { key: 'date', header: <Sortable label="Date" value="date" onSort={onSort} /> },
      {
        key: 'employee',
        header: <Sortable label="Staff" value="employee" onSort={onSort} />,
        cell: (row) => (
          <div>
            <p className="font-semibold text-slate-800">{row.employee}</p>
            <p className="text-xs text-slate-500">
              {row.designation || 'Staff'} - {row.employeeCode || 'N/A'}
            </p>
          </div>
        ),
      },
      { key: 'department', header: <Sortable label="Department" value="department" onSort={onSort} /> },
      {
        key: 'shift',
        header: <Sortable label="Shift" value="employee" onSort={onSort} />,
        cell: (row) => (
          <div>
            <p className="font-semibold text-slate-800">{row.shiftName || 'No shift assigned'}</p>
            <p className="text-xs text-slate-500">
              {row.shiftStartTime && row.shiftEndTime
                ? `${row.shiftStartTime} - ${row.shiftEndTime}`
                : 'Timing not assigned'}
            </p>
          </div>
        ),
      },
      { key: 'checkIn', header: <Sortable label="Check In" value="checkIn" onSort={onSort} /> },
      { key: 'checkOut', header: <Sortable label="Check Out" value="checkOut" onSort={onSort} /> },
      {
        key: 'lateArrivalMinutes',
        header: <Sortable label="Late Arrival" value="status" onSort={onSort} />,
        cell: (row) =>
          row.lateArrivalMinutes > 0 ? (
            <span className="rounded-full bg-amber-100 px-3 py-1 text-xs font-bold text-amber-700">
              {row.lateArrivalMinutes} min late
            </span>
          ) : (
            <span className="rounded-full bg-emerald-100 px-3 py-1 text-xs font-bold text-emerald-700">On time</span>
          ),
      },
      {
        key: 'overtimeMinutes',
        header: <Sortable label="Overtime" value="checkOut" onSort={onSort} />,
        cell: (row) =>
          row.overtimeMinutes > 0 ? (
            <span className="rounded-full bg-brand-100 px-3 py-1 text-xs font-bold text-brand-700">
              {row.overtimeMinutes} min
            </span>
          ) : (
            <span className="rounded-full bg-slate-100 px-3 py-1 text-xs font-bold text-slate-600">None</span>
          ),
      },
      {
        key: 'status',
        header: <Sortable label="Status" value="status" onSort={onSort} />,
        cell: (row) => <span className={`rounded-full px-3 py-1 text-xs font-bold ${statusClass(row.status)}`}>{row.status}</span>,
      },
    ],
    [onSort]
  );

  function applyFiltersFromModal() {
    onFilterChange(localFilters);
    onApply(localFilters);
    setShowFilterModal(false);
  }

  function clearFiltersFromModal() {
    const cleared = { period: 'today', name: '', department: '', fromDate: '', toDate: '' };
    setLocalFilters(cleared);
    onClear(cleared);
    setShowFilterModal(false);
  }

  return (
    <div className="space-y-4">
      <div className="card overflow-hidden">
        <div className="bg-gradient-to-r from-brand-700 to-brand-500 p-5 text-white">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="text-2xl font-semibold">Attendance Management</h3>
              <p className="mt-1 text-sm text-white/90">Filters, detailed attendance view, and workforce attendance governance.</p>
            </div>
            <button
              className="rounded-xl border border-white/30 bg-white/10 px-4 py-2 font-semibold text-white hover:bg-white/20"
              onClick={onRefresh}
            >
              Refresh
            </button>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-6">
        <StatCard label="Total Records" value={meta.total || 0} tone="border-slate-200 bg-white text-slate-900" />
        <StatCard label="Present" value={stats.present || 0} tone="border-sky-200 bg-sky-50 text-sky-900" />
        <StatCard label="Absent" value={stats.absent || 0} tone="border-rose-200 bg-rose-50 text-rose-900" />
        <StatCard label="Leave" value={stats.leave || 0} tone="border-amber-200 bg-amber-50 text-amber-900" />
        <StatCard
          label="Late Arrivals"
          value={stats.late || 0}
          helper={`${stats.totalLateMinutes || 0} total late min`}
          tone="border-amber-200 bg-amber-50 text-amber-900"
        />
        <StatCard
          label="Overtime"
          value={stats.overtime || 0}
          helper={`${stats.totalOvertimeMinutes || 0} total overtime min`}
          tone="border-brand-200 bg-brand-50 text-brand-900"
        />
      </div>

      <div className="card p-4">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="text-xl font-semibold">Staff Attendance List</h3>
            <p className="text-sm text-slate-500">
              Page {meta.page} of {meta.totalPages}
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <button className="btn-secondary" onClick={() => setShowFilterModal(true)}>Filters</button>
            <button className="btn-secondary" onClick={onExportCsv}>Export CSV</button>
            <button className="btn-secondary" onClick={onExportPdf}>Export PDF</button>
          </div>
        </div>

        <DataTable rows={rows} columns={columns} loading={loading} emptyText="No attendance records found." />

        <div className="mt-4 flex items-center justify-between text-sm">
          <p className="text-slate-500">{meta.total} total records</p>
          <div className="flex gap-2">
            <button className="btn-secondary !py-1 !px-3" disabled={meta.page <= 1} onClick={() => onPage(meta.page - 1)}>
              Prev
            </button>
            <button className="btn-secondary !py-1 !px-3" disabled={meta.page >= meta.totalPages} onClick={() => onPage(meta.page + 1)}>
              Next
            </button>
          </div>
        </div>
      </div>

      {showFilterModal ? (
        <div className="fixed inset-0 z-50 grid place-items-center bg-slate-900/40 p-4">
          <div className="card w-full max-w-xl p-5">
            <div className="mb-4 flex items-center justify-between">
              <h4 className="text-xl font-semibold">Attendance Filters</h4>
              <button className="btn-secondary !py-1 !px-3" onClick={() => setShowFilterModal(false)}>Close</button>
            </div>
            <div className="space-y-3">
              <select
                className="input"
                value={localFilters.period}
                onChange={(e) => setLocalFilters((prev) => ({ ...prev, period: e.target.value }))}
              >
                <option value="today">Today</option>
                <option value="monthly">Monthly</option>
                <option value="yearly">Yearly</option>
                <option value="custom">Custom Range</option>
              </select>
              <input
                className="input"
                placeholder="Employee name"
                value={localFilters.name}
                onChange={(e) => setLocalFilters((prev) => ({ ...prev, name: e.target.value }))}
              />
              <input
                className="input"
                placeholder="Department"
                value={localFilters.department}
                onChange={(e) => setLocalFilters((prev) => ({ ...prev, department: e.target.value }))}
              />
              <div className="grid grid-cols-2 gap-2">
                <input
                  className="input"
                  type="date"
                  value={localFilters.fromDate}
                  onChange={(e) => setLocalFilters((prev) => ({ ...prev, fromDate: e.target.value }))}
                />
                <input
                  className="input"
                  type="date"
                  value={localFilters.toDate}
                  onChange={(e) => setLocalFilters((prev) => ({ ...prev, toDate: e.target.value }))}
                />
              </div>
              <div className="grid grid-cols-2 gap-2">
                <button className="btn-primary" onClick={applyFiltersFromModal}>Apply Filters</button>
                <button className="btn-secondary" onClick={clearFiltersFromModal}>Clear</button>
              </div>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}
