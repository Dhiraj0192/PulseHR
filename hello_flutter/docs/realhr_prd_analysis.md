# RealHR PRD Analysis (v1.0)

## Product Summary
RealHR is a multi-tenant HR mobile platform for Nepal/South Asia with core modules:
- Authentication and RBAC
- Attendance and leave
- Payroll with Nepal statutory deductions (PF, SSF, TDS)
- Performance management with 360 feedback
- Employee self-service

## Primary User Roles
- Super Admin: tenant setup, users, policy controls
- HR Manager: payroll, leave, appraisal governance
- Department Manager: team attendance, approvals, KPI monitoring
- Employee: attendance, leave, payslips, profile, requests

## Non-Functional Targets
- API p95 latency under 300ms
- App cold start under 3 seconds
- Uptime target 99.5%+
- TLS in transit and encrypted data at rest
- 5,000+ concurrent users

## Risks To Design For
- Geo-location spoofing
- Payroll data sensitivity
- Nepal tax or labor law rule changes
- Legacy device limitations for biometrics

## Build Strategy
Phase-aligned incremental delivery:
1. Mobile architecture and navigation shell
2. Auth + attendance + leave
3. Payroll engine and payslip flows
4. Performance cycles and KPI tracking
5. Self-service completion and polish

## Current Milestone Implemented
- RealHR app shell replacing Flutter counter template
- Login screen with async auth flow and session controller
- Riverpod-based module architecture across all PRD modules:
  Dashboard, Attendance, Leave, Payroll, Performance, and Self-Service
- Repository abstraction per module with Mock and Dio implementations
- Environment-driven API toggles (`REALHR_USE_MOCK_AUTH`, `REALHR_USE_MOCK_API`)
- Async loading, error, retry, and empty states for each module page
- Initial theming and layout foundation for enterprise-style UI

## Immediate Next Engineering Steps
- Align backend response payloads with the Dio parsers for each endpoint
- Add request DTOs and form workflows (check-in/out, leave request, approvals)
- Re-enable secure token persistence after environment path/toolchain fix
- Add role-aware navigation and route guards for RBAC scenarios
- Add broader widget tests and integration tests against backend staging
