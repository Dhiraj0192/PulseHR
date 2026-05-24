import 'package:flutter/material.dart';
import 'package:flutter_secure_storage/flutter_secure_storage.dart';
import 'package:local_auth/local_auth.dart';

class LoginPage extends StatefulWidget {
  final Future<String?> Function(String email, String password) onSignIn;

  const LoginPage({super.key, required this.onSignIn});

  @override
  State<LoginPage> createState() => _LoginPageState();
}

class _LoginPageState extends State<LoginPage> {
  final _emailController = TextEditingController(text: 'hr.manager@realhr.com');
  final _passwordController = TextEditingController(text: 'Password@123');
  final _biometricAuth = LocalAuthentication();
  final _secureStorage = const FlutterSecureStorage();
  bool _isLoading = false;
  bool _isBiometricLoading = false;
  bool _biometricSupported = false;
  bool _biometricReady = false;
  String _biometricLabel = 'Checking biometrics...';
  String? _error;

  static const _savedEmailKey = 'realhr.saved_email';
  static const _savedPasswordKey = 'realhr.saved_password';

  @override
  void initState() {
    super.initState();
    _prepareBiometricSignIn();
  }

  @override
  void dispose() {
    _emailController.dispose();
    _passwordController.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      body: Container(
        decoration: const BoxDecoration(
          gradient: LinearGradient(
            begin: Alignment.topCenter,
            end: Alignment.bottomCenter,
            colors: [Color(0xFFE4F4FB), Color(0xFFF1FAFF), Color(0xFFFFFFFF)],
          ),
        ),
        child: SafeArea(
          child: Stack(
            children: [
              Positioned.fill(
                child: IgnorePointer(
                  child: Stack(
                    children: [
                      Positioned(
                        top: 70,
                        right: -30,
                        child: Container(
                          width: 190,
                          height: 190,
                          decoration: BoxDecoration(
                            color: const Color(
                              0xFF7FD8EA,
                            ).withValues(alpha: 0.18),
                            shape: BoxShape.circle,
                          ),
                        ),
                      ),
                      const Positioned(
                        top: 120,
                        left: 28,
                        child: Opacity(
                          opacity: 0.08,
                          child: Text(
                            'PULSEHR',
                            style: TextStyle(
                              fontSize: 74,
                              fontWeight: FontWeight.w900,
                              letterSpacing: 4,
                              color: Color(0xFF0C4B66),
                            ),
                          ),
                        ),
                      ),
                    ],
                  ),
                ),
              ),
              LayoutBuilder(
                builder: (context, constraints) {
                  return SingleChildScrollView(
                    keyboardDismissBehavior:
                        ScrollViewKeyboardDismissBehavior.onDrag,
                    padding: const EdgeInsets.fromLTRB(16, 18, 16, 24),
                    child: ConstrainedBox(
                      constraints: BoxConstraints(
                        minHeight: constraints.maxHeight - 32,
                      ),
                      child: Center(
                        child: ConstrainedBox(
                          constraints: const BoxConstraints(maxWidth: 440),
                          child: Card(
                            elevation: 0,
                            shape: RoundedRectangleBorder(
                              borderRadius: BorderRadius.circular(30),
                              side: BorderSide(
                                color: const Color(
                                  0xFFBEE6F2,
                                ).withValues(alpha: 0.55),
                              ),
                            ),
                            child: Padding(
                              padding: const EdgeInsets.all(24),
                              child: Column(
                                mainAxisSize: MainAxisSize.min,
                                crossAxisAlignment: CrossAxisAlignment.stretch,
                                children: [
                                  const _LoginCartoonHeader(),
                                  const SizedBox(height: 16),
                                  Row(
                                    children: [
                                      Container(
                                        width: 60,
                                        height: 60,
                                        decoration: BoxDecoration(
                                          borderRadius: BorderRadius.circular(
                                            18,
                                          ),
                                          boxShadow: [
                                            BoxShadow(
                                              color: const Color(
                                                0xFF0C4B66,
                                              ).withValues(alpha: 0.18),
                                              blurRadius: 20,
                                              offset: const Offset(0, 10),
                                            ),
                                          ],
                                        ),
                                        clipBehavior: Clip.antiAlias,
                                        child: Image.asset(
                                          'assets/branding/pulsehr_logo.png',
                                          fit: BoxFit.cover,
                                        ),
                                      ),
                                      const SizedBox(width: 14),
                                      Expanded(
                                        child: Column(
                                          crossAxisAlignment:
                                              CrossAxisAlignment.start,
                                          children: [
                                            FittedBox(
                                              fit: BoxFit.scaleDown,
                                              alignment: Alignment.centerLeft,
                                              child: Text(
                                                'PulseHR',
                                                style: Theme.of(context)
                                                    .textTheme
                                                    .headlineMedium
                                                    ?.copyWith(
                                                      fontWeight:
                                                          FontWeight.w900,
                                                    ),
                                              ),
                                            ),
                                            const Text(
                                              'Manage people with confidence',
                                              maxLines: 2,
                                              overflow: TextOverflow.ellipsis,
                                              style: TextStyle(
                                                color: Color(0xFF46606D),
                                                fontWeight: FontWeight.w500,
                                              ),
                                            ),
                                          ],
                                        ),
                                      ),
                                    ],
                                  ),
                                  const SizedBox(height: 18),
                                  Wrap(
                                    spacing: 8,
                                    runSpacing: 8,
                                    children: const [
                                      _Tag(
                                        icon: Icons.fingerprint_rounded,
                                        label: 'Attendance',
                                      ),
                                      _Tag(
                                        icon: Icons.request_page_rounded,
                                        label: 'Leave',
                                      ),
                                      _Tag(
                                        icon: Icons.payments_rounded,
                                        label: 'Payroll',
                                      ),
                                    ],
                                  ),
                                  const SizedBox(height: 20),
                                  TextField(
                                    controller: _emailController,
                                    keyboardType: TextInputType.emailAddress,
                                    decoration: const InputDecoration(
                                      labelText: 'Email',
                                      prefixIcon: Icon(
                                        Icons.mail_outline_rounded,
                                      ),
                                    ),
                                  ),
                                  const SizedBox(height: 12),
                                  TextField(
                                    controller: _passwordController,
                                    obscureText: true,
                                    decoration: const InputDecoration(
                                      labelText: 'Password',
                                      prefixIcon: Icon(
                                        Icons.lock_outline_rounded,
                                      ),
                                    ),
                                  ),
                                  if (_error != null) ...[
                                    const SizedBox(height: 10),
                                    Text(
                                      _error!,
                                      style: TextStyle(
                                        color: Theme.of(
                                          context,
                                        ).colorScheme.error,
                                        fontWeight: FontWeight.w600,
                                      ),
                                    ),
                                  ],
                                  const SizedBox(height: 18),
                                  FilledButton.icon(
                                    onPressed: _isLoading
                                        ? null
                                        : () => _handleSignIn(
                                            saveForBiometric: true,
                                          ),
                                    icon: _isLoading
                                        ? const SizedBox(
                                            width: 16,
                                            height: 16,
                                            child: CircularProgressIndicator(
                                              strokeWidth: 2,
                                            ),
                                          )
                                        : const Icon(Icons.login_rounded),
                                    label: Text(
                                      _isLoading ? 'Signing In...' : 'Sign In',
                                    ),
                                  ),
                                  const SizedBox(height: 10),
                                  TextButton.icon(
                                    onPressed:
                                        (_isBiometricLoading ||
                                            !_biometricSupported)
                                        ? null
                                        : _handleBiometricAction,
                                    icon: _isBiometricLoading
                                        ? const SizedBox(
                                            width: 16,
                                            height: 16,
                                            child: CircularProgressIndicator(
                                              strokeWidth: 2,
                                            ),
                                          )
                                        : const Icon(Icons.fingerprint_rounded),
                                    label: Text(_biometricLabel),
                                  ),
                                ],
                              ),
                            ),
                          ),
                        ),
                      ),
                    ),
                  );
                },
              ),
            ],
          ),
        ),
      ),
    );
  }

  Future<void> _prepareBiometricSignIn() async {
    try {
      final canCheck = await _biometricAuth.canCheckBiometrics;
      final supported = await _biometricAuth.isDeviceSupported();
      final available = await _biometricAuth.getAvailableBiometrics();
      final savedEmail = await _secureStorage.read(key: _savedEmailKey);
      final savedPassword = await _secureStorage.read(key: _savedPasswordKey);
      if (savedEmail != null && savedEmail.trim().isNotEmpty) {
        _emailController.text = savedEmail;
      }
      if (!mounted) return;
      final hasSavedCredentials =
          (savedEmail ?? '').trim().isNotEmpty &&
          (savedPassword ?? '').trim().isNotEmpty;
      final hasEnrolledBiometric = available.isNotEmpty;
      final deviceSupportsBiometric =
          supported || canCheck || hasEnrolledBiometric;
      setState(() {
        _biometricSupported = deviceSupportsBiometric;
        _biometricReady = deviceSupportsBiometric && hasSavedCredentials;
        _biometricLabel = !deviceSupportsBiometric
            ? 'Biometrics unavailable'
            : hasSavedCredentials
            ? 'Use Biometrics'
            : hasEnrolledBiometric
            ? 'Enable Biometrics'
            : 'Set up fingerprint first';
      });
    } catch (_) {
      if (!mounted) return;
      setState(() {
        _biometricSupported = false;
        _biometricReady = false;
        _biometricLabel = 'Biometrics unavailable';
      });
    }
  }

  Future<void> _handleSignIn({required bool saveForBiometric}) async {
    setState(() {
      _isLoading = true;
      _error = null;
    });
    final error = await widget.onSignIn(
      _emailController.text,
      _passwordController.text,
    );
    if (!mounted) return;
    setState(() {
      _isLoading = false;
      if (error != null && error.trim().isNotEmpty) {
        _error = error;
      }
    });
    if (error == null && saveForBiometric) {
      await _secureStorage.write(
        key: _savedEmailKey,
        value: _emailController.text.trim(),
      );
      await _secureStorage.write(
        key: _savedPasswordKey,
        value: _passwordController.text,
      );
      await _prepareBiometricSignIn();
      if (!mounted) return;
      ScaffoldMessenger.of(context).showSnackBar(
        const SnackBar(
          content: Text(
            'Biometric quick sign-in is now enabled on this device.',
          ),
        ),
      );
    }
  }

  Future<void> _handleBiometricAction() async {
    if (_biometricReady) {
      await _signInWithBiometrics();
      return;
    }

    if (!_biometricSupported) {
      setState(() {
        _error =
            'This device does not support biometric or secure device authentication.';
      });
      return;
    }

    if (_emailController.text.trim().isEmpty ||
        _passwordController.text.trim().isEmpty) {
      setState(() {
        _error =
            'Enter your email and password first, then tap Enable Biometrics.';
      });
      return;
    }

    try {
      setState(() {
        _isBiometricLoading = true;
        _error = null;
      });

      final authenticated = await _biometricAuth.authenticate(
        localizedReason: 'Confirm to enable biometric sign in for PulseHR',

        options: const AuthenticationOptions(
          biometricOnly: false,
          stickyAuth: true,
        ),
      );
      if (!authenticated) {
        if (!mounted) return;
        setState(() => _isBiometricLoading = false);
        return;
      }

      await _handleSignIn(saveForBiometric: true);
    } catch (_) {
      if (!mounted) return;
      setState(() {
        _error = 'Unable to enable biometrics right now. Please try again.';
        _isBiometricLoading = false;
      });
      return;
    }

    if (!mounted) return;
    setState(() => _isBiometricLoading = false);
  }

  Future<void> _signInWithBiometrics() async {
    try {
      setState(() {
        _isBiometricLoading = true;
        _error = null;
      });
      final savedEmail = await _secureStorage.read(key: _savedEmailKey);
      final savedPassword = await _secureStorage.read(key: _savedPasswordKey);
      if ((savedEmail ?? '').isEmpty || (savedPassword ?? '').isEmpty) {
        if (!mounted) return;
        setState(() {
          _isBiometricLoading = false;
          _error =
              'Use email and password once first to enable biometric sign in.';
        });
        return;
      }

      final authenticated = await _biometricAuth.authenticate(
        localizedReason: 'Authenticate to access your PulseHR workspace',

        options: const AuthenticationOptions(
          biometricOnly: false,
          stickyAuth: true,
        ),
      );
      if (!authenticated) {
        if (!mounted) return;
        setState(() => _isBiometricLoading = false);
        return;
      }

      _emailController.text = savedEmail!;
      _passwordController.text = savedPassword!;
      await _handleSignIn(saveForBiometric: false);
    } catch (_) {
      if (!mounted) return;
      setState(() {
        _isBiometricLoading = false;
        _error = 'Biometric sign in failed. Please use your password.';
      });
      return;
    }
    if (!mounted) return;
    setState(() => _isBiometricLoading = false);
  }
}

