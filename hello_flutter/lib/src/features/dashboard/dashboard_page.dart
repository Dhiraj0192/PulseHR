import 'dart:convert';
import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:pulsehr/src/core/models.dart';
import 'package:pulsehr/src/core/providers.dart';
import 'package:pulsehr/src/core/design/app_colors.dart';
import 'package:pulsehr/src/core/design/app_radius.dart';
import 'package:pulsehr/src/core/design/app_spacing.dart';
import 'package:pulsehr/src/core/widgets/app_avatar.dart';
import 'package:pulsehr/src/core/widgets/app_card.dart';
import 'package:pulsehr/src/core/widgets/app_skeleton.dart';
import 'package:pulsehr/src/core/widgets/app_button.dart';

class DashboardPage extends ConsumerWidget {
  const DashboardPage({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final snapshotAsync = ref.watch(dashboardSnapshotProvider);
    final profileAsync = ref.watch(selfProfileProvider);

    if (snapshotAsync.isLoading || profileAsync.isLoading) {
      return ListView(
        padding: const EdgeInsets.symmetric(vertical: AppSpacing.md),
        children: [
          AppSkeleton.card(height: 140),
          AppSpacing.gapH12,
          AppSkeleton.card(height: 80),
          AppSpacing.gapH12,
          AppSkeleton.card(height: 120),
        ],
      );
    }

    if (snapshotAsync.hasError) {
      return _ErrorBox(
        message: 'Unable to load dashboard: ${snapshotAsync.error}',
        onRetry: () => ref.invalidate(dashboardSnapshotProvider),
      );
    }

    if (profileAsync.hasError) {
      return _ErrorBox(
        message: 'Unable to load profile: ${profileAsync.error}',
        onRetry: () => ref.invalidate(selfProfileProvider),
      );
    }

    final snapshot = snapshotAsync.value!;
    final profile = profileAsync.value!;
    final focusMetrics = snapshot.metrics
        .where((metric) => !metric.label.toLowerCase().contains('leave record'))
        .toList();
    final motivationQuotes = const [
      'Small progress every day leads to big results.',
      'Consistency beats intensity. Show up and keep moving.',
      'Great teams grow by helping each other win.',
      'Your effort today builds your success tomorrow.',
      'Excellence is a habit, not a one-time action.',
    ];
    final motivationMessage =
        motivationQuotes[DateTime.now().day % motivationQuotes.length];
    final announcements = snapshot.announcements;
    final hasAnnouncement = announcements.isNotEmpty;
    final latestAnnouncement = hasAnnouncement ? announcements.first : null;

    final theme = Theme.of(context);
    final isDark = theme.brightness == Brightness.dark;
    final width = MediaQuery.of(context).size.width;
    final isTabletOrDesktop = width >= 600;

    return ListView(
      padding: const EdgeInsets.symmetric(vertical: AppSpacing.md),
      children: [
        _DashboardProfileCard(profile: profile),
        const _SectionTitle(title: "Today's Focus"),
        AppCard(
          child: Row(
            children: [
              Container(
                padding: const EdgeInsets.all(AppSpacing.sm),
                decoration: BoxDecoration(
                  color: isDark ? AppColors.primaryContainerDark : AppColors.primaryContainerLight,
                  borderRadius: AppRadius.borderMD,
                ),
                child: Icon(
                  Icons.timeline_rounded,
                  color: isDark ? AppColors.primaryDark : AppColors.primaryLight,
                  size: 22,
                ),
              ),
              AppSpacing.gapW12,
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(
                      'Attendance Snapshot',
                      style: theme.textTheme.labelMedium?.copyWith(
                        color: isDark ? AppColors.onSurfaceVariantDark : AppColors.onSurfaceVariantLight,
                      ),
                    ),
                    AppSpacing.gapH4,
                    Text(
                      snapshot.attendanceSummary,
                      style: theme.textTheme.titleMedium?.copyWith(
                        fontWeight: FontWeight.w700,
                      ),
                    ),
                  ],
                ),
              ),
            ],
          ),
        ),
        if (focusMetrics.isNotEmpty)
          Padding(
            padding: const EdgeInsets.symmetric(horizontal: AppSpacing.lg, vertical: AppSpacing.sm),
            child: GridView.builder(
              shrinkWrap: true,
              physics: const NeverScrollableScrollPhysics(),
              itemCount: focusMetrics.length.clamp(0, 4),
              gridDelegate: SliverGridDelegateWithFixedCrossAxisCount(
                crossAxisCount: isTabletOrDesktop ? 4 : 2,
                crossAxisSpacing: AppSpacing.md,
                mainAxisSpacing: AppSpacing.md,
                childAspectRatio: isTabletOrDesktop ? 2.0 : 1.6,
              ),
              itemBuilder: (context, index) {
                final metric = focusMetrics[index];
                return _FocusMetricCard(metric: metric);
              },
            ),
          )
        else
          const AppCard(
            child: ListTile(
              title: Text('No focus metrics available'),
              subtitle: Text('Useful summaries will appear once synced.'),
            ),
          ),
        const _SectionTitle(title: 'Announcements'),
        if (hasAnnouncement)
          AppCard(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Row(
                  children: [
                    Icon(
                      Icons.campaign_outlined,
                      color: isDark ? AppColors.primaryDark : AppColors.primaryLight,
                    ),
                    AppSpacing.gapW8,
                    Expanded(
                      child: Text(
                        latestAnnouncement!.title,
                        style: theme.textTheme.titleMedium?.copyWith(
                          fontWeight: FontWeight.w800,
                        ),
                      ),
                    ),
                    Text(
                      _relativeTimeLabel(latestAnnouncement.createdAt),
                      style: theme.textTheme.bodySmall?.copyWith(
                        color: isDark ? AppColors.onSurfaceVariantDark : AppColors.onSurfaceVariantLight,
                      ),
                    ),
                  ],
                ),
                if (latestAnnouncement.message.trim().isNotEmpty) ...[
                  AppSpacing.gapH12,
                  Text(
                    latestAnnouncement.message,
                    style: theme.textTheme.bodyMedium?.copyWith(height: 1.4),
                  ),
                ],
              ],
            ),
          )
        else
          const AppCard(
            child: ListTile(
              leading: Icon(Icons.notifications_none_rounded),
              title: Text('No announcements'),
              subtitle: Text('Updates from admin/HR will appear here.'),
            ),
          ),
        const _SectionTitle(title: 'Daily Motivation'),
        AppCard(
          child: Row(
            children: [
              Container(
                padding: const EdgeInsets.all(AppSpacing.sm),
                decoration: const BoxDecoration(
                  color: Color(0xFFE8F7EC),
                  shape: BoxShape.circle,
                ),
                child: const Icon(Icons.bolt_rounded, color: Color(0xFF188848), size: 24),
              ),
              AppSpacing.gapW16,
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(
                      'Keep your momentum strong',
                      style: theme.textTheme.titleSmall?.copyWith(
                        fontWeight: FontWeight.w700,
                      ),
                    ),
                    AppSpacing.gapH4,
                    Text(
                      motivationMessage,
                      style: theme.textTheme.bodyMedium?.copyWith(
                        color: isDark ? AppColors.onSurfaceVariantDark : AppColors.onSurfaceVariantLight,
                      ),
                    ),
                  ],
                ),
              ),
            ],
          ),
        ),
      ],
    );
  }
}

