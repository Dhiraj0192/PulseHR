import 'dart:convert';

import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:pulsehr/src/core/models.dart';
import 'package:pulsehr/src/core/providers.dart';
import 'package:nepali_utils/nepali_utils.dart';
import 'package:share_plus/share_plus.dart';

class PayrollPage extends ConsumerStatefulWidget {
  const PayrollPage({super.key});

  @override
  ConsumerState<PayrollPage> createState() => _PayrollPageState();
}

class _PayrollPageState extends ConsumerState<PayrollPage> {
  String _selectedMonth = 'all';
  String? _expandedPayslipId;
  bool _useNepaliDate = false;

  @override
  Widget build(BuildContext context) {
    final payslipsAsync = ref.watch(payrollPayslipsProvider);

    return payslipsAsync.when(
      data: (payslips) {
        final monthOptions = _monthOptions(payslips);
        if (!monthOptions.contains(_selectedMonth)) {
          _selectedMonth = 'all';
        }
        final filtered = payslips.where((p) {
          if (_selectedMonth == 'all') return true;
          return p.monthKey == _selectedMonth;
        }).toList();

        return ListView(
          padding: const EdgeInsets.only(top: 8, bottom: 16),
          children: [
            Card(
              child: Container(
                decoration: BoxDecoration(
                  gradient: LinearGradient(
                    colors: [
                      const Color(0xFF254D88).withValues(alpha: 0.95),
                      const Color(0xFF3C7DCE).withValues(alpha: 0.95),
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
                      child: Icon(Icons.payments_rounded, color: Colors.white),
                    ),
                    SizedBox(width: 12),
                    Expanded(
                      child: Text(
                        'Salary, deductions, and payout history in one timeline.',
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
                leading: Icon(Icons.calculate_rounded),
                title: Text('Nepal Statutory Deductions Enabled'),
                subtitle: Text('PF 10%, SSF 1% employee, TDS slab logic ready'),
              ),
            ),
            Card(
              child: Padding(
                padding: const EdgeInsets.fromLTRB(16, 10, 16, 12),
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    SegmentedButton<bool>(
                      segments: const [
                        ButtonSegment<bool>(value: false, label: Text('English')),
                        ButtonSegment<bool>(value: true, label: Text('Nepali')),
                      ],
                      selected: {_useNepaliDate},
                      onSelectionChanged: (selection) {
                        setState(() {
                          _useNepaliDate = selection.first;
                        });
                      },
                    ),
                    const SizedBox(height: 10),
                    DropdownButtonFormField<String>(
                      initialValue: _selectedMonth,
                      decoration: InputDecoration(
                        labelText: _useNepaliDate
                            ? 'महिना अनुसार फिल्टर'
                            : 'Filter by Month',
                        border: const OutlineInputBorder(),
                        isDense: true,
                      ),
                      items: monthOptions
                          .map(
                            (value) => DropdownMenuItem<String>(
                              value: value,
                              child: Text(
                                value == 'all'
                                    ? (_useNepaliDate
                                          ? 'सबै महिना'
                                          : 'All Months')
                                    : _formatMonthKeyLabel(value),
                              ),
                            ),
                          )
                          .toList(),
                      onChanged: (value) {
                        if (value == null) return;
                        setState(() {
                          _selectedMonth = value;
                        });
                      },
                    ),
                  ],
                ),
              ),
            ),
            if (filtered.isEmpty)
              const Card(
                child: ListTile(
                  title: Text('No payroll data found'),
                  subtitle: Text('Try selecting another month.'),
                ),
              ),
            ...filtered.map((payslip) {
              final id = payslip.id ?? '${payslip.monthKey}-${payslip.month}';
              final expanded = _expandedPayslipId == id;
              return Card(
                child: InkWell(
                  borderRadius: BorderRadius.circular(12),
                  onTap: () {
                    setState(() {
                      _expandedPayslipId = expanded ? null : id;
                    });
                  },
                  child: Padding(
                    padding: const EdgeInsets.all(14),
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Row(
                          children: [
                            const CircleAvatar(
                              backgroundColor: Color(0xFFEAF3F8),
                              child: Icon(Icons.receipt_long_rounded, size: 18),
                            ),
                            const SizedBox(width: 12),
                            Expanded(
                              child: Column(
                                crossAxisAlignment: CrossAxisAlignment.start,
                                children: [
                                  Text(
                                    _displayMonth(payslip),
                                    style: Theme.of(context).textTheme.titleMedium,
                                  ),
                                  Text(
                                    'Gross: ${payslip.gross}\nDeductions: ${payslip.deductions}',
                                    style: Theme.of(context).textTheme.bodyLarge,
                                  ),
                                ],
                              ),
                            ),
                            Column(
                              crossAxisAlignment: CrossAxisAlignment.end,
                              children: [
                                Text(
                                  payslip.net,
                                  style: Theme.of(context).textTheme.titleMedium
                                      ?.copyWith(fontWeight: FontWeight.bold),
                                ),
                                Icon(
                                  expanded
                                      ? Icons.keyboard_arrow_up_rounded
                                      : Icons.keyboard_arrow_down_rounded,
                                ),
                              ],
                            ),
                          ],
                        ),
                        if (expanded) ...[
                          const Divider(height: 20),
                          Text(
                            'Payment Type: ${payslip.paymentType?.isNotEmpty == true ? payslip.paymentType : '-'}',
                          ),
                          const SizedBox(height: 8),
                          _PaymentProofPreview(proof: payslip.paymentProofImage),
                          if (payslip.paymentProofImage?.isNotEmpty == true) ...[
                            const SizedBox(height: 10),
                            OutlinedButton.icon(
                              onPressed: () => _downloadPaymentProof(
                                context,
                                payslip.paymentProofImage!,
                                id,
                              ),
                              icon: const Icon(Icons.download_rounded),
                              label: const Text('Download Proof'),
                            ),
                          ],
                        ],
                      ],
                    ),
                  ),
                ),
              );
            }),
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
              Text('Unable to load payroll data: $error'),
              const SizedBox(height: 12),
              FilledButton(
                onPressed: () => ref.invalidate(payrollPayslipsProvider),
                child: const Text('Retry'),
              ),
            ],
          ),
        ),
      ),
    );
  }

  List<String> _monthOptions(List<Payslip> payslips) {
    final months = <String>{'all'};
    for (final payslip in payslips) {
      if (payslip.monthKey != null && payslip.monthKey!.isNotEmpty) {
        months.add(payslip.monthKey!);
      }
    }
    final sorted = months.where((m) => m != 'all').toList()
      ..sort((a, b) => b.compareTo(a));
    return ['all', ...sorted];
  }

  String _displayMonth(Payslip payslip) {
    if (payslip.monthKey != null && payslip.monthKey!.isNotEmpty) {
      return _formatMonthKeyLabel(payslip.monthKey!);
    }
    return payslip.month;
  }

  String _formatMonthKeyLabel(String monthKey) {
    final parts = monthKey.split('-');
    if (parts.length != 2) return monthKey;
    final year = int.tryParse(parts[0]);
    final month = int.tryParse(parts[1]);
    if (year == null || month == null || month < 1 || month > 12) {
      return monthKey;
    }
    final adDate = DateTime(year, month, 1);
    const english = [
      'Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun',
      'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec',
    ];
    if (_useNepaliDate) {
      final bsDate = adDate.toNepaliDateTime();
      return NepaliDateFormat('MMMM y', Language.nepali).format(bsDate);
    }
    return '${english[month - 1]} $year';
  }

  Future<void> _downloadPaymentProof(
    BuildContext context,
    String proof,
    String itemId,
  ) async {
    try {
      if (proof.startsWith('data:image')) {
        final parts = proof.split(',');
        if (parts.length < 2) {
          throw Exception('Invalid proof image data.');
        }
        final header = parts.first.toLowerCase();
        final bytes = base64Decode(parts.last);
        final extension = header.contains('image/png')
            ? 'png'
            : header.contains('image/webp')
                ? 'webp'
                : 'jpg';
        final file = XFile.fromData(
          bytes,
          mimeType: 'image/$extension',
          name: 'payroll-proof-$itemId.$extension',
        );
        await Share.shareXFiles(
          [file],
          text: 'Payroll payment proof',
        );
        return;
      }
      if (proof.startsWith('http://') || proof.startsWith('https://')) {
        await Share.share(
          proof,
          subject: 'Payroll payment proof',
        );
        return;
      }
      throw Exception('Unsupported payment proof format.');
    } catch (error) {
      if (!context.mounted) return;
      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(content: Text('Unable to download proof: $error')),
      );
    }
  }
}

