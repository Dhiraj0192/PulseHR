import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';

const MODULE_OPTIONS = [
  { value: 'attendance', label: 'Attendance' },
  { value: 'leaves', label: 'Leaves' },
  { value: 'payroll', label: 'Payroll' },
  { value: 'tasks', label: 'Tasks' },
  { value: 'performance', label: 'Performance' },
  { value: 'documents', label: 'Documents' },
  { value: 'announcements', label: 'Announcements' },
];

function formatShortDate(input) {
  if (!input) return '-';
  const date = new Date(input);
  if (Number.isNaN(date.getTime())) return String(input);
  return `${date.getMonth() + 1}/${date.getDate()}`;
}

function ChartTooltip({ active, payload, label }) {
  if (!active || !payload?.length) return null;
  return (
    <div className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs shadow-sm">
      {label ? <p className="font-semibold text-slate-700">{label}</p> : null}
      {payload.map((entry) => (
        <p key={entry.dataKey} className="text-slate-600">
          {entry.name}: <span className="font-semibold text-slate-900">{entry.value}</span>
        </p>
      ))}
    </div>
  );
}

function AttendanceTrendChart({ trend }) {
  const data = Array.isArray(trend)
    ? trend.map((row) => ({ day: formatShortDate(row.day), present: Number(row.count || 0) }))
    : [];
  if (!data.length) {
    return <p className="text-sm text-slate-500">No attendance trend data available.</p>;
  }
  return (
    <div className="h-56 rounded-xl border border-slate-200 bg-slate-50 p-3">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} margin={{ top: 8, right: 8, left: -16, bottom: 8 }}>
          <CartesianGrid strokeDasharray="3 3" stroke="#dbe1e8" />
          <XAxis dataKey="day" tick={{ fill: '#475569', fontSize: 11 }} />
          <YAxis allowDecimals={false} tick={{ fill: '#475569', fontSize: 11 }} />
          <Tooltip content={<ChartTooltip />} />
          <Bar dataKey="present" name="Present" fill="#0e7490" radius={[8, 8, 0, 0]} />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}

function LeaveStatusChart({ recentLeaves }) {
  const rows = Array.isArray(recentLeaves) ? recentLeaves : [];
  const data = rows
    .map((row) => ({ status: row.status || 'Unknown', total: Number(row.count || 0) }))
    .filter((row) => row.total > 0);
  const colors = ['#0e7490', '#0891b2', '#38bdf8', '#7dd3fc', '#bae6fd'];
  if (!data.length) {
    return <p className="text-sm text-slate-500">No leave status data available.</p>;
  }
  return (
    <div className="h-56 rounded-xl border border-slate-200 bg-slate-50 p-3">
      <ResponsiveContainer width="100%" height="100%">
        <PieChart>
          <Pie
            data={data}
            dataKey="total"
            nameKey="status"
            cx="50%"
            cy="50%"
            outerRadius={80}
            innerRadius={44}
            paddingAngle={2}
          >
            {data.map((entry, index) => (
              <Cell key={entry.status} fill={colors[index % colors.length]} />
            ))}
          </Pie>
          <Tooltip content={<ChartTooltip />} />
        </PieChart>
      </ResponsiveContainer>
    </div>
  );
}

function PayrollTrendChart({ trend }) {
  const data = Array.isArray(trend)
    ? trend.map((row) => ({ month: row.month, net: Number(row.netTotal || 0) }))
    : [];
  if (!data.length) return <p className="text-sm text-slate-500">No payroll trend data available.</p>;
  return (
    <div className="h-56 rounded-xl border border-slate-200 bg-slate-50 p-3">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} margin={{ top: 8, right: 8, left: -16, bottom: 8 }}>
          <CartesianGrid strokeDasharray="3 3" stroke="#dbe1e8" />
          <XAxis dataKey="month" tick={{ fill: '#475569', fontSize: 11 }} />
          <YAxis tick={{ fill: '#475569', fontSize: 11 }} />
          <Tooltip content={<ChartTooltip />} />
          <Bar dataKey="net" name="Net Pay" fill="#0e7490" radius={[8, 8, 0, 0]} />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}

