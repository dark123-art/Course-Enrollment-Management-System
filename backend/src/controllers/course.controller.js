const courseService = require('../services/course.service');
const enrollmentService = require('../services/enrollment.service');

async function listCourses(req, res, next) {
  try {
    const courses = await courseService.listCourses(req.user, req.query);
    res.status(200).json({
      success: true,
      data: { courses },
    });
  } catch (err) {
    next(err);
  }
}

async function getCourseById(req, res, next) {
  try {
    const course = await courseService.getCourseById(req.params.id, req.user);
    res.status(200).json({
      success: true,
      data: { course },
    });
  } catch (err) {
    next(err);
  }
}

async function createCourse(req, res, next) {
  try {
    const course = await courseService.createCourse(req.user.id, req.body);
    res.status(201).json({
      success: true,
      message: 'Course created successfully.',
      data: { course },
    });
  } catch (err) {
    next(err);
  }
}

async function updateCourse(req, res, next) {
  try {
    const course = await courseService.updateCourse(req.params.id, req.user.id, req.body);
    res.status(200).json({
      success: true,
      message: 'Course updated successfully.',
      data: { course },
    });
  } catch (err) {
    next(err);
  }
}

async function deleteCourse(req, res, next) {
  try {
    const result = await courseService.deleteCourse(req.params.id, req.user.id);
    res.status(200).json({
      success: true,
      message: 'Course deleted successfully.',
      data: result,
    });
  } catch (err) {
    next(err);
  }
}

async function getCourseEnrollments(req, res, next) {
  try {
    const result = await enrollmentService.getCourseEnrollments(req.params.id, req.user.id);
    res.status(200).json({
      success: true,
      data: result,
    });
  } catch (err) {
    next(err);
  }
}

async function enrollInCourse(req, res, next) {
  try {
    const enrollment = await enrollmentService.enrollStudent(req.user.id, req.params.id);
    res.status(201).json({
      success: true,
      message: 'Enrolled in course successfully.',
      data: { enrollment },
    });
  } catch (err) {
    next(err);
  }
}

module.exports = {
  listCourses,
  getCourseById,
  createCourse,
  updateCourse,
  deleteCourse,
  getCourseEnrollments,
  enrollInCourse,
};
