import 'package:dio/dio.dart';
import 'package:pulsehr/src/core/models.dart';
import 'package:pulsehr/src/core/network/api_client.dart';

abstract class AttendanceRepository {
  Future<AttendanceContext> getContext();
  Future<List<AttendanceRecord>> getMyAttendance({
    String? fromDate,
    String? toDate,
  });
  Future<CheckInResult> checkIn({
    required double latitude,
    required double longitude,
  });
  Future<CheckInResult> checkOut({
    required double latitude,
    required double longitude,
  });
}

class CheckInResult {
  final bool ok;
  final String message;

  const CheckInResult({required this.ok, required this.message});
}

class DioAttendanceRepository implements AttendanceRepository {
  DioAttendanceRepository({required ApiClient apiClient})
    : _dio = apiClient.dio;

  final Dio _dio;

  @override
  Future<AttendanceContext> getContext() async {
    final response = await _dio.get<Map<String, dynamic>>(
      '/api/attendance/context',
    );
    final raw = response.data;
    final data = _extractObject(raw);
    final today = _extractObject(data['today']);
    return AttendanceContext(
      companyName: (data['companyName'] ?? 'Smart Office').toString(),
      officeLatitude: _toDouble(data['officeLatitude']),
      officeLongitude: _toDouble(data['officeLongitude']),
      officeRadiusMeters: _toInt(data['officeRadiusMeters']) ?? 200,
      shiftName: data['shiftName']?.toString(),
      shiftStartTime: data['shiftStartTime']?.toString(),
      shiftEndTime: data['shiftEndTime']?.toString(),
      canCheckIn: _toBool(today['canCheckIn']),
      canCheckOut: _toBool(today['canCheckOut']),
      checkIn: today['checkIn']?.toString(),
      checkOut: today['checkOut']?.toString(),
      status: today['status']?.toString(),
      lateArrivalMinutes: _toInt(today['lateArrivalMinutes']) ?? 0,
      overtimeMinutes: _toInt(today['overtimeMinutes']) ?? 0,
    );
  }

  @override
  Future<List<AttendanceRecord>> getMyAttendance({
    String? fromDate,
    String? toDate,
  }) async {
    try {
      final queryParameters = <String, dynamic>{};
      if (fromDate != null && toDate != null) {
        queryParameters['fromDate'] = fromDate;
        queryParameters['toDate'] = toDate;
      }
      final response = await _dio.get<Map<String, dynamic>>(
        '/api/attendance/my',
        queryParameters: queryParameters.isEmpty ? null : queryParameters,
      );
      final raw = response.data;
      if (raw == null) return const [];
      final list = _extractList(raw);
      return list.map(_toRecord).toList();
    } on DioException {
      return const [];
    }
  }

  @override
  Future<CheckInResult> checkIn({
    required double latitude,
    required double longitude,
  }) async {
    try {
      await _dio.post<Map<String, dynamic>>(
        '/api/attendance/checkin',
        data: {'latitude': latitude, 'longitude': longitude},
      );
      return const CheckInResult(ok: true, message: 'Check-in successful.');
    } on DioException catch (e) {
      final serverMessage = e.response?.data is Map<String, dynamic>
          ? (e.response!.data['message']?.toString() ?? 'Check-in failed.')
          : 'Check-in failed.';
      return CheckInResult(ok: false, message: serverMessage);
    }
  }

  @override
  Future<CheckInResult> checkOut({
    required double latitude,
    required double longitude,
  }) async {
    try {
      await _dio.post<Map<String, dynamic>>(
        '/api/attendance/checkout',
        data: {'latitude': latitude, 'longitude': longitude},
      );
      return const CheckInResult(ok: true, message: 'Check-out successful.');
    } on DioException catch (e) {
      final serverMessage = e.response?.data is Map<String, dynamic>
          ? (e.response!.data['message']?.toString() ?? 'Check-out failed.')
          : 'Check-out failed.';
      return CheckInResult(ok: false, message: serverMessage);
    }
  }

  List<Map<String, dynamic>> _extractList(Map<String, dynamic> raw) {
    final maybeData = raw['data'];
    if (maybeData is List) {
      return maybeData.whereType<Map<String, dynamic>>().toList();
    }
    if (maybeData is Map<String, dynamic>) {
      final nested =
          maybeData['items'] ?? maybeData['records'] ?? maybeData['rows'];
      if (nested is List) {
        return nested.whereType<Map<String, dynamic>>().toList();
      }
    }
    return const [];
  }

  Map<String, dynamic> _extractObject(dynamic raw) {
    if (raw is Map<String, dynamic>) {
      final maybeData = raw['data'];
      if (maybeData is Map<String, dynamic>) {
        return maybeData;
      }
      return raw;
    }
    return const <String, dynamic>{};
  }

  bool _toBool(dynamic value) {
    if (value is bool) return value;
    if (value is num) return value != 0;
    if (value is String) {
      final normalized = value.trim().toLowerCase();
      return normalized == 'true' || normalized == '1' || normalized == 'yes';
    }
    return false;
  }

  int? _toInt(dynamic value) {
    if (value is int) return value;
    if (value is num) return value.toInt();
    return int.tryParse(value?.toString() ?? '');
  }

  double? _toDouble(dynamic value) {
    if (value is double) return value;
    if (value is num) return value.toDouble();
    return double.tryParse(value?.toString() ?? '');
  }

  AttendanceRecord _toRecord(Map<String, dynamic> json) {
    final date = (json['date'] ?? json['attendanceDate'] ?? '').toString();
    final isoDate = (json['isoDate'] ?? json['attendance_date'] ?? '')
        .toString();
    final checkIn = (json['checkIn'] ?? json['check_in'] ?? '--').toString();
    final checkOut = (json['checkOut'] ?? json['check_out'] ?? '--').toString();
    final status = (json['status'] ?? 'Unknown').toString();
    return AttendanceRecord(
      id: (json['id'] ?? '').toString().isEmpty ? null : json['id'].toString(),
      date: date,
      isoDate: isoDate.isEmpty ? null : isoDate,
      checkIn: checkIn,
      checkOut: checkOut,
      status: status,
      lateArrivalMinutes: _toInt(json['lateArrivalMinutes']) ?? 0,
      overtimeMinutes: _toInt(json['overtimeMinutes']) ?? 0,
      shiftName: json['shiftName']?.toString(),
      shiftStartTime: json['shiftStartTime']?.toString(),
      shiftEndTime: json['shiftEndTime']?.toString(),
    );
  }
}
