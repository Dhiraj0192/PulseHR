import 'dart:convert';
import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:pulsehr/src/core/providers.dart';
import 'package:pulsehr/src/core/design/app_colors.dart';
import 'package:pulsehr/src/core/design/app_radius.dart';
import 'package:pulsehr/src/core/design/app_spacing.dart';
import 'package:pulsehr/src/core/widgets/app_button.dart';
import 'package:pulsehr/src/core/widgets/app_card.dart';
import 'package:pulsehr/src/core/widgets/app_badge.dart';
import 'package:pulsehr/src/core/widgets/app_text_field.dart';

class EmployeeDirectoryPage extends ConsumerStatefulWidget {
  const EmployeeDirectoryPage({super.key, this.embedded = false, this.onBack});

  final bool embedded;
  final VoidCallback? onBack;

  @override
  ConsumerState<EmployeeDirectoryPage> createState() => _EmployeeDirectoryPageState();
}

class _EmployeeDirectoryPageState extends ConsumerState<EmployeeDirectoryPage> {
  String _query = '';

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    final isDark = theme.brightness == Brightness.dark;
    final directoryAsync = ref.watch(selfDirectoryProvider);

    final content = directoryAsync.when(
      data: (items) {
        final filtered = items.where((staff) {
          if (_query.trim().isEmpty) return true;
          final q = _query.toLowerCase();
          return staff.name.toLowerCase().contains(q) ||
              staff.email.toLowerCase().contains(q) ||
              staff.department.toLowerCase().contains(q) ||
              (staff.managerName ?? '').toLowerCase().contains(q);
        }).toList();

        return Column(
          children: [
            if (widget.embedded)
              Padding(
                padding: const EdgeInsets.fromLTRB(AppSpacing.lg, AppSpacing.md, AppSpacing.lg, 0),
                child: Row(
                  children: [
                    IconButton(
                      tooltip: 'Back to Profile',
                      onPressed: widget.onBack,
                      icon: const Icon(Icons.arrow_back_rounded),
                    ),
                    Text(
                      'Employee Directory',
                      style: theme.textTheme.titleLarge?.copyWith(fontWeight: FontWeight.w800),
                    ),
                    const Spacer(),
                    IconButton(
                      tooltip: 'Refresh',
                      onPressed: () => ref.invalidate(selfDirectoryProvider),
                      icon: const Icon(Icons.refresh_rounded),
                    ),
                  ],
                ),
              ),
            Padding(
              padding: const EdgeInsets.fromLTRB(AppSpacing.lg, AppSpacing.md, AppSpacing.lg, AppSpacing.sm),
              child: AppTextField(
                hintText: 'Search by name, email, department, manager',
                prefixIcon: Icons.search_rounded,
                onChanged: (value) {
                  setState(() => _query = value);
                },
              ),
            ),
            Expanded(
              child: filtered.isEmpty
                  ? const Center(child: Text('No staff found.'))
                  : ListView.builder(
                      padding: const EdgeInsets.fromLTRB(AppSpacing.lg, AppSpacing.xs, AppSpacing.lg, AppSpacing.md),
                      itemCount: filtered.length,
                      itemBuilder: (context, index) {
                        final staff = filtered[index];
                        return Padding(
                          padding: const EdgeInsets.only(bottom: AppSpacing.sm),
                          child: AppCard(
                            child: Column(
                              crossAxisAlignment: CrossAxisAlignment.start,
                              children: [
                                Row(
                                  crossAxisAlignment: CrossAxisAlignment.start,
                                  children: [
                                    _AvatarPreview(
                                      imageData: staff.avatarImage,
                                      radius: 24,
                                    ),
                                    AppSpacing.gapW12,
                                    Expanded(
                                      child: Column(
                                        crossAxisAlignment: CrossAxisAlignment.start,
                                        children: [
                                          Text(
                                            staff.name,
                                            style: theme.textTheme.titleSmall?.copyWith(fontWeight: FontWeight.w800),
                                          ),
                                          AppSpacing.gapH2,
                                          Text(
                                            staff.email,
                                            style: theme.textTheme.bodySmall?.copyWith(
                                              color: isDark ? AppColors.onSurfaceVariantDark : AppColors.onSurfaceVariantLight,
                                            ),
                                          ),
                                          AppSpacing.gapH6,
                                          AppBadge.info(label: staff.department),
                                        ],
                                      ),
                                    ),
                                  ],
                                ),
                                AppSpacing.gapH12,
                                Divider(color: isDark ? AppColors.borderDark : AppColors.borderLight, height: 1),
                                AppSpacing.gapH12,
                                _detailRow(
                                  context,
                                  icon: Icons.call_rounded,
                                  label: 'Phone',
                                  value: staff.phone,
                                ),
                                AppSpacing.gapH8,
                                _detailRow(
                                  context,
                                  icon: Icons.location_on_outlined,
                                  label: 'Location',
                                  value: staff.location,
                                ),
                                AppSpacing.gapH8,
                                _detailRow(
                                  context,
                                  icon: Icons.manage_accounts_rounded,
                                  label: 'Manager',
                                  value: staff.managerName ?? 'No manager assigned',
                                ),
                              ],
                            ),
                          ),
                        );
                      },
                    ),
            ),
          ],
        );
      },
      loading: () => const Center(child: CircularProgressIndicator()),
      error: (error, stackTrace) => Center(
        child: Padding(
          padding: const EdgeInsets.all(AppSpacing.xxl),
          child: Column(
            mainAxisSize: MainAxisSize.min,
            children: [
              const Icon(Icons.error_outline_rounded, size: 32, color: AppColors.error),
              AppSpacing.gapH12,
              Text('Unable to load directory: $error'),
              AppSpacing.gapH24,
              AppButton.primary(
                label: 'Retry',
                onPressed: () => ref.invalidate(selfDirectoryProvider),
              ),
            ],
          ),
        ),
      ),
    );

