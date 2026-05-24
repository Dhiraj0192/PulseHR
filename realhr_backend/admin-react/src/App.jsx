import { Navigate, Route, Routes } from 'react-router-dom';
import { useMemo, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useAuth } from './context/AuthContext';
import { api, apiBlob, downloadBlob } from './lib/api';
import AppShell from './components/AppShell';
import LoginPage from './pages/LoginPage';
import OverviewPage, { AnalyticsCards, ManagerOverviewPage } from './pages/OverviewPage';
import AttendancePage from './pages/AttendancePage';
import EntityPage from './pages/EntityPage';
import LeaveApprovalsPage from './pages/LeaveApprovalsPage';
import CompaniesPage from './pages/CompaniesPage';
import DepartmentsPage from './pages/DepartmentsPage';
import PayrollPage from './pages/PayrollPage';
import AnnouncementsPage from './pages/AnnouncementsPage';
import StaffsPage from './pages/StaffsPage';
import TaskManagementPage from './pages/TaskManagementPage';
import HRIntelligencePage from './pages/HRIntelligencePage';
import AIAnalyserPage from './pages/AIAnalyserPage';
import DataTable from './components/DataTable';

const allowedRoles = new Set(['super_admin', 'hr_manager', 'manager']);
const adminMenuItems = [
  { to: '/', label: 'Overview' },
  { to: '/attendance', label: 'Attendance' },
  // { to: '/hr-intelligence', label: 'HR Intelligence' },
  // { to: '/ai-analyser', label: 'AI Analyser' },
  { to: '/companies', label: 'Companies' },
  { to: '/departments', label: 'Departments' },
  { to: '/staffs', label: 'Staffs' },
  { to: '/tasks', label: 'Task Management' },
  { to: '/leaves', label: 'Leave Approvals' },
  { to: '/payroll', label: 'Payroll' },
  { to: '/announcements', label: 'Announcements' },
];
const managerMenuItems = [
  { to: '/', label: 'Dashboard' },
  { to: '/attendance', label: 'Attendance' },
  // { to: '/hr-intelligence', label: 'HR Intelligence' },
  { to: '/departments', label: 'Departments' },
  { to: '/staffs', label: 'Staffs' },
  { to: '/tasks', label: 'Task Management' },
  { to: '/leaves', label: 'Leave Approvals' },
  { to: '/announcements', label: 'Announcements' },
];

const attendanceDefaultFilter = {
  period: 'monthly',
  name: '',
  department: '',
  fromDate: '',
  toDate: '',
};

const leaveDefaultFilter = {
  name: '',
  department: '',
  type: '',
  status: '',
  fromDate: '',
  toDate: '',
};

const taskDefaultFilter = {
  departmentId: '',
  assigneeUserId: '',
  creatorUserId: '',
  priority: '',
  status: '',
  fromDate: '',
  toDate: '',
  overdue: false,
  submitted: false,
};

const hrIntelDefaultFilter = {
  fromDate: '',
  toDate: '',
  departmentId: '',
  include: ['attendance', 'leaves', 'payroll', 'tasks', 'performance', 'documents', 'announcements'],
};

function listColumns(schema) {
  return schema.map((item) => ({ key: item.key, header: item.label }));
}

function requireRole(user) {
  return user && allowedRoles.has(user.role);
}

function parseRequiredDocuments(raw) {
  if (Array.isArray(raw)) {
    return raw.map((item) => String(item).trim()).filter(Boolean);
  }
  if (typeof raw === 'string' && raw.trim()) {
    try {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) {
        return parsed.map((item) => String(item).trim()).filter(Boolean);
      }
    } catch (_) {
      return raw
        .split(',')
        .map((item) => item.trim())
        .filter(Boolean);
    }
  }
  return [];
}

