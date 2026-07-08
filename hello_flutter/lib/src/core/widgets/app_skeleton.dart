import 'package:flutter/material.dart';
import 'package:shimmer/shimmer.dart';
import 'package:pulsehr/src/core/design/app_colors.dart';
import 'package:pulsehr/src/core/design/app_radius.dart';
import 'package:pulsehr/src/core/design/app_spacing.dart';

class AppSkeleton extends StatelessWidget {
  final double width;
  final double height;
  final double? radius;

  const AppSkeleton({
    super.key,
    required this.width,
    required this.height,
    this.radius,
  });

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    final isDark = theme.brightness == Brightness.dark;

    final baseColor = isDark ? AppColors.surfaceVariantDark : const Color(0xFFE2E8F0);
    final highlightColor = isDark ? AppColors.surfaceDark : const Color(0xFFF1F5F9);

    return Shimmer.fromColors(
      baseColor: baseColor,
      highlightColor: highlightColor,
      child: Container(
        width: width,
        height: height,
        decoration: BoxDecoration(
          color: baseColor,
          borderRadius: radius != null ? BorderRadius.circular(radius!) : AppRadius.borderSM,
        ),
      ),
    );
  }

  static Widget card({double height = 120}) {
    return Padding(
      padding: const EdgeInsets.symmetric(horizontal: AppSpacing.lg, vertical: AppSpacing.sm),
      child: AppSkeleton(
        width: double.infinity,
        height: height,
        radius: AppRadius.lg,
      ),
    );
  }

  static Widget listTile() {
    return Padding(
      padding: const EdgeInsets.symmetric(horizontal: AppSpacing.lg, vertical: AppSpacing.sm),
      child: Row(
        children: [
          const AppSkeleton(width: 40, height: 40, radius: AppRadius.md),
          AppSpacing.gapW12,
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              mainAxisSize: MainAxisSize.min,
              children: [
                const AppSkeleton(width: 140, height: 16),
                AppSpacing.gapH8,
                const AppSkeleton(width: 80, height: 12),
              ],
            ),
          ),
          const AppSkeleton(width: 50, height: 20, radius: AppRadius.full),
        ],
      ),
    );
  }

  static Widget avatarRow() {
    return const Padding(
      padding: EdgeInsets.all(AppSpacing.lg),
      child: Row(
        children: [
          AppSkeleton(width: 50, height: 50, radius: AppRadius.full),
          AppSpacing.gapW16,
          Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            mainAxisSize: MainAxisSize.min,
            children: [
              AppSkeleton(width: 160, height: 18),
              AppSpacing.gapH8,
              AppSkeleton(width: 100, height: 14),
            ],
          ),
        ],
      ),
    );
  }
}
