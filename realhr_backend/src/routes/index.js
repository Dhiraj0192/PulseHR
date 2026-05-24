const express = require('express');
const authRoutes = require('./auth.routes');
const attendanceRoutes = require('./attendance.routes');
const leaveRoutes = require('./leave.routes');
const payrollRoutes = require('./payroll.routes');
const performanceRoutes = require('./performance.routes');
const employeeRoutes = require('./employee.routes');
const announcementRoutes = require('./announcement.routes');
const adminRoutes = require('./admin.routes');

const router = express.Router();

router.use('/auth', authRoutes);
router.use('/attendance', attendanceRoutes);
router.use('/leaves', leaveRoutes);
router.use('/payroll', payrollRoutes);
router.use('/performance', performanceRoutes);
router.use('/employees', employeeRoutes);
router.use('/announcements', announcementRoutes);
router.use('/admin', adminRoutes);

module.exports = router;
