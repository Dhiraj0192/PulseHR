import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:pulsehr/src/core/models.dart';
import 'package:pulsehr/src/core/providers.dart';
import 'package:pulsehr/src/core/design/app_colors.dart';
import 'package:pulsehr/src/core/design/app_radius.dart';
import 'package:pulsehr/src/core/design/app_spacing.dart';
import 'package:pulsehr/src/core/widgets/app_button.dart';
import 'package:pulsehr/src/core/widgets/app_card.dart';
import 'package:pulsehr/src/core/widgets/app_badge.dart';
import 'package:pulsehr/src/core/widgets/app_text_field.dart';

class LeavePage extends ConsumerStatefulWidget {
  const LeavePage({super.key});

  @override
  ConsumerState<LeavePage> createState() => _LeavePageState();
}

class _LeavePageState extends ConsumerState<LeavePage> {
  bool _submitting = false;
  String? _expandedRequestId;

  Future<void> _openLeaveRequestForm() async {
    final rootMessenger = ScaffoldMessenger.of(context);
    try {
      final formKey = GlobalKey<FormState>();
      String leaveType = 'Annual Leave';
      DateTime? fromDate = DateTime.now().add(const Duration(days: 1));
      DateTime? toDate = DateTime.now().add(const Duration(days: 1));
      final reasonController = TextEditingController();
      final handoverController = TextEditingController();

      Future<void> pickDate({
        required BuildContext context,
        required bool isFrom,
        required VoidCallback refresh,
      }) async {
        final now = DateTime.now();
        final initial = isFrom ? (fromDate ?? now) : (toDate ?? fromDate ?? now);
        final picked = await showDatePicker(
          context: context,
          firstDate: DateTime(now.year - 1),
          lastDate: DateTime(now.year + 2),
          initialDate: initial,
        );
        if (picked == null) return;
        if (isFrom) {
          fromDate = picked;
          if (toDate != null && toDate!.isBefore(fromDate!)) {
            toDate = fromDate;
          }
        } else {
          toDate = picked;
        }
        refresh();
      }

      String labelForDate(DateTime? date) {
        if (date == null) return 'Select date';
        return date.toIso8601String().split('T').first;
      }

      await showModalBottomSheet<void>(
        context: context,
        useRootNavigator: true,
        isScrollControlled: true,
        showDragHandle: true,
        builder: (context) {
          return StatefulBuilder(
            builder: (context, setSheetState) {
              final bottomInset = MediaQuery.of(context).viewInsets.bottom;
              final isDark = Theme.of(context).brightness == Brightness.dark;
              return SafeArea(
                child: Padding(
                  padding: EdgeInsets.fromLTRB(AppSpacing.lg, AppSpacing.sm, AppSpacing.lg, AppSpacing.md + bottomInset),
                  child: Form(
                    key: formKey,
                    child: SingleChildScrollView(
                      child: Column(
                        mainAxisSize: MainAxisSize.min,
                        crossAxisAlignment: CrossAxisAlignment.stretch,
                        children: [
                          Text(
                            'Submit Leave Request',
                            style: Theme.of(context).textTheme.titleLarge?.copyWith(
                                  fontWeight: FontWeight.w800,
                                ),
                          ),
                          AppSpacing.gapH16,
                          DropdownButtonFormField<String>(
                            value: leaveType,
                            dropdownColor: isDark ? AppColors.surfaceDark : AppColors.surfaceLight,
                            decoration: InputDecoration(
                              labelText: 'Leave Type',
                              border: OutlineInputBorder(
                                borderRadius: AppRadius.borderMD,
                              ),
                            ),
                            items: const [
                              DropdownMenuItem(value: 'Annual Leave', child: Text('Annual Leave')),
                              DropdownMenuItem(value: 'Sick Leave', child: Text('Sick Leave')),
                              DropdownMenuItem(value: 'Casual Leave', child: Text('Casual Leave')),
                            ],
                            onChanged: (value) {
                              if (value == null) return;
                              setSheetState(() => leaveType = value);
                            },
                          ),
                          AppSpacing.gapH16,
                          Row(
                            children: [
                              Expanded(
                                child: AppButton.outlined(
                                  label: 'From: ${labelForDate(fromDate)}',
                                  icon: Icons.date_range_rounded,
                                  onPressed: () => pickDate(
                                    context: context,
                                    isFrom: true,
                                    refresh: () => setSheetState(() {}),
                                  ),
                                ),
                              ),
                              AppSpacing.gapW8,
                              Expanded(
                                child: AppButton.outlined(
                                  label: 'To: ${labelForDate(toDate)}',
                                  icon: Icons.date_range_rounded,
                                  onPressed: () => pickDate(
                                    context: context,
                                    isFrom: false,
                                    refresh: () => setSheetState(() {}),
                                  ),
                                ),
                              ),
                            ],
                          ),
                          AppSpacing.gapH16,
                          AppTextField(
                            controller: reasonController,
                            label: 'Reason',
                            hintText: 'Why are you requesting this leave?',
                            maxLines: 3,
                          ),
                          AppSpacing.gapH12,
                          AppTextField(
                            controller: handoverController,
                            label: 'Handover Details',
                            hintText: 'Who handles your tasks while away? (optional)',
                            maxLines: 2,
                          ),
                          AppSpacing.gapH24,
                          AppButton.primary(
                            label: _submitting ? 'Submitting...' : 'Submit Leave Request',
                            isLoading: _submitting,
                            icon: Icons.send_rounded,
                            onPressed: _submitting
                                ? null
                                : () async {
                                    if (!formKey.currentState!.validate()) {
                                      rootMessenger.showSnackBar(
                                        const SnackBar(
                                          content: Text('Please complete all required fields.'),
                                        ),
                                      );
                                      return;
                                    }
                                    if (fromDate == null || toDate == null) {
                                      rootMessenger.showSnackBar(
                                        const SnackBar(
                                          content: Text('Please select both from and to dates.'),
                                        ),
                                      );
                                      return;
                                    }
                                    if (fromDate!.isAfter(toDate!)) {
                                      rootMessenger.showSnackBar(
                                        const SnackBar(
                                          content: Text('From date must be before or equal to to date.'),
                                        ),
                                      );
                                      return;
                                    }

                                    setSheetState(() => _submitting = true);
                                    final result = await ref.read(leaveRepositoryProvider).submitLeaveRequest(
                                          leaveType: leaveType,
                                          fromDate: fromDate!,
                                          toDate: toDate!,
                                          reason: reasonController.text,
                                          handoverDetails: handoverController.text,
                                        );
                                    if (!mounted) return;
                                    setSheetState(() => _submitting = false);
                                    rootMessenger.showSnackBar(
                                      SnackBar(
                                        content: Text(result.message),
                                        backgroundColor: result.ok ? AppColors.success : AppColors.error,
                                      ),
                                    );
                                    if (result.ok) {
                                      ref.invalidate(leaveRequestsProvider);
                                      ref.invalidate(leaveBalanceProvider);
                                      ref.invalidate(leaveStatsProvider);
                                      Navigator.of(context).pop();
                                    }
                                  },
                          ),
                        ],
                      ),
                    ),
                  ),
                ),
              );
            },
          );
        },
      );
    } catch (_) {
      rootMessenger.showSnackBar(
        const SnackBar(
          content: Text('Unable to open leave form. Please try again.'),
        ),
      );
    }
  }

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    final isDark = theme.brightness == Brightness.dark;

