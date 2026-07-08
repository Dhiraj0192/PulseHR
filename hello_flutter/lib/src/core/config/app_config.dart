class AppConfig {
  final String apiBaseUrl;

  const AppConfig({required this.apiBaseUrl});

  factory AppConfig.fromEnvironment() {
    return const AppConfig(
      apiBaseUrl: String.fromEnvironment(
        'REALHR_API_BASE_URL',
        defaultValue: 'http://localhost:3001',
      ),
    );
  }
}
