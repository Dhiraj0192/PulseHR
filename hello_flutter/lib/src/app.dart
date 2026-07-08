import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:pulsehr/src/core/models.dart';
import 'package:pulsehr/src/core/providers.dart';
import 'package:pulsehr/src/core/session.dart';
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
import 'package:pulsehr/src/core/design/app_colors.dart';
import 'package:pulsehr/src/core/design/app_radius.dart';
import 'package:pulsehr/src/core/design/app_spacing.dart';

final themeModeProvider = StateProvider<ThemeMode>((ref) => ThemeMode.system);

class RealHrApp extends ConsumerWidget {
  const RealHrApp({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final themeMode = ref.watch(themeModeProvider);

    return MaterialApp(
      title: 'Smart Office',
      debugShowCheckedModeBanner: false,
      theme: RealHrTheme.lightTheme,
      darkTheme: RealHrTheme.darkTheme,
      themeMode: themeMode,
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
    _ModuleConfig('Dashboard', 'Home', Icons.dashboard_outlined, Icons.dashboard_rounded),
    _ModuleConfig('Attendance', 'Time', Icons.fingerprint_outlined, Icons.fingerprint_rounded),
    _ModuleConfig('Leave', 'Leave', Icons.event_available_outlined, Icons.event_available_rounded),
    _ModuleConfig('Payroll', 'Pay', Icons.account_balance_wallet_outlined, Icons.account_balance_wallet_rounded),
    _ModuleConfig('Tasks', 'Tasks', Icons.assignment_outlined, Icons.assignment_turned_in_rounded),
    _ModuleConfig('Profile', 'Profile', Icons.badge_outlined, Icons.badge_rounded),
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
    final theme = Theme.of(context);
    final isDark = theme.brightness == Brightness.dark;

    final mediaQuery = MediaQuery.of(context);
    final width = mediaQuery.size.width;
    final isDesktop = width >= 1024;
    final isTablet = width >= 600 && width < 1024;
    final isMobile = width < 600;

    final mainContent = IndexedStack(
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
    );

    Widget appShell;

    if (isDesktop) {
      appShell = Row(
        children: [
          // Sidebar drawer navigation
          Container(
            width: 260,
            decoration: BoxDecoration(
              color: isDark ? AppColors.surfaceDark : AppColors.surfaceLight,
              border: Border(
                right: BorderSide(
                  color: isDark ? AppColors.borderDark : AppColors.borderLight,
                ),
              ),
            ),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.stretch,
              children: [
                SafeArea(
                  bottom: false,
                  child: Padding(
                    padding: const EdgeInsets.symmetric(horizontal: AppSpacing.xxl, vertical: AppSpacing.xl),
                    child: Row(
                      children: [
                        Container(
                          width: 32,
                          height: 32,
                          decoration: const BoxDecoration(
                            shape: BoxShape.circle,
                            color: AppColors.primaryLight,
                          ),
                          alignment: Alignment.center,
                          child: const Icon(Icons.bolt, color: Colors.white, size: 20),
                        ),
                        AppSpacing.gapW12,
                        Text(
                          'Smart Office',
                          style: theme.textTheme.titleMedium?.copyWith(
                            fontWeight: FontWeight.w900,
                            letterSpacing: -0.5,
                          ),
                        ),
                      ],
                    ),
                  ),
                ),
                Expanded(
                  child: ListView.builder(
                    itemCount: _modules.length,
                    padding: const EdgeInsets.symmetric(horizontal: AppSpacing.md),
                    itemBuilder: (context, index) {
                      final module = _modules[index];
                      final isSelected = _selectedIndex == index;
                      return Padding(
                        padding: const EdgeInsets.only(bottom: AppSpacing.xs),
                        child: InkWell(
                          onTap: () => setState(() => _selectedIndex = index),
                          borderRadius: AppRadius.borderMD,
                          child: Container(
                            padding: const EdgeInsets.symmetric(horizontal: AppSpacing.md, vertical: 12),
                            decoration: BoxDecoration(
                              color: isSelected
                                  ? (isDark ? AppColors.primaryContainerDark : AppColors.primaryContainerLight)
                                  : Colors.transparent,
                              borderRadius: AppRadius.borderMD,
                            ),
                            child: Row(
                              children: [
                                Icon(
                                  isSelected ? module.selectedIcon : module.icon,
                                  color: isSelected
                                      ? (isDark ? AppColors.primaryDark : AppColors.primaryLight)
                                      : (isDark ? AppColors.onSurfaceVariantDark : AppColors.onSurfaceVariantLight),
                                  size: 20,
                                ),
                                AppSpacing.gapW16,
                                Expanded(
                                  child: Text(
                                    module.name,
                                    style: theme.textTheme.bodyMedium?.copyWith(
                                      fontWeight: isSelected ? FontWeight.w700 : FontWeight.w500,
                                      color: isSelected
                                          ? (isDark ? AppColors.primaryDark : AppColors.primaryLight)
                                          : (isDark ? AppColors.onSurfaceDark : AppColors.onSurfaceLight),
                                    ),
                                  ),
                                ),
                                if (module.name == 'Tasks' && tasksBadgeCount > 0)
                                  Container(
                                    padding: const EdgeInsets.symmetric(horizontal: AppSpacing.sm, vertical: 2),
                                    decoration: BoxDecoration(
                                      color: AppColors.error,
                                      borderRadius: AppRadius.borderFull,
                                    ),
                                    child: Text(
                                      '$tasksBadgeCount',
                                      style: const TextStyle(
                                        color: Colors.white,
                                        fontSize: 10,
                                        fontWeight: FontWeight.bold,
                                      ),
                                    ),
                                  ),
                              ],
                            ),
                          ),
                        ),
                      );
                    },
                  ),
                ),
                _SidebarProfileFooter(session: session, onSignOut: _signOut),
              ],
            ),
          ),
          // Content Area
          Expanded(
            child: Scaffold(
              appBar: AppBar(
                title: Text(title, style: const TextStyle(fontWeight: FontWeight.w800)),
                actions: _buildAppBarActions(context, notifications),
              ),
              body: mainContent,
            ),
          ),
        ],
      );
    } else if (isTablet) {
      appShell = Row(
        children: [
          // Navigation Rail
          NavigationRail(
            selectedIndex: _selectedIndex,
            onDestinationSelected: (index) => setState(() => _selectedIndex = index),
            labelType: NavigationRailLabelType.none,
            backgroundColor: isDark ? AppColors.surfaceDark : AppColors.surfaceLight,
            indicatorColor: isDark ? AppColors.primaryContainerDark : AppColors.primaryContainerLight,
            leading: Column(
              children: [
                AppSpacing.gapH24,
                const Icon(Icons.bolt, color: AppColors.primaryLight, size: 28),
                AppSpacing.gapH24,
              ],
            ),
            destinations: _modules
                .map(
                  (module) => NavigationRailDestination(
                    icon: module.name == 'Tasks' && tasksBadgeCount > 0
                        ? Badge(
                            label: Text('$tasksBadgeCount'),
                            child: Icon(module.icon),
                          )
                        : Icon(module.icon),
                    selectedIcon: module.name == 'Tasks' && tasksBadgeCount > 0
                        ? Badge(
                            label: Text('$tasksBadgeCount'),
                            child: Icon(module.selectedIcon),
                          )
                        : Icon(module.selectedIcon),
                    label: Text(module.navLabel),
                  ),
                )
                .toList(),
          ),
          const VerticalDivider(width: 1, thickness: 1),
          // Content Area
          Expanded(
            child: Scaffold(
              appBar: AppBar(
                title: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(title, style: const TextStyle(fontWeight: FontWeight.w800)),
                    Text(
                      '${session.fullName} - ${session.role.label}',
                      style: theme.textTheme.labelMedium?.copyWith(
                        color: isDark ? AppColors.onSurfaceVariantDark : AppColors.onSurfaceVariantLight,
                      ),
                    ),
                  ],
                ),
                actions: _buildAppBarActions(context, notifications),
              ),
              body: mainContent,
            ),
          ),
        ],
      );
    } else {
      // Mobile Layout
      appShell = Scaffold(
        appBar: AppBar(
          title: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Text(title, style: const TextStyle(fontWeight: FontWeight.w800)),
              Text(
                '${session.fullName} - ${session.role.label}',
                style: theme.textTheme.labelMedium?.copyWith(
                  color: isDark ? AppColors.onSurfaceVariantDark : AppColors.onSurfaceVariantLight,
                ),
              ),
            ],
          ),
          actions: _buildAppBarActions(context, notifications),
        ),
        body: mainContent,
        bottomNavigationBar: NavigationBar(
          selectedIndex: _selectedIndex,
          onDestinationSelected: (index) => setState(() => _selectedIndex = index),
          destinations: _modules
              .map(
                (module) => NavigationDestination(
                  icon: module.name == 'Tasks' && tasksBadgeCount > 0
                      ? Badge(
                          label: Text('$tasksBadgeCount'),
                          child: Icon(module.icon),
                        )
                      : Icon(module.icon),
                  selectedIcon: Icon(module.selectedIcon),
                  label: module.navLabel,
                ),
              )
              .toList(),
        ),
      );
    }

    return appShell;
  }

  List<Widget> _buildAppBarActions(BuildContext context, List<_AppNotification> notifications) {
    final themeMode = ref.watch(themeModeProvider);
    final isDark = Theme.of(context).brightness == Brightness.dark;

    return [
      IconButton(
        tooltip: 'Toggle Theme',
        onPressed: () {
          ref.read(themeModeProvider.notifier).state =
              isDark ? ThemeMode.light : ThemeMode.dark;
        },
        icon: Icon(
          isDark ? Icons.light_mode_outlined : Icons.dark_mode_outlined,
          size: 20,
        ),
      ),
      IconButton(
        tooltip: 'Refresh',
        onPressed: _refreshAppData,
        icon: const Icon(Icons.refresh_rounded, size: 20),
      ),
      IconButton(
        tooltip: 'Notifications',
        onPressed: () => _openNotifications(notifications),
        icon: Badge(
          isLabelVisible: notifications.isNotEmpty,
          label: Text('${notifications.length}'),
          child: const Icon(Icons.notifications_outlined, size: 20),
        ),
      ),
      if (MediaQuery.of(context).size.width < 1024)
        IconButton(
          tooltip: 'Logout',
          onPressed: _signOut,
          icon: const Icon(Icons.logout_rounded, size: 20),
        ),
    ];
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
        final theme = Theme.of(context);
        return SafeArea(
          child: Padding(
            padding: const EdgeInsets.fromLTRB(16, 8, 16, 12),
            child: Column(
              mainAxisSize: MainAxisSize.min,
              crossAxisAlignment: CrossAxisAlignment.stretch,
              children: [
                Text(
                  'Notifications',
                  style: theme.textTheme.titleLarge?.copyWith(fontWeight: FontWeight.w800),
                ),
                const SizedBox(height: 12),
                if (notifications.isEmpty)
                  const Padding(
                    padding: EdgeInsets.symmetric(vertical: 20),
                    child: Text(
                      'No notifications yet. New admin announcements will appear here.',
                      textAlign: TextAlign.center,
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
                          tileColor: theme.brightness == Brightness.dark
                              ? AppColors.surfaceVariantDark
                              : AppColors.surfaceVariantLight,
                          shape: AppRadius.shapeMD,
                          leading: CircleAvatar(
                            backgroundColor: theme.brightness == Brightness.dark
                                ? AppColors.primaryContainerDark
                                : AppColors.primaryContainerLight,
                            child: Icon(
                              item.icon,
                              color: theme.brightness == Brightness.dark
                                  ? AppColors.primaryDark
                                  : AppColors.primaryLight,
                            ),
                          ),
                          title: Text(
                            item.title,
                            style: const TextStyle(fontWeight: FontWeight.w700),
                          ),
                          subtitle: Text(item.message),
                          trailing: Text(
                            item.timeAgo,
                            style: TextStyle(
                              color: theme.brightness == Brightness.dark
                                  ? AppColors.onSurfaceVariantDark
                                  : AppColors.onSurfaceVariantLight,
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

class _SidebarProfileFooter extends StatelessWidget {
  final AuthSession session;
  final VoidCallback onSignOut;

  const _SidebarProfileFooter({
    required this.session,
    required this.onSignOut,
  });

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    final isDark = theme.brightness == Brightness.dark;

    return Container(
      padding: const EdgeInsets.all(AppSpacing.lg),
      decoration: BoxDecoration(
        border: Border(
          top: BorderSide(
            color: isDark ? AppColors.borderDark : AppColors.borderLight,
          ),
        ),
      ),
      child: Row(
        children: [
          CircleAvatar(
            backgroundColor: AppColors.primaryLight,
            radius: 18,
            child: Text(
              session.fullName.substring(0, 1).toUpperCase(),
              style: const TextStyle(color: Colors.white, fontWeight: FontWeight.bold),
            ),
          ),
          AppSpacing.gapW12,
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              mainAxisSize: MainAxisSize.min,
              children: [
                Text(
                  session.fullName,
                  style: theme.textTheme.bodyMedium?.copyWith(fontWeight: FontWeight.w700),
                  maxLines: 1,
                  overflow: TextOverflow.ellipsis,
                ),
                Text(
                  session.role.label,
                  style: theme.textTheme.bodySmall?.copyWith(
                    color: isDark ? AppColors.onSurfaceVariantDark : AppColors.onSurfaceVariantLight,
                  ),
                  maxLines: 1,
                  overflow: TextOverflow.ellipsis,
                ),
              ],
            ),
          ),
          IconButton(
            tooltip: 'Sign Out',
            onPressed: onSignOut,
            icon: const Icon(Icons.logout_rounded, size: 18),
          ),
        ],
      ),
    );
  }
}

class _ModuleConfig {
  final String name;
  final String navLabel;
  final IconData icon;
  final IconData selectedIcon;

  const _ModuleConfig(this.name, this.navLabel, this.icon, this.selectedIcon);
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
