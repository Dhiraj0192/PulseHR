class AuthTokens {
  final String accessToken;
  final String refreshToken;

  const AuthTokens({required this.accessToken, required this.refreshToken});
}

class TokenStorage {
  AuthTokens? _tokens;

  Future<void> save(AuthTokens tokens) async {
    _tokens = tokens;
  }

  Future<AuthTokens?> read() async {
    return _tokens;
  }

  Future<void> clear() async {
    _tokens = null;
  }
}
