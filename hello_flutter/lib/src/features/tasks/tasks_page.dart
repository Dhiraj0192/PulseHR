import 'dart:convert';
import 'dart:typed_data';
import 'package:dio/dio.dart';
import 'package:file_picker/file_picker.dart';
import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:share_plus/share_plus.dart';
import 'package:pulsehr/src/core/models.dart';
import 'package:pulsehr/src/core/providers.dart';
import 'package:pulsehr/src/core/design/app_colors.dart';
import 'package:pulsehr/src/core/design/app_radius.dart';
import 'package:pulsehr/src/core/design/app_spacing.dart';
import 'package:pulsehr/src/core/widgets/app_button.dart';
import 'package:pulsehr/src/core/widgets/app_card.dart';
import 'package:pulsehr/src/core/widgets/app_badge.dart';
import 'package:pulsehr/src/core/widgets/app_text_field.dart';

class TasksPage extends ConsumerStatefulWidget {
  const TasksPage({super.key});

  @override
  ConsumerState<TasksPage> createState() => _TasksPageState();
}

class _TasksPageState extends ConsumerState<TasksPage> {
  String? _expandedTaskId;
  bool _submittingAction = false;

  Future<void> _startTask(String taskId) async {
    setState(() => _submittingAction = true);
    try {
      final message = await ref.read(tasksRepositoryProvider).startTask(taskId);
      _refresh(taskId);
      if (!mounted) return;
      ScaffoldMessenger.of(context).showSnackBar(SnackBar(content: Text(message)));
    } on DioException catch (error) {
      if (!mounted) return;
      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(content: Text(_dioMessage(error, 'Unable to start task.'))),
      );
    } finally {
      if (mounted) setState(() => _submittingAction = false);
    }
  }

  Future<void> _toggleChecklist({
    required String taskId,
    required TaskChecklistItem item,
  }) async {
    try {
      await ref.read(tasksRepositoryProvider).updateChecklist(
        taskId: taskId,
        itemId: item.id,
        isCompleted: !item.isCompleted,
      );
      _refresh(taskId);
    } on DioException catch (error) {
      if (!mounted) return;
      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(content: Text(_dioMessage(error, 'Unable to update checklist.'))),
      );
    }
  }

  Future<void> _submitTask(TaskDetail task) async {
    final noteController = TextEditingController();
    String pickedFileName = '';
    String pickedFileData = '';
    String pickedFileMimeType = '';
    final shouldSubmit = await showModalBottomSheet<bool>(
      context: context,
      isScrollControlled: true,
      showDragHandle: true,
      builder: (context) {
        return StatefulBuilder(
          builder: (context, setSheetState) {
            final theme = Theme.of(context);
            final isDark = theme.brightness == Brightness.dark;

            Future<void> pickSubmissionFile() async {
              final result = await FilePicker.platform.pickFiles(withData: true);
              final file = result?.files.single;
              if (file == null || file.bytes == null) return;
              setSheetState(() {
                pickedFileName = file.name;
                pickedFileData = base64Encode(file.bytes!);
                pickedFileMimeType = file.extension == null
                    ? 'application/octet-stream'
                    : _mimeTypeFromExtension(file.extension!);
              });
            }

            return SafeArea(
              child: Padding(
                padding: EdgeInsets.fromLTRB(
                  AppSpacing.lg,
                  AppSpacing.sm,
                  AppSpacing.lg,
                  AppSpacing.md + MediaQuery.of(context).viewInsets.bottom,
                ),
                child: SingleChildScrollView(
                  child: Column(
                    mainAxisSize: MainAxisSize.min,
                    crossAxisAlignment: CrossAxisAlignment.stretch,
                    children: [
                      Text(
                        'Submit Task for Review',
                        style: theme.textTheme.titleLarge?.copyWith(
                          fontWeight: FontWeight.w800,
                        ),
                      ),
                      AppSpacing.gapH8,
                      Text(
                        task.requiresSubmissionAttachment
                            ? 'Add a handover note and attach the required supporting file before submission.'
                            : 'Add a short handover note and optionally attach supporting work for the reviewer.',
                      ),
                      AppSpacing.gapH16,
                      AppTextField(
                        controller: noteController,
                        label: 'Submission Note',
                        hintText: 'Summarize outcome, blockers, links, or proof of work',
                        maxLines: 4,
                      ),
                      AppSpacing.gapH16,
                      Container(
                        padding: const EdgeInsets.all(AppSpacing.md),
                        decoration: BoxDecoration(
                          color: isDark ? AppColors.surfaceVariantDark : AppColors.surfaceVariantLight,
                          borderRadius: AppRadius.borderLG,
                          border: Border.all(color: isDark ? AppColors.borderDark : AppColors.borderLight),
                        ),
                        child: Column(
                          crossAxisAlignment: CrossAxisAlignment.start,
                          children: [
                            Row(
                              children: [
                                Icon(Icons.attach_file_rounded, color: isDark ? AppColors.primaryDark : AppColors.primaryLight),
                                AppSpacing.gapW8,
                                Expanded(
                                  child: Text(
                                    task.requiresSubmissionAttachment
                                        ? 'Supporting File Required'
                                        : 'Supporting File',
                                    style: theme.textTheme.titleSmall?.copyWith(fontWeight: FontWeight.w800),
                                  ),
                                ),
                              ],
                            ),
                            AppSpacing.gapH8,
                            Text(
                              pickedFileName.isEmpty
                                  ? (task.requiresSubmissionAttachment
                                      ? 'Attach a related document, proof, or work output to submit this task.'
                                      : 'Optional: attach any related document, screenshot, or deliverable.')
                                  : pickedFileName,
                              style: theme.textTheme.bodyMedium?.copyWith(
                                color: pickedFileName.isEmpty
                                    ? (isDark ? AppColors.onSurfaceVariantDark : AppColors.onSurfaceVariantLight)
                                    : (isDark ? AppColors.onSurfaceDark : AppColors.onSurfaceLight),
                                fontWeight: pickedFileName.isEmpty ? FontWeight.w500 : FontWeight.w700,
                              ),
                            ),
                            AppSpacing.gapH12,
                            Row(
                              children: [
                                Expanded(
                                  child: AppButton.outlined(
                                    label: pickedFileName.isEmpty ? 'Attach File' : 'Replace File',
                                    icon: Icons.upload_file_rounded,
                                    onPressed: pickSubmissionFile,
                                  ),
                                ),
                                if (pickedFileName.isNotEmpty) ...[
                                  AppSpacing.gapW10,
                                  IconButton.outlined(
                                    onPressed: () {
                                      setSheetState(() {
                                        pickedFileName = '';
                                        pickedFileData = '';
                                        pickedFileMimeType = '';
                                      });
                                    },
                                    icon: const Icon(Icons.close_rounded),
                                  ),
                                ],
                              ],
                            ),
                          ],
                        ),
                      ),
                      AppSpacing.gapH24,
                      AppButton.primary(
                        label: 'Submit for Review',
                        icon: Icons.send_rounded,
                        onPressed: () {
                          if (task.requiresSubmissionAttachment &&
                              pickedFileName.isEmpty &&
                              (task.submissionAttachment.data?.isEmpty ?? true)) {
                            ScaffoldMessenger.of(context).showSnackBar(
                              const SnackBar(
                                content: Text('This task requires a submission attachment.'),
                              ),
                            );
                            return;
                          }
                          Navigator.of(context).pop(true);
                        },
                      ),
                    ],
                  ),
                ),
              ),
            );
          },
        );
      },
    );
    if (shouldSubmit != true) {
      noteController.dispose();
      return;
    }

    setState(() => _submittingAction = true);
    try {
      final message = await ref.read(tasksRepositoryProvider).submitTask(
            taskId: task.id,
            submissionNote: noteController.text,
            submissionAttachmentName: pickedFileName.isEmpty ? null : pickedFileName,
            submissionAttachmentData: pickedFileData.isEmpty ? null : pickedFileData,
            submissionAttachmentMimeType: pickedFileMimeType.isEmpty ? null : pickedFileMimeType,
          );
      _refresh(task.id);
      if (!mounted) return;
      ScaffoldMessenger.of(context).showSnackBar(SnackBar(content: Text(message)));
    } on DioException catch (error) {
      if (!mounted) return;
      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(content: Text(_dioMessage(error, 'Unable to submit task.'))),
      );
    } finally {
      noteController.dispose();
      if (mounted) setState(() => _submittingAction = false);
    }
  }

  void _refresh([String? taskId]) {
    ref.invalidate(assignedTasksProvider);
    if (taskId != null) {
      ref.invalidate(taskDetailProvider(taskId));
    }
  }

  String _dioMessage(DioException error, String fallback) {
    final data = error.response?.data;
    if (data is Map<String, dynamic>) {
      final message = data['message'];
      if (message is String && message.trim().isNotEmpty) return message;
    }
    return fallback;
  }

  Future<void> _shareAttachment(
    TaskAttachmentInfo attachment, {
    required String shareText,
  }) async {
    if (!attachment.hasFile) return;
    final bytes = base64Decode(attachment.data!);
    await Share.shareXFiles(
      [
        XFile.fromData(
          Uint8List.fromList(bytes),
          mimeType: attachment.mimeType,
          name: attachment.name,
        ),
      ],
      text: shareText,
    );
  }

  String _mimeTypeFromExtension(String extension) {
    switch (extension.toLowerCase()) {
      case 'pdf': return 'application/pdf';
      case 'jpg':
      case 'jpeg': return 'image/jpeg';
      case 'png': return 'image/png';
      case 'doc': return 'application/msword';
      case 'docx': return 'application/vnd.openxmlformats-officedocument.wordprocessingml.document';
      case 'xls': return 'application/vnd.ms-excel';
      case 'xlsx': return 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';
      case 'txt': return 'text/plain';
      case 'zip': return 'application/zip';
      default: return 'application/octet-stream';
    }
  }

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    final isDark = theme.brightness == Brightness.dark;
    final tasksAsync = ref.watch(assignedTasksProvider);

    return tasksAsync.when(
      data: (tasks) {
        final grouped = _TaskSections.from(tasks);
        return RefreshIndicator(
          onRefresh: () async => _refresh(_expandedTaskId),
          child: ListView(
            padding: const EdgeInsets.symmetric(vertical: AppSpacing.md),
            children: [
              Padding(
                padding: const EdgeInsets.symmetric(horizontal: AppSpacing.lg, vertical: AppSpacing.sm),
                child: Container(
                  decoration: BoxDecoration(
                    gradient: LinearGradient(
                      colors: isDark
                          ? [AppColors.surfaceVariantDark, const Color(0xFF334155)]
                          : [const Color(0xFF0F6B8A), const Color(0xFF1E293B)],
                    ),
                    borderRadius: AppRadius.borderLG,
                  ),
                  padding: const EdgeInsets.all(AppSpacing.lg),
                  child: Row(
                    children: [
                      CircleAvatar(
                        radius: 20,
                        backgroundColor: Colors.white.withValues(alpha: 0.16),
                        child: const Icon(Icons.assignment_turned_in_rounded, color: Colors.white),
                      ),
                      AppSpacing.gapW12,
                      Expanded(
                        child: Text(
                          'Own your deliverables, move work forward, and submit completed tasks with confidence.',
                          style: theme.textTheme.titleMedium?.copyWith(
                            color: Colors.white,
                            fontWeight: FontWeight.w700,
                          ),
                        ),
                      ),
                    ],
                  ),
                ),
              ),
              Padding(
                padding: const EdgeInsets.symmetric(horizontal: AppSpacing.lg, vertical: AppSpacing.sm),
                child: AppCard(
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Text(
                        'Task Snapshot',
                        style: theme.textTheme.titleSmall?.copyWith(fontWeight: FontWeight.w800),
                      ),
                      AppSpacing.gapH12,
                      Wrap(
                        spacing: AppSpacing.sm,
                        runSpacing: AppSpacing.sm,
                        children: [
                          _snapshotBadge('Open', grouped.open.length, Colors.blue),
                          _snapshotBadge('Due Soon', grouped.dueSoon.length, Colors.orange),
                          _snapshotBadge('Overdue', grouped.overdue.length, Colors.red),
                          _snapshotBadge('Submitted', grouped.submitted.length, Colors.purple),
                          _snapshotBadge('Completed', grouped.completed.length, Colors.green),
                        ],
                      ),
                    ],
                  ),
                ),
              ),
              if (tasks.isEmpty)
                const AppCard(
                  child: ListTile(
                    leading: CircleAvatar(
                      child: Icon(Icons.task_alt_rounded),
                    ),
                    title: Text('No tasks assigned yet'),
                    subtitle: Text('Tasks from admin or your manager will appear here.'),
                  ),
                ),
              _buildSection('Overdue', grouped.overdue),
              _buildSection('Due Soon', grouped.dueSoon),
              _buildSection('In Progress', grouped.inProgress),
              _buildSection('Submitted', grouped.submitted),
              _buildSection('Completed', grouped.completed),
            ],
          ),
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
              Text('Unable to load tasks: $error'),
              AppSpacing.gapH24,
              AppButton.primary(
                label: 'Retry',
                onPressed: () => ref.invalidate(assignedTasksProvider),
              ),
            ],
          ),
        ),
      ),
    );
  }

  Widget _buildSection(String title, List<AssignedTask> tasks) {
    if (tasks.isEmpty) return const SizedBox.shrink();
    return Padding(
      padding: const EdgeInsets.only(bottom: AppSpacing.sm),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Padding(
            padding: const EdgeInsets.fromLTRB(AppSpacing.lg, AppSpacing.md, AppSpacing.lg, AppSpacing.xs),
            child: Text(
              title,
              style: Theme.of(context).textTheme.titleMedium?.copyWith(
                    fontWeight: FontWeight.w900,
                  ),
            ),
          ),
          ...tasks.map(_buildTaskCard),
        ],
      ),
    );
  }

  Widget _buildTaskCard(AssignedTask task) {
    final theme = Theme.of(context);
    final isDark = theme.brightness == Brightness.dark;
    final expanded = _expandedTaskId == task.id;
    final detailAsync = expanded ? ref.watch(taskDetailProvider(task.id)) : null;

    return Padding(
      padding: const EdgeInsets.symmetric(horizontal: AppSpacing.lg, vertical: AppSpacing.xs),
      child: AppCard(
        child: InkWell(
          borderRadius: AppRadius.borderLG,
          onTap: () {
            setState(() {
              _expandedTaskId = expanded ? null : task.id;
            });
          },
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Row(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Container(
                    width: 44,
                    height: 44,
                    decoration: BoxDecoration(
                      color: isDark ? AppColors.surfaceVariantDark : AppColors.surfaceVariantLight,
                      borderRadius: AppRadius.borderMD,
                    ),
                    alignment: Alignment.center,
                    child: Icon(
                      Icons.assignment_outlined,
                      color: _priorityColor(task.priority),
                    ),
                  ),
                  AppSpacing.gapW12,
                  Expanded(
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Text(
                          task.title,
                          style: theme.textTheme.titleSmall?.copyWith(
                            fontWeight: FontWeight.w800,
                          ),
                        ),
                        AppSpacing.gapH6,
                        Wrap(
                          spacing: AppSpacing.xs,
                          runSpacing: AppSpacing.xs,
                          children: [
                            _statusBadge(task.status),
                            _priorityBadge(task.priority),
                            AppBadge.neutral(label: task.departmentName),
                          ],
                        ),
                        AppSpacing.gapH8,
                        Text(
                          task.description.isEmpty ? 'No description.' : task.description,
                          maxLines: expanded ? null : 2,
                          overflow: expanded ? TextOverflow.visible : TextOverflow.ellipsis,
                          style: theme.textTheme.bodyMedium?.copyWith(
                            color: isDark ? AppColors.onSurfaceVariantDark : AppColors.onSurfaceVariantLight,
                          ),
                        ),
                      ],
                    ),
                  ),
                  AppSpacing.gapW10,
                  Column(
                    crossAxisAlignment: CrossAxisAlignment.end,
                    children: [
                      Text(
                        _relativeDue(task.dueAt),
                        style: theme.textTheme.bodySmall?.copyWith(
                          fontWeight: FontWeight.w800,
                          color: _deadlineColor(task.dueAt, task.status),
                        ),
                      ),
                      Icon(
                        expanded ? Icons.keyboard_arrow_up_rounded : Icons.keyboard_arrow_down_rounded,
                        size: 20,
                        color: isDark ? AppColors.onSurfaceVariantDark : AppColors.onSurfaceVariantLight,
                      ),
                    ],
                  ),
                ],
              ),
              AppSpacing.gapH12,
              Row(
                children: [
                  Expanded(
                    child: Text(
                      'Reviewer: ${task.reviewerName ?? task.creatorName}',
                      style: theme.textTheme.bodySmall?.copyWith(fontWeight: FontWeight.w600),
                    ),
                  ),
                  Text(
                    '${task.checklistCompleted}/${task.checklistTotal} checklist',
                    style: theme.textTheme.bodySmall?.copyWith(fontWeight: FontWeight.w600),
                  ),
                ],
              ),
              AppSpacing.gapH8,
              ClipRRect(
                borderRadius: AppRadius.borderFull,
                child: LinearProgressIndicator(
                  value: (task.progressPercent.clamp(0, 100)) / 100,
                  minHeight: 6,
                  backgroundColor: isDark ? AppColors.surfaceVariantDark : AppColors.surfaceVariantLight,
                  valueColor: AlwaysStoppedAnimation<Color>(_statusAccent(task.status)),
                ),
              ),
              if (expanded) ...[
                AppSpacing.gapH16,
                detailAsync!.when(
                  data: (detail) {
                    if (detail == null) {
                      return const Text('Unable to load task detail.');
                    }
                    return _TaskDetailPanel(
                      task: detail,
                      loadingAction: _submittingAction,
                      onStartTask: detail.status == 'To Do' ? () => _startTask(detail.id) : null,
                      onSubmitTask: ['To Do', 'In Progress'].contains(detail.status) ? () => _submitTask(detail) : null,
                      onToggleChecklist: ['Submitted', 'Completed', 'Cancelled'].contains(detail.status)
                          ? null
                          : (item) => _toggleChecklist(taskId: detail.id, item: item),
                      onShareAttachment: _shareAttachment,
                    );
                  },
                  loading: () => const Padding(
                    padding: EdgeInsets.symmetric(vertical: 20),
                    child: Center(child: CircularProgressIndicator()),
                  ),
                  error: (error, stackTrace) => Padding(
                    padding: const EdgeInsets.symmetric(vertical: 8),
                    child: Text('Unable to load task detail: $error'),
                  ),
                ),
              ],
            ],
          ),
        ),
      ),
    );
  }

  Widget _snapshotBadge(String label, int count, Color baseColor) {
    return AppBadge(
      label: '$label: $count',
      backgroundColor: baseColor.withValues(alpha: 0.12),
      textColor: baseColor,
    );
  }

  Widget _statusBadge(String status) {
    switch (status) {
      case 'In Progress': return const AppBadge.info(label: 'In Progress');
      case 'Submitted': return const AppBadge.warning(label: 'Submitted');
      case 'Completed': return const AppBadge.success(label: 'Completed');
      case 'Cancelled': return const AppBadge.danger(label: 'Cancelled');
      default: return const AppBadge.neutral(label: 'To Do');
    }
  }

  Widget _priorityBadge(String priority) {
    switch (priority.trim().toLowerCase()) {
      case 'critical': return const AppBadge.danger(label: 'Critical');
      case 'high': return const AppBadge.warning(label: 'High');
      case 'low': return const AppBadge.success(label: 'Low');
      default: return const AppBadge.info(label: 'Medium');
    }
  }

  Color _priorityColor(String priority) {
    switch (priority.trim().toLowerCase()) {
      case 'critical': return AppColors.error;
      case 'high': return Colors.orange;
      case 'low': return AppColors.success;
      default: return AppColors.primaryLight;
    }
  }

  Color _statusAccent(String status) {
    switch (status) {
      case 'In Progress': return Colors.blue;
      case 'Submitted': return Colors.amber;
      case 'Completed': return AppColors.success;
      case 'Cancelled': return AppColors.error;
      default: return Colors.grey;
    }
  }

  Color _deadlineColor(DateTime? dueAt, String status) {
    if (dueAt == null) return Colors.grey;
    if (_isOverdue(dueAt, status)) return AppColors.error;
    if (dueAt.isBefore(DateTime.now().add(const Duration(days: 2)))) {
      return Colors.orange;
    }
    return AppColors.success;
  }

  bool _isOverdue(DateTime? dueAt, String status) {
    if (dueAt == null) return false;
    return dueAt.isBefore(DateTime.now()) && status != 'Completed' && status != 'Cancelled';
  }

  String _relativeDue(DateTime? dueAt) {
    if (dueAt == null) return 'No deadline';
    final now = DateTime.now();
    final difference = dueAt.difference(now);
    if (difference.inDays >= 1) return 'Due in ${difference.inDays}d';
    if (difference.inHours >= 1) return 'Due in ${difference.inHours}h';
    if (difference.inMinutes >= 0) return 'Due in ${difference.inMinutes}m';
    final late = now.difference(dueAt);
    if (late.inDays >= 1) return '${late.inDays}d overdue';
    if (late.inHours >= 1) return '${late.inHours}h overdue';
    return '${late.inMinutes}m overdue';
  }
}

