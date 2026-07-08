import 'dart:convert';
import 'package:file_picker/file_picker.dart';
import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:pulsehr/src/core/models.dart';
import 'package:pulsehr/src/core/providers.dart';
import 'package:pulsehr/src/features/self_service/employee_directory_page.dart';
import 'package:image_picker/image_picker.dart';
import 'package:share_plus/share_plus.dart';
import 'package:pulsehr/src/core/design/app_colors.dart';
import 'package:pulsehr/src/core/design/app_radius.dart';
import 'package:pulsehr/src/core/design/app_spacing.dart';
import 'package:pulsehr/src/core/widgets/app_button.dart';
import 'package:pulsehr/src/core/widgets/app_card.dart';
import 'package:pulsehr/src/core/widgets/app_badge.dart';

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
    final theme = Theme.of(context);
    final isDark = theme.brightness == Brightness.dark;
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
          padding: const EdgeInsets.symmetric(vertical: AppSpacing.md),
          children: [
            Padding(
              padding: const EdgeInsets.symmetric(horizontal: AppSpacing.lg, vertical: AppSpacing.sm),
              child: Container(
                decoration: BoxDecoration(
                  gradient: LinearGradient(
                    begin: Alignment.topCenter,
                    end: Alignment.bottomRight,
                    colors: isDark
                        ? [AppColors.surfaceVariantDark, const Color(0xFF334155)]
                        : [const Color(0xFF0F6B8A), const Color(0xFF1E293B)],
                  ),
                  borderRadius: AppRadius.borderLG,
                ),
                padding: const EdgeInsets.all(AppSpacing.lg),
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
                                padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 4),
                                decoration: BoxDecoration(
                                  color: Colors.white.withValues(alpha: 0.12),
                                  borderRadius: AppRadius.borderFull,
                                  border: Border.all(color: Colors.white.withValues(alpha: 0.16)),
                                ),
                                child: Text(
                                  'PROFILE OVERVIEW',
                                  style: theme.textTheme.labelMedium?.copyWith(
                                    color: Colors.white,
                                    fontWeight: FontWeight.w800,
                                    letterSpacing: 1.1,
                                  ),
                                ),
                              ),
                              AppSpacing.gapH12,
                              Text(
                                profile.name,
                                style: theme.textTheme.headlineSmall?.copyWith(
                                  color: Colors.white,
                                  fontWeight: FontWeight.w800,
                                ),
                              ),
                              AppSpacing.gapH4,
                              Text(
                                profile.designation,
                                style: const TextStyle(
                                  color: Color(0xFFE5FBFF),
                                  fontSize: 16,
                                  fontWeight: FontWeight.w600,
                                ),
                              ),
                              AppSpacing.gapH16,
                              _profileDetail(label: 'Phone', value: profile.phone),
                              AppSpacing.gapH8,
                              _profileDetail(label: 'Email', value: profile.email),
                              AppSpacing.gapH8,
                              Row(
                                children: [
                                  Expanded(child: _profileDetail(label: 'Shift', value: profile.shiftName)),
                                  AppSpacing.gapW10,
                                  Expanded(
                                    child: _profileDetail(
                                      label: 'Timing',
                                      value: profile.shiftStartTime == '-' || profile.shiftEndTime == '-'
                                          ? 'Not assigned'
                                          : '${profile.shiftStartTime} - ${profile.shiftEndTime}',
                                    ),
                                  ),
                                ],
                              ),
                            ],
                          ),
                        ),
                        AppSpacing.gapW16,
                        Column(
                          children: [
                            Container(
                              padding: const EdgeInsets.all(4),
                              decoration: BoxDecoration(
                                shape: BoxShape.circle,
                                border: Border.all(color: Colors.white.withValues(alpha: 0.45), width: 2),
                              ),
                              child: _AvatarPreview(
                                imageData: profile.avatarImage,
                                radius: 46,
                              ),
                            ),
                            AppSpacing.gapH12,
                            ElevatedButton.icon(
                              onPressed: _avatarUploading ? null : _pickAndUploadAvatar,
                              style: ElevatedButton.styleFrom(
                                backgroundColor: Colors.white.withValues(alpha: 0.16),
                                foregroundColor: Colors.white,
                                shape: RoundedRectangleBorder(
                                  borderRadius: AppRadius.borderFull,
                                  side: BorderSide(color: Colors.white.withValues(alpha: 0.24)),
                                ),
                                padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 8),
                              ),
                              icon: _avatarUploading
                                  ? const SizedBox(
                                      width: 14,
                                      height: 14,
                                      child: CircularProgressIndicator(strokeWidth: 2, color: Colors.white),
                                    )
                                  : const Icon(Icons.photo_camera_outlined, size: 14),
                              label: const Text('Avatar', style: TextStyle(fontSize: 12)),
                            ),
                          ],
                        ),
                      ],
                    ),
                    AppSpacing.gapH16,
                    Container(
                      width: double.infinity,
                      padding: const EdgeInsets.symmetric(horizontal: AppSpacing.md, vertical: AppSpacing.sm),
                      decoration: BoxDecoration(
                        color: Colors.white.withValues(alpha: 0.12),
                        borderRadius: AppRadius.borderLG,
                        border: Border.all(color: Colors.white.withValues(alpha: 0.16)),
                      ),
                      child: Row(
                        children: [
                          const Icon(Icons.badge_outlined, color: Colors.white, size: 18),
                          AppSpacing.gapW10,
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
          padding: const EdgeInsets.all(AppSpacing.xxl),
          child: Column(
            mainAxisSize: MainAxisSize.min,
            children: [
              const Icon(Icons.error_outline_rounded, size: 32, color: AppColors.error),
              AppSpacing.gapH12,
              Text('Unable to load profile: $error'),
              AppSpacing.gapH24,
              AppButton.primary(
                label: 'Retry',
                onPressed: () => ref.invalidate(selfProfileProvider),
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
    final theme = Theme.of(context);
    final isDark = theme.brightness == Brightness.dark;

    return docsAsync.when(
      data: (docs) {
        final required = profile.requiredDocuments;
        final uploadedTypes = docs.map((item) => item.documentType.toLowerCase()).toSet();
        final remaining = required.where((item) => !uploadedTypes.contains(item.toLowerCase())).toList();
        final completion = required.isEmpty ? 100 : ((required.length - remaining.length) / required.length * 100).round();

        return Padding(
          padding: const EdgeInsets.symmetric(horizontal: AppSpacing.lg, vertical: AppSpacing.xs),
          child: AppCard(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(
                  'Document Status',
                  style: theme.textTheme.titleSmall?.copyWith(fontWeight: FontWeight.w800),
                ),
                AppSpacing.gapH12,
                Wrap(
                  spacing: AppSpacing.sm,
                  runSpacing: AppSpacing.sm,
                  children: [
                    _statusBadge('Uploaded: ${docs.length}', Colors.green),
                    _statusBadge('Required: ${required.length}', Colors.blue),
                    _statusBadge('Pending: ${remaining.length}', remaining.isEmpty ? Colors.green : Colors.orange),
                    _statusBadge('$completion% Complete', Colors.purple),
                  ],
                ),
                if (required.isNotEmpty) ...[
                  AppSpacing.gapH16,
                  Container(
                    decoration: BoxDecoration(
                      color: isDark ? AppColors.surfaceVariantDark : AppColors.surfaceVariantLight,
                      borderRadius: AppRadius.borderLG,
                      border: Border.all(color: isDark ? AppColors.borderDark : AppColors.borderLight),
                    ),
                    child: Column(
                      children: required.asMap().entries.map((entry) {
                        final index = entry.key;
                        final doc = entry.value;
                        final uploaded = uploadedTypes.contains(doc.toLowerCase());
                        return Container(
                          padding: const EdgeInsets.symmetric(horizontal: AppSpacing.md, vertical: AppSpacing.md),
                          decoration: BoxDecoration(
                            border: index == required.length - 1
                                ? null
                                : Border(
                                    bottom: BorderSide(
                                      color: isDark ? AppColors.borderDark : AppColors.borderLight,
                                    ),
                                  ),
                          ),
                          child: Row(
                            children: [
                              CircleAvatar(
                                radius: 14,
                                backgroundColor: uploaded ? AppColors.success.withValues(alpha: 0.12) : Colors.orange.withValues(alpha: 0.12),
                                child: Icon(
                                  uploaded ? Icons.check_rounded : Icons.schedule_rounded,
                                  size: 14,
                                  color: uploaded ? AppColors.success : Colors.orange,
                                ),
                              ),
                              AppSpacing.gapW12,
                              Expanded(
                                child: Text(
                                  doc,
                                  style: theme.textTheme.bodyMedium?.copyWith(fontWeight: FontWeight.w700),
                                ),
                              ),
                              AppBadge(
                                label: uploaded ? 'Uploaded' : 'Pending',
                                backgroundColor: uploaded ? AppColors.success.withValues(alpha: 0.08) : Colors.orange.withValues(alpha: 0.08),
                                textColor: uploaded ? AppColors.success : Colors.orange,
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
      padding: const EdgeInsets.symmetric(horizontal: AppSpacing.md, vertical: AppSpacing.sm),
      decoration: BoxDecoration(
        color: Colors.white.withValues(alpha: 0.14),
        borderRadius: AppRadius.borderLG,
        border: Border.all(color: Colors.white.withValues(alpha: 0.18)),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Text(
            label.toUpperCase(),
            style: TextStyle(
              color: Colors.white.withValues(alpha: 0.7),
              fontSize: 10,
              letterSpacing: 0.8,
              fontWeight: FontWeight.w800,
            ),
          ),
          AppSpacing.gapH2,
          Text(
            value,
            style: const TextStyle(
              color: Colors.white,
              fontWeight: FontWeight.w700,
              fontSize: 15,
            ),
          ),
        ],
      ),
    );
  }

  Widget _statusBadge(String text, Color baseColor) {
    return AppBadge(
      label: text,
      backgroundColor: baseColor.withValues(alpha: 0.12),
      textColor: baseColor,
    );
  }

  Widget _actionTile(
    BuildContext context, {
    required IconData icon,
    required String title,
    required String subtitle,
    required VoidCallback onTap,
  }) {
    final theme = Theme.of(context);
    final isDark = theme.brightness == Brightness.dark;

    return Padding(
      padding: const EdgeInsets.symmetric(horizontal: AppSpacing.lg, vertical: AppSpacing.xs),
      child: AppCard(
        child: ListTile(
          contentPadding: EdgeInsets.zero,
          leading: CircleAvatar(
            backgroundColor: isDark ? AppColors.surfaceVariantDark : AppColors.surfaceVariantLight,
            child: Icon(icon, size: 18, color: isDark ? AppColors.primaryDark : AppColors.primaryLight),
          ),
          title: Text(title, style: theme.textTheme.titleSmall?.copyWith(fontWeight: FontWeight.w800)),
          subtitle: Text(subtitle, style: theme.textTheme.bodySmall),
          trailing: const Icon(Icons.arrow_forward_ios_rounded, size: 14),
          onTap: onTap,
        ),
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
      await ref.read(selfServiceRepositoryProvider).uploadAvatar(dataUrl: dataUrl);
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
      final requiredDocuments = await ref.read(selfRequiredDocumentsProvider.future);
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
              throw Exception('File is too large. Use a file smaller than 8MB.');
            }
            final mime = _mimeTypeFromName(file.name);
            final dataUrl = 'data:$mime;base64,${base64Encode(bytes)}';
            await ref.read(selfServiceRepositoryProvider).uploadDocument(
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
    _selectedType = widget.requiredDocuments.isNotEmpty ? widget.requiredDocuments.first : 'Document';
  }

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    final isDark = theme.brightness == Brightness.dark;
    final uploadedTypes = widget.documents.map((item) => item.documentType.toLowerCase()).toSet();

    return SafeArea(
      child: Padding(
        padding: EdgeInsets.fromLTRB(
          AppSpacing.lg,
          AppSpacing.sm,
          AppSpacing.lg,
          AppSpacing.md + MediaQuery.of(context).viewInsets.bottom,
        ),
        child: Column(
          mainAxisSize: MainAxisSize.min,
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: [
            Text(
              'Required Documents',
              style: theme.textTheme.titleLarge?.copyWith(fontWeight: FontWeight.w800),
            ),
            AppSpacing.gapH12,
            if (widget.requiredDocuments.isEmpty)
              const Text('No required document configuration found for your company.')
            else
              Wrap(
                spacing: AppSpacing.sm,
                runSpacing: AppSpacing.sm,
                children: widget.requiredDocuments.map((doc) {
                  final uploaded = uploadedTypes.contains(doc.toLowerCase());
                  return AppBadge(
                    label: doc,
                    icon: uploaded ? Icons.check_circle_rounded : Icons.pending_outlined,
                    backgroundColor: uploaded ? AppColors.success.withValues(alpha: 0.12) : Colors.orange.withValues(alpha: 0.12),
                    textColor: uploaded ? AppColors.success : Colors.orange,
                  );
                }).toList(),
              ),
            AppSpacing.gapH16,
            DropdownButtonFormField<String>(
              value: _selectedType,
              dropdownColor: isDark ? AppColors.surfaceDark : AppColors.surfaceLight,
              decoration: InputDecoration(
                border: OutlineInputBorder(borderRadius: AppRadius.borderMD),
                labelText: 'Document Type',
              ),
              items: (widget.requiredDocuments.isEmpty ? const ['Document'] : widget.requiredDocuments)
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
            AppSpacing.gapH16,
            AppButton.primary(
              label: 'Choose File and Upload',
              icon: Icons.upload_file_rounded,
              isLoading: _uploading,
              onPressed: _uploading
                  ? null
                  : () async {
                      try {
                        setState(() => _uploading = true);
                        await widget.onUpload(_selectedType);
                        if (!context.mounted) return;
                        ScaffoldMessenger.of(context).showSnackBar(
                          const SnackBar(content: Text('Document uploaded successfully.')),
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
            ),
            AppSpacing.gapH16,
            if (widget.documents.isNotEmpty)
              SizedBox(
                height: 180,
                child: ListView.separated(
                  itemCount: widget.documents.length,
                  separatorBuilder: (_, index) => AppSpacing.gapH8,
                  itemBuilder: (context, index) {
                    final item = widget.documents[index];
                    return Material(
                      type: MaterialType.transparency,
                      child: Container(
                        decoration: BoxDecoration(
                          color: isDark ? AppColors.surfaceVariantDark : AppColors.surfaceVariantLight,
                          borderRadius: AppRadius.borderLG,
                          border: Border.all(color: isDark ? AppColors.borderDark : AppColors.borderLight),
                        ),
                        child: ListTile(
                          title: Text(item.documentType, style: theme.textTheme.bodyMedium?.copyWith(fontWeight: FontWeight.w700)),
                          subtitle: Text(item.fileName ?? 'Uploaded document', style: theme.textTheme.bodySmall),
                          trailing: IconButton(
                            icon: const Icon(Icons.download_rounded),
                            onPressed: () => _shareDocument(item),
                          ),
                        ),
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
      final mime = parts.first.replaceFirst('data:', '').replaceFirst(';base64', '');
      final bytes = base64Decode(parts.last);
      final name = item.fileName?.trim().isNotEmpty == true ? item.fileName! : 'document-${item.id}';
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
