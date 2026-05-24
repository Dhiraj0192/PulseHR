import 'dart:convert';

import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:pulsehr/src/core/providers.dart';

class EmployeeDirectoryPage extends ConsumerStatefulWidget {
  const EmployeeDirectoryPage({super.key, this.embedded = false, this.onBack});

  final bool embedded;
  final VoidCallback? onBack;

  @override
  ConsumerState<EmployeeDirectoryPage> createState() =>
      _EmployeeDirectoryPageState();
}

class _EmployeeDirectoryPageState extends ConsumerState<EmployeeDirectoryPage> {
  String _query = '';

  @override
  Widget build(BuildContext context) {
    final directoryAsync = ref.watch(selfDirectoryProvider);
    final content = directoryAsync.when(
      data: (items) {
        final filtered = items.where((staff) {
          if (_query.trim().isEmpty) return true;
          final q = _query.toLowerCase();
          return staff.name.toLowerCase().contains(q) ||
              staff.email.toLowerCase().contains(q) ||
              staff.department.toLowerCase().contains(q) ||
              (staff.managerName ?? '').toLowerCase().contains(q);
        }).toList();

        return Column(
          children: [
            if (widget.embedded)
              Padding(
                padding: const EdgeInsets.fromLTRB(16, 12, 16, 0),
                child: Row(
                  children: [
                    IconButton(
                      tooltip: 'Back to Profile',
                      onPressed: widget.onBack,
                      icon: const Icon(Icons.arrow_back_rounded),
                    ),
                    Text(
                      'Employee Directory',
                      style: Theme.of(context).textTheme.titleLarge?.copyWith(
                        fontWeight: FontWeight.w800,
                      ),
                    ),
                    const Spacer(),
                    IconButton(
                      tooltip: 'Refresh',
                      onPressed: () => ref.invalidate(selfDirectoryProvider),
                      icon: const Icon(Icons.refresh_rounded),
                    ),
                  ],
                ),
              ),
            Padding(
              padding: const EdgeInsets.fromLTRB(16, 12, 16, 8),
              child: TextField(
                decoration: const InputDecoration(
                  prefixIcon: Icon(Icons.search_rounded),
                  hintText: 'Search by name, email, department, manager',
                  border: OutlineInputBorder(),
                ),
                onChanged: (value) {
                  setState(() => _query = value);
                },
              ),
            ),
            Expanded(
              child: filtered.isEmpty
                  ? const Center(child: Text('No staff found.'))
                  : ListView.builder(
                      padding: const EdgeInsets.fromLTRB(12, 4, 12, 16),
                      itemCount: filtered.length,
                      itemBuilder: (context, index) {
                        final staff = filtered[index];
                        return Card(
                          elevation: 0,
                          shape: RoundedRectangleBorder(
                            borderRadius: BorderRadius.circular(18),
                            side: BorderSide(
                              color: const Color(
                                0xFF0F6F90,
                              ).withValues(alpha: 0.14),
                            ),
                          ),
                          child: Padding(
                            padding: const EdgeInsets.all(14),
                            child: Column(
                              crossAxisAlignment: CrossAxisAlignment.start,
                              children: [
                                Row(
                                  crossAxisAlignment: CrossAxisAlignment.start,
                                  children: [
                                    _AvatarPreview(
                                      imageData: staff.avatarImage,
                                      radius: 26,
                                    ),
                                    const SizedBox(width: 12),
                                    Expanded(
                                      child: Column(
                                        crossAxisAlignment:
                                            CrossAxisAlignment.start,
                                        children: [
                                          Text(
                                            staff.name,
                                            style: Theme.of(context)
                                                .textTheme
                                                .titleMedium
                                                ?.copyWith(
                                                  fontWeight: FontWeight.w800,
                                                ),
                                          ),
                                          const SizedBox(height: 2),
                                          Text(
                                            staff.email,
                                            style: const TextStyle(
                                              color: Color(0xFF3B5C6F),
                                            ),
                                          ),
                                          const SizedBox(height: 4),
                                          Text(
                                            staff.department,
                                            style: const TextStyle(
                                              color: Color(0xFF0E6A89),
                                              fontWeight: FontWeight.w700,
                                            ),
                                          ),
                                        ],
                                      ),
                                    ),
                                  ],
                                ),
                                const SizedBox(height: 10),
                                const Divider(
                                  height: 1,
                                  color: Color(0xFFE4EEF3),
                                ),
                                const SizedBox(height: 10),
                                _detailRow(
                                  icon: Icons.call_rounded,
                                  label: 'Phone',
                                  value: staff.phone,
                                ),
                                const SizedBox(height: 8),
                                _detailRow(
                                  icon: Icons.location_on_outlined,
                                  label: 'Location',
                                  value: staff.location,
                                ),
                                const SizedBox(height: 8),
                                _detailRow(
                                  icon: Icons.manage_accounts_rounded,
                                  label: 'Manager',
                                  value:
                                      staff.managerName ??
                                      'No manager assigned',
                                ),
                              ],
                            ),
                          ),
                        );
                      },
                    ),
            ),
          ],
        );
      },
      loading: () => const Center(child: CircularProgressIndicator()),
      error: (error, stackTrace) => Center(
        child: Padding(
          padding: const EdgeInsets.all(24),
          child: Column(
            mainAxisSize: MainAxisSize.min,
            children: [
              const Icon(Icons.error_outline_rounded, size: 32),
              const SizedBox(height: 10),
              Text('Unable to load directory: $error'),
              const SizedBox(height: 10),
              FilledButton(
                onPressed: () => ref.invalidate(selfDirectoryProvider),
                child: const Text('Retry'),
              ),
            ],
          ),
        ),
      ),
    );

    if (widget.embedded) {
      return content;
    }

    return Scaffold(
      appBar: AppBar(
        title: const Text('Employee Directory'),
        actions: [
          IconButton(
            onPressed: () => ref.invalidate(selfDirectoryProvider),
            icon: const Icon(Icons.refresh_rounded),
            tooltip: 'Refresh',
          ),
        ],
      ),
      body: content,
    );
  }
}

