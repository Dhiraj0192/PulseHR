import 'package:dio/dio.dart';
import 'package:pulsehr/src/core/models.dart';
import 'package:pulsehr/src/core/network/api_client.dart';

abstract class TasksRepository {
  Future<List<AssignedTask>> getAssignedTasks();
  Future<TaskDetail?> getTaskDetail(String taskId);
  Future<String> startTask(String taskId);
  Future<String> updateChecklist({
    required String taskId,
    required String itemId,
    required bool isCompleted,
  });
  Future<String> submitTask({
    required String taskId,
    required String submissionNote,
    String? submissionAttachmentName,
    String? submissionAttachmentData,
    String? submissionAttachmentMimeType,
  });
}

class DioTasksRepository implements TasksRepository {
  DioTasksRepository({required ApiClient apiClient}) : _dio = apiClient.dio;

  final Dio _dio;

  @override
  Future<List<AssignedTask>> getAssignedTasks() async {
    try {
      final response = await _dio.get<Map<String, dynamic>>('/api/employees/tasks');
      final raw = response.data;
      if (raw == null) return const [];
      final list = _extractList(raw);
      return list.map(_toAssignedTask).toList();
    } on DioException {
      return const [];
    }
  }

  @override
  Future<TaskDetail?> getTaskDetail(String taskId) async {
    try {
      final response = await _dio.get<Map<String, dynamic>>('/api/employees/tasks/$taskId');
      final data = _extractObject(response.data);
      if (data.isEmpty) return null;
      final checklistRaw = data['checklist'];
      final checklist = checklistRaw is List
          ? checklistRaw.whereType<Map<String, dynamic>>().map(_toChecklistItem).toList()
          : const <TaskChecklistItem>[];
      return _toTaskDetail(data, checklist: checklist);
    } on DioException {
      return null;
    }
  }

  @override
  Future<String> startTask(String taskId) async {
    final response = await _dio.put<Map<String, dynamic>>('/api/employees/tasks/$taskId/start');
    return _extractMessage(response.data, fallback: 'Task marked in progress.');
  }

  @override
  Future<String> updateChecklist({
    required String taskId,
    required String itemId,
    required bool isCompleted,
  }) async {
    final response = await _dio.put<Map<String, dynamic>>(
      '/api/employees/tasks/$taskId/checklist/$itemId',
      data: {'isCompleted': isCompleted},
    );
    return _extractMessage(response.data, fallback: 'Checklist updated.');
  }

  @override
  Future<String> submitTask({
    required String taskId,
    required String submissionNote,
    String? submissionAttachmentName,
    String? submissionAttachmentData,
    String? submissionAttachmentMimeType,
  }) async {
    final response = await _dio.put<Map<String, dynamic>>(
      '/api/employees/tasks/$taskId/submit',
      data: {
        'submissionNote': submissionNote.trim(),
        'submissionAttachmentName': submissionAttachmentName,
        'submissionAttachmentData': submissionAttachmentData,
        'submissionAttachmentMimeType': submissionAttachmentMimeType,
      },
    );
    return _extractMessage(response.data, fallback: 'Task submitted for review.');
  }

  List<Map<String, dynamic>> _extractList(Map<String, dynamic> raw) {
    final maybeData = raw['data'];
    if (maybeData is List) {
      return maybeData.whereType<Map<String, dynamic>>().toList();
    }
    return const [];
  }

  Map<String, dynamic> _extractObject(Map<String, dynamic>? raw) {
    if (raw == null) return const <String, dynamic>{};
    final maybeData = raw['data'];
    if (maybeData is Map<String, dynamic>) {
      return maybeData;
    }
    return raw;
  }

  String _extractMessage(Map<String, dynamic>? raw, {required String fallback}) {
    final value = raw?['message'];
    if (value is String && value.trim().isNotEmpty) {
      return value.trim();
    }
    return fallback;
  }