String _relativeTimeLabel(DateTime? timestamp) {
  if (timestamp == null) return 'Now';
  final now = DateTime.now();
  final diff = now.difference(timestamp);
  if (diff.inSeconds < 60) return 'Just now';
  if (diff.inMinutes < 60) return '${diff.inMinutes}m ago';
  if (diff.inHours < 24) return '${diff.inHours}h ago';
  if (diff.inDays < 7) return '${diff.inDays}d ago';
  return '${timestamp.year}-${timestamp.month.toString().padLeft(2, '0')}-${timestamp.day.toString().padLeft(2, '0')}';
}

class _DashboardProfileCard extends StatelessWidget {
  const _DashboardProfileCard({required this.profile});

  final EmployeeProfile profile;

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    final isDark = theme.brightness == Brightness.dark;

    return Padding(
      padding: const EdgeInsets.symmetric(horizontal: AppSpacing.lg, vertical: AppSpacing.sm),
      child: Container(
        decoration: BoxDecoration(
          gradient: LinearGradient(
            begin: Alignment.topLeft,
            end: Alignment.bottomRight,
            colors: isDark
                ? [AppColors.surfaceDark, const Color(0xFF334155)]
                : [AppColors.primaryLight, const Color(0xFF1CA6BF)],
          ),
          borderRadius: AppRadius.borderLG,
          boxShadow: isDark
              ? null
              : [
                  BoxShadow(
                    color: AppColors.primaryLight.withValues(alpha: 0.15),
                    blurRadius: 16,
                    offset: const Offset(0, 8),
                  ),
                ],
        ),
        padding: const EdgeInsets.all(AppSpacing.xl),
        child: Row(
          crossAxisAlignment: CrossAxisAlignment.center,
          children: [
            Expanded(
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text(
                    profile.name,
                    style: theme.textTheme.titleLarge?.copyWith(
                      color: Colors.white,
                      fontWeight: FontWeight.w900,
                    ),
                  ),
                  AppSpacing.gapH4,
                  Text(
                    profile.designation,
                    style: theme.textTheme.titleSmall?.copyWith(
                      color: Colors.white.withValues(alpha: 0.9),
                      fontWeight: FontWeight.w600,
                    ),
                  ),
                  AppSpacing.gapH12,
                  Row(
                    children: [
                      const Icon(Icons.mail_outline_rounded, color: Colors.white70, size: 14),
                      AppSpacing.gapW8,
                      Expanded(
                        child: Text(
                          profile.email,
                          style: theme.textTheme.bodySmall?.copyWith(color: Colors.white70),
                          maxLines: 1,
                          overflow: TextOverflow.ellipsis,
                        ),
                      ),
                    ],
                  ),
                  AppSpacing.gapH4,
                  Row(
                    children: [
                      const Icon(Icons.phone_outlined, color: Colors.white70, size: 14),
                      AppSpacing.gapW8,
                      Text(
                        profile.phone,
                        style: theme.textTheme.bodySmall?.copyWith(color: Colors.white70),
                      ),
                    ],
                  ),
                ],
              ),
            ),
            AppSpacing.gapW16,
            AppAvatar(
              fullName: profile.name,
              imageData: profile.avatarImage,
              size: AppAvatarSize.xl,
            ),
          ],
        ),
      ),
    );
  }
}

