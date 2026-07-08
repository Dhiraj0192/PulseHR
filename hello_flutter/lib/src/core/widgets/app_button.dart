import 'package:flutter/material.dart';
import 'package:pulsehr/src/core/design/app_colors.dart';
import 'package:pulsehr/src/core/design/app_radius.dart';
import 'package:pulsehr/src/core/design/app_spacing.dart';

enum AppButtonVariant { primary, secondary, outlined, ghost, destructive }

class AppButton extends StatelessWidget {
  final String label;
  final VoidCallback? onPressed;
  final AppButtonVariant variant;
  final bool isLoading;
  final IconData? icon;
  final bool fullWidth;

  const AppButton({
    super.key,
    required this.label,
    this.onPressed,
    this.variant = AppButtonVariant.primary,
    this.isLoading = false,
    this.icon,
    this.fullWidth = false,
  });

  const AppButton.primary({
    super.key,
    required this.label,
    this.onPressed,
    this.isLoading = false,
    this.icon,
    this.fullWidth = false,
  }) : variant = AppButtonVariant.primary;

  const AppButton.secondary({
    super.key,
    required this.label,
    this.onPressed,
    this.isLoading = false,
    this.icon,
    this.fullWidth = false,
  }) : variant = AppButtonVariant.secondary;

  const AppButton.outlined({
    super.key,
    required this.label,
    this.onPressed,
    this.isLoading = false,
    this.icon,
    this.fullWidth = false,
  }) : variant = AppButtonVariant.outlined;

  const AppButton.ghost({
    super.key,
    required this.label,
    this.onPressed,
    this.isLoading = false,
    this.icon,
    this.fullWidth = false,
  }) : variant = AppButtonVariant.ghost;

  const AppButton.destructive({
    super.key,
    required this.label,
    this.onPressed,
    this.isLoading = false,
    this.icon,
    this.fullWidth = false,
  }) : variant = AppButtonVariant.destructive;

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    final isDark = theme.brightness == Brightness.dark;

    Color? backgroundColor;
    Color? foregroundColor;
    BorderSide? borderSide;

    switch (variant) {
      case AppButtonVariant.primary:
        backgroundColor = isDark ? AppColors.primaryDark : AppColors.primaryLight;
        foregroundColor = isDark ? AppColors.onPrimaryDark : AppColors.onPrimaryLight;
        break;
      case AppButtonVariant.secondary:
        backgroundColor = isDark ? AppColors.surfaceVariantDark : AppColors.surfaceVariantLight;
        foregroundColor = isDark ? AppColors.onSurfaceDark : AppColors.onSurfaceLight;
        break;
      case AppButtonVariant.outlined:
        backgroundColor = Colors.transparent;
        foregroundColor = isDark ? AppColors.onSurfaceDark : AppColors.onSurfaceLight;
        borderSide = BorderSide(
          color: isDark ? AppColors.borderDark : AppColors.borderLight,
          width: 1.5,
        );
        break;
      case AppButtonVariant.ghost:
        backgroundColor = Colors.transparent;
        foregroundColor = isDark ? AppColors.onSurfaceDark : AppColors.onSurfaceLight;
        break;
      case AppButtonVariant.destructive:
        backgroundColor = isDark ? AppColors.errorContainerDark : AppColors.error;
        foregroundColor = isDark ? AppColors.onErrorContainerDark : Colors.white;
        break;
    }

    final buttonContent = Row(
      mainAxisSize: MainAxisSize.min,
      mainAxisAlignment: MainAxisAlignment.center,
      children: [
        if (isLoading) ...[
          SizedBox(
            width: 18,
            height: 18,
            child: CircularProgressIndicator(
              strokeWidth: 2,
              valueColor: AlwaysStoppedAnimation<Color>(foregroundColor ?? Colors.white),
            ),
          ),
          AppSpacing.gapW8,
        ] else if (icon != null) ...[
          Icon(icon, size: 18, color: foregroundColor),
          AppSpacing.gapW8,
        ],
        Text(
          label,
          style: theme.textTheme.labelLarge?.copyWith(
            color: foregroundColor,
            fontWeight: FontWeight.w700,
          ),
        ),
      ],
    );

    final isButtonEnabled = onPressed != null && !isLoading;

    final shape = AppRadius.shapeMD;

    Widget button;
    if (variant == AppButtonVariant.outlined) {
      button = OutlinedButton(
        onPressed: isButtonEnabled ? onPressed : null,
        style: OutlinedButton.styleFrom(
          foregroundColor: foregroundColor,
          side: borderSide,
          shape: shape,
          padding: const EdgeInsets.symmetric(vertical: 14, horizontal: 16),
        ),
        child: buttonContent,
      );
    } else if (variant == AppButtonVariant.ghost) {
      button = TextButton(
        onPressed: isButtonEnabled ? onPressed : null,
        style: TextButton.styleFrom(
          foregroundColor: foregroundColor,
          shape: shape,
          padding: const EdgeInsets.symmetric(vertical: 14, horizontal: 16),
        ),
        child: buttonContent,
      );
    } else {
      button = FilledButton(
        onPressed: isButtonEnabled ? onPressed : null,
        style: FilledButton.styleFrom(
          backgroundColor: backgroundColor,
          foregroundColor: foregroundColor,
          shape: shape,
          padding: const EdgeInsets.symmetric(vertical: 14, horizontal: 16),
          disabledBackgroundColor: isDark
              ? AppColors.surfaceVariantDark.withValues(alpha: 0.5)
              : AppColors.surfaceVariantLight.withValues(alpha: 0.5),
        ),
        child: buttonContent,
      );
    }

    if (fullWidth) {
      return SizedBox(
        width: double.infinity,
        child: button,
      );
    }

    return button;
  }
}
