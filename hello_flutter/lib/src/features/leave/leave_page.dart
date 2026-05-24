import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:pulsehr/src/core/models.dart';
import 'package:pulsehr/src/core/providers.dart';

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
              return SafeArea(
                child: Padding(
                  padding: EdgeInsets.fromLTRB(16, 8, 16, 16 + bottomInset),
                  child: Form(
                    key: formKey,
                    child: Column(
                      mainAxisSize: MainAxisSize.min,
                      crossAxisAlignment: CrossAxisAlignment.stretch,
                      children: [
                      Text(
                        'Submit New Leave Request',
                        style: Theme.of(context).textTheme.titleLarge?.copyWith(
                              fontWeight: FontWeight.w800,
                              fontSize: 18,
                            ),
                      ),
                      const SizedBox(height: 12),
                      DropdownButtonFormField<String>(
                        initialValue: leaveType,
                        decoration: const InputDecoration(labelText: 'Leave Type'),
                        items: const [
                          DropdownMenuItem(
                            value: 'Annual Leave',
                            child: Text('Annual Leave'),
                          ),
                          DropdownMenuItem(
                            value: 'Sick Leave',
                            child: Text('Sick Leave'),
                          ),
                          DropdownMenuItem(
                            value: 'Casual Leave',
                            child: Text('Casual Leave'),
                          ),
                        ],
                        onChanged: (value) {
                          if (value == null) return;
                          setSheetState(() => leaveType = value);
                        },
                      ),
                      const SizedBox(height: 10),
                      Row(
                        children: [
                          Expanded(
                            child: OutlinedButton.icon(
                              onPressed: () => pickDate(
                                context: context,
                                isFrom: true,
                                refresh: () => setSheetState(() {}),
                              ),
                              icon: const Icon(Icons.date_range_rounded),
                              label: Text('From: ${labelForDate(fromDate)}'),
                            ),
                          ),
                          const SizedBox(width: 8),
                          Expanded(
                            child: OutlinedButton.icon(
                              onPressed: () => pickDate(
                                context: context,
                                isFrom: false,
                                refresh: () => setSheetState(() {}),
                              ),
                              icon: const Icon(Icons.date_range_rounded),
                              label: Text('To: ${labelForDate(toDate)}'),
                            ),
                          ),
                        ],
                      ),
                      if (fromDate == null || toDate == null) ...[
                        const SizedBox(height: 6),
                        const Text(
                          'From and To dates are required.',
                          style: TextStyle(
                            color: Color(0xFFB8332A),
                            fontWeight: FontWeight.w600,
                          ),
                        ),
                      ],
                      const SizedBox(height: 10),
                      TextFormField(
                        controller: reasonController,
                        maxLines: 3,
                        decoration: const InputDecoration(
                          labelText: 'Reason',
                          hintText: 'Why are you requesting this leave?',
                        ),
                        validator: (value) {
                          if (value == null || value.trim().isEmpty) {
                            return 'Reason is required';
                          }
                          return null;
                        },
                      ),
                      const SizedBox(height: 10),
                      TextFormField(
                        controller: handoverController,
                        maxLines: 2,
                        decoration: const InputDecoration(
                          labelText: 'Handover Details',
                          hintText: 'Who handles your tasks while away? (optional)',
                        ),
                      ),
                      const SizedBox(height: 14),
                          FilledButton.icon(
                        onPressed: _submitting
                            ? null
                            : () async {
                                debugPrint('[Leave] Submit tapped');
                                if (!formKey.currentState!.validate()) {
                                  debugPrint('[Leave] Form validation failed');
                                  rootMessenger.showSnackBar(
                                    const SnackBar(
                                      content: Text(
                                        'Please complete all required fields.',
                                      ),
                                    ),
                                  );
                                  return;
                                }
                                if (fromDate == null || toDate == null) {
                                  debugPrint('[Leave] Missing dates');
                                  rootMessenger.showSnackBar(
                                    const SnackBar(
                                      content: Text(
                                        'Please select both from and to dates.',
                                      ),
                                    ),
                                  );
                                  return;
                                }
                                if (fromDate!.isAfter(toDate!)) {
                                  debugPrint('[Leave] Invalid date range');
                                  rootMessenger.showSnackBar(
                                    const SnackBar(
                                      content: Text(
                                        'From date must be before or equal to to date.',
                                      ),
                                    ),
                                  );
                                  return;
                                }

                                setState(() => _submitting = true);
                                debugPrint(
                                  '[Leave] Sending request: type=$leaveType, from=${fromDate!.toIso8601String().split('T').first}, to=${toDate!.toIso8601String().split('T').first}',
                                );
                                final result =
                                    await ref.read(leaveRepositoryProvider).submitLeaveRequest(
                                          leaveType: leaveType,
                                          fromDate: fromDate!,
                                          toDate: toDate!,
                                          reason: reasonController.text,
                                          handoverDetails:
                                              handoverController.text,
                                        );
                                if (!mounted) return;
                                setState(() => _submitting = false);
                                debugPrint(
                                  '[Leave] Submit result ok=${result.ok}, message=${result.message}',
                                );
                                rootMessenger.showSnackBar(
                                  SnackBar(
                                    content: Text(result.message),
                                    backgroundColor: result.ok
                                        ? Colors.green.shade700
                                        : Colors.red.shade700,
                                  ),
                                );
                                if (result.ok) {
                                  ref.invalidate(leaveRequestsProvider);
                                  ref.invalidate(leaveBalanceProvider);
                                  ref.invalidate(leaveStatsProvider);
                                  Navigator.of(this.context).pop();
                                }
                              },
                        icon: _submitting
                            ? const SizedBox(
                                width: 16,
                                height: 16,
                                child: CircularProgressIndicator(strokeWidth: 2),
                              )
                            : const Icon(Icons.send_rounded),
                        label: Text(
                          _submitting
                              ? 'Submitting...'
                              : 'Submit Leave Request',
                        ),
                      ),
                      ],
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
          content: Text(
            'Unable to open leave form right now. Please try again.',
          ),
        ),
      );
    }
  }

  @override
  Widget build(BuildContext context) {
    final requestsAsync = ref.watch(leaveRequestsProvider);
    final balanceAsync = ref.watch(leaveBalanceProvider);
    final statsAsync = ref.watch(leaveStatsProvider);

    return requestsAsync.when(
      data: (requests) {
        final balance = balanceAsync.valueOrNull ??
            const LeaveBalance(annual: '-', sick: '-', casual: '-');
        final leaveStats = statsAsync.valueOrNull ??
            const LeaveStats(pending: 0, approved: 0, rejected: 0, total: 0);
        return ListView(
          padding: const EdgeInsets.only(top: 8, bottom: 16),
          children: [
            Card(
              child: Container(
                decoration: BoxDecoration(
                  gradient: LinearGradient(
                    colors: [
                      const Color(0xFF0A556E).withValues(alpha: 0.95),
                      const Color(0xFF3AA7C1).withValues(alpha: 0.95),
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
                        Icons.event_available_rounded,
                        color: Colors.white,
                      ),
                    ),
                    SizedBox(width: 12),
                    Expanded(
                      child: Text(
                        'Plan leave clearly and keep teams aligned.',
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
            Card(
              child: Padding(
                padding: const EdgeInsets.all(16),
                child: Row(
                  children: [
                    _balanceChip('Annual', balance.annual),
                    const SizedBox(width: 10),
                    _balanceChip('Sick', balance.sick),
                    const SizedBox(width: 10),
                    _balanceChip('Casual', balance.casual),
                  ],
                ),
              ),
            ),
            
            Card(
              child: ListTile(
                leading: const Icon(Icons.send_time_extension_rounded),
                title: const Text('Submit New Leave Request'),
                subtitle: const Text(
                  'Type, period, reason, and handover details',
                ),
                trailing: const Icon(Icons.arrow_forward_ios_rounded, size: 16),
                onTap: () => _openLeaveRequestForm(),
              ),
            ),
            if (requests.isEmpty)
              const Card(
                child: ListTile(
                  title: Text('No leave requests found'),
                  subtitle: Text(
                    'Your leave history and approvals will appear here.',
                  ),
                ),
              ),
            ...requests.map(
              (leave) => Card(
                child: InkWell(
                  borderRadius: BorderRadius.circular(12),
                  onTap: () {
                    setState(() {
                      _expandedRequestId = _expandedRequestId == leave.id
                          ? null
                          : leave.id;
                    });
                  },
                  child: Padding(
                    padding: const EdgeInsets.all(14),
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Row(
                          crossAxisAlignment: CrossAxisAlignment.start,
                          children: [
                            const CircleAvatar(
                              backgroundColor: Color(0xFFEAF3F8),
                              child: Icon(
                                Icons.event_note_rounded,
                                size: 18,
                                color: Color(0xFF0A5670),
                              ),
                            ),
                            const SizedBox(width: 12),
                            Expanded(
                              child: Column(
                                crossAxisAlignment: CrossAxisAlignment.start,
                                children: [
                                  Text(
                                    leave.type,
                                    style: const TextStyle(
                                      fontSize: 16,
                                      fontWeight: FontWeight.w600,
                                    ),
                                  ),
                                  const SizedBox(height: 3),
                                  Text(
                                    leave.period,
                                    style: const TextStyle(
                                      fontSize: 12,
                                      fontWeight: FontWeight.w600,
                                      color: Color(0xFF233646),
                                    ),
                                  ),
                                ],
                              ),
                            ),
                            const SizedBox(width: 10),
                            _statusChip(leave.status),
                          ],
                        ),
                        if (_expandedRequestId == leave.id) ...[
                          const SizedBox(height: 10),
                          Container(
                            width: double.infinity,
                            padding: const EdgeInsets.all(12),
                            decoration: BoxDecoration(
                              color: const Color(0xFFF4F9FD),
                              borderRadius: BorderRadius.circular(12),
                            ),
                            child: Column(
                              crossAxisAlignment: CrossAxisAlignment.start,
                              children: [
                                Text(
                                  'Reason: ${leave.reason}',
                                  style: const TextStyle(
                                    fontWeight: FontWeight.w600,
                                    color: Color(0xFF233646),
                                  ),
                                ),
                                const SizedBox(height: 6),
                                Text(
                                  leave.handoverDetails.trim().isEmpty
                                      ? 'Handover: Not provided'
                                      : 'Handover: ${leave.handoverDetails}',
                                  style: const TextStyle(
                                    color: Color(0xFF374B5A),
                                  ),
                                ),
                                const SizedBox(height: 6),
                                Text(
                                  'Duration: ${leave.days} day(s)',
                                  style: const TextStyle(
                                    color: Color(0xFF374B5A),
                                  ),
                                ),
                                if (leave.submittedAt != null) ...[
                                  const SizedBox(height: 4),
                                  Text(
                                    'Submitted: ${leave.submittedAt}',
                                    style: const TextStyle(
                                      color: Color(0xFF627687),
                                    ),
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
          padding: const EdgeInsets.all(24),
          child: Column(
            mainAxisSize: MainAxisSize.min,
            children: [
              const Icon(Icons.error_outline_rounded, size: 32),
              const SizedBox(height: 12),
              Text('Unable to load leave data: $error'),
              const SizedBox(height: 12),
              FilledButton(
                onPressed: () {
                  ref.invalidate(leaveRequestsProvider);
                  ref.invalidate(leaveBalanceProvider);
                  ref.invalidate(leaveStatsProvider);
                },
                child: const Text('Retry'),
              ),
            ],
          ),
        ),
      ),
    );
  }

  Widget _balanceChip(String label, String value) {
    return Expanded(
      child: Container(
        padding: const EdgeInsets.symmetric(vertical: 10),
        decoration: BoxDecoration(
          color: const Color(0xFFE9F5FA),
          borderRadius: BorderRadius.circular(12),
        ),
        child: Column(
          mainAxisSize: MainAxisSize.min,
          children: [
            Text(label),
            Text(value, style: const TextStyle(fontWeight: FontWeight.bold)),
          ],
        ),
      ),
    );
  }

  Widget _statusStatChip({
    required String label,
    required String value,
    required Color color,
    required Color background,
  }) {
    return Expanded(
      child: Container(
        padding: const EdgeInsets.symmetric(vertical: 10),
        decoration: BoxDecoration(
          color: background,
          borderRadius: BorderRadius.circular(12),
          border: Border.all(color: color.withValues(alpha: 0.2)),
        ),
        child: Column(
          mainAxisSize: MainAxisSize.min,
          children: [
            Text(
              label,
              style: TextStyle(
                color: color,
                fontWeight: FontWeight.w600,
              ),
            ),
            Text(
              value,
              style: TextStyle(
                color: color,
                fontWeight: FontWeight.w800,
                fontSize: 18,
              ),
            ),
          ],
        ),
      ),
    );
  }

  Widget _statusChip(String status) {
    final normalized = status.toLowerCase();
    final isApproved = normalized.contains('approved');
    final isRejected = normalized.contains('rejected');
    final color = isApproved
        ? const Color(0xFF1D7D47)
        : isRejected
            ? const Color(0xFFB8332A)
            : const Color(0xFF0A5670);
    final bg = isApproved
        ? const Color(0xFFE8F8EF)
        : isRejected
            ? const Color(0xFFFDECEC)
            : const Color(0xFFEAF3F8);
    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 8),
      decoration: BoxDecoration(
        color: bg,
        borderRadius: BorderRadius.circular(999),
        border: Border.all(color: color.withValues(alpha: 0.25)),
      ),
      child: Text(
        status,
        style: TextStyle(
          color: color,
          fontWeight: FontWeight.w700,
        ),
      ),
    );
  }
}
