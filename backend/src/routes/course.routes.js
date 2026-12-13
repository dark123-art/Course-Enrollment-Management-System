const express = require('express');
const courseController = require('../controllers/course.controller');
const { authenticate, authorizeRoles } = require('../middleware/auth');
const { validateBody } = require('../middleware/validate');
const { createCourseSchema, updateCourseSchema } = require('../validators/course.validator');

const router = express.Router();

// Protect all course routes with JWT authentication
router.use(authenticate);

// Shared (STUDENT & INSTRUCTOR)
router.get('/', courseController.listCourses);
router.get('/:id', courseController.getCourseById);

// INSTRUCTOR-only course management
router.post('/', authorizeRoles('INSTRUCTOR'), validateBody(createCourseSchema), courseController.createCourse);
router.put('/:id', authorizeRoles('INSTRUCTOR'), validateBody(updateCourseSchema), courseController.updateCourse);
router.patch('/:id', authorizeRoles('INSTRUCTOR'), validateBody(updateCourseSchema), courseController.updateCourse);
router.delete('/:id', authorizeRoles('INSTRUCTOR'), courseController.deleteCourse);
router.get('/:id/enrollments', authorizeRoles('INSTRUCTOR'), courseController.getCourseEnrollments);

// STUDENT-only convenience enrollment endpoint
router.post('/:id/enroll', authorizeRoles('STUDENT'), courseController.enrollInCourse);

module.exports = router;
