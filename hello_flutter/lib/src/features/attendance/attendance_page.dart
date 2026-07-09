import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:flutter_map/flutter_map.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:geolocator/geolocator.dart';
import 'package:local_auth/local_auth.dart';
import 'package:local_auth/error_codes.dart' as auth_error;
import 'package:pulsehr/src/core/models.dart';
import 'package:pulsehr/src/core/providers.dart';
import 'package:latlong2/latlong.dart';
import 'package:share_plus/share_plus.dart';
import 'package:pulsehr/src/core/design/app_colors.dart';
import 'package:pulsehr/src/core/design/app_radius.dart';
import 'package:pulsehr/src/core/design/app_spacing.dart';
import 'package:pulsehr/src/core/widgets/app_button.dart';
import 'package:pulsehr/src/core/widgets/app_card.dart';
import 'package:pulsehr/src/core/widgets/app_badge.dart';
import 'package:pulsehr/src/core/widgets/app_text_field.dart';

class AttendancePage extends ConsumerStatefulWidget {
  const AttendancePage({super.key});

  @override
  ConsumerState<AttendancePage> createState() => _AttendancePageState();
}

class _AttendancePageState extends ConsumerState<AttendancePage> {
  final _biometricAuth = LocalAuthentication();
  AttendanceContext? _context;
  Position? _position;
  List<AttendanceRecord> _records = const [];
  DateTime? _fromDate;
  DateTime? _toDate;
  String _searchQuery = '';
  String? _error;
  bool _loading = true;
  bool _loadingHistory = false;
  bool _checkingIn = false;
  bool _checkingOut = false;
  bool _permissionDenied = false;

  @override
  void initState() {
    super.initState();
    _loadAll();
  }

  Future<void> _loadAll({bool reloadHistory = true}) async {
    if (mounted) {
      setState(() {
        if (_context == null) _loading = true;
        if (reloadHistory) _loadingHistory = true;
        _error = null;
      });
    }

    final repo = ref.read(attendanceRepositoryProvider);
    try {
      final results = await Future.wait([
        repo.getContext(),
        _resolvePosition(),
        if (reloadHistory)
          repo.getMyAttendance(
            fromDate: _fromDateText(),
            toDate: _toDateText(),
          ),
      ]);
      if (!mounted) return;
      setState(() {
        _context = results[0] as AttendanceContext;
        _position = results[1] as Position?;
        if (reloadHistory) {
          _records = results[2] as List<AttendanceRecord>;
        }
        _permissionDenied = false;
        _loading = false;
        _loadingHistory = false;
      });
    } catch (error) {
      if (!mounted) return;
      setState(() {
        _error = error.toString();
        _loading = false;
        _loadingHistory = false;
      });
    }
  }

  Future<Position?> _resolvePosition() async {
    if (!await Geolocator.isLocationServiceEnabled()) {
      throw StateError('Location services are turned off.');
    }
    var permission = await Geolocator.checkPermission();
    if (permission == LocationPermission.denied) {
      permission = await Geolocator.requestPermission();
    }
    if (permission == LocationPermission.denied ||
        permission == LocationPermission.deniedForever) {
      if (mounted) {
        setState(() => _permissionDenied = true);
      }
      return null;
    }
    return Geolocator.getCurrentPosition(
      locationSettings: const LocationSettings(accuracy: LocationAccuracy.high),
    );
  }

  String? _fromDateText() => _fromDate?.toIso8601String().split('T').first;
  String? _toDateText() => _toDate?.toIso8601String().split('T').first;

  String _formatDisplayDate(DateTime date) {
    const months = [
      'Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun',
      'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'
    ];
    return '${months[date.month - 1]} ${date.day}, ${date.year}';
  }

