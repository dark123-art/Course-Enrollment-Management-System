const prisma = require('../config/db');
const { AppError } = require('../utils/errors');
const { parseCourseStartDate, isEnrollmentOpen } = require('../utils/date');

function formatCourse(course, currentUser) {
  const activeEnrollments = Array.isArray(course.enrollments)
    ? course.enrollments.filter((e) => e.status === 'ENROLLED').length
    : course._count?.enrollments ?? 0;

  const studentEnrollment =
    currentUser?.role === 'STUDENT' && Array.isArray(course.enrollments)
      ? course.enrollments.find((e) => e.studentId === currentUser.id) || null
      : null;

  return {
    id: course.id,
    code: course.code,
    title: course.title,
    description: course.description,
    startDate: course.startDate,
    capacity: course.capacity,
    enrollmentOpen: isEnrollmentOpen(course.startDate),
    enrolledCount: activeEnrollments,
    instructor: course.instructor
      ? {
          id: course.instructor.id,
          name: course.instructor.name,
          email: course.instructor.email,
        }
      : undefined,
    ...(currentUser?.role === 'STUDENT'
      ? {
          myEnrollment: studentEnrollment
            ? {
                id: studentEnrollment.id,
                status: studentEnrollment.status,
                enrolledAt: studentEnrollment.enrolledAt,
              }
            : null,
        }
      : {}),
    createdAt: course.createdAt,
    updatedAt: course.updatedAt,
  };
}

async function listCourses(currentUser, query = {}) {
  const { search, openOnly, mine } = query;
  const where = {};

  if (mine === 'true' && currentUser.role === 'INSTRUCTOR') {
    where.instructorId = currentUser.id;
  }

  if (openOnly === 'true') {
    where.startDate = { gte: new Date() };
  }

  const courses = await prisma.course.findMany({
    where,
    include: {
      instructor: { select: { id: true, name: true, email: true } },
      enrollments: {
        select: { id: true, studentId: true, status: true, enrolledAt: true },
      },
    },
    orderBy: { startDate: 'asc' },
  });

  const filtered =
    typeof search === 'string' && search.trim()
      ? courses.filter((c) => {
          const term = search.trim().toLowerCase();
          return (
            c.title.toLowerCase().includes(term) ||
            c.description.toLowerCase().includes(term) ||
            (c.code && c.code.toLowerCase().includes(term))
          );
        })
      : courses;

  return filtered.map((course) => formatCourse(course, currentUser));
}

async function getCourseById(courseId, currentUser) {
  const id = Number(courseId);
  if (!Number.isInteger(id) || id <= 0) {
    throw new AppError('Invalid course ID.', 400, 'INVALID_ID');
  }

  const course = await prisma.course.findUnique({
    where: { id },
    include: {
      instructor: { select: { id: true, name: true, email: true } },
      enrollments: {
        select: { id: true, studentId: true, status: true, enrolledAt: true },
      },
    },
  });

  if (!course) {
    throw new AppError('Course not found.', 404, 'COURSE_NOT_FOUND');
  }

  return formatCourse(course, currentUser);
}

async function createCourse(instructorId, payload) {
  const startDate = parseCourseStartDate(payload.startDate);

  const course = await prisma.course.create({
    data: {
      code: payload.code || null,
      title: payload.title,
      description: payload.description,
      startDate,
      capacity: payload.capacity ?? null,
      instructorId,
    },
    include: {
      instructor: { select: { id: true, name: true, email: true } },
      enrollments: { select: { id: true, studentId: true, status: true, enrolledAt: true } },
    },
  });

  return formatCourse(course, { role: 'INSTRUCTOR', id: instructorId });
}

async function updateCourse(courseId, instructorId, payload) {
  const id = Number(courseId);
  if (!Number.isInteger(id) || id <= 0) {
    throw new AppError('Invalid course ID.', 400, 'INVALID_ID');
  }

  const existing = await prisma.course.findUnique({ where: { id } });
  if (!existing) {
    throw new AppError('Course not found.', 404, 'COURSE_NOT_FOUND');
  }

  if (existing.instructorId !== instructorId) {
    throw new AppError('You can only modify courses that you created.', 403, 'FORBIDDEN');
  }

  const data = {};
  if (payload.code !== undefined) data.code = payload.code;
  if (payload.title !== undefined) data.title = payload.title;
  if (payload.description !== undefined) data.description = payload.description;
  if (payload.capacity !== undefined) data.capacity = payload.capacity;
  if (payload.startDate !== undefined) data.startDate = parseCourseStartDate(payload.startDate);

  const updated = await prisma.course.update({
    where: { id },
    data,
    include: {
      instructor: { select: { id: true, name: true, email: true } },
      enrollments: { select: { id: true, studentId: true, status: true, enrolledAt: true } },
    },
  });

  return formatCourse(updated, { role: 'INSTRUCTOR', id: instructorId });
}

async function deleteCourse(courseId, instructorId) {
  const id = Number(courseId);
  if (!Number.isInteger(id) || id <= 0) {
    throw new AppError('Invalid course ID.', 400, 'INVALID_ID');
  }

  const existing = await prisma.course.findUnique({ where: { id } });
  if (!existing) {
    throw new AppError('Course not found.', 404, 'COURSE_NOT_FOUND');
  }

  if (existing.instructorId !== instructorId) {
    throw new AppError('You can only delete courses that you created.', 403, 'FORBIDDEN');
  }

  await prisma.course.delete({ where: { id } });
  return { deletedCourseId: id };
}

module.exports = {
  listCourses,
  getCourseById,
  createCourse,
  updateCourse,
  deleteCourse,
};
