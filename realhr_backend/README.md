# SmartOffice Backend

Node.js + Express + MySQL backend for the SmartOffice app and modern web admin panel.

## 1) Setup

1. Copy `.env.example` to `.env` and fill DB/JWT values.
2. Create MySQL schema/tables:
   - Run `scripts/init_db.sql` in your MySQL client.
3. Install deps:
   - `npm install`
4. Run migration for multi-company admin features:
   - `npm run migrate`
5. Seed demo data:
   - `npm run seed`
6. Start API:
   - `npm run dev`

## 2) URLs

- API base: `http://localhost:3000`
- Health: `http://localhost:3000/health`
- Admin panel: `http://localhost:3000/admin`

## 3) App Credentials

- HR user: `hr.manager@smartoffice.com` / `Password@123`
- Super admin: `admin@smartoffice.com` / `Admin@123`
- Department manager: `manager@smartoffice.com` / `Manager@123`

## 4) Web Admin Features

- Multi-company onboarding (company form with required inputs)
- SOP dashboard (create SOP, assign department and manager)
- Department management (create department, assign manager)
- Role-based user management by company (manager, department manager, HR, staff)
- Leave approval queue
- Announcement publishing
- Modern responsive UI

## 5) Core Endpoints

- Auth: `POST /api/auth/login`, `POST /api/auth/refresh`, `POST /api/auth/logout`
- Mobile modules: attendance, leave, payroll, performance, employees, announcements
- Admin modules:
  - `GET /api/admin/stats`
  - `GET /api/admin/companies`
  - `POST /api/admin/companies`
  - `GET /api/admin/companies/:companyId/departments`
  - `POST /api/admin/companies/:companyId/departments`
  - `PUT /api/admin/companies/:companyId/departments/:departmentId/manager`
  - `GET /api/admin/companies/:companyId/sops`
  - `POST /api/admin/companies/:companyId/sops`
  - `GET /api/admin/companies/:companyId/users`
  - `POST /api/admin/companies/:companyId/users`
  - `PUT /api/admin/companies/:companyId/users/:id/status`
  - `GET /api/admin/companies/:companyId/leaves`
  - `PUT /api/admin/companies/:companyId/leaves/:id/status`
  - `GET /api/admin/companies/:companyId/announcements`
  - `POST /api/admin/companies/:companyId/announcements`