    if (widget.embedded) {
      return content;
    }

    return Scaffold(
      appBar: AppBar(
        title: const Text('Employee Directory'),
        actions: [
          IconButton(
            onPressed: () => ref.invalidate(selfDirectoryProvider),
            icon: const Icon(Icons.refresh_rounded),
            tooltip: 'Refresh',
          ),
        ],
      ),
      body: content,
    );
  }

  Widget _detailRow(
    BuildContext context, {
    required IconData icon,
    required String label,
    required String value,
  }) {
    final theme = Theme.of(context);
    final isDark = theme.brightness == Brightness.dark;

    return Row(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Icon(icon, size: 16, color: isDark ? AppColors.primaryDark : AppColors.primaryLight),
        AppSpacing.gapW10,
        Expanded(
          child: RichText(
            text: TextSpan(
              style: theme.textTheme.bodyMedium?.copyWith(
                color: isDark ? AppColors.onSurfaceDark : AppColors.onSurfaceLight,
              ),
              children: [
                TextSpan(
                  text: '$label: ',
                  style: const TextStyle(fontWeight: FontWeight.w800),
                ),
                TextSpan(text: value),
              ],
            ),
          ),
        ),
      ],
    );
  }
}

class _AvatarPreview extends StatelessWidget {
  const _AvatarPreview({required this.imageData, this.radius = 24});

  final String? imageData;
  final double radius;

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    final isDark = theme.brightness == Brightness.dark;

    if (imageData != null && imageData!.startsWith('data:image')) {
      try {
        final parts = imageData!.split(',');
        if (parts.length >= 2) {
          final bytes = base64Decode(parts.last);
          return CircleAvatar(
            radius: radius,
            backgroundImage: MemoryImage(bytes),
          );
        }
      } catch (_) {}
    }
    return CircleAvatar(
      radius: radius,
      backgroundColor: isDark ? AppColors.surfaceVariantDark : AppColors.surfaceVariantLight,
      child: Icon(Icons.person_rounded, color: isDark ? AppColors.primaryDark : AppColors.primaryLight),
    );
  }
}