  double? get _distanceMeters {
    final c = _context;
    final p = _position;
    if (c == null || p == null || c.officeLatitude == null || c.officeLongitude == null) {
      return null;
    }
    return Geolocator.distanceBetween(
      p.latitude,
      p.longitude,
      c.officeLatitude!,
      c.officeLongitude!,
    );
  }

  bool get _withinRadius {
    final c = _context;
    final d = _distanceMeters;
    if (c == null || d == null) return false;
    return d <= c.officeRadiusMeters;
  }

  bool get _hasOfficeLocation {
    final c = _context;
    return c?.officeLatitude != null && c?.officeLongitude != null;
  }

  List<AttendanceRecord> get _filteredRecords {
    final q = _searchQuery.trim().toLowerCase();
    if (q.isEmpty) return _records;
    return _records.where((record) {
      return record.date.toLowerCase().contains(q) ||
          record.checkIn.toLowerCase().contains(q) ||
          record.checkOut.toLowerCase().contains(q) ||
          record.status.toLowerCase().contains(q);
    }).toList();
  }

  AttendanceRecord? get _todayRecord {
    if (_records.isEmpty) return null;
    final todayIso = DateTime.now().toIso8601String().split('T').first;
    for (final record in _records) {
      final iso = record.isoDate ?? '';
      if (iso == todayIso || record.date.toLowerCase().contains(todayIso)) {
        return record;
      }
    }
    return null;
  }

  bool get _canCheckIn => _context?.canCheckIn ?? false;
  bool get _canCheckOut => _context?.canCheckOut ?? false;
  bool get _canSubmitAttendance => _hasOfficeLocation && _position != null && _withinRadius;

  String get _locationGateMessage {
    final c = _context;
    if (c == null) {
      return 'Loading office location...';
    }
    if (!_hasOfficeLocation) {
      return 'Admin has not configured the office location yet.';
    }
    if (_permissionDenied) {
      return 'Location permission is required to verify your position.';
    }
    if (_position == null) {
      return 'Fetching your current location...';
    }
    if (!_withinRadius) {
      final distance = _distanceMeters;
      if (distance == null) {
        return 'Unable to determine your distance from the office.';
      }
      return 'You are ${distance.toStringAsFixed(0)}m away from the office. Move closer to enable attendance.';
    }
    return 'Your current location matches the office location. Attendance is enabled.';
  }

  Future<void> _refreshLocation() async {
    final position = await _resolvePosition();
    if (!mounted) return;
    setState(() {
      _position = position;
    });
  }

