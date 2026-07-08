import 'package:dio/dio.dart';
import 'package:pulsehr/src/core/network/api_client.dart';
import 'package:pulsehr/src/core/session.dart';
import 'package:pulsehr/src/core/storage/token_storage.dart';

class AuthLoginException implements Exception {
  final String message;

  const AuthLoginException(this.message);

  @override
  String toString() => message;
}

abstract class AuthRepository {
  Future<AuthSession?> login({required String email, required String password});
  Future<AuthSession?> restoreSession();
  Future<AuthSession?> refreshSession();

  Future<void> logout();
}

class DioAuthRepository implements AuthRepository {
  DioAuthRepository({
    required ApiClient apiClient,
    required TokenStorage tokenStorage,
  }) : _dio = apiClient.dio,
       _tokenStorage = tokenStorage;

  final Dio _dio;
  final TokenStorage _tokenStorage;

  @override
  Future<AuthSession?> login({
    required String email,
    required String password,
  }) async {
    try {
      final response = await _dio.post<Map<String, dynamic>>(
        '/api/auth/login',
        data: {'email': email.trim(), 'password': password},
      );
      return _parseAndPersistSession(response.data);
    } on DioException catch (error) {
      throw AuthLoginException(_friendlyLoginError(error));
    }
  }

  @override
  Future<AuthSession?> restoreSession() async {
    final tokens = await _tokenStorage.read();
    if (tokens == null) {
      return null;
    }
    return refreshSession();
  }

  @override
  Future<AuthSession?> refreshSession() async {
    final tokens = await _tokenStorage.read();
    if (tokens == null) {
      return null;
    }
    try {
      final response = await _dio.post<Map<String, dynamic>>(
        '/api/auth/refresh',
        data: {'refreshToken': tokens.refreshToken},
      );
      return _parseAndPersistSession(response.data);
    } on DioException {
      await _tokenStorage.clear();
      return null;
    }
  }

  @override
  Future<void> logout() async {
    try {
      final tokens = await _tokenStorage.read();
      await _dio.post<Map<String, dynamic>>(
        '/api/auth/logout',
        data: {'refreshToken': tokens?.refreshToken},
      );
    } on DioException {
      // Logout should still clear local tokens even if the request fails.
    } finally {
      await _tokenStorage.clear();
    }
  }

  Future<AuthSession?> _parseAndPersistSession(
    Map<String, dynamic>? raw,
  ) async {
    if (raw == null) return null;

    final container = (raw['data'] is Map<String, dynamic>)
        ? raw['data'] as Map<String, dynamic>
        : raw;
    final user = (container['user'] is Map<String, dynamic>)
        ? container['user'] as Map<String, dynamic>
        : const <String, dynamic>{};

    final accessToken = _extractString(
      container,
      candidates: ['accessToken', 'token'],
    );
    final refreshToken = _extractString(
      container,
      candidates: ['refreshToken'],
    );
    if (accessToken == null || refreshToken == null) {
      return null;
    }

    await _tokenStorage.save(
      AuthTokens(accessToken: accessToken, refreshToken: refreshToken),
    );

    final expiresIn = container['expiresIn'] as int? ?? 900;
    return AuthSession(
      userId: (user['id'] ?? user['_id'] ?? 'unknown').toString(),
      fullName: (user['fullName'] ?? user['name'] ?? 'Smart Office User').toString(),
      email: (user['email'] ?? '').toString(),
      role: _parseRole((user['role'] ?? '').toString()),
      companyId: (user['companyId'] ?? user['company_id'] ?? 'default')
          .toString(),
      expiresAt: DateTime.now().add(Duration(seconds: expiresIn)),
    );
  }

  String? _extractString(
    Map<String, dynamic> source, {
    required List<String> candidates,
  }) {
    for (final key in candidates) {
      final value = source[key];
      if (value is String && value.trim().isNotEmpty) {
        return value;
      }
    }
    return null;
  }

  UserRole _parseRole(String role) {
    final normalized = role.trim().toLowerCase().replaceAll(' ', '_');
    switch (normalized) {
      case 'super_admin':
        return UserRole.superAdmin;
      case 'manager':
        return UserRole.manager;
      case 'department_manager':
        return UserRole.departmentManager;
      case 'employee':
        return UserRole.employee;
      default:
        return UserRole.hrManager;
    }
  }

  String _friendlyLoginError(DioException error) {
    final statusCode = error.response?.statusCode;
    final serverMessage = error.response?.data is Map<String, dynamic>
        ? (error.response?.data as Map<String, dynamic>)['message']
        : null;
    if (statusCode == 401) {
      return 'Email or password is incorrect.';
    }
    if (serverMessage is String && serverMessage.trim().isNotEmpty) {
      return serverMessage.trim();
    }
    return 'Unable to reach the backend. Please check the server URL and try again.';
  }
}