class _AvatarPreview extends StatelessWidget {
  const _AvatarPreview({required this.imageData, this.radius = 24});

  final String? imageData;
  final double radius;

  @override
  Widget build(BuildContext context) {
    if (imageData != null && imageData!.startsWith('data:image')) {
      try {
        final parts = imageData!.split(',');
        if (parts.length >= 2) {
          final bytes = base64Decode(parts.last);
          return CircleAvatar(
            radius: radius,
            backgroundImage: MemoryImage(bytes),
          );
        }
      } catch (_) {}
    }
    return CircleAvatar(
      radius: radius,
      backgroundColor: const Color(0xFFE7F2FA),
      child: const Icon(Icons.person_rounded),
    );
  }
}

class _DetailRow extends StatelessWidget {
  const _DetailRow({
    required this.icon,
    required this.label,
    required this.value,
  });

  final IconData icon;
  final String label;
  final String value;

  @override
  Widget build(BuildContext context) {
    return Row(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Icon(icon, size: 18, color: const Color(0xFF0E6A89)),
        const SizedBox(width: 10),
        Expanded(
          child: RichText(
            text: TextSpan(
              style: const TextStyle(
                color: Color(0xFF214457),
                fontSize: 14,
                height: 1.35,
              ),
              children: [
                TextSpan(
                  text: '$label: ',
                  style: const TextStyle(fontWeight: FontWeight.w700),
                ),
                TextSpan(text: value),
              ],
            ),
          ),
        ),
      ],
    );
  }
}

Widget _detailRow({
  required IconData icon,
  required String label,
  required String value,
}) => _DetailRow(icon: icon, label: label, value: value);