  /// Verifies user identity via biometrics before attendance actions.
  /// Returns true if authenticated, false otherwise.
  Future<bool> _verifyBiometric(String reason) async {
    try {
      final canCheck = await _biometricAuth.canCheckBiometrics;
      final supported = await _biometricAuth.isDeviceSupported();
      if (!canCheck && !supported) {
        // Device has no biometric hardware — allow action without biometric
        return true;
      }

      final authenticated = await _biometricAuth.authenticate(
        localizedReason: reason,
        options: const AuthenticationOptions(
          biometricOnly: false,
          stickyAuth: true,
        ),
      );
      return authenticated;
    } on PlatformException catch (e) {
      if (!mounted) return false;
      String message;
      switch (e.code) {
        case auth_error.notEnrolled:
          message = 'No biometrics enrolled. Set up fingerprint or face in device settings.';
          break;
        case auth_error.lockedOut:
          message = 'Too many failed attempts. Biometrics temporarily locked.';
          break;
        case auth_error.permanentlyLockedOut:
          message = 'Biometrics permanently locked. Unlock device with PIN first.';
          break;
        case auth_error.passcodeNotSet:
          message = 'No device passcode set. Set up screen lock in settings.';
          break;
        default:
          message = 'Biometric verification failed. Please try again.';
          break;
      }
      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(
          content: Text(message),
          backgroundColor: AppColors.error,
        ),
      );
      return false;
    } catch (_) {
      return false;
    }
  }

  Future<void> _submitCheckIn() async {
    if (!_canSubmitAttendance) {
      ScaffoldMessenger.of(context).showSnackBar(SnackBar(content: Text(_locationGateMessage)));
      return;
    }

    // Verify identity via biometrics before check-in
    final verified = await _verifyBiometric('Verify your identity to check in');
    if (!verified) {
      if (!mounted) return;
      ScaffoldMessenger.of(context).showSnackBar(
        const SnackBar(
          content: Text('Identity verification required for check-in.'),
          backgroundColor: AppColors.error,
        ),
      );
      return;
    }
    if (!mounted) return;

    final position = _position ?? await _resolvePosition();
    if (position == null) {
      if (!mounted) return;
      ScaffoldMessenger.of(context).showSnackBar(
        const SnackBar(
          content: Text('Location permission is required for check-in.'),
        ),
      );
      return;
    }
    setState(() => _checkingIn = true);
    final result = await ref
        .read(attendanceRepositoryProvider)
        .checkIn(latitude: position.latitude, longitude: position.longitude);
    if (!mounted) return;
    setState(() => _checkingIn = false);
    ScaffoldMessenger.of(context).showSnackBar(
      SnackBar(
        content: Text(result.message),
        backgroundColor: result.ok ? AppColors.success : AppColors.error,
      ),
    );
    if (result.ok) {
      await _loadAll();
    }
  }

  Future<void> _submitCheckOut() async {
    if (!_canSubmitAttendance) {
      ScaffoldMessenger.of(context).showSnackBar(SnackBar(content: Text(_locationGateMessage)));
      return;
    }

    // Verify identity via biometrics before check-out
    final verified = await _verifyBiometric('Verify your identity to check out');
    if (!verified) {
      if (!mounted) return;
      ScaffoldMessenger.of(context).showSnackBar(
        const SnackBar(
          content: Text('Identity verification required for check-out.'),
          backgroundColor: AppColors.error,
        ),
      );
      return;
    }
    if (!mounted) return;

    final position = _position ?? await _resolvePosition();
    if (position == null) {
      if (!mounted) return;
      ScaffoldMessenger.of(context).showSnackBar(
        const SnackBar(
          content: Text('Location permission is required for check-out.'),
        ),
      );
      return;
    }
    setState(() => _checkingOut = true);
    final result = await ref
        .read(attendanceRepositoryProvider)
        .checkOut(latitude: position.latitude, longitude: position.longitude);
    if (!mounted) return;
    setState(() => _checkingOut = false);
    ScaffoldMessenger.of(context).showSnackBar(
      SnackBar(
        content: Text(result.message),
        backgroundColor: result.ok ? AppColors.success : AppColors.error,
      ),
    );
    if (result.ok) {
      await _loadAll();
    }
  }

  Future<void> _pickFromDate() async {
    final picked = await showDatePicker(
      context: context,
      firstDate: DateTime.now().subtract(const Duration(days: 365)),
      lastDate: DateTime.now(),
      initialDate: _fromDate ?? DateTime.now().subtract(const Duration(days: 7)),
    );
    if (picked != null) {
      setState(() => _fromDate = picked);
    }
  }

  Future<void> _pickToDate() async {
    final picked = await showDatePicker(
      context: context,
      firstDate: DateTime.now().subtract(const Duration(days: 365)),
      lastDate: DateTime.now(),
      initialDate: _toDate ?? DateTime.now(),
    );
    if (picked != null) {
      setState(() => _toDate = picked);
    }
  }

  Future<void> _applyFilters() async {
    if (_fromDate != null && _toDate != null && _fromDate!.isAfter(_toDate!)) {
      ScaffoldMessenger.of(context).showSnackBar(
        const SnackBar(content: Text('From date must be before to date.')),
      );
      return;
    }
    setState(() => _loadingHistory = true);
    final records = await ref
        .read(attendanceRepositoryProvider)
        .getMyAttendance(fromDate: _fromDateText(), toDate: _toDateText());
    if (!mounted) return;
    setState(() {
      _records = records;
      _loadingHistory = false;
    });
  }

  Future<void> _clearFilters() async {
    setState(() {
      _fromDate = null;
      _toDate = null;
      _searchQuery = '';
    });
    await _applyFilters();
  }

  Future<void> _exportAttendance() async {
    final rows = _filteredRecords;
    if (rows.isEmpty) {
      ScaffoldMessenger.of(context).showSnackBar(
        const SnackBar(content: Text('No records to export.')),
      );
      return;
    }
    final csv = StringBuffer()..writeln('Date,Check In,Check Out,Status');
    for (final row in rows) {
      csv.writeln(
        [
          _csvCell(row.date),
          _csvCell(row.checkIn),
          _csvCell(row.checkOut),
          _csvCell(row.status),
        ].join(','),
      );
    }
    await Share.share(csv.toString(), subject: 'Smart Office Attendance Export');
  }

  String _csvCell(String input) => '"${input.replaceAll('"', '""')}"';

  bool _hasTimeValue(String? raw) {
    if (raw == null) return false;
    final value = raw.trim();
    return value.isNotEmpty && value != '--';
  }

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    final isDark = theme.brightness == Brightness.dark;

    if (_loading) {
      return const Center(child: CircularProgressIndicator());
    }

    final c = _context;
    final todayRecord = _todayRecord;
    final currentStatus = todayRecord?.status ?? c?.status ?? 'Not checked in';
    final checkedInToday = _hasTimeValue(c?.checkIn) || _hasTimeValue(todayRecord?.checkIn);
    final checkedOutToday = _hasTimeValue(c?.checkOut) || _hasTimeValue(todayRecord?.checkOut);
    final isDayCompleted = checkedOutToday;
    final showCheckOut = !isDayCompleted && (_canCheckOut || checkedInToday);
    final canPressAction = !_checkingIn && !_checkingOut && _canSubmitAttendance && !isDayCompleted;
    final actionLabel = _checkingIn || _checkingOut
        ? 'Please wait...'
        : showCheckOut
            ? 'Check Out Now'
            : isDayCompleted
                ? 'Attendance Completed'
                : 'Check In Now';

    final rawShiftName = c?.shiftName?.trim() ?? '';
    final shiftName = rawShiftName.isNotEmpty ? rawShiftName : 'No shift assigned';

    final visibleRecords = _filteredRecords;
    final safeBottom = MediaQuery.of(context).padding.bottom;
    const collapsedSheetPeek = 140.0;

    return Stack(
      children: [
        Positioned.fill(
          child: SingleChildScrollView(
            padding: EdgeInsets.only(bottom: collapsedSheetPeek + safeBottom + 20),
            child: Padding(
              padding: const EdgeInsets.symmetric(horizontal: AppSpacing.lg, vertical: AppSpacing.md),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.stretch,
                children: [
                  Container(
                    width: double.infinity,
                    decoration: BoxDecoration(
                      gradient: LinearGradient(
                        colors: isDark
                            ? [AppColors.surfaceVariantDark, const Color(0xFF334155)]
                            : [const Color(0xFF0A4A62), const Color(0xFF2AA7C1)],
                      ),
                      borderRadius: AppRadius.borderLG,
                    ),
                    padding: const EdgeInsets.all(AppSpacing.lg),
                    child: Row(
                      children: [
                        CircleAvatar(
                          radius: 20,
                          backgroundColor: Colors.white.withValues(alpha: 0.16),
                          child: const Icon(Icons.fingerprint_rounded, color: Colors.white),
                        ),
                        AppSpacing.gapW12,
                        Expanded(
                          child: Text(
                            'Track your attendance in a clean, simple flow.',
                            style: theme.textTheme.titleMedium?.copyWith(
                              color: Colors.white,
                              fontWeight: FontWeight.w700,
                            ),
                          ),
                        ),
                      ],
                    ),
                  ),
                  AppSpacing.gapH12,
                  _OfficeMapCard(
                    officeLatitude: c?.officeLatitude,
                    officeLongitude: c?.officeLongitude,
                    officeRadiusMeters: c?.officeRadiusMeters ?? 200,
                    currentPosition: _position,
                  ),
                  AppSpacing.gapH12,
                  Row(
                    children: [
                      Expanded(
                        child: _SummaryCard(
                          label: 'Today Status',
                          value: currentStatus,
                          icon: Icons.verified_rounded,
                          accent: isDark ? AppColors.primaryDark : AppColors.primaryLight,
                        ),
                      ),
                      AppSpacing.gapW10,
                      Expanded(
                        child: _SummaryCard(
                          label: 'Assigned Shift',
                          value: shiftName,
                          icon: Icons.work_history_rounded,
                          accent: isDark ? AppColors.primaryDark : AppColors.primaryLight,
                        ),
                      ),
                    ],
                  ),
                  AppSpacing.gapH12,
                  AppCard(
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.stretch,
                      children: [
                        Text(
                          'Check In / Check Out',
                          style: theme.textTheme.titleMedium?.copyWith(fontWeight: FontWeight.w800),
                        ),
                        AppSpacing.gapH8,
                        Text(
                          isDayCompleted
                              ? 'You have already checked out today. Check-in will be available on the next day.'
                              : _locationGateMessage,
                          style: theme.textTheme.bodyMedium?.copyWith(
                            color: isDayCompleted
                                ? (isDark ? AppColors.onSurfaceVariantDark : AppColors.onSurfaceVariantLight)
                                : _canSubmitAttendance
                                    ? AppColors.success
                                    : AppColors.error,
                            fontWeight: FontWeight.w600,
                          ),
                        ),
                        AppSpacing.gapH16,
                        AppButton.primary(
                          label: actionLabel,
                          isLoading: _checkingIn || _checkingOut,
                          icon: showCheckOut ? Icons.logout_rounded : Icons.login_rounded,
                          onPressed: !canPressAction
                              ? null
                              : (showCheckOut ? _submitCheckOut : _submitCheckIn),
                          fullWidth: true,
                        ),
                        if (!_canSubmitAttendance && !isDayCompleted) ...[
                          AppSpacing.gapH8,
                          AppButton.outlined(
                            label: 'Refresh Current Location',
                            icon: Icons.my_location_rounded,
                            onPressed: _refreshLocation,
                            fullWidth: true,
                          ),
                        ],
                      ],
                    ),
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
                ],
              ),
            ),
          ),
        ),
        Align(
          alignment: Alignment.bottomCenter,
          child: DraggableScrollableSheet(
            initialChildSize: 0.18,
            minChildSize: 0.12,
            maxChildSize: 0.95,
            snap: false,
            expand: false,
            builder: (context, scrollController) {
              return Container(
                margin: const EdgeInsets.symmetric(horizontal: AppSpacing.sm),
                decoration: BoxDecoration(
                  color: isDark ? AppColors.surfaceDark : AppColors.surfaceLight,
                  borderRadius: const BorderRadius.vertical(
                    top: Radius.circular(26),
                  ),
                  border: Border.all(
                    color: isDark ? AppColors.borderDark : AppColors.borderLight,
                  ),
                  boxShadow: isDark
                      ? null
                      : [
                          BoxShadow(
                            color: Colors.black.withValues(alpha: 0.08),
                            blurRadius: 16,
                            offset: const Offset(0, -4),
                          ),
                        ],
                ),
                child: ListView(
                  controller: scrollController,
                  padding: EdgeInsets.zero,
                  children: [
                    AppSpacing.gapH8,
                    Center(
                      child: Container(
                        width: 48,
                        height: 5,
                        decoration: BoxDecoration(
                          color: isDark ? AppColors.borderDark : AppColors.borderLight,
                          borderRadius: AppRadius.borderFull,
                        ),
                      ),
                    ),
                    Padding(
                      padding: const EdgeInsets.fromLTRB(AppSpacing.lg, AppSpacing.md, AppSpacing.lg, AppSpacing.sm),
                      child: Row(
                        mainAxisAlignment: MainAxisAlignment.spaceBetween,
                        children: [
                          Text(
                            'Attendance History',
                            style: theme.textTheme.titleMedium?.copyWith(fontWeight: FontWeight.w800),
                          ),
                          Row(
                            children: [
                              TextButton.icon(
                                onPressed: _loadingHistory ? null : _exportAttendance,
                                icon: const Icon(Icons.upload_rounded, size: 18),
                                label: const Text('Export'),
                              ),
                              TextButton.icon(
                                onPressed: _loadingHistory ? null : _applyFilters,
                                icon: const Icon(Icons.filter_alt_rounded, size: 18),
                                label: Text(_loadingHistory ? 'Loading...' : 'Apply'),
                              ),
                            ],
                          ),
                        ],
                      ),
                    ),
                    Padding(
                      padding: const EdgeInsets.symmetric(horizontal: AppSpacing.lg),
                      child: AppTextField(
                        label: 'Search History',
                        hintText: 'Search date, check-in, or status',
                        prefixIcon: Icons.search_rounded,
                        onChanged: (value) => setState(() => _searchQuery = value),
                      ),
                    ),
                    AppSpacing.gapH12,
                    Padding(
                      padding: const EdgeInsets.symmetric(horizontal: AppSpacing.lg),
                      child: Row(
                        children: [
                          Expanded(
                            child: _DateBox(
                              label: 'From',
                              value: _fromDate == null ? 'Select' : _formatDisplayDate(_fromDate!),
                              onTap: _pickFromDate,
                            ),
                          ),
                          AppSpacing.gapW10,
                          Expanded(
                            child: _DateBox(
                              label: 'To',
                              value: _toDate == null ? 'Select' : _formatDisplayDate(_toDate!),
                              onTap: _pickToDate,
                            ),
                          ),
                        ],
                      ),
                    ),
                    Padding(
                      padding: const EdgeInsets.fromLTRB(AppSpacing.lg, AppSpacing.sm, AppSpacing.lg, AppSpacing.sm),
                      child: Align(
                        alignment: Alignment.centerLeft,
                        child: TextButton(
                          onPressed: _clearFilters,
                          child: const Text('Clear filters'),
                        ),
                      ),
                    ),
                    if (_loadingHistory)
                      const Padding(
                        padding: EdgeInsets.all(AppSpacing.xxl),
                        child: Center(child: CircularProgressIndicator()),
                      )
                    else if (visibleRecords.isEmpty)
                      const Padding(
                        padding: EdgeInsets.all(AppSpacing.xxl),
                        child: Center(
                          child: Text('No attendance records found.'),
                        ),
                      )
                    else
                      ...visibleRecords.map(
                        (record) => Padding(
                          padding: const EdgeInsets.fromLTRB(AppSpacing.lg, 0, AppSpacing.lg, AppSpacing.sm),
                          child: _AttendanceTile(record: record),
                        ),
                      ),
                    SizedBox(height: 20 + safeBottom),
                  ],
                ),
              );
            },
          ),
        ),
      ],
    );
  }
}

