import 'package:flutter/material.dart';
import 'package:pulsehr/src/core/design/app_colors.dart';
import 'package:pulsehr/src/core/design/app_radius.dart';
import 'package:pulsehr/src/core/design/app_spacing.dart';
import 'package:pulsehr/src/core/design/app_typography.dart';

class RealHrTheme {
  RealHrTheme._();

  static ThemeData get lightTheme {
    return ThemeData(
      useMaterial3: true,
      brightness: Brightness.light,
      colorScheme: const ColorScheme.light(
        primary: AppColors.primaryLight,
        onPrimary: AppColors.onPrimaryLight,
        primaryContainer: AppColors.primaryContainerLight,
        onPrimaryContainer: AppColors.onPrimaryContainerLight,
        surface: AppColors.surfaceLight,
        onSurface: AppColors.onSurfaceLight,
        surfaceContainerLowest: AppColors.surfaceVariantLight,
        onSurfaceVariant: AppColors.onSurfaceVariantLight,
        error: AppColors.error,
        errorContainer: AppColors.errorContainerLight,
        onErrorContainer: AppColors.onErrorContainerLight,
      ),
      scaffoldBackgroundColor: AppColors.backgroundLight,
      appBarTheme: AppBarTheme(
        centerTitle: false,
        backgroundColor: AppColors.backgroundLight,
        foregroundColor: AppColors.onBackgroundLight,
        elevation: 0,
        titleTextStyle: AppTypography.titleLarge.copyWith(
          color: AppColors.onBackgroundLight,
        ),
      ),
      textTheme: TextTheme(
        displayMedium: AppTypography.display,
        headlineMedium: AppTypography.headline,
        titleLarge: AppTypography.titleLarge,
        titleMedium: AppTypography.titleMedium,
        titleSmall: AppTypography.titleSmall,
        bodyLarge: AppTypography.bodyLarge,
        bodyMedium: AppTypography.bodyMedium,
        bodySmall: AppTypography.bodySmall,
        labelLarge: AppTypography.labelLarge,
        labelMedium: AppTypography.labelMedium,
      ),
      cardTheme: CardThemeData(
        color: AppColors.surfaceLight,
        elevation: 0,
        shape: AppRadius.shapeLG,
        margin: const EdgeInsets.symmetric(horizontal: AppSpacing.lg, vertical: AppSpacing.sm),
      ),
      chipTheme: ChipThemeData(
        backgroundColor: AppColors.surfaceVariantLight,
        labelStyle: AppTypography.labelMedium.copyWith(color: AppColors.onSurfaceLight),
        shape: AppRadius.shapeFull,
        side: const BorderSide(color: AppColors.borderLight, width: 1.0),
      ),
      inputDecorationTheme: InputDecorationTheme(
        filled: true,
        fillColor: AppColors.surfaceLight,
        hintStyle: AppTypography.bodyMedium.copyWith(color: AppColors.onSurfaceVariantLight),
        border: AppRadius.borderMD.letBorder(AppColors.borderLight),
        enabledBorder: AppRadius.borderMD.letBorder(AppColors.borderLight),
        focusedBorder: AppRadius.borderMD.letBorder(AppColors.primaryLight, width: 1.5),
        errorBorder: AppRadius.borderMD.letBorder(AppColors.error, width: 1.5),
        focusedErrorBorder: AppRadius.borderMD.letBorder(AppColors.error, width: 1.5),
      ),
      navigationBarTheme: NavigationBarThemeData(
        backgroundColor: AppColors.surfaceLight,
        indicatorColor: AppColors.primaryContainerLight,
        labelBehavior: NavigationDestinationLabelBehavior.alwaysShow,
        labelTextStyle: WidgetStateProperty.resolveWith((states) {
          final selected = states.contains(WidgetState.selected);
          return AppTypography.labelMedium.copyWith(
            fontWeight: selected ? FontWeight.w700 : FontWeight.w500,
            color: selected ? AppColors.primaryLight : AppColors.onSurfaceVariantLight,
          );
        }),
      ),
    );
  }

