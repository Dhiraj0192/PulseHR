import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:pulsehr/src/core/models.dart';
import 'package:pulsehr/src/core/providers.dart';
import 'package:pulsehr/src/core/theme/realhr_theme.dart';
import 'package:pulsehr/src/features/attendance/attendance_page.dart';
import 'package:pulsehr/src/features/auth/login_page.dart';
import 'package:pulsehr/src/features/dashboard/dashboard_page.dart';
import 'package:pulsehr/src/features/launch/onboarding_page.dart';
import 'package:pulsehr/src/features/launch/splash_page.dart';
import 'package:pulsehr/src/features/leave/leave_page.dart';
import 'package:pulsehr/src/features/payroll/payroll_page.dart';
import 'package:pulsehr/src/features/self_service/self_service_page.dart';
import 'package:pulsehr/src/features/tasks/tasks_page.dart';

class RealHrApp extends StatelessWidget {
  const RealHrApp({super.key});

  @override
  Widget build(BuildContext context) {
    return MaterialApp(
      title: 'PulseHR',
      debugShowCheckedModeBanner: false,
      theme: RealHrTheme.themeData,
      home: const RealHrRoot(),
    );
  }
}

class RealHrRoot extends ConsumerStatefulWidget {
  const RealHrRoot({super.key});

  @override
  ConsumerState<RealHrRoot> createState() => _RealHrRootState();
}

class _RealHrRootState extends ConsumerState<RealHrRoot> {
  bool _showSplash = true;
  bool _hasOnboarded = false;
  int _selectedIndex = 0;
  int _refreshSeed = 0;

  final List<_ModuleConfig> _modules = const [
    _ModuleConfig('Dashboard', 'Home', Icons.dashboard_customize_rounded),
    _ModuleConfig('Attendance', 'Time', Icons.fingerprint_rounded),
    _ModuleConfig('Leave', 'Leave', Icons.event_available_rounded),
    _ModuleConfig('Payroll', 'Pay', Icons.account_balance_wallet_rounded),
    _ModuleConfig('Tasks', 'Tasks', Icons.assignment_turned_in_rounded),
    _ModuleConfig('Profile', 'Profile', Icons.badge_rounded),
  ];

  @override
  void initState() {
    super.initState();
    Future<void>.delayed(const Duration(milliseconds: 1650), () {
      if (!mounted) return;
      setState(() => _showSplash = false);
    });
    Future<void>.microtask(
      () => ref.read(sessionControllerProvider.notifier).restore(),
    );
  }