class _TaskDetailPanel extends StatelessWidget {
  const _TaskDetailPanel({
    required this.task,
    required this.loadingAction,
    required this.onStartTask,
    required this.onSubmitTask,
    required this.onToggleChecklist,
    required this.onShareAttachment,
  });

  final TaskDetail task;
  final bool loadingAction;
  final VoidCallback? onStartTask;
  final VoidCallback? onSubmitTask;
  final ValueChanged<TaskChecklistItem>? onToggleChecklist;
  final Future<void> Function(TaskAttachmentInfo attachment, {required String shareText})
      onShareAttachment;

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    final isDark = theme.brightness == Brightness.dark;

    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Wrap(
          spacing: AppSpacing.sm,
          runSpacing: AppSpacing.sm,
          children: [
            _detailBadge(Icons.person_outline_rounded, 'Created: ${task.creatorName}'),
            _detailBadge(Icons.rate_review_outlined, 'Reviewer: ${task.reviewerName ?? task.creatorName}'),
            if (task.dueAt != null)
              _detailBadge(Icons.schedule_rounded, _formatDateTime(task.dueAt!)),
          ],
        ),
        AppSpacing.gapH12,
        if (task.taskAttachment.hasFile)
          _attachmentCard(
            context,
            title: 'Task Attachment',
            subtitle: task.taskAttachment.name ?? '',
            accent: isDark ? AppColors.primaryDark : AppColors.primaryLight,
            icon: Icons.attach_file_rounded,
            actionLabel: 'Open File',
            onAction: () => onShareAttachment(
              task.taskAttachment,
              shareText: 'PulseHR task attachment: ${task.title}',
            ),
          ),
        if (task.requiresSubmissionAttachment) ...[
          AppSpacing.gapH8,
          Container(
            width: double.infinity,
            padding: const EdgeInsets.all(AppSpacing.md),
            decoration: BoxDecoration(
              color: Colors.orange.withValues(alpha: 0.12),
              borderRadius: AppRadius.borderLG,
              border: Border.all(color: Colors.orange),
            ),
            child: Row(
              children: [
                const Icon(Icons.rule_folder_outlined, color: Colors.orange),
                AppSpacing.gapW8,
                Expanded(
                  child: Text(
                    'A supporting file is required when submitting this task.',
                    style: theme.textTheme.bodyMedium?.copyWith(
                      color: Colors.orange,
                      fontWeight: FontWeight.w700,
                    ),
                  ),
                ),
              ],
            ),
          ),
        ],
        AppSpacing.gapH16,
        Text(
          'Checklist',
          style: theme.textTheme.titleSmall?.copyWith(fontWeight: FontWeight.w800),
        ),
        AppSpacing.gapH8,
        if (task.checklist.isEmpty)
          Text(
            'No checklist items added.',
            style: theme.textTheme.bodyMedium?.copyWith(
              color: isDark ? AppColors.onSurfaceVariantDark : AppColors.onSurfaceVariantLight,
            ),
          )
        else
          ...task.checklist.map(
            (item) => Material(
              type: MaterialType.transparency,
              child: Container(
                margin: const EdgeInsets.only(bottom: AppSpacing.sm),
                decoration: BoxDecoration(
                  color: isDark ? AppColors.surfaceVariantDark : AppColors.surfaceVariantLight,
                  borderRadius: AppRadius.borderLG,
                  border: Border.all(color: isDark ? AppColors.borderDark : AppColors.borderLight),
                ),
                child: CheckboxListTile(
                  value: item.isCompleted,
                  onChanged: onToggleChecklist == null ? null : (_) => onToggleChecklist!(item),
                  title: Text(
                    item.title,
                    style: theme.textTheme.bodyMedium?.copyWith(fontWeight: FontWeight.w700),
                  ),
                  subtitle: Text(
                    item.isCompleted ? 'Completed' : 'Pending',
                    style: theme.textTheme.bodySmall,
                  ),
                  controlAffinity: ListTileControlAffinity.leading,
                ),
              ),
            ),
          ),
        if (task.submissionNote != null && task.submissionNote!.trim().isNotEmpty) ...[
          AppSpacing.gapH8,
          Container(
            width: double.infinity,
            padding: const EdgeInsets.all(AppSpacing.md),
            decoration: BoxDecoration(
              color: Colors.amber.withValues(alpha: 0.12),
              borderRadius: AppRadius.borderLG,
              border: Border.all(color: Colors.amber),
            ),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(
                  'Submission Note',
                  style: theme.textTheme.titleSmall?.copyWith(
                    color: Colors.amber,
                    fontWeight: FontWeight.w800,
                  ),
                ),
                AppSpacing.gapH4,
                Text(task.submissionNote!, style: theme.textTheme.bodyMedium),
              ],
            ),
          ),
        ],
        if (task.submissionAttachment.hasFile) ...[
          AppSpacing.gapH8,
          _attachmentCard(
            context,
            title: 'Submitted File',
            subtitle: task.submissionAttachment.name ?? '',
            accent: AppColors.success,
            icon: Icons.file_present_rounded,
            actionLabel: 'View File',
            onAction: () => onShareAttachment(
              task.submissionAttachment,
              shareText: 'PulseHR submitted file: ${task.title}',
            ),
          ),
        ],
        if (task.qualityRating != null || (task.qualityFeedback?.trim().isNotEmpty ?? false)) ...[
          AppSpacing.gapH8,
          Container(
            width: double.infinity,
            padding: const EdgeInsets.all(AppSpacing.md),
            decoration: BoxDecoration(
              color: AppColors.success.withValues(alpha: 0.12),
              borderRadius: AppRadius.borderLG,
              border: Border.all(color: AppColors.success),
            ),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(
                  task.qualityRating != null
                      ? 'Quality Rating ${task.qualityRating!.toStringAsFixed(task.qualityRating! % 1 == 0 ? 0 : 1)}/5'
                      : 'Reviewer Feedback',
                  style: theme.textTheme.titleSmall?.copyWith(
                    color: AppColors.success,
                    fontWeight: FontWeight.w800,
                  ),
                ),
                if (task.qualityFeedback?.trim().isNotEmpty ?? false) ...[
                  AppSpacing.gapH4,
                  Text(task.qualityFeedback!, style: theme.textTheme.bodyMedium),
                ],
              ],
            ),
          ),
        ],
        AppSpacing.gapH16,
        Row(
          children: [
            if (onStartTask != null)
              Expanded(
                child: AppButton.outlined(
                  label: 'Start Task',
                  icon: Icons.play_arrow_rounded,
                  onPressed: loadingAction ? null : onStartTask,
                ),
              ),
            if (onStartTask != null && onSubmitTask != null) AppSpacing.gapW10,
            if (onSubmitTask != null)
              Expanded(
                child: AppButton.primary(
                  label: 'Submit for Review',
                  icon: Icons.send_rounded,
                  isLoading: loadingAction,
                  onPressed: loadingAction ? null : onSubmitTask,
                ),
              ),
          ],
        ),
      ],
    );
  }

  Widget _detailBadge(IconData icon, String text) {
    return AppBadge(
      label: text,
      icon: icon,
      backgroundColor: AppColors.primaryLight.withValues(alpha: 0.08),
      textColor: AppColors.primaryLight,
    );
  }

  Widget _attachmentCard(
    BuildContext context, {
    required String title,
    required String subtitle,
    required Color accent,
    required IconData icon,
    required String actionLabel,
    required VoidCallback onAction,
  }) {
    final theme = Theme.of(context);
    final isDark = theme.brightness == Brightness.dark;

    return Container(
      width: double.infinity,
      padding: const EdgeInsets.all(AppSpacing.md),
      decoration: BoxDecoration(
        color: accent.withValues(alpha: 0.08),
        borderRadius: AppRadius.borderLG,
        border: Border.all(color: accent.withValues(alpha: 0.22)),
      ),
      child: Row(
        children: [
          CircleAvatar(
            radius: 18,
            backgroundColor: accent.withValues(alpha: 0.16),
            child: Icon(icon, color: accent, size: 18),
          ),
          AppSpacing.gapW12,
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(
                  title,
                  style: theme.textTheme.bodyMedium?.copyWith(
                    color: accent,
                    fontWeight: FontWeight.w800,
                  ),
                ),
                AppSpacing.gapH2,
                Text(
                  subtitle,
                  style: theme.textTheme.bodySmall?.copyWith(
                    fontWeight: FontWeight.w600,
                  ),
                ),
              ],
            ),
          ),
          TextButton.icon(
            onPressed: onAction,
            icon: const Icon(Icons.open_in_new_rounded, size: 14),
            label: Text(actionLabel, style: const TextStyle(fontSize: 12)),
          ),
        ],
      ),
    );
  }

  static String _formatDateTime(DateTime dateTime) {
    final hour = dateTime.hour % 12 == 0 ? 12 : dateTime.hour % 12;
    final minute = dateTime.minute.toString().padLeft(2, '0');
    final meridiem = dateTime.hour >= 12 ? 'PM' : 'AM';
    return '${dateTime.year}-${dateTime.month.toString().padLeft(2, '0')}-${dateTime.day.toString().padLeft(2, '0')} $hour:$minute $meridiem';
  }
}

