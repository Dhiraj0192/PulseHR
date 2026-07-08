const express = require('express');
const { authRequired, requireRoles } = require('../../middleware/auth');

// Import all sub-route modules
const statsRoutes = require('./stats.routes');
const companiesRoutes = require('./companies.routes');
const departmentsRoutes = require('./departments.routes');
const staffRoutes = require('./staff.routes');
const attendanceAdminRoutes = require('./attendance-admin.routes');
const leavesAdminRoutes = require('./leaves-admin.routes');
const tasksAdminRoutes = require('./tasks-admin.routes');
const payrollAdminRoutes = require('./payroll-admin.routes');
const performanceAdminRoutes = require('./performance-admin.routes');
const announcementsAdminRoutes = require('./announcements-admin.routes');
const hrIntelligenceRoutes = require('./hr-intelligence.routes');
const aiAnalyserRoutes = require('./ai-analyser.routes');
const activitiesRoutes = require('./activities.routes');
const sopsRoutes = require('./sops.routes');

const router = express.Router();

// All admin routes require authentication and admin-level roles
router.use(authRequired);
router.use(requireRoles('super_admin', 'hr_manager', 'manager'));

// Mount sub-routes
router.use('/', statsRoutes);
router.use('/', companiesRoutes);
router.use('/', departmentsRoutes);
router.use('/', staffRoutes);
router.use('/', attendanceAdminRoutes);
router.use('/', leavesAdminRoutes);
router.use('/', tasksAdminRoutes);
router.use('/', payrollAdminRoutes);
router.use('/', performanceAdminRoutes);
router.use('/', announcementsAdminRoutes);
router.use('/', hrIntelligenceRoutes);
router.use('/', aiAnalyserRoutes);
router.use('/', activitiesRoutes);
router.use('/', sopsRoutes);

module.exports = router;
