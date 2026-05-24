import 'package:dio/dio.dart';
import 'package:pulsehr/src/core/models.dart';
import 'package:pulsehr/src/core/network/api_client.dart';

abstract class PerformanceRepository {
  Future<List<KpiProgress>> getKpis();
}

class DioPerformanceRepository implements PerformanceRepository {
  DioPerformanceRepository({required ApiClient apiClient})
    : _dio = apiClient.dio;

  final Dio _dio;

  @override
  Future<List<KpiProgress>> getKpis() async {
    try {
      final response = await _dio.get<Map<String, dynamic>>(
        '/api/performance/cycles',
      );
      final raw = response.data;
      if (raw == null) return const [];
      final list = _extractList(raw);
      return list.map(_toKpi).toList();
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
          maybeData['items'] ?? maybeData['kpis'] ?? maybeData['cycles'];
      if (nested is List) {
        return nested.whereType<Map<String, dynamic>>().toList();
      }
    }
    return const [];
  }

  KpiProgress _toKpi(Map<String, dynamic> json) {
    final title = (json['title'] ?? json['name'] ?? 'KPI').toString();
    final progressRaw = json['progress'] ?? json['progressPercent'] ?? 0;
    final progress = (progressRaw is num)
        ? progressRaw.toInt()
        : int.tryParse(progressRaw.toString()) ?? 0;
    return KpiProgress(title: title, progress: progress.clamp(0, 100));
  }
}