class _FocusMetricCard extends StatelessWidget {
  const _FocusMetricCard({required this.metric});

  final DashboardMetric metric;

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    final isDark = theme.brightness == Brightness.dark;

    return Container(
      decoration: BoxDecoration(
        color: isDark ? AppColors.surfaceDark : AppColors.surfaceLight,
        borderRadius: AppRadius.borderLG,
        border: Border.all(
          color: isDark ? AppColors.borderDark : AppColors.borderLight,
        ),
      ),
      padding: const EdgeInsets.all(AppSpacing.md),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Text(
            metric.label,
            maxLines: 1,
            overflow: TextOverflow.ellipsis,
            style: theme.textTheme.labelMedium?.copyWith(
              color: isDark ? AppColors.onSurfaceVariantDark : AppColors.onSurfaceVariantLight,
              fontWeight: FontWeight.w700,
            ),
          ),
          const Spacer(),
          Text(
            metric.value,
            maxLines: 1,
            overflow: TextOverflow.ellipsis,
            style: theme.textTheme.titleMedium?.copyWith(
              fontWeight: FontWeight.w900,
            ),
          ),
          AppSpacing.gapH4,
          Text(
            metric.change,
            maxLines: 1,
            overflow: TextOverflow.ellipsis,
            style: theme.textTheme.bodySmall?.copyWith(
              color: metric.change.contains('+') || metric.change.contains('On Time')
                  ? AppColors.success
                  : AppColors.onSurfaceVariantLight,
              fontWeight: FontWeight.w600,
            ),
          ),
        ],
      ),
    );
  }
}

class _ErrorBox extends StatelessWidget {
  const _ErrorBox({required this.message, required this.onRetry});

  final String message;
  final VoidCallback onRetry;

  @override
  Widget build(BuildContext context) {
    return Center(
      child: Padding(
        padding: const EdgeInsets.all(AppSpacing.xxl),
        child: Column(
          mainAxisSize: MainAxisSize.min,
          children: [
            const Icon(Icons.error_outline_rounded, size: 40, color: AppColors.error),
            AppSpacing.gapH16,
            Text(
              message,
              textAlign: TextAlign.center,
            ),
            AppSpacing.gapH24,
            AppButton.primary(
              label: 'Retry',
              onPressed: onRetry,
            ),
          ],
        ),
      ),
    );
  }
}

class _SectionTitle extends StatelessWidget {
  const _SectionTitle({required this.title});

  final String title;

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    return Padding(
      padding: const EdgeInsets.fromLTRB(AppSpacing.lg, AppSpacing.lg, AppSpacing.lg, AppSpacing.sm),
      child: Text(
        title,
        style: theme.textTheme.titleMedium?.copyWith(
          fontWeight: FontWeight.w800,
        ),
      ),
    );
  }
}