class _OfficeMapCard extends StatelessWidget {
  const _OfficeMapCard({
    required this.officeLatitude,
    required this.officeLongitude,
    required this.officeRadiusMeters,
    required this.currentPosition,
  });

  final double? officeLatitude;
  final double? officeLongitude;
  final int officeRadiusMeters;
  final Position? currentPosition;

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    final isDark = theme.brightness == Brightness.dark;

    final office = officeLatitude != null && officeLongitude != null
        ? LatLng(officeLatitude!, officeLongitude!)
        : const LatLng(27.7172, 85.3240);
    final current = currentPosition == null
        ? null
        : LatLng(currentPosition!.latitude, currentPosition!.longitude);
    final center = current ?? office;

    return ClipRRect(
      borderRadius: AppRadius.borderLG,
      child: SizedBox(
        height: 220,
        child: Stack(
          children: [
            FlutterMap(
              options: MapOptions(
                initialCenter: center,
                initialZoom: 16,
                interactionOptions: const InteractionOptions(
                  flags: InteractiveFlag.drag | InteractiveFlag.pinchZoom,
                ),
              ),
              children: [
                TileLayer(
                  urlTemplate: 'https://tile.openstreetmap.org/{z}/{x}/{y}.png',
                  userAgentPackageName: 'realhr.app',
                ),
                if (officeLatitude != null && officeLongitude != null)
                  CircleLayer(
                    circles: [
                      CircleMarker(
                        point: office,
                        radius: officeRadiusMeters.toDouble(),
                        useRadiusInMeter: true,
                        color: AppColors.primaryLight.withValues(alpha: 0.12),
                        borderColor: AppColors.primaryLight,
                        borderStrokeWidth: 2,
                      ),
                    ],
                  ),
                MarkerLayer(
                  markers: [
                    Marker(
                      point: office,
                      width: 44,
                      height: 44,
                      child: DecoratedBox(
                        decoration: BoxDecoration(
                          color: isDark ? AppColors.primaryDark : AppColors.primaryLight,
                          shape: BoxShape.circle,
                        ),
                        child: const Icon(
                          Icons.apartment_rounded,
                          color: Colors.white,
                          size: 22,
                        ),
                      ),
                    ),
                    if (current != null)
                      Marker(
                        point: current,
                        width: 34,
                        height: 34,
                        child: const DecoratedBox(
                          decoration: BoxDecoration(
                            color: AppColors.success,
                            shape: BoxShape.circle,
                          ),
                          child: Icon(
                            Icons.my_location_rounded,
                            color: Colors.white,
                            size: 18,
                          ),
                        ),
                      ),
                  ],
                ),
              ],
            ),
            Positioned(
              left: AppSpacing.lg,
              right: AppSpacing.lg,
              bottom: AppSpacing.lg,
              child: Container(
                padding: const EdgeInsets.symmetric(
                  horizontal: AppSpacing.md,
                  vertical: AppSpacing.sm,
                ),
                decoration: BoxDecoration(
                  color: Colors.black.withValues(alpha: 0.5),
                  borderRadius: AppRadius.borderMD,
                ),
                child: Row(
                  children: [
                    const Icon(Icons.place_rounded, color: Colors.white, size: 18),
                    AppSpacing.gapW8,
                    Text(
                      'Office map',
                      style: theme.textTheme.labelMedium?.copyWith(
                        color: Colors.white,
                        fontWeight: FontWeight.w700,
                      ),
                    ),
                  ],
                ),
              ),
            ),
          ],
        ),
      ),
    );
  }
}

