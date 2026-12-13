const prisma = require('../config/db');
const { AppError } = require('../utils/errors');
const { isEnrollmentOpen } = require('../utils/date');

async function enrollStudent(studentId, courseId) {
  const id = Number(courseId);
  if (!Number.isInteger(id) || id <= 0) {
    throw new AppError('Invalid courseId.', 400, 'INVALID_ID');
  }

  return prisma.$transaction(async (tx) => {
    const course = await tx.course.findUnique({
      where: { id },
      include: {
        instructor: { select: { id: true, name: true, email: true } },
      },
    });

    if (!course) {
      throw new AppError('Course not found.', 404, 'COURSE_NOT_FOUND');
    }

    // CRITICAL BUSINESS RULE: Enrollment must NOT be allowed after the course start date.
    if (!isEnrollmentOpen(course.startDate)) {
      throw new AppError(
        `Enrollment rejected: the course start date (${course.startDate.toISOString()}) has already passed.`,
        400,
        'ENROLLMENT_DEADLINE_PASSED'
      );
    }

    const existing = await tx.enrollment.findUnique({
      where: {
        studentId_courseId: {
          studentId,
          courseId: id,
        },
      },
    });

    if (existing && existing.status === 'ENROLLED') {
      throw new AppError('You are already enrolled in this course.', 409, 'ALREADY_ENROLLED');
    }

    if (existing && existing.status === 'COMPLETED') {
      throw new AppError('You have already completed this course.', 409, 'ALREADY_COMPLETED');
    }

    if (course.capacity !== null) {
      const activeCount = await tx.enrollment.count({
        where: { courseId: id, status: 'ENROLLED' },
      });
      if (activeCount >= course.capacity) {
        throw new AppError('Course enrollment capacity has been reached.', 409, 'COURSE_FULL');
      }
    }

    const enrollmentInclude = {
      student: { select: { id: true, name: true, email: true, role: true } },
      course: {
        include: {
          instructor: { select: { id: true, name: true, email: true } },
        },
      },
    };

    if (existing) {
      return tx.enrollment.update({
        where: { id: existing.id },
        data: { status: 'ENROLLED', enrolledAt: new Date() },
        include: enrollmentInclude,
      });
    }

    return tx.enrollment.create({
      data: {
        studentId,
        courseId: id,
        status: 'ENROLLED',
      },
      include: enrollmentInclude,
    });
  });
}

async function getStudentEnrollments(studentId) {
  return prisma.enrollment.findMany({
    where: { studentId },
    include: {
      course: {
        include: {
          instructor: { select: { id: true, name: true, email: true } },
        },
      },
    },
    orderBy: { enrolledAt: 'desc' },
  });
}

async function getInstructorEnrollments(instructorId, filters = {}) {
  const where = {
    course: { instructorId },
  };

  if (filters.courseId !== undefined) {
    const courseId = Number(filters.courseId);
    if (!Number.isInteger(courseId) || courseId <= 0) {
      throw new AppError('Invalid courseId filter.', 400, 'INVALID_ID');
    }
    where.courseId = courseId;
  }

  if (filters.status) {
    where.status = String(filters.status).toUpperCase();
  }

  return prisma.enrollment.findMany({
    where,
    include: {
      student: { select: { id: true, name: true, email: true } },
      course: { select: { id: true, code: true, title: true, startDate: true } },
    },
    orderBy: { enrolledAt: 'desc' },
  });
}

async function getCourseEnrollments(courseId, instructorId) {
  const id = Number(courseId);
  if (!Number.isInteger(id) || id <= 0) {
    throw new AppError('Invalid course ID.', 400, 'INVALID_ID');
  }

  const course = await prisma.course.findUnique({ where: { id } });
  if (!course) {
    throw new AppError('Course not found.', 404, 'COURSE_NOT_FOUND');
  }

  if (course.instructorId !== instructorId) {
    throw new AppError(
      'Access denied. You can only view enrolled students for your own courses.',
      403,
      'FORBIDDEN'
    );
  }

  const enrollments = await prisma.enrollment.findMany({
    where: { courseId: id },
    include: {
      student: { select: { id: true, name: true, email: true } },
    },
    orderBy: { enrolledAt: 'desc' },
  });

  return {
    course: {
      id: course.id,
      code: course.code,
      title: course.title,
      startDate: course.startDate,
      capacity: course.capacity,
      enrollmentOpen: isEnrollmentOpen(course.startDate),
    },
    enrollments,
  };
}

async function updateEnrollmentStatus(enrollmentId, currentUser, status) {
  const id = Number(enrollmentId);
  if (!Number.isInteger(id) || id <= 0) {
    throw new AppError('Invalid enrollment ID.', 400, 'INVALID_ID');
  }

  const enrollment = await prisma.enrollment.findUnique({
    where: { id },
    include: { course: true },
  });

  if (!enrollment) {
    throw new AppError('Enrollment record not found.', 404, 'ENROLLMENT_NOT_FOUND');
  }

  if (currentUser.role === 'STUDENT') {
    if (enrollment.studentId !== currentUser.id) {
      throw new AppError('You can only update your own enrollments.', 403, 'FORBIDDEN');
    }
    if (status !== 'DROPPED') {
      throw new AppError('Students can only change enrollment status to DROPPED.', 403, 'FORBIDDEN');
    }
  } else if (currentUser.role === 'INSTRUCTOR') {
    if (enrollment.course.instructorId !== currentUser.id) {
      throw new AppError('You can only manage enrollments for your own courses.', 403, 'FORBIDDEN');
    }
    if (status === 'ENROLLED' && !isEnrollmentOpen(enrollment.course.startDate)) {
      throw new AppError(
        'Cannot re-enroll a student after the course start date has passed.',
        400,
        'ENROLLMENT_DEADLINE_PASSED'
      );
    }
  }

  return prisma.enrollment.update({
    where: { id },
    data: { status },
    include: {
      student: { select: { id: true, name: true, email: true } },
      course: {
        include: {
          instructor: { select: { id: true, name: true, email: true } },
        },
      },
    },
  });
}

module.exports = {
  enrollStudent,
  getStudentEnrollments,
  getInstructorEnrollments,
  getCourseEnrollments,
  updateEnrollmentStatus,
};