  static ThemeData get darkTheme {
    return ThemeData(
      useMaterial3: true,
      brightness: Brightness.dark,
      colorScheme: const ColorScheme.dark(
        primary: AppColors.primaryDark,
        onPrimary: AppColors.onPrimaryDark,
        primaryContainer: AppColors.primaryContainerDark,
        onPrimaryContainer: AppColors.onPrimaryContainerDark,
        surface: AppColors.surfaceDark,
        onSurface: AppColors.onSurfaceDark,
        surfaceContainerLowest: AppColors.surfaceVariantDark,
        onSurfaceVariant: AppColors.onSurfaceVariantDark,
        error: AppColors.error,
        errorContainer: AppColors.errorContainerDark,
        onErrorContainer: AppColors.onErrorContainerDark,
      ),
      scaffoldBackgroundColor: AppColors.backgroundDark,
      appBarTheme: AppBarTheme(
        centerTitle: false,
        backgroundColor: AppColors.backgroundDark,
        foregroundColor: AppColors.onBackgroundDark,
        elevation: 0,
        titleTextStyle: AppTypography.titleLarge.copyWith(
          color: AppColors.onBackgroundDark,
        ),
      ),
      textTheme: TextTheme(
        displayMedium: AppTypography.display.copyWith(color: AppColors.onBackgroundDark),
        headlineMedium: AppTypography.headline.copyWith(color: AppColors.onBackgroundDark),
        titleLarge: AppTypography.titleLarge.copyWith(color: AppColors.onBackgroundDark),
        titleMedium: AppTypography.titleMedium.copyWith(color: AppColors.onBackgroundDark),
        titleSmall: AppTypography.titleSmall.copyWith(color: AppColors.onBackgroundDark),
        bodyLarge: AppTypography.bodyLarge.copyWith(color: AppColors.onBackgroundDark),
        bodyMedium: AppTypography.bodyMedium.copyWith(color: AppColors.onBackgroundDark),
        bodySmall: AppTypography.bodySmall.copyWith(color: AppColors.onBackgroundDark),
        labelLarge: AppTypography.labelLarge.copyWith(color: AppColors.onBackgroundDark),
        labelMedium: AppTypography.labelMedium.copyWith(color: AppColors.onBackgroundDark),
      ),
      cardTheme: CardThemeData(
        color: AppColors.surfaceDark,
        elevation: 0,
        shape: AppRadius.shapeLG,
        margin: const EdgeInsets.symmetric(horizontal: AppSpacing.lg, vertical: AppSpacing.sm),
      ),
      chipTheme: ChipThemeData(
        backgroundColor: AppColors.surfaceVariantDark,
        labelStyle: AppTypography.labelMedium.copyWith(color: AppColors.onSurfaceDark),
        shape: AppRadius.shapeFull,
        side: const BorderSide(color: AppColors.borderDark, width: 1.0),
      ),
      inputDecorationTheme: InputDecorationTheme(
        filled: true,
        fillColor: AppColors.surfaceDark,
        hintStyle: AppTypography.bodyMedium.copyWith(color: AppColors.onSurfaceVariantDark),
        border: AppRadius.borderMD.letBorder(AppColors.borderDark),
        enabledBorder: AppRadius.borderMD.letBorder(AppColors.borderDark),
        focusedBorder: AppRadius.borderMD.letBorder(AppColors.primaryDark, width: 1.5),
        errorBorder: AppRadius.borderMD.letBorder(AppColors.error, width: 1.5),
        focusedErrorBorder: AppRadius.borderMD.letBorder(AppColors.error, width: 1.5),
      ),
      navigationBarTheme: NavigationBarThemeData(
        backgroundColor: AppColors.surfaceDark,
        indicatorColor: AppColors.primaryContainerDark,
        labelBehavior: NavigationDestinationLabelBehavior.alwaysShow,
        labelTextStyle: WidgetStateProperty.resolveWith((states) {
          final selected = states.contains(WidgetState.selected);
          return AppTypography.labelMedium.copyWith(
            fontWeight: selected ? FontWeight.w700 : FontWeight.w500,
            color: selected ? AppColors.primaryDark : AppColors.onSurfaceVariantDark,
          );
        }),
      ),
    );
  }
}

extension BorderRadiusBorderExtension on BorderRadius {
  OutlineInputBorder letBorder(Color color, {double width = 1.0}) {
    return OutlineInputBorder(
      borderRadius: this,
      borderSide: BorderSide(color: color, width: width),
    );
  }
}
