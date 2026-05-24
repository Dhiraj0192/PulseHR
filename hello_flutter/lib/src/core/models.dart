class DashboardMetric {
  final String label;
  final String value;
  final String change;

  const DashboardMetric({
    required this.label,
    required this.value,
    required this.change,
  });
}

class AppAnnouncement {
  final String title;
  final String message;
  final DateTime? createdAt;

  const AppAnnouncement({
    required this.title,
    required this.message,
    this.createdAt,
  });
}

class AttendanceRecord {
  final String? id;
  final String date;
  final String? isoDate;
  final String checkIn;
  final String checkOut;
  final String status;
  final int lateArrivalMinutes;
  final int overtimeMinutes;
  final String? shiftName;
  final String? shiftStartTime;
  final String? shiftEndTime;

  const AttendanceRecord({
    this.id,
    required this.date,
    this.isoDate,
    required this.checkIn,
    required this.checkOut,
    required this.status,
    this.lateArrivalMinutes = 0,
    this.overtimeMinutes = 0,
    this.shiftName,
    this.shiftStartTime,
    this.shiftEndTime,
  });
}

class AttendanceContext {
  final String companyName;
  final double? officeLatitude;
  final double? officeLongitude;
  final int officeRadiusMeters;
  final bool canCheckIn;
  final bool canCheckOut;
  final String? checkIn;
  final String? checkOut;
  final String? status;
  final String? shiftName;
  final String? shiftStartTime;
  final String? shiftEndTime;
  final int lateArrivalMinutes;
  final int overtimeMinutes;

  const AttendanceContext({
    required this.companyName,
    required this.officeLatitude,
    required this.officeLongitude,
    required this.officeRadiusMeters,
    required this.canCheckIn,
    required this.canCheckOut,
    required this.checkIn,
    required this.checkOut,
    required this.status,
    this.shiftName,
    this.shiftStartTime,
    this.shiftEndTime,
    this.lateArrivalMinutes = 0,
    this.overtimeMinutes = 0,
  });
}

class LeaveRequest {
  final String? id;
  final String type;
  final String period;
  final String reason;
  final String handoverDetails;
  final String status;
  final String? fromDate;
  final String? toDate;
  final int days;
  final String? submittedAt;

  const LeaveRequest({
    this.id,
    required this.type,
    required this.period,
    required this.reason,
    required this.handoverDetails,
    required this.status,
    this.fromDate,
    this.toDate,
    this.days = 1,
    this.submittedAt,
  });
}

class LeaveStats {
  final int pending;
  final int approved;
  final int rejected;
  final int total;

  const LeaveStats({
    required this.pending,
    required this.approved,
    required this.rejected,
    required this.total,
  });
}

class LeaveBalance {
  final String annual;
  final String sick;
  final String casual;

  const LeaveBalance({
    required this.annual,
    required this.sick,
    required this.casual,
  });
}

class Payslip {
  final String? id;
  final String? monthKey;
  final String month;
  final String gross;
  final String deductions;
  final String net;
  final String? paymentType;
  final String? paymentProofImage;

  const Payslip({
    this.id,
    this.monthKey,
    required this.month,
    required this.gross,
    required this.deductions,
    required this.net,
    this.paymentType,
    this.paymentProofImage,
  });
}

class KpiProgress {
  final String title;
  final int progress;

  const KpiProgress({required this.title, required this.progress});
}

class EmployeeProfile {
  final String name;
  final String employeeCode;
  final String department;
  final String designation;
  final String phone;
  final String email;
  final String? avatarImage;
  final List<String> requiredDocuments;
  final String shiftName;
  final String shiftStartTime;
  final String shiftEndTime;

  const EmployeeProfile({
    required this.name,
    required this.employeeCode,
    required this.department,
    required this.designation,
    required this.phone,
    required this.email,
    this.avatarImage,
    this.requiredDocuments = const [],
    this.shiftName = '-',
    this.shiftStartTime = '-',
    this.shiftEndTime = '-',
  });
}

class EmployeeDocument {
  final String id;
  final String documentType;
  final String? fileName;
  final String fileData;
  final String? uploadedAt;

  const EmployeeDocument({
    required this.id,
    required this.documentType,
    required this.fileData,
    this.fileName,
    this.uploadedAt,
  });
}

class DirectoryEmployee {
  final String id;
  final String name;
  final String? avatarImage;
  final String email;
  final String phone;
  final String location;
  final String department;
  final String? managerName;

  const DirectoryEmployee({
    required this.id,
    required this.name,
    this.avatarImage,
    required this.email,
    required this.phone,
    required this.location,
    required this.department,
    this.managerName,
  });
}

class TaskChecklistItem {
  final String id;
  final String title;
  final int sortOrder;
  final bool isCompleted;
  final DateTime? completedAt;

  const TaskChecklistItem({
    required this.id,
    required this.title,
    required this.sortOrder,
    required this.isCompleted,
    this.completedAt,
  });
}

class TaskAttachmentInfo {
  final String? name;
  final String? data;
  final String? mimeType;

  const TaskAttachmentInfo({
    this.name,
    this.data,
    this.mimeType,
  });

  bool get hasFile =>
      name != null &&
      name!.trim().isNotEmpty &&
      data != null &&
      data!.trim().isNotEmpty;
}

class AssignedTask {
  final String id;
  final String title;
  final String description;
  final String priority;
  final DateTime? dueAt;
  final String status;
  final int progressPercent;
  final String? submissionNote;
  final DateTime? submittedAt;
  final DateTime? completedAt;
  final double? qualityRating;
  final String? qualityFeedback;
  final DateTime? createdAt;
  final String departmentName;
  final String creatorName;
  final String? reviewerName;
  final int checklistTotal;
  final int checklistCompleted;
  final bool requiresSubmissionAttachment;
  final TaskAttachmentInfo taskAttachment;
  final TaskAttachmentInfo submissionAttachment;

  const AssignedTask({
    required this.id,
    required this.title,
    required this.description,
    required this.priority,
    required this.dueAt,
    required this.status,
    required this.progressPercent,
    this.submissionNote,
    this.submittedAt,
    this.completedAt,
    this.qualityRating,
    this.qualityFeedback,
    this.createdAt,
    required this.departmentName,
    required this.creatorName,
    this.reviewerName,
    required this.checklistTotal,
    required this.checklistCompleted,
    this.requiresSubmissionAttachment = false,
    this.taskAttachment = const TaskAttachmentInfo(),
    this.submissionAttachment = const TaskAttachmentInfo(),
  });
}

class TaskDetail extends AssignedTask {
  final List<TaskChecklistItem> checklist;

  const TaskDetail({
    required super.id,
    required super.title,
    required super.description,
    required super.priority,
    required super.dueAt,
    required super.status,
    required super.progressPercent,
    super.submissionNote,
    super.submittedAt,
    super.completedAt,
    super.qualityRating,
    super.qualityFeedback,
    super.createdAt,
    required super.departmentName,
    required super.creatorName,
    super.reviewerName,
    required super.checklistTotal,
    required super.checklistCompleted,
    super.requiresSubmissionAttachment,
    super.taskAttachment,
    super.submissionAttachment,
    this.checklist = const [],
  });
}
