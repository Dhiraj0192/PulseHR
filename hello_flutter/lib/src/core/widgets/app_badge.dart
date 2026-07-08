import 'package:flutter/material.dart';
import 'package:pulsehr/src/core/design/app_colors.dart';
import 'package:pulsehr/src/core/design/app_radius.dart';
import 'package:pulsehr/src/core/design/app_spacing.dart';

enum AppBadgeType { success, warning, danger, info, neutral }

class AppBadge extends StatelessWidget {
  final String label;
  final AppBadgeType type;
  final Color? backgroundColor;
  final Color? textColor;
  final IconData? icon;

  const AppBadge({
    super.key,
    required this.label,
    this.type = AppBadgeType.neutral,
    this.backgroundColor,
    this.textColor,
    this.icon,
  });

  const AppBadge.success({
    super.key,
    required this.label,
    this.backgroundColor,
    this.textColor,
    this.icon,
  }) : type = AppBadgeType.success;

  const AppBadge.warning({
    super.key,
    required this.label,
    this.backgroundColor,
    this.textColor,
    this.icon,
  }) : type = AppBadgeType.warning;

  const AppBadge.danger({
    super.key,
    required this.label,
    this.backgroundColor,
    this.textColor,
    this.icon,
  }) : type = AppBadgeType.danger;

  const AppBadge.info({
    super.key,
    required this.label,
    this.backgroundColor,
    this.textColor,
    this.icon,
  }) : type = AppBadgeType.info;

  const AppBadge.neutral({
    super.key,
    required this.label,
    this.backgroundColor,
    this.textColor,
    this.icon,
  }) : type = AppBadgeType.neutral;

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    final isDark = theme.brightness == Brightness.dark;

    Color? defaultBgColor;
    Color? defaultTextColor;

    switch (type) {
      case AppBadgeType.success:
        defaultBgColor = isDark ? AppColors.successContainerDark : AppColors.successContainerLight;
        defaultTextColor = isDark ? AppColors.onSuccessContainerDark : AppColors.onSuccessContainerLight;
        break;
      case AppBadgeType.warning:
        defaultBgColor = isDark ? AppColors.warningContainerDark : AppColors.warningContainerLight;
        defaultTextColor = isDark ? AppColors.onWarningContainerDark : AppColors.onWarningContainerLight;
        break;
      case AppBadgeType.danger:
        defaultBgColor = isDark ? AppColors.errorContainerDark : AppColors.errorContainerLight;
        defaultTextColor = isDark ? AppColors.onErrorContainerDark : AppColors.onErrorContainerLight;
        break;
      case AppBadgeType.info:
        defaultBgColor = isDark ? AppColors.infoContainerDark : AppColors.infoContainerLight;
        defaultTextColor = isDark ? AppColors.onInfoContainerDark : AppColors.onInfoContainerLight;
        break;
      case AppBadgeType.neutral:
        defaultBgColor = isDark ? AppColors.surfaceVariantDark : AppColors.surfaceVariantLight;
        defaultTextColor = isDark ? AppColors.onSurfaceDark : AppColors.onSurfaceLight;
        break;
    }

    final resolvedBg = backgroundColor ?? defaultBgColor;
    final resolvedText = textColor ?? defaultTextColor;

    return Container(
      padding: const EdgeInsets.symmetric(horizontal: AppSpacing.sm, vertical: AppSpacing.xs),
      decoration: BoxDecoration(
        color: resolvedBg,
        borderRadius: AppRadius.borderFull,
      ),
      child: Row(
        mainAxisSize: MainAxisSize.min,
        crossAxisAlignment: CrossAxisAlignment.center,
        children: [
          if (icon != null) ...[
            Icon(icon, size: 12, color: resolvedText),
            AppSpacing.gapW4,
          ],
          Text(
            label,
            style: theme.textTheme.labelMedium?.copyWith(
              color: resolvedText,
              fontWeight: FontWeight.w700,
              fontSize: 11,
            ),
          ),
        ],
      ),
    );
  }
}
