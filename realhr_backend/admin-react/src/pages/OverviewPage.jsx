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

export function StatsCards({ stats }) {
  const items = [
    ['Companies', stats?.companiesCount ?? 0],
    ['Active Users', stats?.activeUsers ?? 0],
    ['Pending Leaves', stats?.pendingLeaves ?? 0],
    ['Monthly Payroll', `NPR ${(Number(stats?.monthlyPayroll || 0)).toLocaleString()}`],
  ];

  return (
    <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-4">
      {items.map(([label, value]) => (
        <div key={label} className="card p-4">
          <p className="text-sm text-slate-500">{label}</p>
          <h3 className="mt-2 text-2xl font-bold text-slate-900">{value}</h3>
        </div>
      ))}
    </div>
  );
}

function formatShortDate(input) {
  if (!input) return '';
  const date = new Date(input);
  if (Number.isNaN(date.getTime())) return String(input);
  return `${date.getMonth() + 1}/${date.getDate()}`;
}

function toStatusLabel(value) {
  const raw = String(value || '').trim();
  if (!raw) return 'Unknown';
  return raw
    .toLowerCase()
    .split('_')
    .map((part) => `${part.charAt(0).toUpperCase()}${part.slice(1)}`)
    .join(' ');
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
  const safeTrend = Array.isArray(trend) ? trend : [];
  const data = safeTrend.slice(-14).map((row) => ({
    day: formatShortDate(row.day),
    present: Number(row.count || 0),
  }));

  if (!data.length) {
    return <p className="text-sm text-slate-500">No attendance trend data available.</p>;
  }

  return (
    <div className="h-60 rounded-xl border border-slate-200 bg-slate-50 p-3">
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
    .map((row) => ({
      status: toStatusLabel(row.status),
      total: Number(row.count || 0),
    }))
    .filter((row) => row.total > 0);
  const colors = ['#0e7490', '#0891b2', '#38bdf8', '#7dd3fc', '#bae6fd'];

  if (!data.length) {
    return <p className="text-sm text-slate-500">No leave status data available.</p>;
  }

  return (
    <div className="h-60 rounded-xl border border-slate-200 bg-slate-50 p-3">
      <ResponsiveContainer width="100%" height="100%">
        <PieChart>
          <Pie
            data={data}
            dataKey="total"
            nameKey="status"
            cx="50%"
            cy="50%"
            outerRadius={86}
            innerRadius={48}
            paddingAngle={2}
          >
            {data.map((entry, index) => (
              <Cell key={`cell-${entry.status}`} fill={colors[index % colors.length]} />
            ))}
          </Pie>
          <Tooltip content={<ChartTooltip />} />
        </PieChart>
      </ResponsiveContainer>
      <div className="mt-2 flex flex-wrap gap-3 text-xs text-slate-600">
        {data.map((item, index) => (
          <div key={item.status} className="flex items-center gap-1">
            <span
              className="inline-block h-2.5 w-2.5 rounded-full"
              style={{ backgroundColor: colors[index % colors.length] }}
            />
            <span>{item.status}</span>
          </div>
        ))}
      </div>
    </div>
  );
}

export function AnalyticsCards({ analytics }) {
  const summary = analytics?.summary || {};
  const items = [
    ['Present Today', summary.presentToday || 0],
    ['Departments', summary.departments || 0],
  ];

  return (
    <div className="space-y-4">
      <div className="grid gap-3 md:grid-cols-2">
        {items.map(([label, value]) => (
          <div key={label} className="rounded-xl border border-slate-200 bg-white p-4">
            <p className="text-sm text-slate-500">{label}</p>
            <h3 className="mt-2 text-xl font-bold text-slate-900">{value}</h3>
          </div>
        ))}
      </div>
      <div className="grid gap-3 lg:grid-cols-2">
        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <h4 className="mb-3 text-sm font-bold uppercase tracking-wide text-slate-600">Attendance Trend</h4>
          <AttendanceTrendChart trend={analytics?.attendanceTrend} />
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <h4 className="mb-3 text-sm font-bold uppercase tracking-wide text-slate-600">Leave Status Mix</h4>
          <LeaveStatusChart recentLeaves={analytics?.recentLeaves} />
        </div>
      </div>
    </div>
  );
}

export function AttendanceShowcase({ analytics, attendanceMeta }) {
  const summary = analytics?.summary || {};
  const stats = attendanceMeta?.stats || {};
  const presentToday = Number(summary.presentToday || 0);
  const activeUsers = Number(summary.activeUsers || 0);
  const attendanceRate = activeUsers > 0 ? Math.round((presentToday / activeUsers) * 100) : 0;
  const checkedOut = Number(stats.checkedOut || 0);
  const absent = Number(stats.absent || 0);
  const onLeave = Number(stats.leave || 0);
  const other = Number(stats.other || 0);
  const trackedTotal = presentToday + checkedOut + absent + onLeave + other;
  const totalRecords = Number(attendanceMeta?.total || 0);
  const page = Number(attendanceMeta?.page || 1);
  const totalPages = Number(attendanceMeta?.totalPages || 1);
  const pageSize = Number(attendanceMeta?.pageSize || 0);

  return (
    <div className="space-y-3">
      <div className="rounded-xl border border-slate-200 bg-white p-4">
        <p className="text-sm text-slate-500">Today Attendance Rate</p>
        <p className="mt-1 text-3xl font-semibold text-slate-900">{attendanceRate}%</p>
        <p className="mt-1 text-sm text-slate-600">
          {presentToday} present out of {activeUsers} active users.
        </p>
        <div className="mt-3 h-2 w-full rounded-full bg-slate-100">
          <div
            className="h-2 rounded-full bg-brand-600"
            style={{ width: `${Math.min(Math.max(attendanceRate, 0), 100)}%` }}
          />
        </div>
      </div>

      <div className="grid gap-3 sm:grid-cols-2">
        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">Present (Attendance API)</p>
          <p className="mt-2 text-2xl font-bold text-slate-900">{presentToday}</p>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">Checked Out (Attendance API)</p>
          <p className="mt-2 text-2xl font-bold text-slate-900">{checkedOut}</p>
        </div>
      </div>

      <div className="grid gap-3 sm:grid-cols-3">
        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">Absent</p>
          <p className="mt-2 text-xl font-bold text-slate-900">{absent}</p>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">On Leave</p>
          <p className="mt-2 text-xl font-bold text-slate-900">{onLeave}</p>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">Other Status</p>
          <p className="mt-2 text-xl font-bold text-slate-900">{other}</p>
        </div>
      </div>

      <div className="rounded-xl border border-slate-200 bg-white p-4">
        <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">Attendance Data Scope</p>
        <div className="mt-2 grid gap-2 text-sm text-slate-700 sm:grid-cols-2">
          <p>Total records: <span className="font-semibold">{totalRecords}</span></p>
          <p>Tracked statuses today: <span className="font-semibold">{trackedTotal}</span></p>
          <p>Current page: <span className="font-semibold">{page} / {totalPages}</span></p>
          <p>Page size: <span className="font-semibold">{pageSize || '-'}</span></p>
        </div>
      </div>
    </div>
  );
}

function AnnouncementList({ announcements = [] }) {
  const recent = announcements.slice(0, 4);
  if (!recent.length) {
    return <p className="text-sm text-slate-500">No recent announcements for this department yet.</p>;
  }
  return (
    <div className="space-y-3">
      {recent.map((item) => (
        <div key={item.id} className="rounded-xl border border-slate-200 bg-slate-50 p-4">
          <p className="font-semibold text-slate-900">{item.title}</p>
          <p className="mt-1 text-sm text-slate-600">{item.message || 'No message provided.'}</p>
        </div>
      ))}
    </div>
  );
}

function TaskSummaryPanel({ taskMetrics }) {
  const summary = taskMetrics?.summary || {};
  const workload = taskMetrics?.workload || [];
  return (
    <div className="space-y-3">
      <div className="grid gap-3 sm:grid-cols-2">
        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">Open Tasks</p>
          <p className="mt-2 text-2xl font-bold text-slate-900">
            {(Number(summary.todoCount || 0) + Number(summary.inProgressCount || 0))}
          </p>
        </div>
        <div className="rounded-xl border border-amber-200 bg-amber-50 p-4">
          <p className="text-xs font-semibold uppercase tracking-wide text-amber-700">Submitted For Review</p>
          <p className="mt-2 text-2xl font-bold text-amber-900">{summary.submittedCount || 0}</p>
        </div>
      </div>
      <div className="grid gap-3 sm:grid-cols-2">
        <div className="rounded-xl border border-rose-200 bg-rose-50 p-4">
          <p className="text-xs font-semibold uppercase tracking-wide text-rose-700">Overdue</p>
          <p className="mt-2 text-2xl font-bold text-rose-900">{summary.overdueCount || 0}</p>
        </div>
        <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-4">
          <p className="text-xs font-semibold uppercase tracking-wide text-emerald-700">Average Rating</p>
          <p className="mt-2 text-2xl font-bold text-emerald-900">{summary.avgQualityRating || 0}</p>
        </div>
      </div>
      <div className="rounded-xl border border-slate-200 bg-white p-4">
        <h4 className="text-sm font-bold uppercase tracking-wide text-slate-600">Team Workload</h4>
        <div className="mt-3 space-y-2">
          {!workload.length ? <p className="text-sm text-slate-500">No workload data available yet.</p> : null}
          {workload.slice(0, 4).map((item) => (
            <div key={item.userId} className="flex items-center justify-between rounded-lg border border-slate-200 bg-slate-50 px-3 py-2">
              <div>
                <p className="text-sm font-semibold text-slate-900">{item.assigneeName}</p>
                <p className="text-xs text-slate-500">{item.overdueTasks} overdue</p>
              </div>
              <span className="text-sm font-bold text-slate-900">{item.activeTasks} active</span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

export function ManagerOverviewPage({ user, stats, analytics, attendanceMeta, announcements = [], taskMetrics }) {
  const summary = analytics?.summary || {};
  const attendanceStats = attendanceMeta?.stats || {};
  const departmentName = user?.department || user?.departmentName || 'Assigned Department';
  const cards = [
    ['Department Staff', Number(stats?.activeUsers || 0), 'border-slate-200 bg-white text-slate-900'],
    ['Present Today', Number(summary.presentToday || 0), 'border-sky-200 bg-sky-50 text-sky-900'],
    ['Pending Leaves', Number(stats?.pendingLeaves || 0), 'border-amber-200 bg-amber-50 text-amber-900'],
    ['Late Arrivals', Number(attendanceStats.late || 0), 'border-amber-200 bg-amber-50 text-amber-900'],
    ['Overtime Cases', Number(attendanceStats.overtime || 0), 'border-brand-200 bg-brand-50 text-brand-900'],
  ];

  return (
    <div className="space-y-4">
      <div className="rounded-2xl bg-gradient-to-r from-brand-700 to-brand-500 p-5 text-white">
        <h2 className="text-3xl font-semibold">Manager Dashboard</h2>
        <p className="mt-2 text-sm text-cyan-50">
          Team operations for {departmentName}: attendance, leave approvals, and communication in one place.
        </p>
      </div>

      <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-5">
        {cards.map(([label, value, tone]) => (
          <div key={label} className={`rounded-xl border p-4 ${tone}`}>
            <p className="text-xs font-semibold uppercase tracking-wide opacity-80">{label}</p>
            <p className="mt-2 text-3xl font-semibold">{value}</p>
          </div>
        ))}
      </div>

      <div className="grid gap-4 xl:grid-cols-[1.2fr_0.8fr]">
        <div className="card p-4">
          <h3 className="mb-3 text-lg font-bold">Today Attendance Snapshot</h3>
          <AttendanceShowcase analytics={analytics} attendanceMeta={attendanceMeta} />
        </div>
        <div className="card p-4">
          <h3 className="mb-3 text-lg font-bold">Task Execution</h3>
          <TaskSummaryPanel taskMetrics={taskMetrics} />
        </div>
      </div>

      <div className="card p-4">
        <h3 className="mb-3 text-lg font-bold">Recent Announcements</h3>
        <AnnouncementList announcements={announcements} />
      </div>
    </div>
  );
}

export default function OverviewPage({ stats, analytics, attendanceMeta, taskMetrics }) {
  return (
    <div className="space-y-4">
      <div className="rounded-2xl bg-gradient-to-r from-brand-700 to-brand-500 p-5 text-white">
        <h2 className="text-xl font-semibold">Admin Dashboard</h2>
        <p className="mt-2 text-sm text-cyan-50">
          Manage companies, teams, attendance, payroll, announcements, and task delivery in one clean system.
        </p>
      </div>
      <StatsCards stats={stats} />
      <div className="grid gap-4 xl:grid-cols-2">
        <div className="card p-4">
          <h3 className="mb-3 text-lg font-bold">Company Analytics</h3>
          <AnalyticsCards analytics={analytics} />
        </div>
        <div className="card p-4">
          <h3 className="mb-3 text-lg font-bold">Attendance Showcase</h3>
          <AttendanceShowcase analytics={analytics} attendanceMeta={attendanceMeta} />
        </div>
      </div>
      <div className="card p-4">
        <h3 className="mb-3 text-lg font-bold">Task Portfolio</h3>
        <TaskSummaryPanel taskMetrics={taskMetrics} />
      </div>
    </div>
  );
}