class _Tag extends StatelessWidget {
  final IconData icon;
  final String label;

  const _Tag({required this.icon, required this.label});

  @override
  Widget build(BuildContext context) {
    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 8),
      decoration: BoxDecoration(
        color: const Color(0xFFEAF3F8),
        borderRadius: BorderRadius.circular(12),
      ),
      child: Row(
        mainAxisSize: MainAxisSize.min,
        children: [
          Icon(icon, size: 16, color: const Color(0xFF0E607D)),
          const SizedBox(width: 6),
          Text(label, style: const TextStyle(fontWeight: FontWeight.w600)),
        ],
      ),
    );
  }
}

class _LoginCartoonHeader extends StatelessWidget {
  const _LoginCartoonHeader();

  @override
  Widget build(BuildContext context) {
    return SizedBox(
      height: 180,
      child: Stack(
        children: [
          Positioned(
            left: 0,
            right: 0,
            bottom: 18,
            child: Container(
              height: 96,
              decoration: BoxDecoration(
                gradient: LinearGradient(
                  colors: [
                    const Color(0xFFDDF5FB),
                    const Color(0xFFC9EDF7).withValues(alpha: 0.72),
                  ],
                ),
                borderRadius: BorderRadius.circular(28),
              ),
            ),
          ),
          const Positioned(
            left: 8,
            top: 24,
            child: _DeskScenePerson(
              skin: Color(0xFFE0AB88),
              shirt: Color(0xFF0D7A96),
              hair: Color(0xFF173042),
            ),
          ),
          const Positioned(
            right: 6,
            top: 16,
            child: _DeskScenePerson(
              skin: Color(0xFFD69B74),
              shirt: Color(0xFFF5A623),
              hair: Color(0xFF2F2A30),
            ),
          ),
          Positioned(
            left: 70,
            top: 34,
            child: Container(
              width: 148,
              height: 102,
              decoration: BoxDecoration(
                color: Colors.white,
                borderRadius: BorderRadius.circular(26),
                boxShadow: [
                  BoxShadow(
                    color: const Color(0xFF0C4B66).withValues(alpha: 0.1),
                    blurRadius: 22,
                    offset: const Offset(0, 12),
                  ),
                ],
              ),
              child: Column(
                children: [
                  Container(
                    height: 18,
                    margin: const EdgeInsets.fromLTRB(16, 18, 16, 14),
                    decoration: BoxDecoration(
                      color: const Color(0xFFE7F5FB),
                      borderRadius: BorderRadius.circular(999),
                    ),
                  ),
                  Container(
                    height: 50,
                    margin: const EdgeInsets.symmetric(horizontal: 18),
                    decoration: BoxDecoration(
                      color: const Color(0xFFD7EFF7),
                      borderRadius: BorderRadius.circular(18),
                    ),
                    child: const Row(
                      mainAxisAlignment: MainAxisAlignment.spaceEvenly,
                      children: [
                        Icon(
                          Icons.fingerprint_rounded,
                          color: Color(0xFF0D7A96),
                        ),
                        Icon(Icons.payments_rounded, color: Color(0xFF0D7A96)),
                        Icon(Icons.badge_rounded, color: Color(0xFF0D7A96)),
                      ],
                    ),
                  ),
                ],
              ),
            ),
          ),
        ],
      ),
    );
  }
}

