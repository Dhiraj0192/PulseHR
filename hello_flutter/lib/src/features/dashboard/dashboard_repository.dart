import 'package:dio/dio.dart';
import 'package:pulsehr/src/core/models.dart';
import 'package:pulsehr/src/core/network/api_client.dart';

class DashboardSnapshot {
  final List<DashboardMetric> metrics;
  final String attendanceSummary;
  final List<AppAnnouncement> announcements;

  const DashboardSnapshot({
    required this.metrics,
    required this.attendanceSummary,
    required this.announcements,
  });
}

abstract class DashboardRepository {
  Future<DashboardSnapshot> getSnapshot();
}

class DioDashboardRepository implements DashboardRepository {
  DioDashboardRepository({required ApiClient apiClient}) : _dio = apiClient.dio;

  final Dio _dio;

  @override
  Future<DashboardSnapshot> getSnapshot() async {
    try {
      final results = await Future.wait([
        _dio.get<Map<String, dynamic>>('/api/attendance/team'),
        _dio.get<Map<String, dynamic>>('/api/leaves/calendar'),
        _dio.get<Map<String, dynamic>>('/api/payroll/forecast'),
        _dio.get<Map<String, dynamic>>('/api/announcements'),
      ]);

      final teamCount = _extractCount(results[0].data, fallback: 0);
      final leaveCount = _extractCount(results[1].data, fallback: 0);
      final forecast = _extractForecastAmount(results[2].data);
      final announcements = _extractAnnouncements(results[3].data);

      return DashboardSnapshot(
        metrics: [
          DashboardMetric(
            label: 'Team Attendance',
            value: '$teamCount',
            change: 'Live',
          ),
          DashboardMetric(
            label: 'Leave Records',
            value: '$leaveCount',
            change: 'Live',
          ),
          DashboardMetric(
            label: 'Payroll Forecast',
            value: forecast,
            change: 'Projected',
          ),
        ],
        attendanceSummary: 'Team attendance data synced from backend',
        announcements: announcements,
      );
    } on DioException {
      return DashboardSnapshot(
        metrics: const [],
        attendanceSummary: 'Unable to fetch attendance summary right now.',
        announcements: const [],
      );
    }
  }

  int _extractCount(Map<String, dynamic>? raw, {required int fallback}) {
    if (raw == null) return fallback;
    final data = raw['data'];
    if (data is List) return data.length;
    if (data is Map<String, dynamic>) {
      final items = data['items'] ?? data['records'] ?? data['rows'];
      if (items is List) return items.length;
      final total = data['total'] ?? data['count'];
      if (total is num) return total.toInt();
    }
    return fallback;
  }

  String _extractForecastAmount(Map<String, dynamic>? raw) {
    if (raw == null) return 'NPR 0';
    final data = (raw['data'] is Map<String, dynamic>)
        ? raw['data'] as Map<String, dynamic>
        : raw;
    final amount = data['amount'] ?? data['forecast'] ?? data['total'];
    if (amount == null) return 'NPR 0';
    return amount.toString();
  }

  List<AppAnnouncement> _extractAnnouncements(Map<String, dynamic>? raw) {
    if (raw == null) return const [];
    final data = raw['data'];
    if (data is! List) return const [];

    final items = <AppAnnouncement>[];
    for (final item in data) {
      if (item is! Map<String, dynamic>) continue;
      final title = (item['title'] ?? '').toString().trim();
      final message = (item['message'] ?? '').toString().trim();
      if (title.isEmpty && message.isEmpty) continue;
      final createdAt = DateTime.tryParse((item['createdAt'] ?? '').toString());
      items.add(
        AppAnnouncement(
          title: title.isEmpty ? 'Announcement' : title,
          message: message,
          createdAt: createdAt,
        ),
      );
    }
    return items;
  }
}
