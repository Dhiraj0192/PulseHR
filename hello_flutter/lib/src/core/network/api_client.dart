import 'package:dio/dio.dart';
import 'package:pulsehr/src/core/config/app_config.dart';
import 'package:pulsehr/src/core/storage/token_storage.dart';

class ApiClient {
  ApiClient({required AppConfig config, required TokenStorage tokenStorage})
    : dio = Dio(
        BaseOptions(
          baseUrl: config.apiBaseUrl,
          connectTimeout: const Duration(seconds: 10),
          receiveTimeout: const Duration(seconds: 15),
          contentType: Headers.jsonContentType,
          responseType: ResponseType.json,
        ),
      ) {
    dio.interceptors.add(
      InterceptorsWrapper(
        onRequest: (options, handler) async {
          final tokens = await tokenStorage.read();
          if (tokens != null) {
            options.headers['Authorization'] = 'Bearer ${tokens.accessToken}';
          }
          handler.next(options);
        },
      ),
    );
  }

  final Dio dio;
}
