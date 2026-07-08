import 'package:dio/dio.dart';
import 'package:pulsehr/src/core/models.dart';
import 'package:pulsehr/src/core/network/api_client.dart';

abstract class SelfServiceRepository {
  Future<EmployeeProfile> getProfile();
  Future<void> uploadAvatar({required String dataUrl});
  Future<List<String>> getRequiredDocuments();
  Future<List<EmployeeDocument>> getDocuments();
  Future<void> uploadDocument({
    required String documentType,
    required String fileName,
    required String fileData,
  });
  Future<List<DirectoryEmployee>> getDirectory();
}

class DioSelfServiceRepository implements SelfServiceRepository {
  DioSelfServiceRepository({required ApiClient apiClient})
    : _dio = apiClient.dio;

  final Dio _dio;

  @override
  Future<EmployeeProfile> getProfile() async {
    try {
      final response = await _dio.get<Map<String, dynamic>>(
        '/api/employees/me',
      );
      final raw = response.data;
      if (raw == null) {
        return _emptyProfile;
      }
      final data = (raw['data'] is Map<String, dynamic>)
          ? raw['data'] as Map<String, dynamic>
          : raw;
      return EmployeeProfile(
        name: (data['name'] ?? data['fullName'] ?? 'Smart Office User').toString(),
        employeeCode: (data['employeeCode'] ?? data['code'] ?? '-').toString(),
        department: (data['department'] ?? '-').toString(),
        designation: (data['designation'] ?? '-').toString(),
        phone: (data['phone'] ?? '-').toString(),
        email: (data['email'] ?? '-').toString(),
        avatarImage: data['avatarImage']?.toString(),
        shiftName: (data['shiftName'] ?? '-').toString(),
        shiftStartTime: (data['shiftStartTime'] ?? '-').toString(),
        shiftEndTime: (data['shiftEndTime'] ?? '-').toString(),
        requiredDocuments: _parseStringList(
          data['requiredDocuments'],
          fallback: const ['Citizenship', 'CV', 'Certificates'],
        ),
      );
    } on DioException {
      return _emptyProfile;
    }
  }

  @override
  Future<void> uploadAvatar({required String dataUrl}) async {
    await _dio.put<Map<String, dynamic>>(
      '/api/employees/me/avatar',
      data: {'avatarImage': dataUrl},
    );
  }

  @override
  Future<List<String>> getRequiredDocuments() async {
    final response = await _dio.get<Map<String, dynamic>>(
      '/api/employees/required-documents',
    );
    final raw = response.data;
    final data = raw?['data'];
    return _parseStringList(
      data,
      fallback: const ['Citizenship', 'CV', 'Certificates'],
    );
  }

  @override
  Future<List<EmployeeDocument>> getDocuments() async {
    final response = await _dio.get<Map<String, dynamic>>(
      '/api/employees/documents',
    );
    final raw = response.data;
    final data = raw?['data'];
    if (data is! List) return const [];
    return data
        .whereType<Map<String, dynamic>>()
        .map(
          (row) => EmployeeDocument(
            id: row['id']?.toString() ?? '',
            documentType: row['documentType']?.toString() ?? 'Document',
            fileName: row['fileName']?.toString(),
            fileData: row['fileData']?.toString() ?? '',
            uploadedAt: row['uploadedAt']?.toString(),
          ),
        )
        .toList();
  }

  @override
  Future<void> uploadDocument({
    required String documentType,
    required String fileName,
    required String fileData,
  }) async {
    await _dio.post<Map<String, dynamic>>(
      '/api/employees/documents',
      data: {
        'documentType': documentType,
        'fileName': fileName,
        'fileData': fileData,
      },
    );
  }

  @override
  Future<List<DirectoryEmployee>> getDirectory() async {
    final response = await _dio.get<Map<String, dynamic>>(
      '/api/employees/directory',
    );
    final raw = response.data;
    final data = raw?['data'];
    if (data is! List) return const [];
    return data
        .whereType<Map<String, dynamic>>()
        .map(
          (row) => DirectoryEmployee(
            id: row['id']?.toString() ?? '',
            name: row['name']?.toString() ?? 'Unknown',
            avatarImage: row['avatarImage']?.toString(),
            email: row['email']?.toString() ?? '-',
            phone: row['phone']?.toString() ?? '-',
            location: row['location']?.toString() ?? '-',
            department: row['department']?.toString() ?? '-',
            managerName: row['managerName']?.toString(),
          ),
        )
        .toList();
  }

  List<String> _parseStringList(
    Object? value, {
    List<String> fallback = const [],
  }) {
    if (value is List) {
      final cleaned = value
          .map((item) => item?.toString().trim() ?? '')
          .where((item) => item.isNotEmpty)
          .toList();
      if (cleaned.isNotEmpty) return cleaned;
    }
    return fallback;
  }

  EmployeeProfile get _emptyProfile => const EmployeeProfile(
    name: 'Unknown',
    employeeCode: '-',
    department: '-',
    designation: '-',
    phone: '-',
    email: '-',
    requiredDocuments: ['Citizenship', 'CV', 'Certificates'],
    shiftName: '-',
    shiftStartTime: '-',
    shiftEndTime: '-',
  );
}
