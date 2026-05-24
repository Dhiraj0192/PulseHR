# RealHR Mobile API Contract Plan

This file maps the current Flutter shell to backend API routes from PRD v1.0.

## Auth
- `POST /api/auth/login`
- `POST /api/auth/refresh`
- `POST /api/auth/logout`
- `POST /api/auth/forgot-password`
- `POST /api/auth/reset-password`

## Attendance + Leave
- `POST /api/attendance/checkin`
- `POST /api/attendance/checkout`
- `GET /api/attendance/my`
- `GET /api/attendance/team`
- `POST /api/attendance/regularize`
- `GET /api/leaves/types`
- `POST /api/leaves/request`
- `PUT /api/leaves/:id/approve`
- `GET /api/leaves/balance/:employeeId`
- `GET /api/leaves/calendar`

## Payroll
- `GET /api/payroll/salary-structure`
- `POST /api/payroll/run`
- `GET /api/payroll/payslip/:employeeId/:month`
- `GET /api/payroll/payslip/:id/pdf`
- `GET /api/payroll/history`
- `GET /api/payroll/forecast`
- `POST /api/payroll/overtime`
- `GET /api/payroll/variable-pay`

## Performance
- `POST /api/performance/cycles`
- `GET /api/performance/cycles`
- `POST /api/performance/kpis`
- `PUT /api/performance/kpis/:id/progress`
- `POST /api/performance/feedback`
- `GET /api/performance/feedback/:employeeId`
- `GET /api/performance/reviews/:employeeId`
- `PUT /api/performance/reviews/:id/approve`

## Self-Service
- `GET /api/employees/me`
- `PUT /api/employees/me`
- `POST /api/employees/me/documents`
- `GET /api/employees/me/payslips`
- `GET /api/employees/directory`
- `GET /api/announcements`
- `POST /api/helpdesk/tickets`

## Current Status
- All module screens are provider-driven and API-ready (Dashboard, Attendance, Leave, Payroll, Performance, Self-Service).
- Auth and module data are configured to use `Dio` repositories only.

- Dio client, auth refresh flow, and token storage abstraction are implemented.
- Token persistence is currently in-memory on this machine due a Windows native-asset toolchain issue with secure storage; storage abstraction is ready to switch to secure storage once environment path constraints are resolved.

