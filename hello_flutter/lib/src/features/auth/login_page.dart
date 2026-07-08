import 'package:flutter/material.dart';
import 'package:flutter_secure_storage/flutter_secure_storage.dart';
import 'package:local_auth/local_auth.dart';
import 'package:pulsehr/src/core/design/app_colors.dart';
import 'package:pulsehr/src/core/design/app_radius.dart';
import 'package:pulsehr/src/core/design/app_spacing.dart';
import 'package:pulsehr/src/core/widgets/app_button.dart';
import 'package:pulsehr/src/core/widgets/app_badge.dart';
import 'package:pulsehr/src/core/widgets/app_text_field.dart';

class LoginPage extends StatefulWidget {
  final Future<String?> Function(String email, String password) onSignIn;

  const LoginPage({super.key, required this.onSignIn});

  @override
  State<LoginPage> createState() => _LoginPageState();
}

class _LoginPageState extends State<LoginPage> {
  final _emailController = TextEditingController(text: 'hr.manager@smartoffice.com');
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
    final theme = Theme.of(context);
    final isDark = theme.brightness == Brightness.dark;

    return Scaffold(
      body: Container(
        decoration: BoxDecoration(
          gradient: LinearGradient(
            begin: Alignment.topCenter,
            end: Alignment.bottomCenter,
            colors: isDark
                ? [AppColors.backgroundDark, const Color(0xFF1E293B)]
                : [const Color(0xFFE2E8F0), AppColors.backgroundLight],
          ),
        ),
        child: SafeArea(
          child: Center(
            child: SingleChildScrollView(
              padding: const EdgeInsets.symmetric(horizontal: AppSpacing.lg, vertical: AppSpacing.xl),
              child: ConstrainedBox(
                constraints: const BoxConstraints(maxWidth: 440),
                child: Card(
                  elevation: 0,
                  color: isDark ? AppColors.surfaceDark : AppColors.surfaceLight,
                  shape: RoundedRectangleBorder(
                    borderRadius: AppRadius.borderXL,
                    side: BorderSide(
                      color: isDark ? AppColors.borderDark : AppColors.borderLight,
                      width: 1.0,
                    ),
                  ),
                  child: Padding(
                    padding: const EdgeInsets.all(AppSpacing.xxl),
                    child: Column(
                      mainAxisSize: MainAxisSize.min,
                      crossAxisAlignment: CrossAxisAlignment.stretch,
                      children: [
                        const _LoginGraphicHeader(),
                        AppSpacing.gapH24,
                        Row(
                          children: [
                            Container(
                              width: 52,
                              height: 52,
                              decoration: BoxDecoration(
                                color: AppColors.primaryLight,
                                borderRadius: AppRadius.borderMD,
                              ),
                              alignment: Alignment.center,
                              child: Image.asset(
                                'assets/branding/pulsehr_logo.png',
                                fit: BoxFit.cover,
                                width: 52,
                                height: 52,
                                errorBuilder: (context, error, stackTrace) => const Icon(
                                  Icons.bolt,
                                  color: Colors.white,
                                  size: 28,
                                ),
                              ),
                            ),
                            AppSpacing.gapW16,
                            Expanded(
                              child: Column(
                                crossAxisAlignment: CrossAxisAlignment.start,
                                children: [
                                  Text(
                                    'Smart Office',
                                    style: theme.textTheme.headlineMedium?.copyWith(
                                      fontWeight: FontWeight.w900,
                                      letterSpacing: -0.5,
                                    ),
                                  ),
                                  Text(
                                    'Manage people with confidence',
                                    style: theme.textTheme.bodyMedium?.copyWith(
                                      color: isDark ? AppColors.onSurfaceVariantDark : AppColors.onSurfaceVariantLight,
                                    ),
                                  ),
                                ],
                              ),
                            ),
                          ],
                        ),
                        AppSpacing.gapH16,
                        const Wrap(
                          spacing: AppSpacing.sm,
                          runSpacing: AppSpacing.sm,
                          children: [
                            AppBadge.info(label: 'Attendance'),
                            AppBadge.success(label: 'Leave & Offs'),
                            AppBadge.neutral(label: 'Payroll'),
                          ],
                        ),
                        AppSpacing.gapH24,
                        AppTextField(
                          controller: _emailController,
                          label: 'Email Address',
                          hintText: 'Enter your email',
                          prefixIcon: Icons.mail_outline_rounded,
                          keyboardType: TextInputType.emailAddress,
                        ),
                        AppSpacing.gapH16,
                        AppTextField(
                          controller: _passwordController,
                          label: 'Password',
                          hintText: 'Enter your password',
                          prefixIcon: Icons.lock_outline_rounded,
                          isPassword: true,
                        ),
                        if (_error != null) ...[
                          AppSpacing.gapH12,
                          Text(
                            _error!,
                            style: theme.textTheme.bodySmall?.copyWith(
                              color: AppColors.error,
                              fontWeight: FontWeight.w600,
                            ),
                          ),
                        ],
                        AppSpacing.gapH24,
                        AppButton.primary(
                          label: _isLoading ? 'Signing In...' : 'Sign In',
                          isLoading: _isLoading,
                          icon: Icons.login_rounded,
                          onPressed: () => _handleSignIn(saveForBiometric: true),
                        ),
                        AppSpacing.gapH12,
                        AppButton.outlined(
                          label: _biometricLabel,
                          isLoading: _isBiometricLoading,
                          icon: Icons.fingerprint_rounded,
                          onPressed: (_isBiometricLoading || !_biometricSupported)
                              ? null
                              : _handleBiometricAction,
                        ),
                      ],
                    ),
                  ),
                ),
              ),
            ),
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
          (savedEmail ?? '').trim().isNotEmpty && (savedPassword ?? '').trim().isNotEmpty;
      final hasEnrolledBiometric = available.isNotEmpty;
      final deviceSupportsBiometric = supported || canCheck || hasEnrolledBiometric;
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
        _error = 'This device does not support biometric authentication.';
      });
      return;
    }

    if (_emailController.text.trim().isEmpty || _passwordController.text.trim().isEmpty) {
      setState(() {
        _error = 'Enter your credentials first, then tap Enable Biometrics.';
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
        _error = 'Unable to enable biometrics. Please try again.';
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
          _error = 'Use email and password once first to enable biometric sign in.';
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

class _LoginGraphicHeader extends StatelessWidget {
  const _LoginGraphicHeader();

  @override
  Widget build(BuildContext context) {
    final isDark = Theme.of(context).brightness == Brightness.dark;
    return Container(
      height: 120,
      decoration: BoxDecoration(
        color: isDark ? AppColors.surfaceVariantDark : AppColors.surfaceVariantLight,
        borderRadius: AppRadius.borderLG,
      ),
      alignment: Alignment.center,
      child: Stack(
        alignment: Alignment.center,
        children: [
          Icon(
            Icons.domain,
            size: 64,
            color: isDark ? AppColors.primaryContainerDark : AppColors.primaryContainerLight,
          ),
          Positioned(
            right: 20,
            bottom: 20,
            child: CircleAvatar(
              backgroundColor: AppColors.primaryLight,
              radius: 12,
              child: const Icon(Icons.bolt, color: Colors.white, size: 14),
            ),
          )
        ],
      ),
    );
  }
}