    final requestsAsync = ref.watch(leaveRequestsProvider);
    final balanceAsync = ref.watch(leaveBalanceProvider);

    return requestsAsync.when(
      data: (requests) {
        final balance = balanceAsync.valueOrNull ??
            const LeaveBalance(annual: '-', sick: '-', casual: '-');
        return ListView(
          padding: const EdgeInsets.symmetric(vertical: AppSpacing.md),
          children: [
            Padding(
              padding: const EdgeInsets.symmetric(horizontal: AppSpacing.lg, vertical: AppSpacing.sm),
              child: Container(
                decoration: BoxDecoration(
                  gradient: LinearGradient(
                    colors: isDark
                        ? [AppColors.surfaceVariantDark, const Color(0xFF334155)]
                        : [const Color(0xFF0F6B8A), const Color(0xFF1E293B)],
                  ),
                  borderRadius: AppRadius.borderLG,
                ),
                padding: const EdgeInsets.all(AppSpacing.lg),
                child: Row(
                  children: [
                    CircleAvatar(
                      radius: 20,
                      backgroundColor: Colors.white.withValues(alpha: 0.16),
                      child: const Icon(Icons.event_available_rounded, color: Colors.white),
                    ),
                    AppSpacing.gapW12,
                    Expanded(
                      child: Text(
                        'Plan leave clearly and keep teams aligned.',
                        style: theme.textTheme.titleMedium?.copyWith(
                          color: Colors.white,
                          fontWeight: FontWeight.w700,
                        ),
                      ),
                    ),
                  ],
                ),
              ),
            ),
            Padding(
              padding: const EdgeInsets.symmetric(horizontal: AppSpacing.lg, vertical: AppSpacing.sm),
              child: Row(
                children: [
                  _balanceChip(context, 'Annual', balance.annual),
                  AppSpacing.gapW10,
                  _balanceChip(context, 'Sick', balance.sick),
                  AppSpacing.gapW10,
                  _balanceChip(context, 'Casual', balance.casual),
                ],
              ),
            ),
            Padding(
              padding: const EdgeInsets.symmetric(horizontal: AppSpacing.lg, vertical: AppSpacing.sm),
              child: AppButton.primary(
                label: 'Request Leave',
                icon: Icons.add_rounded,
                onPressed: _openLeaveRequestForm,
              ),
            ),
            if (requests.isEmpty)
              const AppCard(
                child: ListTile(
                  title: Text('No leave requests found'),
                  subtitle: Text('Your leave history and approvals will appear here.'),
                ),
              ),
            ...requests.map(
              (leave) => Padding(
                padding: const EdgeInsets.symmetric(horizontal: AppSpacing.lg, vertical: AppSpacing.xs),
                child: AppCard(
                  child: InkWell(
                    borderRadius: AppRadius.borderLG,
                    onTap: () {
                      setState(() {
                        _expandedRequestId = _expandedRequestId == leave.id ? null : leave.id;
                      });
                    },
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Row(
                          crossAxisAlignment: CrossAxisAlignment.start,
                          children: [
                            CircleAvatar(
                              backgroundColor: isDark ? AppColors.surfaceVariantDark : AppColors.surfaceVariantLight,
                              child: Icon(
                                Icons.event_note_rounded,
                                size: 18,
                                color: isDark ? AppColors.primaryDark : AppColors.primaryLight,
                              ),
                            ),
                            AppSpacing.gapW12,
                            Expanded(
                              child: Column(
                                crossAxisAlignment: CrossAxisAlignment.start,
                                children: [
                                  Text(
                                    leave.type,
                                    style: theme.textTheme.titleSmall?.copyWith(fontWeight: FontWeight.w800),
                                  ),
                                  AppSpacing.gapH4,
                                  Text(
                                    leave.period,
                                    style: theme.textTheme.bodySmall?.copyWith(
                                      color: isDark ? AppColors.onSurfaceVariantDark : AppColors.onSurfaceVariantLight,
                                      fontWeight: FontWeight.w600,
                                    ),
                                  ),
                                ],
                              ),
                            ),
                            AppSpacing.gapW10,
                            _statusBadge(leave.status),
                          ],
                        ),
                        if (_expandedRequestId == leave.id) ...[
                          AppSpacing.gapH12,
                          Container(
                            width: double.infinity,
                            padding: const EdgeInsets.all(AppSpacing.md),
                            decoration: BoxDecoration(
                              color: isDark ? AppColors.surfaceVariantDark : AppColors.surfaceVariantLight,
                              borderRadius: AppRadius.borderMD,
                            ),
                            child: Column(
                              crossAxisAlignment: CrossAxisAlignment.start,
                              children: [
                                Text(
                                  'Reason: ${leave.reason}',
                                  style: theme.textTheme.bodyMedium?.copyWith(
                                    fontWeight: FontWeight.w600,
                                  ),
                                ),
                                AppSpacing.gapH8,
                                Text(
                                  leave.handoverDetails.trim().isEmpty
                                      ? 'Handover: Not provided'
                                      : 'Handover: ${leave.handoverDetails}',
                                  style: theme.textTheme.bodySmall,
                                ),
                                AppSpacing.gapH8,
                                Text(
                                  'Duration: ${leave.days} day(s)',
                                  style: theme.textTheme.bodySmall,
                                ),
                                if (leave.submittedAt != null) ...[
                                  AppSpacing.gapH8,
                                  Text(
                                    'Submitted: ${leave.submittedAt}',
                                    style: theme.textTheme.bodySmall,
                                  ),
                                ],
                              ],
                            ),
                          ),
                        ],
                      ],
                    ),
                  ),
                ),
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
              Text('Unable to load leave data: $error'),
              AppSpacing.gapH24,
              AppButton.primary(
                label: 'Retry',
                onPressed: () {
                  ref.invalidate(leaveRequestsProvider);
                  ref.invalidate(leaveBalanceProvider);
                  ref.invalidate(leaveStatsProvider);
                },
              ),
            ],
          ),
        ),
      ),
    );
  }

  Widget _balanceChip(BuildContext context, String label, String value) {
    final theme = Theme.of(context);
    final isDark = theme.brightness == Brightness.dark;

    return Expanded(
      child: Container(
        padding: const EdgeInsets.symmetric(vertical: AppSpacing.md),
        decoration: BoxDecoration(
          color: isDark ? AppColors.surfaceDark : AppColors.surfaceLight,
          borderRadius: AppRadius.borderLG,
          border: Border.all(color: isDark ? AppColors.borderDark : AppColors.borderLight),
        ),
        child: Column(
          mainAxisSize: MainAxisSize.min,
          children: [
            Text(
              label,
              style: theme.textTheme.bodySmall?.copyWith(
                color: isDark ? AppColors.onSurfaceVariantDark : AppColors.onSurfaceVariantLight,
              ),
            ),
            AppSpacing.gapH4,
            Text(
              value,
              style: theme.textTheme.titleMedium?.copyWith(
                fontWeight: FontWeight.w900,
              ),
            ),
          ],
        ),
      ),
    );
  }

  Widget _statusBadge(String status) {
    final normalized = status.toLowerCase();
    if (normalized.contains('approved')) {
      return const AppBadge.success(label: 'Approved');
    }
    if (normalized.contains('rejected')) {
      return const AppBadge.danger(label: 'Rejected');
    }
    return const AppBadge.info(label: 'Pending');
  }
}
