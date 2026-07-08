import 'package:flutter/material.dart';

class AppColors {
  AppColors._();

  // Primary & Brand (Slate Teal)
  static const Color primaryLight = Color(0xFF0F6B8A);
  static const Color primaryDark = Color(0xFF38BDF8);

  static const Color onPrimaryLight = Colors.white;
  static const Color onPrimaryDark = Color(0xFF0F172A);

  static const Color primaryContainerLight = Color(0xFFE0F2FE);
  static const Color primaryContainerDark = Color(0xFF075985);

  static const Color onPrimaryContainerLight = Color(0xFF0369A1);
  static const Color onPrimaryContainerDark = Color(0xFFE0F2FE);

  // Neutrals (Slate-based scale)
  static const Color backgroundLight = Color(0xFFF8FAFC); // Slate 50
  static const Color backgroundDark = Color(0xFF0F172A); // Slate 900

  static const Color surfaceLight = Colors.white;
  static const Color surfaceDark = Color(0xFF1E293B); // Slate 800

  static const Color surfaceVariantLight = Color(0xFFF1F5F9); // Slate 100
  static const Color surfaceVariantDark = Color(0xFF334155); // Slate 700

  static const Color onBackgroundLight = Color(0xFF0F172A); // Slate 900
  static const Color onBackgroundDark = Color(0xFFF8FAFC); // Slate 50

  static const Color onSurfaceLight = Color(0xFF1E293B); // Slate 800
  static const Color onSurfaceDark = Color(0xFFF1F5F9); // Slate 100

  static const Color onSurfaceVariantLight = Color(0xFF64748B); // Slate 500
  static const Color onSurfaceVariantDark = Color(0xFF94A3B8); // Slate 400

  static const Color borderLight = Color(0xFFE2E8F0); // Slate 200
  static const Color borderDark = Color(0xFF475569); // Slate 600

  // Semantic Colors
  // Success (Green)
  static const Color success = Color(0xFF10B981);
  static const Color successContainerLight = Color(0xFFD1FAE5);
  static const Color successContainerDark = Color(0xFF064E3B);
  static const Color onSuccessContainerLight = Color(0xFF065F46);
  static const Color onSuccessContainerDark = Color(0xFFD1FAE5);

  // Warning (Amber)
  static const Color warning = Color(0xFFF59E0B);
  static const Color warningContainerLight = Color(0xFFFEF3C7);
  static const Color warningContainerDark = Color(0xFF78350F);
  static const Color onWarningContainerLight = Color(0xFF92400E);
  static const Color onWarningContainerDark = Color(0xFFFEF3C7);

  // Error (Red)
  static const Color error = Color(0xFFEF4444);
  static const Color errorContainerLight = Color(0xFFFEE2E2);
  static const Color errorContainerDark = Color(0xFF7F1D1D);
  static const Color onErrorContainerLight = Color(0xFF991B1B);
  static const Color onErrorContainerDark = Color(0xFFFEE2E2);

  // Info (Blue)
  static const Color info = Color(0xFF3B82F6);
  static const Color infoContainerLight = Color(0xFFDBEAFE);
  static const Color infoContainerDark = Color(0xFF1E3A8A);
  static const Color onInfoContainerLight = Color(0xFF1E40AF);
  static const Color onInfoContainerDark = Color(0xFFDBEAFE);
}
