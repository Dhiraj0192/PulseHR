import 'package:dio/dio.dart';
import 'package:pulsehr/src/core/models.dart';
import 'package:pulsehr/src/core/network/api_client.dart';

abstract class PayrollRepository {
  Future<List<Payslip>> getPayslips();
}

class DioPayrollRepository implements PayrollRepository {
  DioPayrollRepository({required ApiClient apiClient}) : _dio = apiClient.dio;

  final Dio _dio;

  @override
  Future<List<Payslip>> getPayslips() async {
    try {
      final response = await _dio.get<Map<String, dynamic>>(
        '/api/payroll/history',
      );
      final raw = response.data;
      if (raw == null) return const [];

      final list = _extractList(raw);
      return list.map(_toPayslip).toList();
    } on DioException {
      return const [];
    }
  }

  List<Map<String, dynamic>> _extractList(Map<String, dynamic> raw) {
    final maybeData = raw['data'];
    if (maybeData is List) {
      return maybeData.whereType<Map<String, dynamic>>().toList();
    }
    if (maybeData is Map<String, dynamic>) {
      final nested =
          maybeData['items'] ?? maybeData['history'] ?? maybeData['runs'];
      if (nested is List) {
        return nested.whereType<Map<String, dynamic>>().toList();
      }
    }
    return const [];
  }

  Payslip _toPayslip(Map<String, dynamic> json) {
    final month = (json['month'] ?? json['label'] ?? 'Payroll').toString();
    final gross = (json['gross'] ?? json['grossSalary'] ?? '0').toString();
    final deductions = (json['deductions'] ?? json['totalDeductions'] ?? '0')
        .toString();
    final net = (json['net'] ?? json['netSalary'] ?? '0').toString();
    return Payslip(
      id: json['id']?.toString(),
      monthKey: json['monthKey']?.toString(),
      month: month,
      gross: gross,
      deductions: deductions,
      net: net,
      paymentType: json['paymentType']?.toString(),
      paymentProofImage: json['paymentProofImage']?.toString(),
    );
  }
}