class _TaskSections {
  final List<AssignedTask> overdue;
  final List<AssignedTask> dueSoon;
  final List<AssignedTask> inProgress;
  final List<AssignedTask> submitted;
  final List<AssignedTask> completed;

  const _TaskSections({
    required this.overdue,
    required this.dueSoon,
    required this.inProgress,
    required this.submitted,
    required this.completed,
  });

  List<AssignedTask> get open => [...overdue, ...dueSoon, ...inProgress];

  factory _TaskSections.from(List<AssignedTask> tasks) {
    final now = DateTime.now();
    final overdue = <AssignedTask>[];
    final dueSoon = <AssignedTask>[];
    final inProgress = <AssignedTask>[];
    final submitted = <AssignedTask>[];
    final completed = <AssignedTask>[];

    for (final task in tasks) {
      if (task.status == 'Completed' || task.status == 'Cancelled') {
        completed.add(task);
        continue;
      }
      if (task.status == 'Submitted') {
        submitted.add(task);
        continue;
      }
      if (task.dueAt != null && task.dueAt!.isBefore(now)) {
        overdue.add(task);
        continue;
      }
      if (task.dueAt != null && task.dueAt!.isBefore(now.add(const Duration(days: 3)))) {
        dueSoon.add(task);
        continue;
      }
      inProgress.add(task);
    }

    int sortByDue(AssignedTask a, AssignedTask b) {
      final aDue = a.dueAt;
      final bDue = b.dueAt;
      if (aDue == null && bDue == null) return a.title.compareTo(b.title);
      if (aDue == null) return 1;
      if (bDue == null) return -1;
      return aDue.compareTo(bDue);
    }

    overdue.sort(sortByDue);
    dueSoon.sort(sortByDue);
    inProgress.sort(sortByDue);
    submitted.sort(sortByDue);
    completed.sort((a, b) => (b.completedAt ?? b.createdAt ?? DateTime(1970))
        .compareTo(a.completedAt ?? a.createdAt ?? DateTime(1970)));

    return _TaskSections(
      overdue: overdue,
      dueSoon: dueSoon,
      inProgress: inProgress,
      submitted: submitted,
      completed: completed,
    );
  }
}
