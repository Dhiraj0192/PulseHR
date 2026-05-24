enum UserRole {
  superAdmin('Super Admin'),
  hrManager('HR Manager'),
  manager('Manager'),
  departmentManager('Department Manager'),
  employee('Employee');

  const UserRole(this.label);
  final String label;
}

class AuthSession {
  final String userId;
  final String fullName;
  final String email;
  final UserRole role;
  final String companyId;
  final DateTime expiresAt;

  const AuthSession({
    required this.userId,
    required this.fullName,
    required this.email,
    required this.role,
    required this.companyId,
    required this.expiresAt,
  });

  bool get isExpired => DateTime.now().isAfter(expiresAt);
}
