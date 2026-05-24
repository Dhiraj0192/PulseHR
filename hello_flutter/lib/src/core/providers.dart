import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:pulsehr/src/core/config/app_config.dart';
import 'package:pulsehr/src/core/models.dart';
import 'package:pulsehr/src/core/network/api_client.dart';
import 'package:pulsehr/src/core/session.dart';
import 'package:pulsehr/src/core/storage/token_storage.dart';
import 'package:pulsehr/src/features/attendance/attendance_repository.dart';
import 'package:pulsehr/src/features/auth/auth_repository.dart';
import 'package:pulsehr/src/features/auth/session_controller.dart';
import 'package:pulsehr/src/features/dashboard/dashboard_repository.dart';
import 'package:pulsehr/src/features/leave/leave_repository.dart';
import 'package:pulsehr/src/features/payroll/payroll_repository.dart';
import 'package:pulsehr/src/features/performance/performance_repository.dart';
import 'package:pulsehr/src/features/self_service/self_service_repository.dart';
import 'package:pulsehr/src/features/tasks/tasks_repository.dart';

final appConfigProvider = Provider<AppConfig>((ref) {
  return AppConfig.fromEnvironment();
});

final tokenStorageProvider = Provider<TokenStorage>((ref) {
  return TokenStorage();
});

final apiClientProvider = Provider<ApiClient>((ref) {
  return ApiClient(
    config: ref.read(appConfigProvider),
    tokenStorage: ref.read(tokenStorageProvider),
  );
});

final authRepositoryProvider = Provider<AuthRepository>((ref) {
  return DioAuthRepository(
    apiClient: ref.read(apiClientProvider),
    tokenStorage: ref.read(tokenStorageProvider),
  );
});

final sessionControllerProvider =
    StateNotifierProvider<SessionController, AuthSession?>((ref) {
      return SessionController(ref.read(authRepositoryProvider));
    });

final attendanceRepositoryProvider = Provider<AttendanceRepository>((ref) {
  return DioAttendanceRepository(apiClient: ref.read(apiClientProvider));
});

final leaveRepositoryProvider = Provider<LeaveRepository>((ref) {
  return DioLeaveRepository(apiClient: ref.read(apiClientProvider));
});

final attendanceRecordsProvider = FutureProvider.autoDispose((ref) async {
  final session = ref.watch(sessionControllerProvider);
  if (session == null) return const <AttendanceRecord>[];
  return ref.read(attendanceRepositoryProvider).getMyAttendance();
});

final leaveRequestsProvider = FutureProvider.autoDispose((ref) async {
  final session = ref.watch(sessionControllerProvider);
  if (session == null) return const <LeaveRequest>[];
  return ref.read(leaveRepositoryProvider).getLeaveRequests();
});

final leaveBalanceProvider = FutureProvider.autoDispose((ref) async {
  final session = ref.watch(sessionControllerProvider);
  if (session == null) {
    return const LeaveBalance(annual: '0', sick: '0', casual: '0');
  }
  return ref
      .read(leaveRepositoryProvider)
      .getLeaveBalance(employeeId: session.userId);
});

final leaveStatsProvider = FutureProvider.autoDispose((ref) async {
  final session = ref.watch(sessionControllerProvider);
  if (session == null) {
    return const LeaveStats(pending: 0, approved: 0, rejected: 0, total: 0);
  }
  return ref.read(leaveRepositoryProvider).getLeaveStats();
});

final dashboardRepositoryProvider = Provider<DashboardRepository>((ref) {
  return DioDashboardRepository(apiClient: ref.read(apiClientProvider));
});

final payrollRepositoryProvider = Provider<PayrollRepository>((ref) {
  return DioPayrollRepository(apiClient: ref.read(apiClientProvider));
});

final performanceRepositoryProvider = Provider<PerformanceRepository>((ref) {
  return DioPerformanceRepository(apiClient: ref.read(apiClientProvider));
});

final selfServiceRepositoryProvider = Provider<SelfServiceRepository>((ref) {
  return DioSelfServiceRepository(apiClient: ref.read(apiClientProvider));
});

final tasksRepositoryProvider = Provider<TasksRepository>((ref) {
  return DioTasksRepository(apiClient: ref.read(apiClientProvider));
});

final dashboardSnapshotProvider = FutureProvider.autoDispose((ref) async {
  final session = ref.watch(sessionControllerProvider);
  if (session == null) {
    return const DashboardSnapshot(
      metrics: [],
      attendanceSummary: '',
      announcements: [],
    );
  }
  return ref.read(dashboardRepositoryProvider).getSnapshot();
});

final payrollPayslipsProvider = FutureProvider.autoDispose((ref) async {
  final session = ref.watch(sessionControllerProvider);
  if (session == null) return const <Payslip>[];
  return ref.read(payrollRepositoryProvider).getPayslips();
});

final performanceKpisProvider = FutureProvider.autoDispose((ref) async {
  final session = ref.watch(sessionControllerProvider);
  if (session == null) return const <KpiProgress>[];
  return ref.read(performanceRepositoryProvider).getKpis();
});

final selfProfileProvider = FutureProvider.autoDispose((ref) async {
  final session = ref.watch(sessionControllerProvider);
  if (session == null) {
    return const EmployeeProfile(
      name: '-',
      employeeCode: '-',
      department: '-',
      designation: '-',
      phone: '-',
      email: '-',
    );
  }
  return ref.read(selfServiceRepositoryProvider).getProfile();
});

final selfRequiredDocumentsProvider = FutureProvider.autoDispose((ref) async {
  final session = ref.watch(sessionControllerProvider);
  if (session == null) return const <String>[];
  return ref.read(selfServiceRepositoryProvider).getRequiredDocuments();
});

final selfDocumentsProvider = FutureProvider.autoDispose((ref) async {
  final session = ref.watch(sessionControllerProvider);
  if (session == null) return const <EmployeeDocument>[];
  return ref.read(selfServiceRepositoryProvider).getDocuments();
});

final selfDirectoryProvider = FutureProvider.autoDispose((ref) async {
  final session = ref.watch(sessionControllerProvider);
  if (session == null) return const <DirectoryEmployee>[];
  return ref.read(selfServiceRepositoryProvider).getDirectory();
});

final assignedTasksProvider = FutureProvider.autoDispose((ref) async {
  final session = ref.watch(sessionControllerProvider);
  if (session == null) return const <AssignedTask>[];
  return ref.read(tasksRepositoryProvider).getAssignedTasks();
});

final taskDetailProvider = FutureProvider.autoDispose.family<TaskDetail?, String>((
  ref,
  taskId,
) async {
  final session = ref.watch(sessionControllerProvider);
  if (session == null) return null;
  return ref.read(tasksRepositoryProvider).getTaskDetail(taskId);
});