class _PaymentProofPreview extends StatelessWidget {
  const _PaymentProofPreview({required this.proof});

  final String? proof;

  @override
  Widget build(BuildContext context) {
    if (proof == null || proof!.isEmpty) {
      return const Text('Payment Proof: Not available');
    }

    if (proof!.startsWith('data:image')) {
      try {
        final parts = proof!.split(',');
        if (parts.length >= 2) {
          final bytes = base64Decode(parts.last);
          return Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              const Text('Payment Proof:'),
              const SizedBox(height: 8),
              ClipRRect(
                borderRadius: BorderRadius.circular(10),
                child: Image.memory(
                  bytes,
                  height: 160,
                  fit: BoxFit.cover,
                ),
              ),
            ],
          );
        }
      } catch (_) {
        return const Text('Payment Proof: Could not render image');
      }
    }

    if (proof!.startsWith('http://') || proof!.startsWith('https://')) {
      return Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          const Text('Payment Proof:'),
          const SizedBox(height: 8),
          ClipRRect(
            borderRadius: BorderRadius.circular(10),
            child: Image.network(
              proof!,
              height: 160,
              fit: BoxFit.cover,
              errorBuilder: (context, error, stackTrace) =>
                  const Text('Unable to load proof image'),
            ),
          ),
        ],
      );
    }

    return const Text('Payment Proof: Unsupported format');
  }
}