export default function App() {
  const { ready, isAuthenticated, user, login, logout, token } = useAuth();
  const queryClient = useQueryClient();
  const [activeCompanyId, setActiveCompanyId] = useState(null);
  const [attendanceFilter, setAttendanceFilter] = useState(attendanceDefaultFilter);
  const [leaveFilter, setLeaveFilter] = useState(leaveDefaultFilter);
  const [taskFilter, setTaskFilter] = useState(taskDefaultFilter);
  const [hrIntelFilter, setHrIntelFilter] = useState(hrIntelDefaultFilter);
  const [attendanceMetaState, setAttendanceMetaState] = useState({
    page: 1,
    pageSize: 20,
    sortBy: 'date',
    sortDir: 'desc',
  });

  const isManagerRole = user?.role === 'manager';
  const menuItems = isManagerRole ? managerMenuItems : adminMenuItems;

  const companiesQuery = useQuery({
    queryKey: ['companies', token],
    enabled: Boolean(token),
    queryFn: async () => {
      const res = await api('/admin/companies', { token });
      return (res.data || []).map((company) => ({
        ...company,
        requiredDocuments: parseRequiredDocuments(
          company.requiredDocuments ?? company.requiredDocumentsJson
        ),
      }));
    },
  });

  const companyId = useMemo(() => {
    if (!companiesQuery.data?.length) return null;
    if (activeCompanyId && companiesQuery.data.some((c) => c.id === activeCompanyId)) return activeCompanyId;
    return companiesQuery.data[0].id;
  }, [companiesQuery.data, activeCompanyId]);

  const statsQuery = useQuery({
    queryKey: ['stats', token],
    enabled: Boolean(token),
    queryFn: async () => (await api('/admin/stats', { token })).data,
  });

  const analyticsQuery = useQuery({
    queryKey: ['analytics', token, companyId],
    enabled: Boolean(token && companyId),
    queryFn: async () => (await api(`/admin/companies/${companyId}/analytics`, { token })).data,
  });

  const hrIntelEffectiveFilter = useMemo(() => {
    if (!isManagerRole) return hrIntelFilter;
    return { ...hrIntelFilter, departmentId: user?.departmentId || '' };
  }, [hrIntelFilter, isManagerRole, user]);

  const hrIntelSummaryQuery = useQuery({
    queryKey: ['hr-intel-summary', token, companyId, hrIntelEffectiveFilter],
    enabled: Boolean(token && companyId),
    queryFn: async () => {
      const params = new URLSearchParams({
        fromDate: hrIntelEffectiveFilter.fromDate,
        toDate: hrIntelEffectiveFilter.toDate,
        departmentId: hrIntelEffectiveFilter.departmentId,
      });
      const res = await api(`/admin/companies/${companyId}/hr-intelligence/summary?${params.toString()}`, { token });
      return res.data;
    },
  });

  const hrIntelReportQuery = useQuery({
    queryKey: ['hr-intel-report', token, companyId, hrIntelEffectiveFilter],
    enabled: Boolean(token && companyId),
    queryFn: async () => {
      const params = new URLSearchParams({
        fromDate: hrIntelEffectiveFilter.fromDate,
        toDate: hrIntelEffectiveFilter.toDate,
        departmentId: hrIntelEffectiveFilter.departmentId,
        include: hrIntelEffectiveFilter.include.join(','),
      });
      const res = await api(`/admin/companies/${companyId}/hr-intelligence/report?${params.toString()}`, { token });
      return res;
    },
  });

  const aiAnalyserMutation = useMutation({
    mutationFn: async ({ question, context }) =>
      api(`/admin/companies/${companyId}/ai-analyser/query`, {
        method: 'POST',
        token,
        body: { question, context },
      }),
  });

  const attendanceQuery = useQuery({
    queryKey: ['attendance', token, companyId, attendanceFilter, attendanceMetaState],
    enabled: Boolean(token && companyId),
    queryFn: async () => {
      const params = new URLSearchParams({
        ...attendanceFilter,
        page: String(attendanceMetaState.page),
        pageSize: String(attendanceMetaState.pageSize),
        sortBy: attendanceMetaState.sortBy,
        sortDir: attendanceMetaState.sortDir,
      });
      const res = await api(`/admin/companies/${companyId}/attendance?${params.toString()}`, { token });
      return {
        rows: res.data || [],
        meta: res.meta || {
          page: 1,
          pageSize: 20,
          total: (res.data || []).length,
          totalPages: 1,
          sortBy: attendanceMetaState.sortBy,
          sortDir: attendanceMetaState.sortDir,
        },
      };
    },
  });

  function moduleQuery(key, path, enabled = true) {
    return useQuery({
      queryKey: [key, token, companyId],
      enabled: Boolean(token && companyId && enabled),
      queryFn: async () => (await api(`/admin/companies/${companyId}/${path}`, { token })).data || [],
    });
  }

  const usersQuery = moduleQuery('users', 'users');
  const departmentsQuery = moduleQuery('departments', 'departments');
  const sopsQuery = moduleQuery('sops', 'sops', !isManagerRole);
  const leavesQuery = useQuery({
    queryKey: ['leaves', token, companyId, leaveFilter],
    enabled: Boolean(token && companyId),
    queryFn: async () => {
      const params = new URLSearchParams({ ...leaveFilter });
      const res = await api(`/admin/companies/${companyId}/leaves?${params.toString()}`, { token });
      return res.data || [];
    },
  });
  const leaveBalancesQuery = moduleQuery('leave-balances', 'leave-balances', !isManagerRole);
  const payrollQuery = moduleQuery('payroll', 'payroll', !isManagerRole);
  const performanceQuery = moduleQuery('performance', 'performance', !isManagerRole);
  const announcementsQuery = moduleQuery('announcements', 'announcements');
  const taskMetricsQuery = useQuery({
    queryKey: ['task-metrics', token, companyId, taskFilter],
    enabled: Boolean(token && companyId),
    queryFn: async () => (await api(`/admin/companies/${companyId}/tasks/metrics?${new URLSearchParams({
      departmentId: taskFilter.departmentId,
      assigneeUserId: taskFilter.assigneeUserId,
      creatorUserId: taskFilter.creatorUserId,
      priority: taskFilter.priority,
      status: taskFilter.status,
      fromDate: taskFilter.fromDate,
      toDate: taskFilter.toDate,
      overdue: String(taskFilter.overdue),
      submitted: String(taskFilter.submitted),
    }).toString()}`, { token })).data,
  });
  const tasksQuery = useQuery({
    queryKey: ['tasks', token, companyId, taskFilter],
    enabled: Boolean(token && companyId),
    queryFn: async () => (await api(`/admin/companies/${companyId}/tasks?${new URLSearchParams({
      departmentId: taskFilter.departmentId,
      assigneeUserId: taskFilter.assigneeUserId,
      creatorUserId: taskFilter.creatorUserId,
      priority: taskFilter.priority,
      status: taskFilter.status,
      fromDate: taskFilter.fromDate,
      toDate: taskFilter.toDate,
      overdue: String(taskFilter.overdue),
      submitted: String(taskFilter.submitted),
    }).toString()}`, { token })).data || [],
  });
  const staffsQuery = useQuery({
    queryKey: ['staffs', token, companyId],
    enabled: Boolean(token && companyId),
    queryFn: async () => (await api(`/admin/companies/${companyId}/staffs`, { token })).data || [],
  });

  async function refreshAll() {
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: ['stats'] }),
      queryClient.invalidateQueries({ queryKey: ['analytics'] }),
      queryClient.invalidateQueries({ queryKey: ['attendance'] }),
      queryClient.invalidateQueries({ queryKey: ['companies'] }),
      queryClient.invalidateQueries({ queryKey: ['users'] }),
      queryClient.invalidateQueries({ queryKey: ['departments'] }),
      queryClient.invalidateQueries({ queryKey: ['sops'] }),
      queryClient.invalidateQueries({ queryKey: ['leaves'] }),
      queryClient.invalidateQueries({ queryKey: ['leave-balances'] }),
      queryClient.invalidateQueries({ queryKey: ['payroll'] }),
      queryClient.invalidateQueries({ queryKey: ['performance'] }),
      queryClient.invalidateQueries({ queryKey: ['announcements'] }),
      queryClient.invalidateQueries({ queryKey: ['task-metrics'] }),
      queryClient.invalidateQueries({ queryKey: ['tasks'] }),
      queryClient.invalidateQueries({ queryKey: ['staffs'] }),
      queryClient.invalidateQueries({ queryKey: ['hr-intel-summary'] }),
      queryClient.invalidateQueries({ queryKey: ['hr-intel-report'] }),
    ]);
  }

  const createCompany = useMutation({
    mutationFn: async (payload) => api('/admin/companies', { method: 'POST', token, body: payload }),
    onSuccess: refreshAll,
  });

  async function createAt(path, payload) {
    await api(`/admin/companies/${companyId}/${path}`, { method: 'POST', token, body: payload });
    await refreshAll();
  }

  async function updateAt(path, id, payload) {
    await api(`/admin/companies/${companyId}/${path}/${id}`, { method: 'PUT', token, body: payload });
    await refreshAll();
  }

  async function deleteAt(path, id) {
    await api(`/admin/companies/${companyId}/${path}/${id}`, { method: 'DELETE', token });
    await refreshAll();
  }

  if (!ready) {
    return <div className="grid min-h-screen place-items-center text-slate-600">Loading admin...</div>;
  }

  if (!isAuthenticated) {
    return <LoginPage onLogin={login} />;
  }

  if (!requireRole(user)) {
    return (
      <div className="grid min-h-screen place-items-center">
        <div className="card p-6 text-center">
          <h2 className="text-2xl font-black">Access denied</h2>
          <p className="mt-2 text-slate-600">Only super_admin, hr_manager, and manager can access admin console.</p>
          <button className="btn-primary mt-4" onClick={logout}>Logout</button>
        </div>
      </div>
    );
  }

  if (isManagerRole && !user?.departmentId) {
    return (
      <div className="grid min-h-screen place-items-center">
        <div className="card p-6 text-center">
          <h2 className="text-2xl font-black">Department assignment required</h2>
          <p className="mt-2 text-slate-600">Manager access needs a department assignment before the admin panel can be used.</p>
          <button className="btn-primary mt-4" onClick={logout}>Logout</button>
        </div>
      </div>
    );
  }

  const attendanceMeta = attendanceQuery.data?.meta || {
    page: attendanceMetaState.page,
    pageSize: attendanceMetaState.pageSize,
    total: 0,
    totalPages: 1,
    sortBy: attendanceMetaState.sortBy,
    sortDir: attendanceMetaState.sortDir,
  };

  return (
    <AppShell
      user={user}
      companies={companiesQuery.data || []}
      activeCompanyId={companyId || ''}
      menuItems={menuItems}
      onCompanyChange={(id) => setActiveCompanyId(id)}
      onLogout={logout}
      onRefresh={refreshAll}
    >
      <Routes>
        <Route
          path="/"
          element={
            isManagerRole ? (
              <ManagerOverviewPage
                user={user}
                stats={statsQuery.data}
                analytics={analyticsQuery.data}
                attendanceMeta={attendanceQuery.data?.meta || null}
                announcements={announcementsQuery.data || []}
                taskMetrics={taskMetricsQuery.data}
              />
            ) : (
              <OverviewPage
                stats={statsQuery.data}
                analytics={analyticsQuery.data}
                attendanceMeta={attendanceQuery.data?.meta || null}
                taskMetrics={taskMetricsQuery.data}
              />
            )
          }
        />
        <Route
          path="/analytics"
          element={
            isManagerRole ? (
              <Navigate to="/" replace />
            ) : (
              <div className="card p-4">
                <h3 className="mb-3 text-xl font-black">Company Analytics</h3>
                <AnalyticsCards analytics={analyticsQuery.data} />
              </div>
            )
          }
        />
        <Route
          path="/attendance"
          element={
            <AttendancePage
              rows={attendanceQuery.data?.rows || []}
              meta={attendanceMeta}
              loading={attendanceQuery.isLoading}
              filters={attendanceFilter}
              onFilterChange={setAttendanceFilter}
              onApply={() => setAttendanceMetaState((prev) => ({ ...prev, page: 1 }))}
              onClear={(next) => {
                setAttendanceFilter(next);
                setAttendanceMetaState((prev) => ({ ...prev, page: 1 }));
              }}
              onSort={(sortBy) =>
                setAttendanceMetaState((prev) => ({
                  ...prev,
                  sortBy,
                  sortDir: prev.sortBy === sortBy && prev.sortDir === 'asc' ? 'desc' : 'asc',
                }))
              }
              onPage={(page) => setAttendanceMetaState((prev) => ({ ...prev, page }))}
              onExportCsv={async () => {
                const params = new URLSearchParams({ ...attendanceFilter, format: 'csv' });
                const blob = await apiBlob(`/admin/companies/${companyId}/attendance/export?${params.toString()}`, { token, accept: 'text/csv' });
                downloadBlob(blob, 'attendance-report.csv');
              }}
              onExportPdf={async () => {
                const params = new URLSearchParams({ ...attendanceFilter, format: 'pdf' });
                const blob = await apiBlob(`/admin/companies/${companyId}/attendance/export?${params.toString()}`, { token, accept: 'application/pdf' });
                downloadBlob(blob, 'attendance-report.pdf');
              }}
              onRefresh={refreshAll}
            />
          }
        />
        <Route
          path="/hr-intelligence"
          element={
            <HRIntelligencePage
              user={user}
              summary={hrIntelSummaryQuery.data}
              reportRows={hrIntelReportQuery.data?.data || []}
              reportMeta={hrIntelReportQuery.data?.meta || null}
              loadingSummary={hrIntelSummaryQuery.isLoading}
              loadingReport={hrIntelReportQuery.isLoading}
              departments={departmentsQuery.data || []}
              filters={hrIntelEffectiveFilter}
              onFilterChange={setHrIntelFilter}
              onApplyFilters={(next) => setHrIntelFilter(next)}
              onClearFilters={() => setHrIntelFilter(hrIntelDefaultFilter)}
              onExport={async (format) => {
                const params = new URLSearchParams({
                  fromDate: hrIntelEffectiveFilter.fromDate,
                  toDate: hrIntelEffectiveFilter.toDate,
                  departmentId: hrIntelEffectiveFilter.departmentId,
                  include: hrIntelEffectiveFilter.include.join(','),
                  format,
                });
                const blob = await apiBlob(`/admin/companies/${companyId}/hr-intelligence/report?${params.toString()}`, {
                  token,
                  accept: format === 'pdf' ? 'application/pdf' : 'text/csv',
                });
                downloadBlob(blob, `hr-intelligence-report.${format === 'pdf' ? 'pdf' : 'csv'}`);
              }}
            />
          }
        />
        <Route
          path="/ai-analyser"
          element={
            isManagerRole ? (
              <Navigate to="/" replace />
            ) : (
              <AIAnalyserPage
                user={user}
                departments={departmentsQuery.data || []}
                onAsk={async (question, context) => {
                  const res = await aiAnalyserMutation.mutateAsync({ question, context });
                  return res;
                }}
                isLoading={aiAnalyserMutation.isLoading}
              />
            )
          }
        />
        <Route
          path="/companies"
          element={
            isManagerRole ? (
              <Navigate to="/" replace />
            ) : (
              <CompaniesPage
                companies={companiesQuery.data || []}
                loading={companiesQuery.isLoading}
                userRole={user?.role}
                onRefresh={refreshAll}
                onCreate={(payload) => createCompany.mutateAsync(payload)}
                onUpdate={async (id, payload) => {
                  await api(`/admin/companies/${id}`, { method: 'PUT', token, body: payload });
                  await refreshAll();
                }}
                onDelete={async (id) => {
                  await api(`/admin/companies/${id}`, { method: 'DELETE', token });
                  await refreshAll();
                }}
                onCreateDepartment={async (id, payload) => {
                  await api(`/admin/companies/${id}/departments`, { method: 'POST', token, body: payload });
                  await refreshAll();
                }}
                onCreateManager={async (id, payload) => {
                  await api(`/admin/companies/${id}/users`, { method: 'POST', token, body: payload });
                  await refreshAll();
                }}
                loadCompanyManagers={async (id) => {
                  const res = await api(`/admin/companies/${id}/users`, { token });
                  const users = res.data || [];
                  return users.filter((u) => {
                    const role = String(u.role || '').toLowerCase();
                    return u.isActive && (role.includes('manager') || role === 'super_admin');
                  });
                }}
                loadCompanyDepartments={async (id) => {
                  const res = await api(`/admin/companies/${id}/departments`, { token });
                  return res.data || [];
                }}
                loadCompanyStaff={async (id) => {
                  const res = await api(`/admin/companies/${id}/users`, { token });
                  return res.data || [];
                }}
                onUpdateStaffAssignment={async (companyIdForStaff, staffId, payload) => {
                  await api(`/admin/companies/${companyIdForStaff}/users/${staffId}`, { method: 'PUT', token, body: payload });
                  await refreshAll();
                }}
                loadCompanyAnalytics={async (id) => {
                  const res = await api(`/admin/companies/${id}/analytics`, { token });
                  return res.data || null;
                }}
              />
            )
          }
        />
        <Route
          path="/departments"
          element={
            <DepartmentsPage
              departments={departmentsQuery.data || []}
              users={usersQuery.data || []}
              userRole={user?.role}
              loadingDepartments={departmentsQuery.isLoading}
              loadingUsers={usersQuery.isLoading}
              onRefresh={refreshAll}
              onCreateDepartment={(payload) => createAt('departments', payload)}
              onUpdateDepartment={(id, payload) => updateAt('departments', id, payload)}
              onDeleteDepartment={(id) => deleteAt('departments', id)}
              onCreateStaff={(payload) => createAt('users', payload)}
              onUpdateStaff={(id, payload) => updateAt('users', id, payload)}
            />
          }
        />
        <Route
          path="/staffs"
          element={
            <StaffsPage
              rows={staffsQuery.data || []}
              departments={departmentsQuery.data || []}
              userRole={user?.role}
              loading={staffsQuery.isLoading}
              onRefresh={refreshAll}
              onCreate={(payload) => createAt('users', payload)}
              onUpdate={(id, payload) => updateAt('users', id, payload)}
              onToggleStatus={async (id, isActive) => {
                await api(`/admin/companies/${companyId}/users/${id}/status`, { method: 'PUT', token, body: { isActive } });
                await refreshAll();
              }}
              onDelete={async (id) => deleteAt('users', id)}
            />
          }
        />
        <Route
          path="/users"
          element={
            isManagerRole ? (
              <Navigate to="/staffs" replace />
            ) : (
              <EntityPage
                title="User"
                fields={[
                  { name: 'fullName', label: 'Full Name', required: true },
                  { name: 'email', label: 'Email', type: 'email', required: true },
                  { name: 'password', label: 'Password', type: 'password', required: true },
                  { name: 'role', label: 'Role (employee/department_manager/manager/hr_manager/super_admin)', required: true },
                  { name: 'departmentId', label: 'Department ID' },
                  { name: 'designation', label: 'Designation' },
                  { name: 'phone', label: 'Phone' },
                  { name: 'managerUserId', label: 'Manager User Id' },
                ]}
                rows={usersQuery.data || []}
                loading={usersQuery.isLoading}
                columns={listColumns([
                  { key: 'fullName', label: 'Name' },
                  { key: 'email', label: 'Email' },
                  { key: 'role', label: 'Role' },
                  { key: 'department', label: 'Department' },
                ])}
                onCreate={(payload) => createAt('users', payload)}
                onEdit={async () => {}}
                onDelete={() => {}}
              />
            )
          }
        />
        <Route
          path="/tasks"
          element={
            <TaskManagementPage
              user={user}
              rows={tasksQuery.data || []}
              metrics={taskMetricsQuery.data}
              departments={departmentsQuery.data || []}
              users={usersQuery.data || []}
              loading={tasksQuery.isLoading || taskMetricsQuery.isLoading}
              filters={taskFilter}
              onFilterChange={setTaskFilter}
              onApplyFilters={setTaskFilter}
              onClearFilters={(next) => setTaskFilter(next)}
              onRefresh={refreshAll}
              onCreate={(payload) => createAt('tasks', payload)}
              onUpdate={(id, payload) => updateAt('tasks', id, payload)}
              onDelete={(id) => deleteAt('tasks', id)}
              onLoadDetail={async (taskId) => {
                const res = await api(`/admin/companies/${companyId}/tasks/${taskId}`, { token });
                return res.data || null;
              }}
              onReview={async (taskId, payload) => {
                await api(`/admin/companies/${companyId}/tasks/${taskId}/review`, { method: 'POST', token, body: payload });
                await refreshAll();
              }}
            />
          }
        />
        <Route
          path="/leaves"
          element={
            <LeaveApprovalsPage
              rows={leavesQuery.data || []}
              balances={leaveBalancesQuery.data || []}
              userRole={user?.role}
              loadingLeaves={leavesQuery.isLoading}
              loadingBalances={leaveBalancesQuery.isLoading}
              filters={leaveFilter}
              onFilterChange={setLeaveFilter}
              onApplyFilters={(next) => setLeaveFilter(next)}
              onClearFilters={(next) => setLeaveFilter(next)}
              onRefresh={refreshAll}
              onApprove={async (leaveId) => {
                await api(`/admin/companies/${companyId}/leaves/${leaveId}/status`, { method: 'PUT', token, body: { status: 'Approved' } });
                await refreshAll();
              }}
              onReject={async (leaveId) => {
                await api(`/admin/companies/${companyId}/leaves/${leaveId}/status`, { method: 'PUT', token, body: { status: 'Rejected' } });
                await refreshAll();
              }}
              onDelete={async (leaveId) => {
                if (!window.confirm('Delete this leave request?')) return;
                await api(`/admin/companies/${companyId}/leaves/${leaveId}`, { method: 'DELETE', token });
                await refreshAll();
              }}
              onUpdateBalance={async (userId, payload) => {
                await api(`/admin/companies/${companyId}/leave-balances/${userId}`, { method: 'PUT', token, body: payload });
                await refreshAll();
              }}
              onExportCsv={async () => {
                const params = new URLSearchParams({ ...leaveFilter, format: 'csv' });
                const blob = await apiBlob(`/admin/companies/${companyId}/leaves/export?${params.toString()}`, { token, accept: 'text/csv' });
                downloadBlob(blob, 'leave-approvals.csv');
              }}
              onExportPdf={async () => {
                const params = new URLSearchParams({ ...leaveFilter, format: 'pdf' });
                const blob = await apiBlob(`/admin/companies/${companyId}/leaves/export?${params.toString()}`, { token, accept: 'application/pdf' });
                downloadBlob(blob, 'leave-approvals.pdf');
              }}
            />
          }
        />
        <Route
          path="/payroll"
          element={
            isManagerRole ? (
              <Navigate to="/" replace />
            ) : (
              <PayrollPage
                rows={payrollQuery.data || []}
                users={usersQuery.data || []}
                loading={payrollQuery.isLoading}
                onRefresh={refreshAll}
                onCreate={(payload) => createAt('payroll', payload)}
                onDelete={(id) => deleteAt('payroll', id)}
              />
            )
          }
        />
        <Route
          path="/performance"
          element={
            isManagerRole ? (
              <Navigate to="/" replace />
            ) : (
              <EntityPage
                title="Performance"
                fields={[
                  { name: 'userId', label: 'User ID', required: true },
                  { name: 'title', label: 'Title', required: true },
                  { name: 'progress', label: 'Progress (%)', required: true },
                ]}
                rows={performanceQuery.data || []}
                loading={performanceQuery.isLoading}
                columns={listColumns([
                  { key: 'employee', label: 'Employee' },
                  { key: 'title', label: 'Title' },
                  { key: 'progress', label: 'Progress' },
                ])}
                onCreate={(payload) => createAt('performance', payload)}
                onEdit={async () => {}}
                onDelete={() => {}}
              />
            )
          }
        />
        <Route
          path="/announcements"
          element={
            <AnnouncementsPage
              rows={announcementsQuery.data || []}
              currentUser={user}
              loading={announcementsQuery.isLoading}
              onCreate={(payload) => createAt('announcements', payload)}
              onUpdate={(id, payload) => updateAt('announcements', id, payload)}
              onDelete={(id) => deleteAt('announcements', id)}
              onRefresh={refreshAll}
            />
          }
        />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </AppShell>
  );
}