  @override
  Widget build(BuildContext context) {
    if (_showSplash) {
      return const SplashPage();
    }
    if (!_hasOnboarded) {
      return OnboardingPage(onDone: () => setState(() => _hasOnboarded = true));
    }

    final session = ref.watch(sessionControllerProvider);

    if (session == null) {
      return LoginPage(onSignIn: _signIn);
    }

    final snapshotAsync = ref.watch(dashboardSnapshotProvider);
    final tasksAsync = ref.watch(assignedTasksProvider);
    final announcementNotifications = snapshotAsync.maybeWhen(
      data: (snapshot) => _toAnnouncementNotifications(snapshot.announcements),
      orElse: () => const <_AppNotification>[],
    );
    final taskNotifications = tasksAsync.maybeWhen(
      data: _toTaskNotifications,
      orElse: () => const <_AppNotification>[],
    );
    final notifications = [...taskNotifications, ...announcementNotifications];
    final tasksBadgeCount = tasksAsync.maybeWhen(
      data: (tasks) => tasks
          .where(
            (task) => task.status != 'Completed' && task.status != 'Cancelled',
          )
          .length,
      orElse: () => 0,
    );

    final title = _modules[_selectedIndex].name;

    return Scaffold(
      appBar: AppBar(
        title: Padding(
          padding: const EdgeInsets.only(top: 4, bottom: 2),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Text(title, style: const TextStyle(fontWeight: FontWeight.w800)),
              Text(
                '${session.fullName} - ${session.role.label}',
                style: Theme.of(context).textTheme.labelMedium,
              ),
            ],
          ),
        ),
        actions: [
          IconButton(
            tooltip: 'Refresh',
            onPressed: _refreshAppData,
            icon: const Icon(Icons.refresh_rounded, size: 22),
          ),
          IconButton(
            tooltip: 'Notifications',
            onPressed: () => _openNotifications(notifications),
            icon: Badge(
              label: Text('${notifications.length}'),
              child: const Icon(Icons.notifications_active_outlined, size: 22),
            ),
          ),
          IconButton(
            tooltip: 'Logout',
            onPressed: _signOut,
            icon: const Icon(Icons.logout_rounded, size: 22),
          ),
        ],
      ),
      body: Container(
        decoration: const BoxDecoration(
          gradient: LinearGradient(
            begin: Alignment.topCenter,
            end: Alignment.bottomCenter,
            colors: [Color(0xFFE8F2FA), Color(0xFFF8FBFE)],
          ),
        ),
        child: IndexedStack(
          index: _selectedIndex,
          children: [
            KeyedSubtree(
              key: ValueKey('dashboard-$_refreshSeed'),
              child: const DashboardPage(),
            ),
            KeyedSubtree(
              key: ValueKey('attendance-$_refreshSeed'),
              child: const AttendancePage(),
            ),
            KeyedSubtree(
              key: ValueKey('leave-$_refreshSeed'),
              child: const LeavePage(),
            ),
            KeyedSubtree(
              key: ValueKey('payroll-$_refreshSeed'),
              child: const PayrollPage(),
            ),
            KeyedSubtree(
              key: ValueKey('tasks-$_refreshSeed'),
              child: const TasksPage(),
            ),
            KeyedSubtree(
              key: ValueKey('self-service-$_refreshSeed'),
              child: const SelfServicePage(),
            ),
          ],
        ),
      ),
      bottomNavigationBar: Container(
        decoration: BoxDecoration(
          gradient: const LinearGradient(
            begin: Alignment.topCenter,
            end: Alignment.bottomCenter,
            colors: [Color(0xFFF4FAFF), Color(0xFFE7F4FB)],
          ),
          boxShadow: [
            BoxShadow(
              color: const Color(0xFF0B5B77).withValues(alpha: 0.08),
              blurRadius: 18,
              offset: const Offset(0, -4),
            ),
          ],
        ),
        child: NavigationBarTheme(
          data: NavigationBarThemeData(
            backgroundColor: Colors.transparent,
            indicatorColor: const Color(0xFFD7EEF8),
            labelTextStyle: WidgetStateProperty.resolveWith((states) {
              final selected = states.contains(WidgetState.selected);
              return TextStyle(
                fontSize: 12,
                fontWeight: selected ? FontWeight.w700 : FontWeight.w500,
                color: selected
                    ? const Color(0xFF0A5A74)
                    : const Color(0xFF52626E),
              );
            }),
            iconTheme: WidgetStateProperty.resolveWith((states) {
              final selected = states.contains(WidgetState.selected);
              return IconThemeData(
                color: selected
                    ? const Color(0xFF0A5A74)
                    : const Color(0xFF52626E),
                size: 24,
              );
            }),
          ),
          child: NavigationBar(
            selectedIndex: _selectedIndex,
            onDestinationSelected: (index) =>
                setState(() => _selectedIndex = index),
            destinations: _modules
                .map(
                  (module) => NavigationDestination(
                    icon: module.name == 'Tasks' && tasksBadgeCount > 0
                        ? Badge(
                            label: Text('$tasksBadgeCount'),
                            child: Icon(module.icon),
                          )
                        : Icon(module.icon),
                    label: module.navLabel,
                  ),
                )
                .toList(),
          ),
        ),
      ),
    );
  }

  Future<String?> _signIn(String email, String password) async {
    final error = await ref
        .read(sessionControllerProvider.notifier)
        .signIn(email, password);
    if (error != null || !mounted) {
      return error;
    }
    setState(() => _selectedIndex = 0);
    return null;
  }

  Future<void> _signOut() async {
    await ref.read(sessionControllerProvider.notifier).signOut();
    if (!mounted) return;
    setState(() => _selectedIndex = 0);
  }

  void _refreshAppData() {
    ref.invalidate(dashboardSnapshotProvider);
    ref.invalidate(leaveRequestsProvider);
    ref.invalidate(leaveBalanceProvider);
    ref.invalidate(payrollPayslipsProvider);
    ref.invalidate(performanceKpisProvider);
    ref.invalidate(assignedTasksProvider);
    ref.invalidate(selfProfileProvider);
    ref.invalidate(selfRequiredDocumentsProvider);
    ref.invalidate(selfDocumentsProvider);
    ref.invalidate(selfDirectoryProvider);
    ref.invalidate(attendanceRecordsProvider);
    setState(() => _refreshSeed++);
    ScaffoldMessenger.of(
      context,
    ).showSnackBar(const SnackBar(content: Text('Refreshing app data...')));
  }

  void _openNotifications(List<_AppNotification> notifications) {
    showModalBottomSheet<void>(
      context: context,
      showDragHandle: true,
      isScrollControlled: true,
      builder: (context) {
        return SafeArea(
          child: Padding(
            padding: const EdgeInsets.fromLTRB(16, 8, 16, 12),
            child: Column(
              mainAxisSize: MainAxisSize.min,
              crossAxisAlignment: CrossAxisAlignment.stretch,
              children: [
                Text(
                  'Notifications',
                  style: Theme.of(
                    context,
                  ).textTheme.titleLarge?.copyWith(fontWeight: FontWeight.w800),
                ),
                const SizedBox(height: 12),
                if (notifications.isEmpty)
                  const Padding(
                    padding: EdgeInsets.symmetric(vertical: 20),
                    child: Text(
                      'No notifications yet. New admin announcements will appear here.',
                    ),
                  )
                else
                  Flexible(
                    child: ListView.separated(
                      shrinkWrap: true,
                      itemCount: notifications.length,
                      separatorBuilder: (_, index) => const SizedBox(height: 8),
                      itemBuilder: (context, index) {
                        final item = notifications[index];
                        return ListTile(
                          tileColor: const Color(0xFFF4F9FD),
                          shape: RoundedRectangleBorder(
                            borderRadius: BorderRadius.circular(14),
                          ),
                          leading: CircleAvatar(
                            backgroundColor: const Color(0xFFE5F2FA),
                            child: Icon(
                              item.icon,
                              color: const Color(0xFF0A5A74),
                            ),
                          ),
                          title: Text(
                            item.title,
                            style: const TextStyle(fontWeight: FontWeight.w700),
                          ),
                          subtitle: Text(item.message),
                          trailing: Text(
                            item.timeAgo,
                            style: const TextStyle(
                              color: Color(0xFF6C7E8C),
                              fontSize: 12,
                            ),
                          ),
                        );
                      },
                    ),
                  ),
              ],
            ),
          ),
        );
      },
    );
  }

  List<_AppNotification> _toAnnouncementNotifications(
    List<AppAnnouncement> announcements,
  ) {
    return announcements
        .map(
          (item) => _AppNotification(
            title: item.title,
            message: item.message.trim().isEmpty
                ? 'New announcement posted by admin.'
                : item.message,
            timeAgo: _relativeTime(item.createdAt),
            icon: Icons.campaign_rounded,
          ),
        )
        .toList();
  }

  List<_AppNotification> _toTaskNotifications(List<AssignedTask> tasks) {
    final activeTasks = tasks
        .where(
          (task) => task.status != 'Completed' && task.status != 'Cancelled',
        )
        .toList()
      ..sort((a, b) {
        final aDate = a.createdAt ?? a.dueAt ?? DateTime.fromMillisecondsSinceEpoch(0);
        final bDate = b.createdAt ?? b.dueAt ?? DateTime.fromMillisecondsSinceEpoch(0);
        return bDate.compareTo(aDate);
      });

    return activeTasks
        .map(
          (task) => _AppNotification(
            title: task.title,
            message: _taskNotificationMessage(task),
            timeAgo: _relativeTime(task.createdAt ?? task.dueAt),
            icon: Icons.assignment_rounded,
          ),
        )
        .toList();
  }

  String _taskNotificationMessage(AssignedTask task) {
    final reviewer = task.reviewerName ?? task.creatorName;
    final dueText = task.dueAt == null
        ? 'No deadline set'
        : _relativeDueText(task.dueAt!);
    return '${task.status} • ${task.departmentName} • Reviewer: $reviewer • $dueText';
  }

  String _relativeDueText(DateTime dueAt) {
    final diff = dueAt.difference(DateTime.now());
    if (diff.inDays >= 1) return 'Due in ${diff.inDays} day${diff.inDays == 1 ? '' : 's'}';
    if (diff.inHours >= 1) return 'Due in ${diff.inHours} hour${diff.inHours == 1 ? '' : 's'}';
    if (diff.inMinutes >= 0) {
      return 'Due in ${diff.inMinutes} minute${diff.inMinutes == 1 ? '' : 's'}';
    }
    final overdue = DateTime.now().difference(dueAt);
    if (overdue.inDays >= 1) {
      return '${overdue.inDays} day${overdue.inDays == 1 ? '' : 's'} overdue';
    }
    if (overdue.inHours >= 1) {
      return '${overdue.inHours} hour${overdue.inHours == 1 ? '' : 's'} overdue';
    }
    return '${overdue.inMinutes} minute${overdue.inMinutes == 1 ? '' : 's'} overdue';
  }

  String _relativeTime(DateTime? timestamp) {
    if (timestamp == null) return 'Now';
    final diff = DateTime.now().difference(timestamp);
    if (diff.inSeconds < 60) return 'Just now';
    if (diff.inMinutes < 60) return '${diff.inMinutes}m ago';
    if (diff.inHours < 24) return '${diff.inHours}h ago';
    if (diff.inDays < 7) return '${diff.inDays}d ago';
    return '${timestamp.year}-${timestamp.month.toString().padLeft(2, '0')}-${timestamp.day.toString().padLeft(2, '0')}';
  }
}

class _ModuleConfig {
  final String name;
  final String navLabel;
  final IconData icon;

  const _ModuleConfig(this.name, this.navLabel, this.icon);
}

class _AppNotification {
  final String title;
  final String message;
  final String timeAgo;
  final IconData icon;

  const _AppNotification({
    required this.title,
    required this.message,
    required this.timeAgo,
    required this.icon,
  });
}
