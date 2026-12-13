const enrollmentService = require('../services/enrollment.service');

async function enroll(req, res, next) {
  try {
    const enrollment = await enrollmentService.enrollStudent(req.user.id, req.body.courseId);
    res.status(201).json({
      success: true,
      message: 'Enrolled in course successfully.',
      data: { enrollment },
    });
  } catch (err) {
    next(err);
  }
}

async function getMyEnrollments(req, res, next) {
  try {
    const enrollments = await enrollmentService.getStudentEnrollments(req.user.id);
    res.status(200).json({
      success: true,
      data: { enrollments },
    });
  } catch (err) {
    next(err);
  }
}

async function listEnrollments(req, res, next) {
  try {
    if (req.user.role === 'STUDENT') {
      const enrollments = await enrollmentService.getStudentEnrollments(req.user.id);
      return res.status(200).json({ success: true, data: { enrollments } });
    }

    const enrollments = await enrollmentService.getInstructorEnrollments(req.user.id, req.query);
    return res.status(200).json({ success: true, data: { enrollments } });
  } catch (err) {
    return next(err);
  }
}

async function getCourseEnrollments(req, res, next) {
  try {
    const result = await enrollmentService.getCourseEnrollments(req.params.courseId, req.user.id);
    res.status(200).json({
      success: true,
      data: result,
    });
  } catch (err) {
    next(err);
  }
}

async function updateEnrollmentStatus(req, res, next) {
  try {
    const enrollment = await enrollmentService.updateEnrollmentStatus(
      req.params.id,
      req.user,
      req.body.status
    );
    res.status(200).json({
      success: true,
      message: 'Enrollment status updated successfully.',
      data: { enrollment },
    });
  } catch (err) {
    next(err);
  }
}

module.exports = {
  enroll,
  getMyEnrollments,
  listEnrollments,
  getCourseEnrollments,
  updateEnrollmentStatus,
};
