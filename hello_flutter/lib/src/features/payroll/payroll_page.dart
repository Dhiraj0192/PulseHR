import 'dart:convert';
import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:pulsehr/src/core/models.dart';
import 'package:pulsehr/src/core/providers.dart';
import 'package:nepali_utils/nepali_utils.dart';
import 'package:share_plus/share_plus.dart';
import 'package:pulsehr/src/core/design/app_colors.dart';
import 'package:pulsehr/src/core/design/app_radius.dart';
import 'package:pulsehr/src/core/design/app_spacing.dart';
import 'package:pulsehr/src/core/widgets/app_button.dart';
import 'package:pulsehr/src/core/widgets/app_card.dart';
import 'package:pulsehr/src/core/widgets/app_badge.dart';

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
    final theme = Theme.of(context);
    final isDark = theme.brightness == Brightness.dark;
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
          padding: const EdgeInsets.symmetric(vertical: AppSpacing.md),
          children: [
            Padding(
              padding: const EdgeInsets.symmetric(horizontal: AppSpacing.lg, vertical: AppSpacing.sm),
              child: Container(
                decoration: BoxDecoration(
                  gradient: LinearGradient(
                    colors: isDark
                        ? [AppColors.surfaceVariantDark, const Color(0xFF334155)]
                        : [const Color(0xFF1E3A8A), const Color(0xFF3B82F6)],
                  ),
                  borderRadius: AppRadius.borderLG,
                ),
                padding: const EdgeInsets.all(AppSpacing.lg),
                child: Row(
                  children: [
                    CircleAvatar(
                      radius: 20,
                      backgroundColor: Colors.white.withValues(alpha: 0.16),
                      child: const Icon(Icons.payments_rounded, color: Colors.white),
                    ),
                    AppSpacing.gapW12,
                    Expanded(
                      child: Text(
                        'Salary, deductions, and payout history in one timeline.',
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
              padding: const EdgeInsets.symmetric(horizontal: AppSpacing.lg, vertical: AppSpacing.xs),
              child: AppCard(
                child: Row(
                  children: [
                    Icon(
                      Icons.calculate_rounded,
                      color: isDark ? AppColors.primaryDark : AppColors.primaryLight,
                    ),
                    AppSpacing.gapW12,
                    Expanded(
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          Text(
                            'Statutory Deductions Active',
                            style: theme.textTheme.titleSmall?.copyWith(fontWeight: FontWeight.w800),
                          ),
                          AppSpacing.gapH4,
                          Text(
                            'PF 10%, SSF 1% employee, TDS slab logic applied.',
                            style: theme.textTheme.bodySmall?.copyWith(
                              color: isDark ? AppColors.onSurfaceVariantDark : AppColors.onSurfaceVariantLight,
                            ),
                          ),
                        ],
                      ),
                    ),
                  ],
                ),
              ),
            ),
            Padding(
              padding: const EdgeInsets.symmetric(horizontal: AppSpacing.lg, vertical: AppSpacing.sm),
              child: AppCard(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.stretch,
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
                    AppSpacing.gapH16,
                    DropdownButtonFormField<String>(
                      value: _selectedMonth,
                      dropdownColor: isDark ? AppColors.surfaceDark : AppColors.surfaceLight,
                      decoration: InputDecoration(
                        labelText: _useNepaliDate ? 'महिना अनुसार फिल्टर' : 'Filter by Month',
                        border: OutlineInputBorder(borderRadius: AppRadius.borderMD),
                        isDense: true,
                      ),
                      items: monthOptions
                          .map(
                            (value) => DropdownMenuItem<String>(
                              value: value,
                              child: Text(
                                value == 'all'
                                    ? (_useNepaliDate ? 'सबै महिना' : 'All Months')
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
              const AppCard(
                child: ListTile(
                  title: Text('No payroll data found'),
                  subtitle: Text('Try selecting another month.'),
                ),
              ),
            ...filtered.map((payslip) {
              final id = payslip.id ?? '${payslip.monthKey}-${payslip.month}';
              final expanded = _expandedPayslipId == id;
              return Padding(
                padding: const EdgeInsets.symmetric(horizontal: AppSpacing.lg, vertical: AppSpacing.xs),
                child: AppCard(
                  child: InkWell(
                    borderRadius: AppRadius.borderLG,
                    onTap: () {
                      setState(() {
                        _expandedPayslipId = expanded ? null : id;
                      });
                    },
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Row(
                          children: [
                            CircleAvatar(
                              backgroundColor: isDark ? AppColors.surfaceVariantDark : AppColors.surfaceVariantLight,
                              child: Icon(
                                Icons.receipt_long_rounded,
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
                                    _displayMonth(payslip),
                                    style: theme.textTheme.titleSmall?.copyWith(fontWeight: FontWeight.w800),
                                  ),
                                  AppSpacing.gapH4,
                                  Text(
                                    'Gross: ${payslip.gross} | Deductions: ${payslip.deductions}',
                                    style: theme.textTheme.bodySmall?.copyWith(
                                      color: isDark ? AppColors.onSurfaceVariantDark : AppColors.onSurfaceVariantLight,
                                    ),
                                  ),
                                ],
                              ),
                            ),
                            Column(
                              crossAxisAlignment: CrossAxisAlignment.end,
                              children: [
                                Text(
                                  payslip.net,
                                  style: theme.textTheme.titleMedium?.copyWith(
                                    fontWeight: FontWeight.w900,
                                    color: AppColors.success,
                                  ),
                                ),
                                Icon(
                                  expanded
                                      ? Icons.keyboard_arrow_up_rounded
                                      : Icons.keyboard_arrow_down_rounded,
                                  size: 20,
                                  color: isDark ? AppColors.onSurfaceVariantDark : AppColors.onSurfaceVariantLight,
                                ),
                              ],
                            ),
                          ],
                        ),
                        if (expanded) ...[
                          const Divider(height: 24),
                          Text(
                            'Payment Mode: ${payslip.paymentType?.isNotEmpty == true ? payslip.paymentType : '-'}',
                            style: theme.textTheme.bodyMedium?.copyWith(fontWeight: FontWeight.w600),
                          ),
                          AppSpacing.gapH12,
                          _PaymentProofPreview(proof: payslip.paymentProofImage),
                          if (payslip.paymentProofImage?.isNotEmpty == true) ...[
                            AppSpacing.gapH12,
                            AppButton.outlined(
                              label: 'Download Proof',
                              icon: Icons.download_rounded,
                              onPressed: () => _downloadPaymentProof(
                                context,
                                payslip.paymentProofImage!,
                                id,
                              ),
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
          padding: const EdgeInsets.all(AppSpacing.xxl),
          child: Column(
            mainAxisSize: MainAxisSize.min,
            children: [
              const Icon(Icons.error_outline_rounded, size: 32, color: AppColors.error),
              AppSpacing.gapH12,
              Text('Unable to load payroll data: $error'),
              AppSpacing.gapH24,
              AppButton.primary(
                label: 'Retry',
                onPressed: () => ref.invalidate(payrollPayslipsProvider),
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
    final sorted = months.where((m) => m != 'all').toList()..sort((a, b) => b.compareTo(a));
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
      throw Exception('Unsupported proof format.');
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
    final theme = Theme.of(context);
    final isDark = theme.brightness == Brightness.dark;

    if (proof == null || proof!.isEmpty) {
      return Text(
        'Payment Proof: Not available',
        style: theme.textTheme.bodyMedium?.copyWith(
          color: isDark ? AppColors.onSurfaceVariantDark : AppColors.onSurfaceVariantLight,
        ),
      );
    }

    if (proof!.startsWith('data:image')) {
      try {
        final parts = proof!.split(',');
        if (parts.length >= 2) {
          final bytes = base64Decode(parts.last);
          return Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Text('Payment Proof:', style: theme.textTheme.titleSmall?.copyWith(fontWeight: FontWeight.w700)),
              AppSpacing.gapH8,
              ClipRRect(
                borderRadius: AppRadius.borderMD,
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
          Text('Payment Proof:', style: theme.textTheme.titleSmall?.copyWith(fontWeight: FontWeight.w700)),
          AppSpacing.gapH8,
          ClipRRect(
            borderRadius: AppRadius.borderMD,
            child: Image.network(
              proof!,
              height: 160,
              fit: BoxFit.cover,
              errorBuilder: (context, error, stackTrace) => const Text('Unable to load proof image'),
            ),
          ),
        ],
      );
    }

    return const Text('Payment Proof: Unsupported format');
  }
}