class _SummaryCard extends StatelessWidget {
  const _SummaryCard({
    required this.label,
    required this.value,
    required this.icon,
    required this.accent,
  });

  final String label;
  final String value;
  final IconData icon;
  final Color accent;

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    final isDark = theme.brightness == Brightness.dark;

    return Container(
      padding: const EdgeInsets.all(AppSpacing.md),
      decoration: BoxDecoration(
        color: isDark ? AppColors.surfaceDark : AppColors.surfaceLight,
        borderRadius: AppRadius.borderLG,
        border: Border.all(color: isDark ? AppColors.borderDark : AppColors.borderLight),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Icon(icon, color: accent, size: 20),
          AppSpacing.gapH8,
          Text(
            label,
            style: theme.textTheme.bodySmall?.copyWith(
              color: isDark ? AppColors.onSurfaceVariantDark : AppColors.onSurfaceVariantLight,
            ),
          ),
          AppSpacing.gapH4,
          Text(
            value,
            style: theme.textTheme.titleSmall?.copyWith(
              fontWeight: FontWeight.w800,
            ),
          ),
        ],
      ),
    );
  }
}

class _DateBox extends StatelessWidget {
  const _DateBox({
    required this.label,
    required this.value,
    required this.onTap,
  });

  final String label;
  final String value;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    final isDark = theme.brightness == Brightness.dark;

