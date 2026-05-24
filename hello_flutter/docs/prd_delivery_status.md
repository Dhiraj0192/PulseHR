# RealHR PRD Delivery Status (Frontend)

## Scope Snapshot
Date: 2026-03-18
Status: Frontend architecture milestone complete; backend contract alignment pending.

## Implemented Against PRD
- Authentication foundation: login, logout, session restore abstraction, token refresh API path.
- Attendance module: provider-based async loading, check-in UI scaffold, history list, error/retry states.
- Leave module: provider-based async loading, leave balance + leave requests, error/retry states.
- Payroll module: provider-based async loading of payslip history, statutory deduction messaging.
- Performance module: provider-based async KPI loading, progress visualization.
- Self-Service module: provider-based async employee profile loading and action scaffolds.
- Dashboard module: provider-based snapshot loading with quick stats and announcements.
- Shared app architecture: Riverpod providers, feature repositories, Dio API client, environment toggles.

## Acceptance Criteria Mapping
- Attendance and Leave criteria: UI and data flows scaffolded; backend rule enforcement not yet verified.
- Payroll criteria: payslip/history flow scaffolded; statutory formula validation depends on backend engine.
- Performance criteria: KPI and feedback cycle presentation scaffolded; reviewer workflow pending backend forms.
- Self-Service criteria: profile and directory/helpdesk entry points scaffolded; full CRUD integration pending.

## Remaining To Reach Full PRD v1.0
- Connect backend responses to stable DTO contracts for every module endpoint.
- Build form submit flows: check-in/out, leave request/approval, overtime, feedback submission.
- Implement RBAC route constraints by role (Super Admin, HR Manager, Department Manager, Employee).
- Add secure token persistence (replace in-memory storage) once environment issue is resolved.
- Add integration tests against backend staging and PRD acceptance test scripts.

## Run Configuration
- Mock-first mode (default):
  - `--dart-define=REALHR_USE_MOCK_AUTH=true`
  - `--dart-define=REALHR_USE_MOCK_API=true`
- API mode:
  - `--dart-define=REALHR_USE_MOCK_AUTH=false`
  - `--dart-define=REALHR_USE_MOCK_API=false`
  - `--dart-define=REALHR_API_BASE_URL=http://<your-backend-host>:<port>`
