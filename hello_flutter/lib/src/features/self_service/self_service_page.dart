import 'dart:convert';

import 'package:file_picker/file_picker.dart';
import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:pulsehr/src/core/models.dart';
import 'package:pulsehr/src/core/providers.dart';
import 'package:pulsehr/src/features/self_service/employee_directory_page.dart';
import 'package:image_picker/image_picker.dart';
import 'package:share_plus/share_plus.dart';

class SelfServicePage extends ConsumerStatefulWidget {
  const SelfServicePage({super.key});

  @override
  ConsumerState<SelfServicePage> createState() => _SelfServicePageState();
}

class _SelfServicePageState extends ConsumerState<SelfServicePage> {
  bool _avatarUploading = false;
  bool _showDirectory = false;

  @override
  Widget build(BuildContext context) {
    final profileAsync = ref.watch(selfProfileProvider);
    final docsAsync = ref.watch(selfDocumentsProvider);

    return profileAsync.when(
      data: (profile) {
        if (_showDirectory) {
          return EmployeeDirectoryPage(
            embedded: true,
            onBack: () => setState(() => _showDirectory = false),
          );
        }
        return ListView(
          padding: const EdgeInsets.only(top: 8, bottom: 16),
          children: [
            Card(
              elevation: 0,
              shape: RoundedRectangleBorder(
                borderRadius: BorderRadius.circular(24),
                side: BorderSide(color: Colors.white.withValues(alpha: 0.28)),
              ),
              child: Container(
                decoration: BoxDecoration(
                  gradient: LinearGradient(
                    begin: Alignment.topCenter,
                    end: Alignment.bottomRight,
                    colors: [
                      const Color(0xFF0C5670),
                      const Color(0xFF1684A6),
                      const Color(0xFF36C3DD),
                    ],
                  ),
                  borderRadius: BorderRadius.circular(24),
                  boxShadow: [
                    BoxShadow(
                      color: const Color(0xFF0B5B77).withValues(alpha: 0.25),
                      blurRadius: 18,
                      offset: const Offset(0, 10),
                    ),
                  ],
                ),
                padding: const EdgeInsets.all(18),
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Row(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Expanded(
                          child: Column(
                            crossAxisAlignment: CrossAxisAlignment.start,
                            children: [
                              Container(
                                padding: const EdgeInsets.symmetric(
                                  horizontal: 12,
                                  vertical: 6,
                                ),
                                decoration: BoxDecoration(
                                  color: Colors.white.withValues(alpha: 0.14),
                                  borderRadius: BorderRadius.circular(999),
                                  border: Border.all(
                                    color: Colors.white.withValues(alpha: 0.18),
                                  ),
                                ),
                                child: const Text(
                                  'PROFILE OVERVIEW',
                                  style: TextStyle(
                                    color: Colors.white,
                                    fontSize: 11,
                                    fontWeight: FontWeight.w700,
                                    letterSpacing: 1.1,
                                  ),
                                ),
                              ),
                              const SizedBox(height: 14),
                              Text(
                                profile.name,
                                style: Theme.of(context).textTheme.headlineSmall
                                    ?.copyWith(
                                      color: Colors.white,
                                      fontWeight: FontWeight.w800,
                                    ),
                              ),
                              const SizedBox(height: 6),
                              Text(
                                profile.designation,
                                style: const TextStyle(
                                  color: Color(0xFFE5FBFF),
                                  fontSize: 17,
                                  fontWeight: FontWeight.w600,
                                ),
                              ),
                              const SizedBox(height: 18),
                              _profileDetail(
                                label: 'Phone',
                                value: profile.phone,
                              ),
                              const SizedBox(height: 10),
                              _profileDetail(
                                label: 'Email',
                                value: profile.email,
                              ),
                              const SizedBox(height: 10),
                              Row(
                                children: [
                                  Expanded(
                                    child: _profileDetail(
                                      label: 'Shift',
                                      value: profile.shiftName,
                                    ),
                                  ),
                                  const SizedBox(width: 10),
                                  Expanded(
                                    child: _profileDetail(
                                      label: 'Timing',
                                      value:
                                          profile.shiftStartTime == '-' ||
                                              profile.shiftEndTime == '-'
                                          ? 'Not assigned'
                                          : '${profile.shiftStartTime} - ${profile.shiftEndTime}',
                                    ),
                                  ),
                                ],
                              ),
                            ],
                          ),
                        ),
                        const SizedBox(width: 14),
                        Column(
                          children: [
                            Container(
                              padding: const EdgeInsets.all(4),
                              decoration: BoxDecoration(
                                shape: BoxShape.circle,
                                border: Border.all(
                                  color: Colors.white.withValues(alpha: 0.45),
                                  width: 2,
                                ),
                                boxShadow: [
                                  BoxShadow(
                                    color: Colors.black.withValues(alpha: 0.12),
                                    blurRadius: 16,
                                    offset: const Offset(0, 8),
                                  ),
                                ],
                              ),
                              child: _AvatarPreview(
                                imageData: profile.avatarImage,
                                radius: 50,
                              ),
                            ),
                            const SizedBox(height: 14),
                            FilledButton.tonalIcon(
                              onPressed: _avatarUploading
                                  ? null
                                  : _pickAndUploadAvatar,
                              style: FilledButton.styleFrom(
                                backgroundColor: Colors.white.withValues(
                                  alpha: 0.16,
                                ),
                                foregroundColor: Colors.white,
                                shape: RoundedRectangleBorder(
                                  borderRadius: BorderRadius.circular(18),
                                  side: BorderSide(
                                    color: Colors.white.withValues(alpha: 0.24),
                                  ),
                                ),
                                padding: const EdgeInsets.symmetric(
                                  horizontal: 18,
                                  vertical: 12,
                                ),
                              ),
                              icon: _avatarUploading
                                  ? const SizedBox(
                                      width: 14,
                                      height: 14,
                                      child: CircularProgressIndicator(
                                        strokeWidth: 2,
                                      ),
                                    )
                                  : const Icon(
                                      Icons.photo_camera_outlined,
                                      size: 16,
                                    ),
                              label: const Text('Avatar'),
                            ),
                          ],
                        ),
                      ],
                    ),
                    const SizedBox(height: 18),
                    Container(
                      width: double.infinity,
                      padding: const EdgeInsets.symmetric(
                        horizontal: 14,
                        vertical: 12,
                      ),
                      decoration: BoxDecoration(
                        color: Colors.white.withValues(alpha: 0.12),
                        borderRadius: BorderRadius.circular(18),
                        border: Border.all(
                          color: Colors.white.withValues(alpha: 0.16),
                        ),
                      ),
                      child: Row(
                        children: [
                          const Icon(
                            Icons.badge_outlined,
                            color: Colors.white,
                            size: 18,
                          ),
                          const SizedBox(width: 10),
                          Expanded(
                            child: Text(
                              'Employee Code',
                              style: TextStyle(
                                color: Colors.white.withValues(alpha: 0.78),
                                fontSize: 12,
                                fontWeight: FontWeight.w600,
                              ),
                            ),
                          ),
                          Text(
                            profile.employeeCode,
                            style: const TextStyle(
                              color: Colors.white,
                              fontWeight: FontWeight.w800,
                              fontSize: 14,
                            ),
                          ),
                        ],
                      ),
                    ),
                  ],
                ),
              ),
            ),
            _actionTile(
              context,
              icon: Icons.file_upload_outlined,
              title: 'Upload Documents',
              subtitle: 'Upload required docs configured by your company',
              onTap: _openDocumentUploadSheet,
            ),
            _documentSnapshotCard(docsAsync, profile),
            _actionTile(
              context,
              icon: Icons.support_agent_rounded,
              title: 'Create Helpdesk Ticket',
              subtitle: 'IT support, payroll support, and HR questions',
              onTap: () {
                ScaffoldMessenger.of(context).showSnackBar(
                  const SnackBar(
                    content: Text('Helpdesk module is coming next.'),
                  ),
                );
              },
            ),
            _actionTile(
              context,
              icon: Icons.groups_outlined,
              title: 'Employee Directory',
              subtitle: 'Search active employees and contact details',
              onTap: () => setState(() => _showDirectory = true),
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
              const SizedBox(height: 12),
              Text('Unable to load profile: $error'),
              const SizedBox(height: 12),
              FilledButton(
                onPressed: () => ref.invalidate(selfProfileProvider),
                child: const Text('Retry'),
              ),
            ],
          ),
        ),
      ),
    );
  }

  Widget _documentSnapshotCard(
    AsyncValue<List<EmployeeDocument>> docsAsync,
    EmployeeProfile profile,
  ) {
    return docsAsync.when(
      data: (docs) {
        final required = profile.requiredDocuments;
        final uploadedTypes = docs
            .map((item) => item.documentType.toLowerCase())
            .toSet();
        final remaining = required
            .where((item) => !uploadedTypes.contains(item.toLowerCase()))
            .toList();
        final completion = required.isEmpty
            ? 100
            : ((required.length - remaining.length) / required.length * 100)
                  .round();
        return Card(
          child: Padding(
            padding: const EdgeInsets.all(14),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(
                  'Document Status',
                  style: Theme.of(context).textTheme.titleMedium?.copyWith(
                    fontWeight: FontWeight.w700,
                  ),
                ),
                const SizedBox(height: 8),
                Wrap(
                  spacing: 8,
                  runSpacing: 8,
                  children: [
                    _statusTag(
                      text: 'Uploaded ${docs.length}',
                      color: const Color(0xFFDCFCE7),
                      textColor: const Color(0xFF166534),
                    ),
                    _statusTag(
                      text: 'Required ${required.length}',
                      color: const Color(0xFFE0F2FE),
                      textColor: const Color(0xFF0C4A6E),
                    ),
                    _statusTag(
                      text: 'Pending ${remaining.length}',
                      color: remaining.isEmpty
                          ? const Color(0xFFDCFCE7)
                          : const Color(0xFFFEF3C7),
                      textColor: remaining.isEmpty
                          ? const Color(0xFF166534)
                          : const Color(0xFF92400E),
                    ),
                    _statusTag(
                      text: '$completion% Complete',
                      color: const Color(0xFFEDE9FE),
                      textColor: const Color(0xFF5B21B6),
                    ),
                  ],
                ),
                if (required.isNotEmpty) ...[
                  const SizedBox(height: 10),
                  Container(
                    decoration: BoxDecoration(
                      color: const Color(0xFFF7FBFD),
                      borderRadius: BorderRadius.circular(16),
                      border: Border.all(color: const Color(0xFFD8EAF2)),
                    ),
                    child: Column(
                      children: required.asMap().entries.map((entry) {
                        final index = entry.key;
                        final doc = entry.value;
                        final uploaded = uploadedTypes.contains(
                          doc.toLowerCase(),
                        );
                        return Container(
                          padding: const EdgeInsets.symmetric(
                            horizontal: 12,
                            vertical: 12,
                          ),
                          decoration: BoxDecoration(
                            border: index == required.length - 1
                                ? null
                                : const Border(
                                    bottom: BorderSide(
                                      color: Color(0xFFE5EFF4),
                                    ),
                                  ),
                          ),
                          child: Row(
                            children: [
                              Container(
                                width: 32,
                                height: 32,
                                decoration: BoxDecoration(
                                  color: uploaded
                                      ? const Color(0xFFDCFCE7)
                                      : const Color(0xFFFFF7ED),
                                  shape: BoxShape.circle,
                                ),
                                child: Icon(
                                  uploaded
                                      ? Icons.check_rounded
                                      : Icons.schedule_rounded,
                                  size: 18,
                                  color: uploaded
                                      ? const Color(0xFF15803D)
                                      : const Color(0xFFC2410C),
                                ),
                              ),
                              const SizedBox(width: 12),
                              Expanded(
                                child: Text(
                                  doc,
                                  style: const TextStyle(
                                    color: Color(0xFF183B4A),
                                    fontWeight: FontWeight.w600,
                                  ),
                                ),
                              ),
                              Container(
                                padding: const EdgeInsets.symmetric(
                                  horizontal: 10,
                                  vertical: 6,
                                ),
                                decoration: BoxDecoration(
                                  color: uploaded
                                      ? const Color(0xFFE8FFF1)
                                      : const Color(0xFFFFF1DE),
                                  borderRadius: BorderRadius.circular(999),
                                ),
                                child: Text(
                                  uploaded ? 'Uploaded' : 'Pending',
                                  style: TextStyle(
                                    color: uploaded
                                        ? const Color(0xFF166534)
                                        : const Color(0xFF9A3412),
                                    fontWeight: FontWeight.w700,
                                    fontSize: 12,
                                  ),
                                ),
                              ),
                            ],
                          ),
                        );
                      }).toList(),
                    ),
                  ),
                ],
              ],
            ),
          ),
        );
      },
      loading: () => const SizedBox.shrink(),
      error: (error, stackTrace) => const SizedBox.shrink(),
    );
  }

  Widget _profileDetail({required String label, required String value}) {
    return Container(
      width: double.infinity,
      padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 12),
      decoration: BoxDecoration(
        color: Colors.white.withValues(alpha: 0.14),
        borderRadius: BorderRadius.circular(18),
        border: Border.all(color: Colors.white.withValues(alpha: 0.18)),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Text(
            label.toUpperCase(),
            style: TextStyle(
              color: Colors.white.withValues(alpha: 0.7),
              fontSize: 11,
              letterSpacing: 0.8,
              fontWeight: FontWeight.w700,
            ),
          ),
          const SizedBox(height: 4),
          Text(
            value,
            style: const TextStyle(
              color: Colors.white,
              height: 1.3,
              fontWeight: FontWeight.w600,
              fontSize: 16,
            ),
          ),
        ],
      ),
    );
  }

  Widget _statusTag({
    required String text,
    required Color color,
    required Color textColor,
  }) {
    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 6),
      decoration: BoxDecoration(
        color: color,
        borderRadius: BorderRadius.circular(999),
      ),
      child: Text(
        text,
        style: TextStyle(
          color: textColor,
          fontWeight: FontWeight.w700,
          fontSize: 12,
        ),
      ),
    );
  }

  Widget _actionTile(
    BuildContext context, {
    required IconData icon,
    required String title,
    required String subtitle,
    required VoidCallback onTap,
  }) {
    return Card(
      child: ListTile(
        leading: CircleAvatar(
          backgroundColor: const Color(0xFFEAF3F8),
          child: Icon(icon, size: 18),
        ),
        title: Text(title),
        subtitle: Text(subtitle),
        trailing: const Icon(Icons.arrow_forward_ios_rounded, size: 16),
        onTap: onTap,
      ),
    );
  }

  Future<void> _pickAndUploadAvatar() async {
    final messenger = ScaffoldMessenger.of(context);
    try {
      final picker = ImagePicker();
      final image = await picker.pickImage(
        source: ImageSource.gallery,
        imageQuality: 80,
        maxWidth: 1024,
      );
      if (image == null) return;
      final bytes = await image.readAsBytes();
      if (bytes.isEmpty) return;

      final ext = image.name.toLowerCase();
      final mime = ext.endsWith('.png') ? 'image/png' : 'image/jpeg';
      final dataUrl = 'data:$mime;base64,${base64Encode(bytes)}';

      setState(() => _avatarUploading = true);
      await ref
          .read(selfServiceRepositoryProvider)
          .uploadAvatar(dataUrl: dataUrl);
      ref.invalidate(selfProfileProvider);
      messenger.showSnackBar(
        const SnackBar(content: Text('Avatar updated successfully.')),
      );
    } catch (error) {
      messenger.showSnackBar(
        SnackBar(content: Text('Unable to upload avatar: $error')),
      );
    } finally {
      if (mounted) {
        setState(() => _avatarUploading = false);
      }
    }
  }

  Future<void> _openDocumentUploadSheet() async {
    final messenger = ScaffoldMessenger.of(context);
    try {
      final requiredDocuments = await ref.read(
        selfRequiredDocumentsProvider.future,
      );
      final documents = await ref.read(selfDocumentsProvider.future);
      if (!mounted) return;
      await showModalBottomSheet<void>(
        context: context,
        isScrollControlled: true,
        showDragHandle: true,
        builder: (context) => _DocumentUploadSheet(
          requiredDocuments: requiredDocuments,
          documents: documents,
          onUpload: (documentType) async {
            final result = await FilePicker.platform.pickFiles(withData: true);
            if (result == null || result.files.isEmpty) return;
            final file = result.files.first;
            final bytes = file.bytes;
            if (bytes == null || bytes.isEmpty) return;
            if (bytes.length > 8 * 1024 * 1024) {
              throw Exception(
                'File is too large. Use a file smaller than 8MB.',
              );
            }
            final mime = _mimeTypeFromName(file.name);
            final dataUrl = 'data:$mime;base64,${base64Encode(bytes)}';
            await ref
                .read(selfServiceRepositoryProvider)
                .uploadDocument(
                  documentType: documentType,
                  fileName: file.name,
                  fileData: dataUrl,
                );
            ref.invalidate(selfDocumentsProvider);
            ref.invalidate(selfProfileProvider);
          },
        ),
      );
    } catch (error) {
      messenger.showSnackBar(
        SnackBar(content: Text('Unable to open document upload: $error')),
      );
    }
  }

  String _mimeTypeFromName(String name) {
    final lower = name.toLowerCase();
    if (lower.endsWith('.pdf')) return 'application/pdf';
    if (lower.endsWith('.png')) return 'image/png';
    if (lower.endsWith('.jpg') || lower.endsWith('.jpeg')) return 'image/jpeg';
    if (lower.endsWith('.webp')) return 'image/webp';
    if (lower.endsWith('.doc')) return 'application/msword';
    if (lower.endsWith('.docx')) {
      return 'application/vnd.openxmlformats-officedocument.wordprocessingml.document';
    }
    return 'application/octet-stream';
  }
}

