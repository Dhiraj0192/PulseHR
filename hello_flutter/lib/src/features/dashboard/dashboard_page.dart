import 'dart:convert';

import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:pulsehr/src/core/models.dart';
import 'package:pulsehr/src/core/providers.dart';

class DashboardPage extends ConsumerWidget {
  const DashboardPage({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final snapshotAsync = ref.watch(dashboardSnapshotProvider);
    final profileAsync = ref.watch(selfProfileProvider);

    if (snapshotAsync.isLoading || profileAsync.isLoading) {
      return const Center(child: CircularProgressIndicator());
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

    return ListView(
      padding: const EdgeInsets.only(top: 8, bottom: 16),
      children: [
        _DashboardProfileCard(profile: profile),
        const _SectionTitle(title: "Today's Focus"),
        Card(
          child: ListTile(
            leading: const CircleAvatar(
              backgroundColor: Color(0xFFE7F2F8),
              child: Icon(Icons.timeline_rounded),
            ),
            title: const Text('Attendance Snapshot'),
            subtitle: Text(snapshot.attendanceSummary),
          ),
        ),
        if (focusMetrics.isNotEmpty)
          Padding(
            padding: const EdgeInsets.symmetric(horizontal: 12),
            child: GridView.builder(
              shrinkWrap: true,
              physics: const NeverScrollableScrollPhysics(),
              itemCount: focusMetrics.length.clamp(0, 4),
              gridDelegate: const SliverGridDelegateWithFixedCrossAxisCount(
                crossAxisCount: 2,
                crossAxisSpacing: 10,
                mainAxisSpacing: 10,
                childAspectRatio: 1.7,
              ),
              itemBuilder: (context, index) {
                final metric = focusMetrics[index];
                return _FocusMetricCard(metric: metric);
              },
            ),
          )
        else
          const Card(
            child: ListTile(
              title: Text('No focus metrics available'),
              subtitle: Text('Useful summaries will appear once synced.'),
            ),
          ),
        const _SectionTitle(title: 'Announcements'),
        if (hasAnnouncement)
          Card(
            child: Padding(
              padding: const EdgeInsets.all(14),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Row(
                    children: [
                      const Icon(Icons.campaign_outlined),
                      const SizedBox(width: 8),
                      Expanded(
                        child: Text(
                          latestAnnouncement!.title,
                          style: const TextStyle(fontWeight: FontWeight.w800),
                        ),
                      ),
                      Text(
                        _relativeTimeLabel(latestAnnouncement.createdAt),
                        style: const TextStyle(
                          color: Color(0xFF607582),
                          fontSize: 12,
                        ),
                      ),
                    ],
                  ),
                  if (latestAnnouncement.message.trim().isNotEmpty) ...[
                    const SizedBox(height: 8),
                    Text(
                      latestAnnouncement.message,
                      style: const TextStyle(height: 1.3),
                    ),
                  ],
                ],
              ),
            ),
          )
        else
          const Card(
            child: ListTile(
              leading: Icon(Icons.notifications_none_rounded),
              title: Text('No announcements'),
              subtitle: Text('Updates from admin/HR will appear here.'),
            ),
          ),
        const _SectionTitle(title: 'Daily Motivation'),
        Card(
          child: ListTile(
            leading: const CircleAvatar(
              backgroundColor: Color(0xFFE8F7EC),
              child: Icon(Icons.bolt_rounded, color: Color(0xFF188848)),
            ),
            title: const Text('Keep your momentum strong'),
            subtitle: Text(motivationMessage),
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
    return Card(
      elevation: 0,
      child: Container(
        decoration: BoxDecoration(
          gradient: const LinearGradient(
            begin: Alignment.topLeft,
            end: Alignment.bottomRight,
            colors: [Color(0xFF0E5F7C), Color(0xFF1CA6BF)],
          ),
          borderRadius: BorderRadius.circular(20),
        ),
        padding: const EdgeInsets.all(16),
        child: Row(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Expanded(
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text(
                    profile.name,
                    style: Theme.of(context).textTheme.titleLarge?.copyWith(
                      color: Colors.white,
                      fontWeight: FontWeight.w800,
                    ),
                  ),
                  const SizedBox(height: 6),
                  Text(
                    profile.designation,
                    style: const TextStyle(
                      color: Colors.white,
                      fontWeight: FontWeight.w600,
                    ),
                  ),
                  const SizedBox(height: 10),
                  Text(
                    'Phone: ${profile.phone}',
                    style: const TextStyle(color: Colors.white),
                  ),
                  const SizedBox(height: 4),
                  Text(
                    'Email: ${profile.email}',
                    style: const TextStyle(color: Colors.white),
                  ),
                ],
              ),
            ),
            const SizedBox(width: 14),
            _AvatarPreview(imageData: profile.avatarImage),
          ],
        ),
      ),
    );
  }
}

class _AvatarPreview extends StatelessWidget {
  const _AvatarPreview({required this.imageData});

  final String? imageData;

  @override
  Widget build(BuildContext context) {
    if (imageData != null && imageData!.startsWith('data:image')) {
      try {
        final parts = imageData!.split(',');
        if (parts.length >= 2) {
          final bytes = base64Decode(parts.last);
          return CircleAvatar(radius: 44, backgroundImage: MemoryImage(bytes));
        }
      } catch (_) {}
    }
    return Container(
      decoration: BoxDecoration(
        shape: BoxShape.circle,
        border: Border.all(color: Colors.white38, width: 2),
      ),
      child: const CircleAvatar(
        radius: 44,
        backgroundColor: Colors.white24,
        child: Icon(Icons.person_rounded, color: Colors.white, size: 40),
      ),
    );
  }
}

class _FocusMetricCard extends StatelessWidget {
  const _FocusMetricCard({required this.metric});

  final DashboardMetric metric;

  @override
  Widget build(BuildContext context) {
    return Container(
      decoration: BoxDecoration(
        color: Colors.white,
        borderRadius: BorderRadius.circular(16),
        border: Border.all(color: const Color(0xFFD8EAF3)),
      ),
      padding: const EdgeInsets.all(12),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Text(
            metric.label,
            maxLines: 1,
            overflow: TextOverflow.ellipsis,
            style: const TextStyle(
              color: Color(0xFF2B4C5C),
              fontWeight: FontWeight.w700,
              fontSize: 12,
            ),
          ),
          const Spacer(),
          Text(
            metric.value,
            maxLines: 1,
            overflow: TextOverflow.ellipsis,
            style: Theme.of(
              context,
            ).textTheme.titleMedium?.copyWith(fontWeight: FontWeight.w900),
          ),
          const SizedBox(height: 2),
          Text(
            metric.change,
            maxLines: 1,
            overflow: TextOverflow.ellipsis,
            style: const TextStyle(
              color: Color(0xFF618295),
              fontWeight: FontWeight.w600,
              fontSize: 12,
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
        padding: const EdgeInsets.all(24),
        child: Column(
          mainAxisSize: MainAxisSize.min,
          children: [
            const Icon(Icons.error_outline_rounded, size: 32),
            const SizedBox(height: 12),
            Text(message),
            const SizedBox(height: 12),
            FilledButton(onPressed: onRetry, child: const Text('Retry')),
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
    return Padding(
      padding: const EdgeInsets.fromLTRB(16, 12, 16, 6),
      child: Text(
        title,
        style: Theme.of(
          context,
        ).textTheme.titleLarge?.copyWith(fontWeight: FontWeight.w700),
      ),
    );
  }
}
