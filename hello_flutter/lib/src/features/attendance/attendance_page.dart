import 'package:flutter/material.dart';
import 'package:flutter_map/flutter_map.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:geolocator/geolocator.dart';
import 'package:pulsehr/src/core/models.dart';
import 'package:pulsehr/src/core/providers.dart';
import 'package:latlong2/latlong.dart';
import 'package:share_plus/share_plus.dart';

class AttendancePage extends ConsumerStatefulWidget {
  const AttendancePage({super.key});

  @override
  ConsumerState<AttendancePage> createState() => _AttendancePageState();
}

class _AttendancePageState extends ConsumerState<AttendancePage> {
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
      'Jan',
      'Feb',
      'Mar',
      'Apr',
      'May',
      'Jun',
      'Jul',
      'Aug',
      'Sep',
      'Oct',
      'Nov',
      'Dec',
    ];
    return '${months[date.month - 1]} ${date.day}, ${date.year}';
  }

  double? get _distanceMeters {
    final c = _context;
    final p = _position;
    if (c == null ||
        p == null ||
        c.officeLatitude == null ||
        c.officeLongitude == null) {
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
  bool get _canSubmitAttendance =>
      _hasOfficeLocation && _position != null && _withinRadius;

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

  Future<void> _submitCheckIn() async {
    if (!_canSubmitAttendance) {
      ScaffoldMessenger.of(
        context,
      ).showSnackBar(SnackBar(content: Text(_locationGateMessage)));
      return;
    }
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
        backgroundColor: result.ok
            ? Colors.green.shade700
            : Colors.red.shade700,
      ),
    );
    if (result.ok) {
      await _loadAll();
    }
  }

  Future<void> _submitCheckOut() async {
    if (!_canSubmitAttendance) {
      ScaffoldMessenger.of(
        context,
      ).showSnackBar(SnackBar(content: Text(_locationGateMessage)));
      return;
    }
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
        backgroundColor: result.ok
            ? Colors.green.shade700
            : Colors.red.shade700,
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
      initialDate:
          _fromDate ?? DateTime.now().subtract(const Duration(days: 7)),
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
        const SnackBar(content: Text('No attendance records to export.')),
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
    await Share.share(csv.toString(), subject: 'PulseHR Attendance Export');
  }

  String _csvCell(String input) => '"${input.replaceAll('"', '""')}"';

  String _formatServerTime(String? raw) {
    if (raw == null || raw.trim().isEmpty) return '--';
    try {
      final dt = DateTime.parse(raw).toLocal();
      final h = dt.hour % 12 == 0 ? 12 : dt.hour % 12;
      final m = dt.minute.toString().padLeft(2, '0');
      final p = dt.hour >= 12 ? 'PM' : 'AM';
      return '$h:$m $p';
    } catch (_) {
      return raw;
    }
  }

  bool _hasTimeValue(String? raw) {
    if (raw == null) return false;
    final value = raw.trim();
    return value.isNotEmpty && value != '--';
  }

  @override
  Widget build(BuildContext context) {
    if (_loading) {
      return const Center(child: CircularProgressIndicator());
    }

    final c = _context;
    final todayRecord = _todayRecord;
    final currentStatus = todayRecord?.status ?? c?.status ?? 'Not checked in';
    final checkedInToday =
        _hasTimeValue(c?.checkIn) || _hasTimeValue(todayRecord?.checkIn);
    final checkedOutToday =
        _hasTimeValue(c?.checkOut) || _hasTimeValue(todayRecord?.checkOut);
    final isDayCompleted = checkedOutToday;
    final showCheckOut = !isDayCompleted && (_canCheckOut || checkedInToday);
    final canPressAction =
        !_checkingIn &&
        !_checkingOut &&
        _canSubmitAttendance &&
        !isDayCompleted;
    final actionLabel = _checkingIn || _checkingOut
        ? 'Please wait...'
        : showCheckOut
        ? 'Check Out Now'
        : isDayCompleted
        ? 'Attendance Completed for Today'
        : 'Check In Now';
    final actionIcon = _checkingIn || _checkingOut
        ? const SizedBox(
            width: 16,
            height: 16,
            child: CircularProgressIndicator(strokeWidth: 2),
          )
        : Icon(showCheckOut ? Icons.logout_rounded : Icons.login_rounded);
    final rawShiftName = c?.shiftName?.trim() ?? '';
    final rawShiftStart = c?.shiftStartTime?.trim() ?? '';
    final rawShiftEnd = c?.shiftEndTime?.trim() ?? '';
    final shiftName = rawShiftName.isNotEmpty
        ? rawShiftName
        : 'No shift assigned';
    final shiftTiming = rawShiftStart.isNotEmpty && rawShiftEnd.isNotEmpty
        ? '$rawShiftStart - $rawShiftEnd'
        : 'Timing not assigned';
    final lateMinutes =
        (todayRecord?.lateArrivalMinutes ?? c?.lateArrivalMinutes ?? 0);
    final overtimeMinutes =
        (todayRecord?.overtimeMinutes ?? c?.overtimeMinutes ?? 0);
    final visibleRecords = _filteredRecords;
    final safeBottom = MediaQuery.of(context).padding.bottom;
    const collapsedSheetPeek = 140.0;

    return Stack(
      children: [
        Positioned.fill(
          child: SingleChildScrollView(
            padding: EdgeInsets.only(
              bottom: collapsedSheetPeek + safeBottom + 20,
            ),
            child: Padding(
              padding: const EdgeInsets.fromLTRB(16, 12, 16, 10),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.stretch,
                children: [
                  Container(
                    width: double.infinity,
                    decoration: BoxDecoration(
                      gradient: LinearGradient(
                        colors: [
                          const Color(0xFF0A4A62).withValues(alpha: 0.96),
                          const Color(0xFF2AA7C1).withValues(alpha: 0.96),
                        ],
                      ),
                      borderRadius: BorderRadius.circular(24),
                    ),
                    padding: const EdgeInsets.all(18),
                    child: Row(
                      children: [
                        const CircleAvatar(
                          radius: 24,
                          backgroundColor: Colors.white24,
                          child: Icon(
                            Icons.fingerprint_rounded,
                            color: Colors.white,
                          ),
                        ),
                        const SizedBox(width: 12),
                        Expanded(
                          child: Text(
                            'Track your attendance in a clean, simple flow.',
                            style: Theme.of(context).textTheme.titleMedium
                                ?.copyWith(
                                  color: Colors.white,
                                  fontWeight: FontWeight.w700,
                                ),
                          ),
                        ),
                      ],
                    ),
                  ),
                  const SizedBox(height: 12),
                  _OfficeMapCard(
                    officeLatitude: c?.officeLatitude,
                    officeLongitude: c?.officeLongitude,
                    officeRadiusMeters: c?.officeRadiusMeters ?? 200,
                    currentPosition: _position,
                  ),
                  const SizedBox(height: 12),
                  Row(
                    children: [
                      Expanded(
                        child: _SummaryCard(
                          label: 'Today Status',
                          value: currentStatus,
                          icon: Icons.verified_rounded,
                          accent: _canCheckIn
                              ? const Color(0xFFB8332A)
                              : const Color(0xFF1D7D47),
                        ),
                      ),
                      const SizedBox(width: 10),
                      Expanded(
                        child: _SummaryCard(
                          label: 'Assigned Shift',
                          value: shiftName,
                          icon: Icons.work_history_rounded,
                          accent: const Color(0xFF0A566F),
                        ),
                      ),
                      const SizedBox(width: 10),
                      Expanded(
                        child: _SummaryCard(
                          label: 'Shift Timing',
                          value: shiftTiming,
                          icon: Icons.schedule_rounded,
                          accent: const Color(0xFF0A566F),
                        ),
                      ),
                    ],
                  ),
                  const SizedBox(height: 12),
                  Container(
                    width: double.infinity,
                    padding: const EdgeInsets.all(16),
                    decoration: BoxDecoration(
                      color: Colors.white,
                      borderRadius: BorderRadius.circular(22),
                      boxShadow: const [
                        BoxShadow(
                          color: Color(0x14000000),
                          blurRadius: 24,
                          offset: Offset(0, 10),
                        ),
                      ],
                    ),
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.stretch,
                      children: [
                        Text(
                          'Check In / Check Out',
                          style: Theme.of(context).textTheme.titleMedium
                              ?.copyWith(fontWeight: FontWeight.w800),
                        ),
                        
                        const SizedBox(height: 10),
                        Text(
                          isDayCompleted
                              ? 'You have already checked out today. Check-in will be available on the next day.'
                              : _locationGateMessage,
                          style: Theme.of(context).textTheme.bodyMedium
                              ?.copyWith(
                                color: isDayCompleted
                                    ? const Color(0xFF0A566F)
                                    : _canSubmitAttendance
                                    ? const Color(0xFF1D7D47)
                                    : const Color(0xFFB8332A),
                                fontWeight: FontWeight.w600,
                              ),
                        ),
                        
                        const SizedBox(height: 14),
                        SizedBox(
                          width: double.infinity,
                          child: FilledButton.icon(
                            onPressed: !canPressAction
                                ? null
                                : (showCheckOut
                                      ? _submitCheckOut
                                      : _submitCheckIn),
                            icon: actionIcon,
                            label: Text(actionLabel),
                          ),
                        ),
                        if (!_canSubmitAttendance && !isDayCompleted) ...[
                          const SizedBox(height: 8),
                          OutlinedButton.icon(
                            onPressed: _refreshLocation,
                            icon: const Icon(Icons.my_location_rounded),
                            label: const Text('Refresh Current Location'),
                          ),
                        ],
                      ],
                    ),
                  ),
                  if (_error != null) ...[
                    const SizedBox(height: 10),
                    Text(
                      _error!,
                      style: TextStyle(
                        color: Theme.of(context).colorScheme.error,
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
                margin: const EdgeInsets.symmetric(horizontal: 12),
                decoration: BoxDecoration(
                  color: Colors.white.withValues(alpha: 0.97),
                  borderRadius: const BorderRadius.vertical(
                    top: Radius.circular(26),
                  ),
                  boxShadow: const [
                    BoxShadow(
                      color: Color(0x12000000),
                      blurRadius: 24,
                      offset: Offset(0, -6),
                    ),
                  ],
                ),
                child: ListView(
                  controller: scrollController,
                  padding: EdgeInsets.zero,
                  children: [
                    const SizedBox(height: 8),
                    Center(
                      child: Container(
                        width: 48,
                        height: 5,
                        decoration: BoxDecoration(
                          color: const Color(0xFFD9E5EE),
                          borderRadius: BorderRadius.circular(999),
                        ),
                      ),
                    ),
                    Padding(
                      padding: const EdgeInsets.fromLTRB(16, 12, 16, 8),
                      child: Row(
                        mainAxisAlignment: MainAxisAlignment.spaceBetween,
                        children: [
                          Text(
                            'Attendance History',
                            style: Theme.of(context).textTheme.titleMedium
                                ?.copyWith(fontWeight: FontWeight.w800),
                          ),
                          Row(
                            children: [
                              TextButton.icon(
                                onPressed: _loadingHistory
                                    ? null
                                    : _exportAttendance,
                                icon: const Icon(Icons.upload_rounded),
                                label: const Text('Export'),
                              ),
                              TextButton.icon(
                                onPressed: _loadingHistory
                                    ? null
                                    : _applyFilters,
                                icon: const Icon(Icons.filter_alt_rounded),
                                label: Text(
                                  _loadingHistory ? 'Loading...' : 'Apply',
                                ),
                              ),
                            ],
                          ),
                        ],
                      ),
                    ),
                    Padding(
                      padding: const EdgeInsets.symmetric(horizontal: 16),
                      child: TextField(
                        onChanged: (value) =>
                            setState(() => _searchQuery = value),
                        decoration: InputDecoration(
                          hintText: 'Search history',
                          prefixIcon: const Icon(Icons.search_rounded),
                          suffixIcon: _searchQuery.isEmpty
                              ? null
                              : IconButton(
                                  icon: const Icon(Icons.clear_rounded),
                                  onPressed: () =>
                                      setState(() => _searchQuery = ''),
                                ),
                        ),
                      ),
                    ),
                    const SizedBox(height: 10),
                    Padding(
                      padding: const EdgeInsets.symmetric(horizontal: 16),
                      child: Row(
                        children: [
                          Expanded(
                            child: _DateBox(
                              label: 'From',
                              value: _fromDate == null
                                  ? 'Select'
                                  : _formatDisplayDate(_fromDate!),
                              onTap: _pickFromDate,
                            ),
                          ),
                          const SizedBox(width: 10),
                          Expanded(
                            child: _DateBox(
                              label: 'To',
                              value: _toDate == null
                                  ? 'Select'
                                  : _formatDisplayDate(_toDate!),
                              onTap: _pickToDate,
                            ),
                          ),
                        ],
                      ),
                    ),
                    Padding(
                      padding: const EdgeInsets.fromLTRB(16, 10, 16, 6),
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
                        padding: EdgeInsets.all(24),
                        child: Center(child: CircularProgressIndicator()),
                      )
                    else if (visibleRecords.isEmpty)
                      const Padding(
                        padding: EdgeInsets.all(20),
                        child: Center(
                          child: Text(
                            'No attendance records found for this range.',
                          ),
                        ),
                      )
                    else
                      ...visibleRecords.map(
                        (record) => Padding(
                          padding: const EdgeInsets.fromLTRB(16, 0, 16, 10),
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
    final office = officeLatitude != null && officeLongitude != null
        ? LatLng(officeLatitude!, officeLongitude!)
        : const LatLng(27.7172, 85.3240);
    final current = currentPosition == null
        ? null
        : LatLng(currentPosition!.latitude, currentPosition!.longitude);
    final center = current ?? office;

    return ClipRRect(
      borderRadius: BorderRadius.circular(24),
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
                        color: const Color(0xFF2AA7C1).withValues(alpha: 0.16),
                        borderColor: const Color(
                          0xFF0A4A62,
                        ).withValues(alpha: 0.85),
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
                      child: const DecoratedBox(
                        decoration: BoxDecoration(
                          color: Color(0xFFFFD65A),
                          shape: BoxShape.circle,
                        ),
                        child: Icon(
                          Icons.apartment_rounded,
                          color: Color(0xFF0A4A62),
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
                            color: Color(0xFF1D7D47),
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
              left: 16,
              right: 16,
              bottom: 16,
              child: Container(
                padding: const EdgeInsets.symmetric(
                  horizontal: 14,
                  vertical: 10,
                ),
                decoration: BoxDecoration(
                  color: Colors.black.withValues(alpha: 0.42),
                  borderRadius: BorderRadius.circular(16),
                ),
                child: Row(
                  children: [
                    const CircleAvatar(
                      radius: 18,
                      backgroundColor: Colors.white24,
                      child: Icon(Icons.place_rounded, color: Colors.white),
                    ),
                    const SizedBox(width: 10),
                    const Expanded(
                      child: Text(
                        'Office map',
                        style: TextStyle(
                          color: Colors.white,
                          fontWeight: FontWeight.w700,
                        ),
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
    return Container(
      padding: const EdgeInsets.all(12),
      decoration: BoxDecoration(
        color: Colors.white,
        borderRadius: BorderRadius.circular(18),
        border: Border.all(color: accent.withValues(alpha: 0.18)),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Icon(icon, color: accent),
          const SizedBox(height: 10),
          Text(
            label,
            style: const TextStyle(fontSize: 12, color: Color(0xFF617586)),
          ),
          const SizedBox(height: 4),
          Text(
            value,
            style: TextStyle(fontWeight: FontWeight.w800, color: accent),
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
    return InkWell(
      onTap: onTap,
      borderRadius: BorderRadius.circular(14),
      child: Container(
        padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 12),
        decoration: BoxDecoration(
          borderRadius: BorderRadius.circular(14),
          border: Border.all(color: const Color(0xFFD8E4EC)),
          color: const Color(0xFFF8FBFE),
        ),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Text(
              label,
              style: const TextStyle(fontSize: 12, color: Color(0xFF6A7E8F)),
            ),
            const SizedBox(height: 4),
            Text(value, style: const TextStyle(fontWeight: FontWeight.w700)),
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
    return Container(
      decoration: BoxDecoration(
        color: Colors.white,
        borderRadius: BorderRadius.circular(18),
        border: Border.all(color: const Color(0xFFE1EBF2)),
      ),
      child: ListTile(
        contentPadding: const EdgeInsets.symmetric(horizontal: 14, vertical: 8),
        leading: const CircleAvatar(
          backgroundColor: Color(0xFFEAF3F8),
          child: Icon(
            Icons.access_time_filled_rounded,
            size: 18,
            color: Color(0xFF0A5670),
          ),
        ),
        title: Text(
          record.date,
          style: const TextStyle(fontWeight: FontWeight.w800),
        ),
        subtitle: Padding(
          padding: const EdgeInsets.only(top: 4),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Text(
                'In: ${record.checkIn} | Out: ${record.checkOut}',
                style: const TextStyle(color: Color(0xFF344754)),
              ),
              const SizedBox(height: 4),
              Text(
                '${record.shiftName ?? 'Shift'}'
                '${record.shiftStartTime != null && record.shiftEndTime != null ? ' • ${record.shiftStartTime} - ${record.shiftEndTime}' : ''}'
                '${record.lateArrivalMinutes > 0 ? ' • Late ${record.lateArrivalMinutes}m' : ''}'
                '${record.overtimeMinutes > 0 ? ' • OT ${record.overtimeMinutes}m' : ''}',
                style: const TextStyle(fontSize: 12, color: Color(0xFF617586)),
              ),
            ],
          ),
        ),
        trailing: Chip(
          label: Text(
            record.status,
            style: TextStyle(
              color: record.status.toLowerCase().contains('out')
                  ? const Color(0xFF0A4A62)
                  : const Color(0xFF1D7D47),
              fontWeight: FontWeight.w700,
            ),
          ),
          backgroundColor: record.status.toLowerCase().contains('out')
              ? const Color(0xFFDDECF6)
              : const Color(0xFFDFF4E8),
        ),
      ),
    );
  }
}

class _MetricChip extends StatelessWidget {
  const _MetricChip({
    required this.icon,
    required this.label,
    required this.value,
    this.accent = const Color(0xFF0A566F),
  });

  final IconData icon;
  final String label;
  final String value;
  final Color accent;

  @override
  Widget build(BuildContext context) {
    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 10),
      decoration: BoxDecoration(
        color: accent.withValues(alpha: 0.08),
        borderRadius: BorderRadius.circular(16),
        border: Border.all(color: accent.withValues(alpha: 0.18)),
      ),
      child: Row(
        mainAxisSize: MainAxisSize.min,
        children: [
          Icon(icon, size: 16, color: accent),
          const SizedBox(width: 8),
          Text(
            '$label: $value',
            style: TextStyle(
              color: accent,
              fontWeight: FontWeight.w700,
              fontSize: 12,
            ),
          ),
        ],
      ),
    );
  }
}
