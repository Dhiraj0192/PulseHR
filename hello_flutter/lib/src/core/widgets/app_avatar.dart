import 'dart:convert';
import 'package:flutter/material.dart';
import 'package:pulsehr/src/core/design/app_colors.dart';
import 'package:pulsehr/src/core/design/app_radius.dart';

enum AppAvatarSize { xs, sm, md, lg, xl }

class AppAvatar extends StatelessWidget {
  final String? imageData;
  final String fullName;
  final AppAvatarSize size;
  final bool showPresence;
  final bool isOnline;

  const AppAvatar({
    super.key,
    required this.fullName,
    this.imageData,
    this.size = AppAvatarSize.md,
    this.showPresence = false,
    this.isOnline = false,
  });

  double get _dimension {
    switch (size) {
      case AppAvatarSize.xs:
        return 24.0;
      case AppAvatarSize.sm:
        return 32.0;
      case AppAvatarSize.md:
        return 48.0;
      case AppAvatarSize.lg:
        return 64.0;
      case AppAvatarSize.xl:
        return 88.0;
    }
  }

  String get _initials {
    if (fullName.trim().isEmpty) return '?';
    final parts = fullName.trim().split(RegExp(r'\s+'));
    if (parts.length >= 2) {
      return '${parts[0][0]}${parts[1][0]}'.toUpperCase();
    }
    return parts[0][0].toUpperCase();
  }

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    final isDark = theme.brightness == Brightness.dark;

    final dimension = _dimension;
    final radius = dimension / 2;

    ImageProvider? imageProvider;
    if (imageData != null && imageData!.startsWith('data:image')) {
      try {
        final parts = imageData!.split(',');
        if (parts.length >= 2) {
          final bytes = base64Decode(parts.last);
          imageProvider = MemoryImage(bytes);
        }
      } catch (_) {}
    }

    final initialsWidget = Container(
      width: dimension,
      height: dimension,
      decoration: BoxDecoration(
        color: isDark ? AppColors.primaryContainerDark : AppColors.primaryContainerLight,
        shape: BoxShape.circle,
      ),
      alignment: Alignment.center,
      child: Text(
        _initials,
        style: theme.textTheme.titleMedium?.copyWith(
          color: isDark ? AppColors.onPrimaryContainerDark : AppColors.onPrimaryContainerLight,
          fontWeight: FontWeight.w700,
          fontSize: dimension * 0.38,
        ),
      ),
    );

    Widget avatarWidget = Container(
      width: dimension,
      height: dimension,
      decoration: BoxDecoration(
        shape: BoxShape.circle,
        border: Border.all(
          color: isDark ? AppColors.borderDark : AppColors.borderLight,
          width: size == AppAvatarSize.xl ? 2 : 1,
        ),
      ),
      child: ClipRRect(
        borderRadius: AppRadius.borderFull,
        child: imageProvider != null
            ? Image(
                image: imageProvider,
                fit: BoxFit.cover,
                width: dimension,
                height: dimension,
                errorBuilder: (context, error, stackTrace) => initialsWidget,
              )
            : initialsWidget,
      ),
    );

    if (showPresence) {
      final presenceSize = dimension * 0.24;
      final presenceBorder = dimension * 0.05;

      return Stack(
        children: [
          avatarWidget,
          Positioned(
            right: 0,
            bottom: 0,
            child: Container(
              width: presenceSize,
              height: presenceSize,
              decoration: BoxDecoration(
                color: isOnline ? AppColors.success : AppColors.onSurfaceVariantLight,
                shape: BoxShape.circle,
                border: Border.all(
                  color: isDark ? AppColors.backgroundDark : AppColors.backgroundLight,
                  width: presenceBorder,
                ),
              ),
            ),
          ),
        ],
      );
    }

    return avatarWidget;
  }
}