function formatRowSummary(row) {
  if (!row) return '-';
  const module = row.module;
  if (module === 'Attendance') {
    return `${row.employee || '-'} • ${row.status || '-'} • ${row.checkIn || '--'} → ${row.checkOut || '--'}`;
  }
  if (module === 'Leave') {
    return `${row.employee || '-'} • ${row.type || '-'} • ${row.status || '-'}`;
  }
  if (module === 'Payroll') {
    return `${row.employee || '-'} • ${row.monthLabel || row.salaryMonth || '-'} • NPR ${Number(row.net || 0).toLocaleString()}`;
  }
  if (module === 'Task') {
    return `${row.title || '-'} • ${row.status || '-'} • ${row.assignee || '-'}`;
  }
  if (module === 'Performance') {
    return `${row.employee || '-'} • ${row.title || '-'} • ${row.progress || 0}%`;
  }
  if (module === 'Document') {
    return `${row.employee || '-'} • ${row.documentType || '-'} • ${row.fileName || '-'}`;
  }
  if (module === 'Announcement') {
    return `${row.title || '-'} • ${formatShortDate(row.createdAt)}`;
  }
  return JSON.stringify(row);
}

export default function HRIntelligencePage({
  user,
  summary,
  reportRows,
  reportMeta,
  loadingSummary,
  loadingReport,
  departments,
  filters,
  onFilterChange,
  onApplyFilters,
  onClearFilters,
  onExport,
}) {
  const isManager = user?.role === 'manager';
  const safeSummary = summary?.summary || {};
  const range = summary?.range || reportMeta || {};
  const workload = summary?.taskWorkload || [];

  return (
    <div className="space-y-4">
      <div className="card overflow-hidden">
        <div className="bg-gradient-to-r from-brand-700 to-brand-500 p-5 text-white">
          <h3 className="text-2xl font-semibold">HR Intelligence</h3>
          <p className="mt-1 text-sm text-white/90">Strategic HRIS reporting across workforce history and current operations.</p>
        </div>
        <div className="grid grid-cols-2 gap-3 p-4 md:grid-cols-4">
          <div className="card p-3">
            <p className="text-xs text-slate-500">Headcount</p>
            <p className="text-2xl font-semibold text-slate-900">{safeSummary.headcount?.total ?? 0}</p>
            <p className="text-xs text-slate-500">Active {safeSummary.headcount?.active ?? 0} • New {safeSummary.headcount?.newHires ?? 0}</p>
          </div>
          <div className="card p-3">
            <p className="text-xs text-slate-500">Attendance</p>
            <p className="text-2xl font-semibold text-slate-900">{safeSummary.attendance?.presentPercent ?? 0}%</p>
            <p className="text-xs text-slate-500">Late {safeSummary.attendance?.lateMinutes ?? 0} min • OT {safeSummary.attendance?.overtimeMinutes ?? 0} min</p>
          </div>
          <div className="card p-3">
            <p className="text-xs text-slate-500">Leaves</p>
            <p className="text-2xl font-semibold text-slate-900">{safeSummary.leaves?.pending ?? 0}</p>
            <p className="text-xs text-slate-500">Approved {safeSummary.leaves?.approved ?? 0} • Rejected {safeSummary.leaves?.rejected ?? 0}</p>
          </div>
          <div className="card p-3">
            <p className="text-xs text-slate-500">Payroll</p>
            <p className="text-2xl font-semibold text-slate-900">NPR {Number(safeSummary.payroll?.netTotal || 0).toLocaleString()}</p>
            <p className="text-xs text-slate-500">Avg {Number(safeSummary.payroll?.avgNet || 0).toLocaleString()}</p>
          </div>
          <div className="card p-3">
            <p className="text-xs text-slate-500">Tasks</p>
            <p className="text-2xl font-semibold text-slate-900">{safeSummary.tasks?.openCount ?? 0}</p>
            <p className="text-xs text-slate-500">Submitted {safeSummary.tasks?.submittedCount ?? 0} • Overdue {safeSummary.tasks?.overdueCount ?? 0}</p>
          </div>
          <div className="card p-3">
            <p className="text-xs text-slate-500">Performance</p>
            <p className="text-2xl font-semibold text-slate-900">{safeSummary.performance?.total ?? 0}</p>
            <p className="text-xs text-slate-500">Avg {safeSummary.performance?.avgProgress ?? 0}%</p>
          </div>
          <div className="card p-3">
            <p className="text-xs text-slate-500">Documents</p>
            <p className="text-2xl font-semibold text-slate-900">{safeSummary.documents?.compliancePercent ?? 0}%</p>
            <p className="text-xs text-slate-500">Uploaded {safeSummary.documents?.uploadedTotal ?? 0} of {safeSummary.documents?.requiredTotal ?? 0}</p>
          </div>
          <div className="card p-3">
            <p className="text-xs text-slate-500">Announcements</p>
            <p className="text-2xl font-semibold text-slate-900">{safeSummary.announcements?.total ?? 0}</p>
            <p className="text-xs text-slate-500">In period</p>
          </div>
        </div>
      </div>

      <div className="card p-4">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h4 className="text-lg font-semibold text-slate-900">Filters</h4>
            <p className="text-sm text-slate-500">Range: {range.fromDate || '-'} to {range.toDate || '-'}</p>
          </div>
          <div className="flex flex-wrap gap-2">
            <button className="btn-secondary" onClick={onClearFilters}>Clear</button>
            <button className="btn-primary" onClick={() => onApplyFilters(filters)}>Apply Filters</button>
          </div>
        </div>
        <div className="mt-4 grid gap-3 md:grid-cols-4">
          <input
            className="input"
            type="date"
            value={filters.fromDate}
            onChange={(e) => onFilterChange({ ...filters, fromDate: e.target.value })}
          />
          <input
            className="input"
            type="date"
            value={filters.toDate}
            onChange={(e) => onFilterChange({ ...filters, toDate: e.target.value })}
          />
          <select
            className="input"
            value={filters.departmentId}
            onChange={(e) => onFilterChange({ ...filters, departmentId: e.target.value })}
            disabled={isManager}
          >
            <option value="">All Departments</option>
            {departments.map((dept) => (
              <option key={dept.id} value={dept.id}>{dept.name}</option>
            ))}
          </select>
        </div>
        <div className="mt-3 flex flex-wrap gap-3">
          {MODULE_OPTIONS.map((module) => (
            <label key={module.value} className="flex items-center gap-2 text-sm text-slate-700">
              <input
                type="checkbox"
                checked={filters.include.includes(module.value)}
                onChange={(e) => {
                  const next = e.target.checked
                    ? [...filters.include, module.value]
                    : filters.include.filter((item) => item !== module.value);
                  onFilterChange({ ...filters, include: next });
                }}
              />
              {module.label}
            </label>
          ))}
        </div>
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <div className="card p-4">
          <h4 className="text-md font-semibold text-slate-900">Attendance Trend</h4>
          <AttendanceTrendChart trend={summary?.attendanceTrend} />
        </div>
        <div className="card p-4">
          <h4 className="text-md font-semibold text-slate-900">Leave Status Mix</h4>
          <LeaveStatusChart recentLeaves={summary?.leaveStatus} />
        </div>
        <div className="card p-4">
          <h4 className="text-md font-semibold text-slate-900">Payroll Trend</h4>
          <PayrollTrendChart trend={summary?.payrollTrend} />
        </div>
        <div className="card p-4">
          <h4 className="text-md font-semibold text-slate-900">Task Workload Snapshot</h4>
          {!workload.length ? (
            <p className="text-sm text-slate-500">No workload records yet.</p>
          ) : (
            <div className="space-y-2">
              {workload.map((item) => (
                <div key={item.userId} className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2">
                  <div className="flex items-center justify-between gap-2">
                    <div>
                      <p className="font-semibold text-slate-900">{item.assigneeName || item.fullName}</p>
                      <p className="text-xs text-slate-500">Active {item.activeTasks || 0} • Overdue {item.overdueTasks || 0}</p>
                    </div>
                    <span className="rounded-full bg-slate-900 px-2 py-1 text-xs font-semibold text-white">
                      {item.activeTasks || 0}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      <div className="card p-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h4 className="text-lg font-semibold text-slate-900">HR Intelligence Report</h4>
            <p className="text-sm text-slate-500">{reportRows.length} records</p>
          </div>
          <div className="flex gap-2">
            <button className="btn-secondary" onClick={() => onExport('csv')}>Export CSV</button>
            <button className="btn-secondary" onClick={() => onExport('pdf')}>Export PDF</button>
          </div>
        </div>
        {loadingReport ? (
          <p className="mt-3 text-sm text-slate-500">Loading report...</p>
        ) : reportRows.length === 0 ? (
          <p className="mt-3 text-sm text-slate-500">No records for the selected filters.</p>
        ) : (
          <div className="mt-3 overflow-auto rounded-xl border border-slate-200">
            <table className="min-w-full text-sm">
              <thead className="bg-slate-50">
                <tr>
                  <th className="px-3 py-2 text-left font-semibold text-slate-600">Module</th>
                  <th className="px-3 py-2 text-left font-semibold text-slate-600">Summary</th>
                  <th className="px-3 py-2 text-left font-semibold text-slate-600">Date</th>
                </tr>
              </thead>
              <tbody>
                {reportRows.map((row, index) => (
                  <tr key={`${row.module}-${index}`} className="border-t border-slate-100">
                    <td className="px-3 py-2 font-semibold text-slate-800">{row.module}</td>
                    <td className="px-3 py-2 text-slate-700">{formatRowSummary(row)}</td>
                    <td className="px-3 py-2 text-slate-500">{formatShortDate(row.date || row.createdAt || row.salaryMonth || row.dueAt)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {loadingSummary ? <p className="text-sm text-slate-500">Refreshing HR intelligence summary...</p> : null}
    </div>
  );
}