    return InkWell(
      onTap: onTap,
      borderRadius: AppRadius.borderMD,
      child: Container(
        padding: const EdgeInsets.symmetric(horizontal: AppSpacing.md, vertical: AppSpacing.md),
        decoration: BoxDecoration(
          borderRadius: AppRadius.borderMD,
          border: Border.all(color: isDark ? AppColors.borderDark : AppColors.borderLight),
          color: isDark ? AppColors.surfaceVariantDark : AppColors.surfaceVariantLight,
        ),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Text(
              label,
              style: theme.textTheme.bodySmall?.copyWith(
                color: isDark ? AppColors.onSurfaceVariantDark : AppColors.onSurfaceVariantLight,
              ),
            ),
            AppSpacing.gapH4,
            Text(
              value,
              style: theme.textTheme.titleSmall?.copyWith(fontWeight: FontWeight.w700),
            ),
          ],
        ),
      ),
    );
  }
}

class _AttendanceTile extends StatelessWidget {
  const _AttendanceTile({required this.record});

  final AttendanceRecord record;

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    final isDark = theme.brightness == Brightness.dark;

    final isCheckIn = record.status.toLowerCase().contains('in');

    return Material(
      type: MaterialType.transparency,
      child: Container(
        decoration: BoxDecoration(
          color: isDark ? AppColors.surfaceDark : AppColors.surfaceLight,
          borderRadius: AppRadius.borderLG,
          border: Border.all(color: isDark ? AppColors.borderDark : AppColors.borderLight),
        ),
        child: ListTile(
        contentPadding: const EdgeInsets.symmetric(horizontal: AppSpacing.md, vertical: AppSpacing.sm),
        leading: CircleAvatar(
          backgroundColor: isDark ? AppColors.surfaceVariantDark : AppColors.surfaceVariantLight,
          child: Icon(
            Icons.access_time_filled_rounded,
            size: 18,
            color: isDark ? AppColors.primaryDark : AppColors.primaryLight,
          ),
        ),
        title: Text(
          record.date,
          style: theme.textTheme.titleSmall?.copyWith(fontWeight: FontWeight.w800),
        ),
        subtitle: Padding(
          padding: const EdgeInsets.only(top: AppSpacing.xs),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Text(
                'In: ${record.checkIn} | Out: ${record.checkOut}',
                style: theme.textTheme.bodyMedium,
              ),
              AppSpacing.gapH4,
              Text(
                '${record.shiftName ?? 'Shift'}'
                '${record.shiftStartTime != null && record.shiftEndTime != null ? ' • ${record.shiftStartTime} - ${record.shiftEndTime}' : ''}'
                '${record.lateArrivalMinutes > 0 ? ' • Late ${record.lateArrivalMinutes}m' : ''}'
                '${record.overtimeMinutes > 0 ? ' • OT ${record.overtimeMinutes}m' : ''}',
                style: theme.textTheme.bodySmall?.copyWith(
                  color: isDark ? AppColors.onSurfaceVariantDark : AppColors.onSurfaceVariantLight,
                ),
              ),
            ],
          ),
        ),
        trailing: isCheckIn
            ? const AppBadge.success(label: 'Present')
            : const AppBadge.neutral(label: 'Checked Out'),
        ),
      ),
    );
  }
}
