import 'package:dio/dio.dart';
import 'package:pulsehr/src/core/models.dart';
import 'package:pulsehr/src/core/network/api_client.dart';

abstract class LeaveRepository {
  Future<List<LeaveRequest>> getLeaveRequests();
  Future<LeaveBalance> getLeaveBalance({required String employeeId});
  Future<LeaveStats> getLeaveStats();
  Future<LeaveSubmitResult> submitLeaveRequest({
    required String leaveType,
    required DateTime fromDate,
    required DateTime toDate,
    required String reason,
    required String handoverDetails,
  });
}

class DioLeaveRepository implements LeaveRepository {
  DioLeaveRepository({required ApiClient apiClient}) : _dio = apiClient.dio;

  final Dio _dio;

  @override
  Future<List<LeaveRequest>> getLeaveRequests() async {
    try {
      final response = await _dio.get<Map<String, dynamic>>(
        '/api/leaves/calendar',
      );
      final raw = response.data;
      if (raw == null) return const [];
      final list = _extractList(raw);
      return list.map(_toLeaveRequest).toList();
    } on DioException {
      return const [];
    }
  }

  @override
  Future<LeaveStats> getLeaveStats() async {
    try {
      final response = await _dio.get<Map<String, dynamic>>('/api/leaves/stats');
      final raw = response.data;
      final data = (raw?['data'] is Map<String, dynamic>)
          ? raw!['data'] as Map<String, dynamic>
          : const <String, dynamic>{};
      return LeaveStats(
        pending: _toInt(data['pending']) ?? 0,
        approved: _toInt(data['approved']) ?? 0,
        rejected: _toInt(data['rejected']) ?? 0,
        total: _toInt(data['total']) ?? 0,
      );
    } on DioException {
      return const LeaveStats(pending: 0, approved: 0, rejected: 0, total: 0);
    }
  }

  @override
  Future<LeaveBalance> getLeaveBalance({required String employeeId}) async {
    try {
      final response = await _dio.get<Map<String, dynamic>>(
        '/api/leaves/balance/$employeeId',
      );
      final raw = response.data;
      if (raw == null) {
        return const LeaveBalance(annual: '0', sick: '0', casual: '0');
      }
      final data = (raw['data'] is Map<String, dynamic>)
          ? raw['data'] as Map<String, dynamic>
          : raw;
      return LeaveBalance(
        annual: (data['annual'] ?? data['annualLeave'] ?? '0').toString(),
        sick: (data['sick'] ?? data['sickLeave'] ?? '0').toString(),
        casual: (data['casual'] ?? data['casualLeave'] ?? '0').toString(),
      );
    } on DioException {
      return const LeaveBalance(annual: '0', sick: '0', casual: '0');
    }
  }

  @override
  Future<LeaveSubmitResult> submitLeaveRequest({
    required String leaveType,
    required DateTime fromDate,
    required DateTime toDate,
    required String reason,
    required String handoverDetails,
  }) async {
    try {
      final payload = {
        'leaveType': leaveType,
        'fromDate': fromDate.toIso8601String().split('T').first,
        'toDate': toDate.toIso8601String().split('T').first,
        'reason': reason.trim(),
        'handoverDetails': handoverDetails.trim(),
      };
      final response = await _dio.post<Map<String, dynamic>>(
        '/api/leaves/request',
        data: payload,
      );
      final raw = response.data;
      final message =
          (raw?['message'] ?? 'Leave request submitted successfully.').toString();
      return LeaveSubmitResult(ok: true, message: message);
    } on DioException catch (error) {
      final serverMessage = error.response?.data is Map<String, dynamic>
          ? (error.response!.data['message']?.toString() ??
                'Unable to submit leave request.')
          : 'Unable to submit leave request.';
      // Useful for device-side debugging in flutter run logs.
      // ignore: avoid_print
      print('[LeaveRepo] submitLeaveRequest failed: $serverMessage');
      return LeaveSubmitResult(ok: false, message: serverMessage);
    }
  }

  List<Map<String, dynamic>> _extractList(Map<String, dynamic> raw) {
    final maybeData = raw['data'];
    if (maybeData is List) {
      return maybeData.whereType<Map<String, dynamic>>().toList();
    }
    if (maybeData is Map<String, dynamic>) {
      final nested =
          maybeData['items'] ?? maybeData['requests'] ?? maybeData['leaves'];
      if (nested is List) {
        return nested.whereType<Map<String, dynamic>>().toList();
      }
    }
    return const [];
  }

  LeaveRequest _toLeaveRequest(Map<String, dynamic> json) {
    final type = (json['type'] ?? json['leaveType'] ?? 'Leave').toString();
    final period =
        (json['period'] ??
                json['dateRange'] ??
                '${json['fromDate'] ?? ''} - ${json['toDate'] ?? ''}')
            .toString()
            .trim();
    final reason = (json['reason'] ?? '-').toString();
    final handover = (json['handoverDetails'] ?? '').toString();
    final status = (json['status'] ?? 'Pending').toString();
    return LeaveRequest(
      id: (json['id'] ?? '').toString().isEmpty ? null : json['id'].toString(),
      type: type,
      period: period.isEmpty ? '-' : period,
      reason: reason,
      handoverDetails: handover,
      status: status,
      fromDate: (json['fromDate'] ?? '').toString().isEmpty
          ? null
          : json['fromDate'].toString(),
      toDate: (json['toDate'] ?? '').toString().isEmpty
          ? null
          : json['toDate'].toString(),
      days: _toInt(json['days']) ?? 1,
      submittedAt: (json['submittedAt'] ?? '').toString().isEmpty
          ? null
          : json['submittedAt'].toString(),
    );
  }

  int? _toInt(dynamic value) {
    if (value is int) return value;
    if (value is num) return value.toInt();
    return int.tryParse(value?.toString() ?? '');
  }
}

class LeaveSubmitResult {
  final bool ok;
  final String message;

  const LeaveSubmitResult({required this.ok, required this.message});
}
