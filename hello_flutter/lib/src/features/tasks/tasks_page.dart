import 'dart:convert';
import 'dart:typed_data';

import 'package:dio/dio.dart';
import 'package:file_picker/file_picker.dart';
import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:share_plus/share_plus.dart';
import 'package:pulsehr/src/core/models.dart';
import 'package:pulsehr/src/core/providers.dart';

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
                  16,
                  8,
                  16,
                  16 + MediaQuery.of(context).viewInsets.bottom,
                ),
                child: SingleChildScrollView(
                  child: Column(
                    mainAxisSize: MainAxisSize.min,
                    crossAxisAlignment: CrossAxisAlignment.stretch,
                    children: [
                      Text(
                        'Submit Task for Review',
                        style: Theme.of(context).textTheme.titleLarge?.copyWith(
                              fontWeight: FontWeight.w800,
                            ),
                      ),
                      const SizedBox(height: 8),
                      Text(
                        task.requiresSubmissionAttachment
                            ? 'Add a handover note and attach the required supporting file before submission.'
                            : 'Add a short handover note and optionally attach supporting work for the reviewer.',
                      ),
                      const SizedBox(height: 12),
                      TextField(
                        controller: noteController,
                        minLines: 4,
                        maxLines: 6,
                        decoration: const InputDecoration(
                          labelText: 'Submission Note',
                          hintText: 'Summarize outcome, blockers, links, or proof of work',
                        ),
                      ),
                      const SizedBox(height: 12),
                      Container(
                        padding: const EdgeInsets.all(14),
                        decoration: BoxDecoration(
                          color: const Color(0xFFF7FBFD),
                          borderRadius: BorderRadius.circular(18),
                          border: Border.all(color: const Color(0xFFD8EAF2)),
                        ),
                        child: Column(
                          crossAxisAlignment: CrossAxisAlignment.start,
                          children: [
                            Row(
                              children: [
                                const Icon(Icons.attach_file_rounded, color: Color(0xFF0A566F)),
                                const SizedBox(width: 8),
                                Expanded(
                                  child: Text(
                                    task.requiresSubmissionAttachment
                                        ? 'Supporting File Required'
                                        : 'Supporting File',
                                    style: const TextStyle(
                                      fontWeight: FontWeight.w800,
                                      color: Color(0xFF0F172A),
                                    ),
                                  ),
                                ),
                              ],
                            ),
                            const SizedBox(height: 10),
                            Text(
                              pickedFileName.isEmpty
                                  ? (task.requiresSubmissionAttachment
                                      ? 'Attach a related document, proof, or work output to submit this task.'
                                      : 'Optional: attach any related document, screenshot, or deliverable.')
                                  : pickedFileName,
                              style: TextStyle(
                                color: pickedFileName.isEmpty
                                    ? const Color(0xFF617586)
                                    : const Color(0xFF0F172A),
                                fontWeight: pickedFileName.isEmpty ? FontWeight.w500 : FontWeight.w700,
                              ),
                            ),
                            const SizedBox(height: 12),
                            Row(
                              children: [
                                Expanded(
                                  child: OutlinedButton.icon(
                                    onPressed: pickSubmissionFile,
                                    icon: const Icon(Icons.upload_file_rounded),
                                    label: Text(
                                      pickedFileName.isEmpty ? 'Attach File' : 'Replace File',
                                    ),
                                  ),
                                ),
                                if (pickedFileName.isNotEmpty) ...[
                                  const SizedBox(width: 10),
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
                      const SizedBox(height: 14),
                      FilledButton.icon(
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
                        icon: const Icon(Icons.send_rounded),
                        label: const Text('Submit for Review'),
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
      case 'pdf':
        return 'application/pdf';
      case 'jpg':
      case 'jpeg':
        return 'image/jpeg';
      case 'png':
        return 'image/png';
      case 'doc':
        return 'application/msword';
      case 'docx':
        return 'application/vnd.openxmlformats-officedocument.wordprocessingml.document';
      case 'xls':
        return 'application/vnd.ms-excel';
      case 'xlsx':
        return 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';
      case 'txt':
        return 'text/plain';
      case 'zip':
        return 'application/zip';
      default:
        return 'application/octet-stream';
    }
  }

  @override
  Widget build(BuildContext context) {
    final tasksAsync = ref.watch(assignedTasksProvider);

    return tasksAsync.when(
      data: (tasks) {
        final grouped = _TaskSections.from(tasks);
        return RefreshIndicator(
          onRefresh: () async => _refresh(_expandedTaskId),
          child: ListView(
            padding: const EdgeInsets.only(top: 8, bottom: 24),
            children: [
              Card(
                child: Container(
                  decoration: BoxDecoration(
                    gradient: LinearGradient(
                      colors: [
                        const Color(0xFF0A4A62).withValues(alpha: 0.96),
                        const Color(0xFF2AA7C1).withValues(alpha: 0.96),
                      ],
                    ),
                    borderRadius: BorderRadius.circular(20),
                  ),
                  padding: const EdgeInsets.all(18),
                  child: const Row(
                    children: [
                      CircleAvatar(
                        radius: 24,
                        backgroundColor: Colors.white24,
                        child: Icon(Icons.assignment_turned_in_rounded, color: Colors.white),
                      ),
                      SizedBox(width: 12),
                      Expanded(
                        child: Text(
                          'Own your deliverables, move work forward, and submit completed tasks with confidence.',
                          style: TextStyle(
                            color: Colors.white,
                            fontWeight: FontWeight.w600,
                          ),
                        ),
                      ),
                    ],
                  ),
                ),
              ),
              Card(
                child: Padding(
                  padding: const EdgeInsets.all(14),
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Text(
                        'Task Snapshot',
                        style: Theme.of(context).textTheme.titleMedium?.copyWith(
                              fontWeight: FontWeight.w800,
                            ),
                      ),
                      const SizedBox(height: 10),
                      Wrap(
                        spacing: 8,
                        runSpacing: 8,
                        children: [
                          _snapshotChip('Open', grouped.open.length, const Color(0xFFE0F2FE), const Color(0xFF0C4A6E)),
                          _snapshotChip('Due Soon', grouped.dueSoon.length, const Color(0xFFFEF3C7), const Color(0xFF92400E)),
                          _snapshotChip('Overdue', grouped.overdue.length, const Color(0xFFFEE2E2), const Color(0xFF991B1B)),
                          _snapshotChip('Submitted', grouped.submitted.length, const Color(0xFFEDE9FE), const Color(0xFF5B21B6)),
                          _snapshotChip('Completed', grouped.completed.length, const Color(0xFFDCFCE7), const Color(0xFF166534)),
                        ],
                      ),
                    ],
                  ),
                ),
              ),
              if (tasks.isEmpty)
                const Card(
                  child: ListTile(
                    leading: CircleAvatar(
                      backgroundColor: Color(0xFFEAF3F8),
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
          padding: const EdgeInsets.all(24),
          child: Column(
            mainAxisSize: MainAxisSize.min,
            children: [
              const Icon(Icons.error_outline_rounded, size: 32),
              const SizedBox(height: 12),
              Text('Unable to load tasks: $error'),
              const SizedBox(height: 12),
              FilledButton(
                onPressed: () => ref.invalidate(assignedTasksProvider),
                child: const Text('Retry'),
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
      padding: const EdgeInsets.only(bottom: 4),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Padding(
            padding: const EdgeInsets.fromLTRB(16, 10, 16, 6),
            child: Text(
              title,
              style: Theme.of(context).textTheme.titleLarge?.copyWith(
                    fontWeight: FontWeight.w800,
                  ),
            ),
          ),
          ...tasks.map(_buildTaskCard),
        ],
      ),
    );
  }

  Widget _buildTaskCard(AssignedTask task) {
    final expanded = _expandedTaskId == task.id;
    final detailAsync = expanded ? ref.watch(taskDetailProvider(task.id)) : null;
    return Card(
      child: InkWell(
        borderRadius: BorderRadius.circular(12),
        onTap: () {
          setState(() {
            _expandedTaskId = expanded ? null : task.id;
          });
        },
        child: Padding(
          padding: const EdgeInsets.all(14),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Row(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Container(
                    width: 46,
                    height: 46,
                    decoration: BoxDecoration(
                      color: _priorityColor(task.priority).withValues(alpha: 0.14),
                      borderRadius: BorderRadius.circular(14),
                    ),
                    child: Icon(
                      Icons.assignment_outlined,
                      color: _priorityColor(task.priority),
                    ),
                  ),
                  const SizedBox(width: 12),
                  Expanded(
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Text(
                          task.title,
                          style: Theme.of(context).textTheme.titleMedium?.copyWith(
                                fontWeight: FontWeight.w800,
                              ),
                        ),
                        const SizedBox(height: 4),
                        Wrap(
                          spacing: 8,
                          runSpacing: 8,
                          children: [
                            _statusPill(task.status),
                            _smallMetaPill(task.priority, _priorityColor(task.priority)),
                            _smallMetaPill(task.departmentName, const Color(0xFF0A566F)),
                          ],
                        ),
                        const SizedBox(height: 8),
                        Text(
                          task.description.isEmpty
                              ? 'No task description was provided.'
                              : task.description,
                          maxLines: expanded ? null : 2,
                          overflow: expanded ? TextOverflow.visible : TextOverflow.ellipsis,
                          style: const TextStyle(color: Color(0xFF445865)),
                        ),
                      ],
                    ),
                  ),
                  const SizedBox(width: 10),
                  Column(
                    crossAxisAlignment: CrossAxisAlignment.end,
                    children: [
                      Text(
                        _relativeDue(task.dueAt),
                        style: TextStyle(
                          fontWeight: FontWeight.w700,
                          color: _deadlineColor(task.dueAt, task.status),
                        ),
                      ),
                      Icon(
                        expanded
                            ? Icons.keyboard_arrow_up_rounded
                            : Icons.keyboard_arrow_down_rounded,
                        color: const Color(0xFF52626E),
                      ),
                    ],
                  ),
                ],
              ),
              const SizedBox(height: 12),
              Row(
                children: [
                  Expanded(
                    child: Text(
                      'Reviewer: ${task.reviewerName ?? task.creatorName}',
                      style: const TextStyle(
                        color: Color(0xFF617586),
                        fontWeight: FontWeight.w600,
                      ),
                    ),
                  ),
                  Text(
                    '${task.checklistCompleted}/${task.checklistTotal} checklist',
                    style: const TextStyle(
                      color: Color(0xFF617586),
                      fontWeight: FontWeight.w600,
                    ),
                  ),
                ],
              ),
              const SizedBox(height: 8),
              ClipRRect(
                borderRadius: BorderRadius.circular(999),
                child: LinearProgressIndicator(
                  value: (task.progressPercent.clamp(0, 100)) / 100,
                  minHeight: 8,
                  backgroundColor: const Color(0xFFE5EFF4),
                  valueColor: AlwaysStoppedAnimation<Color>(
                    _statusAccent(task.status),
                  ),
                ),
              ),
              if (expanded) ...[
                const SizedBox(height: 14),
                detailAsync!.when(
                  data: (detail) {
                    if (detail == null) {
                      return const Text('Unable to load task detail.');
                    }
                    return _TaskDetailPanel(
                      task: detail,
                      loadingAction: _submittingAction,
                      onStartTask: detail.status == 'To Do'
                          ? () => _startTask(detail.id)
                          : null,
                      onSubmitTask: ['To Do', 'In Progress'].contains(detail.status)
                          ? () => _submitTask(detail)
                          : null,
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

  Widget _snapshotChip(String label, int count, Color background, Color textColor) {
    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 8),
      decoration: BoxDecoration(
        color: background,
        borderRadius: BorderRadius.circular(999),
      ),
      child: Text(
        '$label $count',
        style: TextStyle(
          color: textColor,
          fontWeight: FontWeight.w700,
        ),
      ),
    );
  }

  Widget _statusPill(String status) {
    final accent = _statusAccent(status);
    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 6),
      decoration: BoxDecoration(
        color: accent.withValues(alpha: 0.14),
        borderRadius: BorderRadius.circular(999),
      ),
      child: Text(
        status,
        style: TextStyle(
          color: accent,
          fontWeight: FontWeight.w700,
          fontSize: 12,
        ),
      ),
    );
  }

  Widget _smallMetaPill(String label, Color accent) {
    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 6),
      decoration: BoxDecoration(
        color: accent.withValues(alpha: 0.08),
        borderRadius: BorderRadius.circular(999),
      ),
      child: Text(
        label,
        style: TextStyle(
          color: accent,
          fontWeight: FontWeight.w600,
          fontSize: 12,
        ),
      ),
    );
  }

  Color _priorityColor(String priority) {
    switch (priority.trim().toLowerCase()) {
      case 'critical':
        return const Color(0xFFB91C1C);
      case 'high':
        return const Color(0xFFEA580C);
      case 'low':
        return const Color(0xFF15803D);
      default:
        return const Color(0xFF0A566F);
    }
  }

  Color _statusAccent(String status) {
    switch (status) {
      case 'In Progress':
        return const Color(0xFF0369A1);
      case 'Submitted':
        return const Color(0xFFB45309);
      case 'Completed':
        return const Color(0xFF15803D);
      case 'Cancelled':
        return const Color(0xFFB91C1C);
      default:
        return const Color(0xFF475569);
    }
  }

  Color _deadlineColor(DateTime? dueAt, String status) {
    if (dueAt == null) return const Color(0xFF617586);
    if (_isOverdue(dueAt, status)) return const Color(0xFFB91C1C);
    if (dueAt.isBefore(DateTime.now().add(const Duration(days: 2)))) {
      return const Color(0xFFB45309);
    }
    return const Color(0xFF15803D);
  }

  bool _isOverdue(DateTime? dueAt, String status) {
    if (dueAt == null) return false;
    return dueAt.isBefore(DateTime.now()) &&
        status != 'Completed' &&
        status != 'Cancelled';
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
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Wrap(
          spacing: 8,
          runSpacing: 8,
          children: [
            _detailChip(Icons.person_outline_rounded, 'Created by ${task.creatorName}'),
            _detailChip(Icons.rate_review_outlined, 'Reviewer ${task.reviewerName ?? task.creatorName}'),
            if (task.dueAt != null)
              _detailChip(Icons.schedule_rounded, _formatDateTime(task.dueAt!)),
          ],
        ),
        const SizedBox(height: 12),
        if (task.taskAttachment.hasFile)
          _attachmentCard(
            context,
            title: 'Task Attachment',
            subtitle: task.taskAttachment.name ?? '',
            accent: const Color(0xFF0A566F),
            icon: Icons.attach_file_rounded,
            actionLabel: 'Open File',
            onAction: () => onShareAttachment(
              task.taskAttachment,
              shareText: 'PulseHR task attachment: ${task.title}',
            ),
          ),
        if (task.requiresSubmissionAttachment) ...[
          if (task.taskAttachment.hasFile) const SizedBox(height: 10),
          Container(
            width: double.infinity,
            padding: const EdgeInsets.all(12),
            decoration: BoxDecoration(
              color: const Color(0xFFFEF3C7),
              borderRadius: BorderRadius.circular(16),
              border: Border.all(color: const Color(0xFFFCD34D)),
            ),
            child: const Row(
              children: [
                Icon(Icons.rule_folder_outlined, color: Color(0xFF92400E)),
                SizedBox(width: 10),
                Expanded(
                  child: Text(
                    'A supporting file is required when submitting this task.',
                    style: TextStyle(
                      color: Color(0xFF92400E),
                      fontWeight: FontWeight.w700,
                    ),
                  ),
                ),
              ],
            ),
          ),
        ],
        const SizedBox(height: 12),
        Text(
          'Checklist',
          style: Theme.of(context).textTheme.titleSmall?.copyWith(
                fontWeight: FontWeight.w800,
              ),
        ),
        const SizedBox(height: 8),
        if (task.checklist.isEmpty)
          const Text(
            'No checklist items were added to this task.',
            style: TextStyle(color: Color(0xFF617586)),
          )
        else
          ...task.checklist.map(
            (item) => Container(
              margin: const EdgeInsets.only(bottom: 8),
              decoration: BoxDecoration(
                color: const Color(0xFFF8FBFE),
                borderRadius: BorderRadius.circular(16),
                border: Border.all(color: const Color(0xFFD8EAF2)),
              ),
              child: CheckboxListTile(
                value: item.isCompleted,
                onChanged: onToggleChecklist == null
                    ? null
                    : (_) => onToggleChecklist!(item),
                title: Text(
                  item.title,
                  style: const TextStyle(fontWeight: FontWeight.w600),
                ),
                subtitle: Text(
                  item.isCompleted ? 'Completed' : 'Pending',
                ),
                controlAffinity: ListTileControlAffinity.leading,
              ),
            ),
          ),
        if (task.submissionNote != null && task.submissionNote!.trim().isNotEmpty) ...[
          const SizedBox(height: 10),
          Container(
            width: double.infinity,
            padding: const EdgeInsets.all(12),
            decoration: BoxDecoration(
              color: const Color(0xFFFFFBEB),
              borderRadius: BorderRadius.circular(16),
              border: Border.all(color: const Color(0xFFFDE68A)),
            ),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                const Text(
                  'Submission Note',
                  style: TextStyle(
                    color: Color(0xFF92400E),
                    fontWeight: FontWeight.w700,
                  ),
                ),
                const SizedBox(height: 4),
                Text(task.submissionNote!),
              ],
            ),
          ),
        ],
        if (task.submissionAttachment.hasFile) ...[
          const SizedBox(height: 10),
          _attachmentCard(
            context,
            title: 'Submitted File',
            subtitle: task.submissionAttachment.name ?? '',
            accent: const Color(0xFF166534),
            icon: Icons.file_present_rounded,
            actionLabel: 'View File',
            onAction: () => onShareAttachment(
              task.submissionAttachment,
              shareText: 'PulseHR submitted file: ${task.title}',
            ),
          ),
        ],
        if (task.qualityRating != null || (task.qualityFeedback?.trim().isNotEmpty ?? false)) ...[
          const SizedBox(height: 10),
          Container(
            width: double.infinity,
            padding: const EdgeInsets.all(12),
            decoration: BoxDecoration(
              color: const Color(0xFFF0FDF4),
              borderRadius: BorderRadius.circular(16),
              border: Border.all(color: const Color(0xFFBBF7D0)),
            ),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(
                  task.qualityRating != null
                      ? 'Quality Rating ${task.qualityRating!.toStringAsFixed(task.qualityRating! % 1 == 0 ? 0 : 1)}/5'
                      : 'Reviewer Feedback',
                  style: const TextStyle(
                    color: Color(0xFF166534),
                    fontWeight: FontWeight.w800,
                  ),
                ),
                if (task.qualityFeedback?.trim().isNotEmpty ?? false) ...[
                  const SizedBox(height: 4),
                  Text(task.qualityFeedback!),
                ],
              ],
            ),
          ),
        ],
        const SizedBox(height: 14),
        Row(
          children: [
            if (onStartTask != null)
              Expanded(
                child: OutlinedButton.icon(
                  onPressed: loadingAction ? null : onStartTask,
                  icon: const Icon(Icons.play_arrow_rounded),
                  label: const Text('Start Task'),
                ),
              ),
            if (onStartTask != null && onSubmitTask != null) const SizedBox(width: 10),
            if (onSubmitTask != null)
              Expanded(
                child: FilledButton.icon(
                  onPressed: loadingAction ? null : onSubmitTask,
                  icon: loadingAction
                      ? const SizedBox(
                          width: 14,
                          height: 14,
                          child: CircularProgressIndicator(strokeWidth: 2),
                        )
                      : const Icon(Icons.send_rounded),
                  label: const Text('Submit for Review'),
                ),
              ),
          ],
        ),
      ],
    );
  }

  Widget _detailChip(IconData icon, String text) {
    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 8),
      decoration: BoxDecoration(
        color: const Color(0xFFF4FAFD),
        borderRadius: BorderRadius.circular(999),
        border: Border.all(color: const Color(0xFFD8EAF2)),
      ),
      child: Row(
        mainAxisSize: MainAxisSize.min,
        children: [
          Icon(icon, size: 16, color: const Color(0xFF0A566F)),
          const SizedBox(width: 6),
          Text(
            text,
            style: const TextStyle(
              color: Color(0xFF0A566F),
              fontWeight: FontWeight.w700,
              fontSize: 12,
            ),
          ),
        ],
      ),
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
    return Container(
      width: double.infinity,
      padding: const EdgeInsets.all(12),
      decoration: BoxDecoration(
        color: accent.withValues(alpha: 0.08),
        borderRadius: BorderRadius.circular(16),
        border: Border.all(color: accent.withValues(alpha: 0.22)),
      ),
      child: Row(
        children: [
          CircleAvatar(
            radius: 20,
            backgroundColor: accent.withValues(alpha: 0.16),
            child: Icon(icon, color: accent),
          ),
          const SizedBox(width: 10),
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(
                  title,
                  style: TextStyle(
                    color: accent,
                    fontWeight: FontWeight.w800,
                  ),
                ),
                const SizedBox(height: 2),
                Text(
                  subtitle,
                  style: Theme.of(context).textTheme.bodyMedium?.copyWith(
                        color: const Color(0xFF0F172A),
                        fontWeight: FontWeight.w600,
                      ),
                ),
              ],
            ),
          ),
          TextButton.icon(
            onPressed: onAction,
            icon: const Icon(Icons.open_in_new_rounded),
            label: Text(actionLabel),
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