class _DocumentUploadSheet extends StatefulWidget {
  const _DocumentUploadSheet({
    required this.requiredDocuments,
    required this.documents,
    required this.onUpload,
  });

  final List<String> requiredDocuments;
  final List<EmployeeDocument> documents;
  final Future<void> Function(String documentType) onUpload;

  @override
  State<_DocumentUploadSheet> createState() => _DocumentUploadSheetState();
}

class _DocumentUploadSheetState extends State<_DocumentUploadSheet> {
  late String _selectedType;
  bool _uploading = false;

  @override
  void initState() {
    super.initState();
    _selectedType = widget.requiredDocuments.isNotEmpty
        ? widget.requiredDocuments.first
        : 'Document';
  }

  @override
  Widget build(BuildContext context) {
    final uploadedTypes = widget.documents
        .map((item) => item.documentType.toLowerCase())
        .toSet();
    return SafeArea(
      child: Padding(
        padding: EdgeInsets.fromLTRB(
          16,
          8,
          16,
          16 + MediaQuery.of(context).viewInsets.bottom,
        ),
        child: Column(
          mainAxisSize: MainAxisSize.min,
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: [
            Text(
              'Required Documents',
              style: Theme.of(
                context,
              ).textTheme.titleLarge?.copyWith(fontWeight: FontWeight.w800),
            ),
            const SizedBox(height: 10),
            if (widget.requiredDocuments.isEmpty)
              const Text(
                'No required document configuration found for your company.',
              )
            else
              Wrap(
                spacing: 8,
                runSpacing: 8,
                children: widget.requiredDocuments.map((doc) {
                  final uploaded = uploadedTypes.contains(doc.toLowerCase());
                  return Chip(
                    label: Text(doc),
                    avatar: Icon(
                      uploaded
                          ? Icons.check_circle_rounded
                          : Icons.pending_outlined,
                      size: 16,
                      color: uploaded ? Colors.green : Colors.orange,
                    ),
                  );
                }).toList(),
              ),
            const SizedBox(height: 14),
            DropdownButtonFormField<String>(
              initialValue: _selectedType,
              decoration: const InputDecoration(
                border: OutlineInputBorder(),
                labelText: 'Document Type',
              ),
              items:
                  (widget.requiredDocuments.isEmpty
                          ? const ['Document']
                          : widget.requiredDocuments)
                      .map(
                        (item) => DropdownMenuItem<String>(
                          value: item,
                          child: Text(item),
                        ),
                      )
                      .toList(),
              onChanged: (value) {
                if (value != null) setState(() => _selectedType = value);
              },
            ),
            const SizedBox(height: 10),
            FilledButton.icon(
              onPressed: _uploading
                  ? null
                  : () async {
                      try {
                        setState(() => _uploading = true);
                        await widget.onUpload(_selectedType);
                        if (!context.mounted) return;
                        ScaffoldMessenger.of(context).showSnackBar(
                          const SnackBar(
                            content: Text('Document uploaded successfully.'),
                          ),
                        );
                        Navigator.of(context).pop();
                      } catch (error) {
                        if (!context.mounted) return;
                        ScaffoldMessenger.of(context).showSnackBar(
                          SnackBar(content: Text('Upload failed: $error')),
                        );
                      } finally {
                        if (mounted) setState(() => _uploading = false);
                      }
                    },
              icon: _uploading
                  ? const SizedBox(
                      width: 14,
                      height: 14,
                      child: CircularProgressIndicator(strokeWidth: 2),
                    )
                  : const Icon(Icons.upload_file_rounded),
              label: const Text('Choose File and Upload'),
            ),
            const SizedBox(height: 10),
            if (widget.documents.isNotEmpty)
              SizedBox(
                height: 180,
                child: ListView.separated(
                  itemCount: widget.documents.length,
                  separatorBuilder: (_, index) => const SizedBox(height: 8),
                  itemBuilder: (context, index) {
                    final item = widget.documents[index];
                    return ListTile(
                      tileColor: const Color(0xFFF5FAFD),
                      shape: RoundedRectangleBorder(
                        borderRadius: BorderRadius.circular(12),
                      ),
                      title: Text(item.documentType),
                      subtitle: Text(item.fileName ?? 'Uploaded document'),
                      trailing: IconButton(
                        icon: const Icon(Icons.download_rounded),
                        onPressed: () => _shareDocument(item),
                      ),
                    );
                  },
                ),
              ),
          ],
        ),
      ),
    );
  }

  Future<void> _shareDocument(EmployeeDocument item) async {
    try {
      if (!item.fileData.startsWith('data:')) {
        throw Exception('Unsupported document format.');
      }
      final parts = item.fileData.split(',');
      if (parts.length < 2) throw Exception('Invalid file data');
      final mime = parts.first
          .replaceFirst('data:', '')
          .replaceFirst(';base64', '');
      final bytes = base64Decode(parts.last);
      final name = item.fileName?.trim().isNotEmpty == true
          ? item.fileName!
          : 'document-${item.id}';
      final file = XFile.fromData(bytes, mimeType: mime, name: name);
      await Share.shareXFiles([file], text: 'PulseHR document');
    } catch (error) {
      if (!mounted) return;
      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(content: Text('Unable to download document: $error')),
      );
    }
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
      backgroundColor: Colors.white24,
      child: const Icon(Icons.person_rounded, color: Colors.white),
    );
  }
}