class _DeskScenePerson extends StatelessWidget {
  const _DeskScenePerson({
    required this.skin,
    required this.shirt,
    required this.hair,
  });

  final Color skin;
  final Color shirt;
  final Color hair;

  @override
  Widget build(BuildContext context) {
    return SizedBox(
      width: 92,
      height: 124,
      child: Stack(
        alignment: Alignment.topCenter,
        children: [
          Positioned(
            top: 10,
            child: Container(
              width: 38,
              height: 38,
              decoration: BoxDecoration(color: skin, shape: BoxShape.circle),
            ),
          ),
          Positioned(
            top: 2,
            child: Container(
              width: 42,
              height: 22,
              decoration: BoxDecoration(
                color: hair,
                borderRadius: const BorderRadius.vertical(
                  top: Radius.circular(18),
                  bottom: Radius.circular(10),
                ),
              ),
            ),
          ),
          Positioned(
            top: 44,
            child: Container(
              width: 58,
              height: 44,
              decoration: BoxDecoration(
                color: shirt,
                borderRadius: BorderRadius.circular(18),
              ),
            ),
          ),
          Positioned(
            top: 84,
            left: 28,
            child: Container(
              width: 12,
              height: 28,
              decoration: BoxDecoration(
                color: hair.withValues(alpha: 0.78),
                borderRadius: BorderRadius.circular(10),
              ),
            ),
          ),
          Positioned(
            top: 84,
            right: 28,
            child: Container(
              width: 12,
              height: 28,
              decoration: BoxDecoration(
                color: hair.withValues(alpha: 0.78),
                borderRadius: BorderRadius.circular(10),
              ),
            ),
          ),
        ],
      ),
    );
  }
}
