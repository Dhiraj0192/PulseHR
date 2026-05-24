import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:pulsehr/src/core/providers.dart';

class PerformancePage extends ConsumerWidget {
  const PerformancePage({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final kpisAsync = ref.watch(performanceKpisProvider);

    return kpisAsync.when(
      data: (kpis) => ListView(
        padding: const EdgeInsets.only(top: 8, bottom: 16),
        children: [
          Card(
            child: Container(
              decoration: BoxDecoration(
                gradient: LinearGradient(
                  colors: [
                    const Color(0xFF24614F).withValues(alpha: 0.95),
                    const Color(0xFF3CA585).withValues(alpha: 0.95),
                  ],
                ),
                borderRadius: BorderRadius.circular(20),
              ),
              padding: const EdgeInsets.all(18),
              child: const Row(
                children: [
                  CircleAvatar(
                    radius: 24,
                    backgroundColor: Colors.white24,
                    child: Icon(
                      Icons.track_changes_rounded,
                      color: Colors.white,
                    ),
                  ),
                  SizedBox(width: 12),
                  Expanded(
                    child: Text(
                      'Monitor KPIs and 360 feedback progress continuously.',
                      style: TextStyle(
                        color: Colors.white,
                        fontWeight: FontWeight.w600,
                      ),
                    ),
                  ),
                ],
              ),
            ),
          ),
          const Card(
            child: ListTile(
              leading: Icon(Icons.groups_2_outlined),
              title: Text('360 Feedback Cycle: Q1 2026'),
              subtitle: Text('Open until Mar 28, 2026 for assigned reviewers'),
            ),
          ),
          if (kpis.isEmpty)
            const Card(
              child: ListTile(
                title: Text('No KPI records yet'),
                subtitle: Text('Assigned KPIs and cycle progress appear here.'),
              ),
            ),
          ...kpis.map(
            (kpi) => Card(
              child: Padding(
                padding: const EdgeInsets.all(16),
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(
                      kpi.title,
                      style: Theme.of(context).textTheme.titleMedium?.copyWith(
                        fontWeight: FontWeight.w700,
                      ),
                    ),
                    const SizedBox(height: 10),
                    ClipRRect(
                      borderRadius: BorderRadius.circular(12),
                      child: LinearProgressIndicator(
                        value: kpi.progress / 100,
                        minHeight: 9,
                        backgroundColor: const Color(0xFFE7EFF4),
                      ),
                    ),
                    const SizedBox(height: 8),
                    Text('${kpi.progress}% complete'),
                  ],
                ),
              ),
            ),
          ),
        ],
      ),
      loading: () => const Center(child: CircularProgressIndicator()),
      error: (error, stackTrace) => Center(
        child: Padding(
          padding: const EdgeInsets.all(24),
          child: Column(
            mainAxisSize: MainAxisSize.min,
            children: [
              const Icon(Icons.error_outline_rounded, size: 32),
              const SizedBox(height: 12),
              Text('Unable to load performance data: $error'),
              const SizedBox(height: 12),
              FilledButton(
                onPressed: () => ref.invalidate(performanceKpisProvider),
                child: const Text('Retry'),
              ),
            ],
          ),
        ),
      ),
    );
  }
}