  AssignedTask _toAssignedTask(Map<String, dynamic> json) {
    return AssignedTask(
      id: (json['id'] ?? '').toString(),
      title: (json['title'] ?? 'Task').toString(),
      description: (json['description'] ?? '').toString(),
      priority: (json['priority'] ?? 'Medium').toString(),
      dueAt: _toDateTime(json['dueAt']),
      status: (json['status'] ?? 'To Do').toString(),
      progressPercent: _toInt(json['progressPercent']) ?? 0,
      submissionNote: _nullableString(json['submissionNote']),
      submittedAt: _toDateTime(json['submittedAt']),
      completedAt: _toDateTime(json['completedAt']),
      qualityRating: _toDouble(json['qualityRating']),
      qualityFeedback: _nullableString(json['qualityFeedback']),
      createdAt: _toDateTime(json['createdAt']),
      departmentName: (json['departmentName'] ?? '-').toString(),
      creatorName: (json['creatorName'] ?? 'Manager').toString(),
      reviewerName: _nullableString(json['reviewerName']),
      checklistTotal: _toInt(json['checklistTotal']) ?? 0,
      checklistCompleted: _toInt(json['checklistCompleted']) ?? 0,
      requiresSubmissionAttachment: _toBool(json['requiresSubmissionAttachment']),
      taskAttachment: _toAttachmentInfo(
        name: json['taskAttachmentName'],
        data: json['taskAttachmentData'],
        mimeType: json['taskAttachmentMimeType'],
      ),
      submissionAttachment: _toAttachmentInfo(
        name: json['submissionAttachmentName'],
        data: json['submissionAttachmentData'],
        mimeType: json['submissionAttachmentMimeType'],
      ),
    );
  }

  TaskDetail _toTaskDetail(
    Map<String, dynamic> json, {
    required List<TaskChecklistItem> checklist,
  }) {
    return TaskDetail(
      id: (json['id'] ?? '').toString(),
      title: (json['title'] ?? 'Task').toString(),
      description: (json['description'] ?? '').toString(),
      priority: (json['priority'] ?? 'Medium').toString(),
      dueAt: _toDateTime(json['dueAt']),
      status: (json['status'] ?? 'To Do').toString(),
      progressPercent: _toInt(json['progressPercent']) ?? 0,
      submissionNote: _nullableString(json['submissionNote']),
      submittedAt: _toDateTime(json['submittedAt']),
      completedAt: _toDateTime(json['completedAt']),
      qualityRating: _toDouble(json['qualityRating']),
      qualityFeedback: _nullableString(json['qualityFeedback']),
      createdAt: _toDateTime(json['createdAt']),
      departmentName: (json['departmentName'] ?? '-').toString(),
      creatorName: (json['creatorName'] ?? 'Manager').toString(),
      reviewerName: _nullableString(json['reviewerName']),
      checklistTotal: checklist.length,
      checklistCompleted: checklist.where((item) => item.isCompleted).length,
      requiresSubmissionAttachment: _toBool(json['requiresSubmissionAttachment']),
      taskAttachment: _toAttachmentInfo(
        name: json['taskAttachmentName'],
        data: json['taskAttachmentData'],
        mimeType: json['taskAttachmentMimeType'],
      ),
      submissionAttachment: _toAttachmentInfo(
        name: json['submissionAttachmentName'],
        data: json['submissionAttachmentData'],
        mimeType: json['submissionAttachmentMimeType'],
      ),
      checklist: checklist,
    );
  }

  TaskChecklistItem _toChecklistItem(Map<String, dynamic> json) {
    return TaskChecklistItem(
      id: (json['id'] ?? '').toString(),
      title: (json['title'] ?? '').toString(),
      sortOrder: _toInt(json['sortOrder']) ?? 0,
      isCompleted: _toBool(json['isCompleted']),
      completedAt: _toDateTime(json['completedAt']),
    );
  }

  TaskAttachmentInfo _toAttachmentInfo({
    required dynamic name,
    required dynamic data,
    required dynamic mimeType,
  }) {
    return TaskAttachmentInfo(
      name: _nullableString(name),
      data: _nullableString(data),
      mimeType: _nullableString(mimeType),
    );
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

  bool _toBool(dynamic value) {
    if (value is bool) return value;
    if (value is num) return value != 0;
    final normalized = value?.toString().trim().toLowerCase();
    return normalized == 'true' || normalized == '1' || normalized == 'yes';
  }

  DateTime? _toDateTime(dynamic value) {
    final raw = value?.toString();
    if (raw == null || raw.trim().isEmpty) return null;
    return DateTime.tryParse(raw)?.toLocal();
  }

  String? _nullableString(dynamic value) {
    final text = value?.toString();
    if (text == null || text.trim().isEmpty || text.trim() == 'null') {
      return null;
    }
    return text;
  }
}
