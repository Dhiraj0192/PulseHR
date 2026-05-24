import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:pulsehr/src/core/session.dart';
import 'package:pulsehr/src/features/auth/auth_repository.dart';

class SessionController extends StateNotifier<AuthSession?> {
  SessionController(this._authRepository) : super(null);

  final AuthRepository _authRepository;

  bool _isRestoring = false;

  bool get isRestoring => _isRestoring;

  Future<void> restore() async {
    _isRestoring = true;
    try {
      final session = await _authRepository.restoreSession();
      state = (session != null && !session.isExpired) ? session : null;
    } finally {
      _isRestoring = false;
    }
  }

  Future<String?> signIn(String email, String password) async {
    try {
      final session = await _authRepository.login(
        email: email,
        password: password,
      );
      if (session == null || session.isExpired) {
        return 'Sign-in failed. Please try again.';
      }
      state = session;
      return null;
    } on AuthLoginException catch (error) {
      return error.message;
    } catch (_) {
      return 'Unable to sign in right now. Please try again.';
    }
  }

  Future<void> signOut() async {
    await _authRepository.logout();
    state = null;
  }
}
