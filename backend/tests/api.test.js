const { describe, it, before, after } = require('node:test');
const assert = require('node:assert/strict');
const { execSync } = require('node:child_process');
const path = require('node:path');
const fs = require('node:fs');
const request = require('supertest');

// Configure isolated test environment before loading app/prisma
const testDbPath = path.resolve(__dirname, '../prisma/test.db');
if (fs.existsSync(testDbPath)) {
  fs.unlinkSync(testDbPath);
}

process.env.NODE_ENV = 'test';
process.env.DATABASE_URL = `file:${testDbPath}`;
process.env.JWT_SECRET = 'test-suite-jwt-secret-key';
process.env.JWT_EXPIRES_IN = '1h';

// Push Prisma schema to the fresh test SQLite database
execSync('npx prisma db push --skip-generate', {
  cwd: path.resolve(__dirname, '..'),
  env: process.env,
  stdio: 'pipe',
});

const app = require('../src/app');
const prisma = require('../src/config/db');

describe('Course Enrollment Management System API', () => {
  let instructorToken;
  let otherInstructorToken;
  let studentToken;
  let secondStudentToken;

  let futureCourseId;
  let pastCourseId;
  let limitedCourseId;
  let enrollmentId;

  before(async () => {
    await prisma.$connect();
  });

  after(async () => {
    await prisma.$disconnect();
    if (fs.existsSync(testDbPath)) {
      fs.unlinkSync(testDbPath);
    }
  });

  it('GET / and GET /api/health confirm server and database are healthy', async () => {
    const rootRes = await request(app).get('/');
    assert.equal(rootRes.status, 200);
    assert.equal(rootRes.body.success, true);

    const res = await request(app).get('/api/health');
    assert.equal(res.status, 200);
    assert.equal(res.body.success, true);
    assert.equal(res.body.database, 'connected');
  });

  it('blocks unauthenticated requests to protected routes with 401', async () => {
    const coursesRes = await request(app).get('/api/courses');
    assert.equal(coursesRes.status, 401);

    const enrollmentsRes = await request(app).get('/api/enrollments/my');
    assert.equal(enrollmentsRes.status, 401);

    const meRes = await request(app).get('/api/auth/me');
    assert.equal(meRes.status, 401);
  });

  it('registers INSTRUCTOR and STUDENT users and returns JWT tokens', async () => {
    const instRes = await request(app).post('/api/auth/register').send({
      name: 'Instructor One',
      email: 'inst1@test.com',
      password: 'Password123!',
      role: 'INSTRUCTOR',
    });
    assert.equal(instRes.status, 201);
    assert.equal(instRes.body.data.user.role, 'INSTRUCTOR');
    assert.equal(instRes.body.data.user.passwordHash, undefined);
    assert.ok(instRes.body.data.token);
    instructorToken = instRes.body.data.token;

    const inst2Res = await request(app).post('/api/auth/register').send({
      name: 'Instructor Two',
      email: 'inst2@test.com',
      password: 'Password123!',
      role: 'INSTRUCTOR',
    });
    assert.equal(inst2Res.status, 201);
    otherInstructorToken = inst2Res.body.data.token;

    const studRes = await request(app).post('/api/auth/register').send({
      name: 'Student One',
      email: 'stud1@test.com',
      password: 'Password123!',
      role: 'STUDENT',
    });
    assert.equal(studRes.status, 201);
    assert.equal(studRes.body.data.user.role, 'STUDENT');
    studentToken = studRes.body.data.token;

    const stud2Res = await request(app).post('/api/auth/register').send({
      name: 'Student Two',
      email: 'stud2@test.com',
      password: 'Password123!',
      role: 'STUDENT',
    });
    assert.equal(stud2Res.status, 201);
    secondStudentToken = stud2Res.body.data.token;
  });

  it('rejects duplicate registration and invalid login credentials', async () => {
    const dupRes = await request(app).post('/api/auth/register').send({
      name: 'Duplicate',
      email: 'stud1@test.com',
      password: 'Password123!',
      role: 'STUDENT',
    });
    assert.equal(dupRes.status, 409);

    const badLogin = await request(app).post('/api/auth/login').send({
      email: 'stud1@test.com',
      password: 'WrongPassword!',
    });
    assert.equal(badLogin.status, 401);

    const goodLogin = await request(app).post('/api/auth/login').send({
      email: 'stud1@test.com',
      password: 'Password123!',
    });
    assert.equal(goodLogin.status, 200);
    assert.ok(goodLogin.body.data.token);
  });

  it('enforces RBAC: STUDENT cannot create courses', async () => {
    const futureDate = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10);
    const res = await request(app)
      .post('/api/courses')
      .set('Authorization', `Bearer ${studentToken}`)
      .send({
        code: 'HACK101',
        title: 'Unauthorized Course',
        description: 'Should not be created by student',
        startDate: futureDate,
      });

    assert.equal(res.status, 403);
    assert.equal(res.body.error.code, 'FORBIDDEN');
  });

  it('allows INSTRUCTOR to create future, past, and capacity-limited courses in DB', async () => {
    const futureDate = new Date(Date.now() + 10 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10);
    const pastDate = new Date(Date.now() - 3 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10);

    const futureRes = await request(app)
      .post('/api/courses')
      .set('Authorization', `Bearer ${instructorToken}`)
      .send({
        code: 'FS202',
        title: 'Backend Engineering',
        description: 'Node.js, Express, JWT, and Relational DB design',
        startDate: futureDate,
        capacity: 30,
      });
    assert.equal(futureRes.status, 201);
    assert.equal(futureRes.body.data.course.enrollmentOpen, true);
    futureCourseId = futureRes.body.data.course.id;

    const pastRes = await request(app)
      .post('/api/courses')
      .set('Authorization', `Bearer ${instructorToken}`)
      .send({
        code: 'OLD101',
        title: 'Expired Cohort',
        description: 'Course whose start date already passed',
        startDate: pastDate,
      });
    assert.equal(pastRes.status, 201);
    assert.equal(pastRes.body.data.course.enrollmentOpen, false);
    pastCourseId = pastRes.body.data.course.id;

    const limitedRes = await request(app)
      .post('/api/courses')
      .set('Authorization', `Bearer ${instructorToken}`)
      .send({
        code: 'CAP101',
        title: 'Limited Seat Workshop',
        description: 'Only 1 seat available',
        startDate: futureDate,
        capacity: 1,
      });
    assert.equal(limitedRes.status, 201);
    limitedCourseId = limitedRes.body.data.course.id;
  });

  it('fetches courses dynamically from database for authenticated users', async () => {
    const res = await request(app)
      .get('/api/courses')
      .set('Authorization', `Bearer ${studentToken}`);

    assert.equal(res.status, 200);
    assert.equal(res.body.data.courses.length, 3);
  });

  it('CRITICAL RULE: rejects student enrollment after the course start date', async () => {
    const res = await request(app)
      .post('/api/enrollments')
      .set('Authorization', `Bearer ${studentToken}`)
      .send({ courseId: pastCourseId });

    assert.equal(res.status, 400);
    assert.equal(res.body.success, false);
    assert.equal(res.body.error.code, 'ENROLLMENT_DEADLINE_PASSED');
  });

  it('CRITICAL RULE: also rejects exact timestamp start date that just passed', async () => {
    const twoMinutesAgo = new Date(Date.now() - 2 * 60 * 1000).toISOString();
    const courseRes = await request(app)
      .post('/api/courses')
      .set('Authorization', `Bearer ${instructorToken}`)
      .send({
        code: 'TS101',
        title: 'Timestamp Deadline Course',
        description: 'Started two minutes ago',
        startDate: twoMinutesAgo,
      });
    assert.equal(courseRes.status, 201);

    const enrollRes = await request(app)
      .post(`/api/courses/${courseRes.body.data.course.id}/enroll`)
      .set('Authorization', `Bearer ${studentToken}`);

    assert.equal(enrollRes.status, 400);
    assert.equal(enrollRes.body.error.code, 'ENROLLMENT_DEADLINE_PASSED');
  });

  it('allows STUDENT to enroll before course start date and prevents duplicate enrollment', async () => {
    const enrollRes = await request(app)
      .post('/api/enrollments')
      .set('Authorization', `Bearer ${studentToken}`)
      .send({ courseId: futureCourseId });

    assert.equal(enrollRes.status, 201);
    assert.equal(enrollRes.body.data.enrollment.status, 'ENROLLED');
    assert.equal(enrollRes.body.data.enrollment.courseId, futureCourseId);
    enrollmentId = enrollRes.body.data.enrollment.id;

    const dupEnrollRes = await request(app)
      .post('/api/enrollments')
      .set('Authorization', `Bearer ${studentToken}`)
      .send({ courseId: futureCourseId });

    assert.equal(dupEnrollRes.status, 409);
    assert.equal(dupEnrollRes.body.error.code, 'ALREADY_ENROLLED');
  });

  it('enforces RBAC: INSTRUCTOR cannot enroll in courses', async () => {
    const res = await request(app)
      .post('/api/enrollments')
      .set('Authorization', `Bearer ${instructorToken}`)
      .send({ courseId: futureCourseId });

    assert.equal(res.status, 403);
    assert.equal(res.body.error.code, 'FORBIDDEN');
  });

  it('enforces course capacity limits when full', async () => {
    const first = await request(app)
      .post('/api/enrollments')
      .set('Authorization', `Bearer ${studentToken}`)
      .send({ courseId: limitedCourseId });
    assert.equal(first.status, 201);

    const second = await request(app)
      .post('/api/enrollments')
      .set('Authorization', `Bearer ${secondStudentToken}`)
      .send({ courseId: limitedCourseId });
    assert.equal(second.status, 409);
    assert.equal(second.body.error.code, 'COURSE_FULL');
  });

  it('allows STUDENT to view enrolled courses and enrollment status', async () => {
    const res = await request(app)
      .get('/api/enrollments/my')
      .set('Authorization', `Bearer ${studentToken}`);

    assert.equal(res.status, 200);
    assert.equal(res.body.data.enrollments.length, 2);
    assert.equal(res.body.data.enrollments[0].status, 'ENROLLED');
  });

  it('allows owning INSTRUCTOR to view enrolled students, and blocks other users', async () => {
    const ownerRes = await request(app)
      .get(`/api/courses/${futureCourseId}/enrollments`)
      .set('Authorization', `Bearer ${instructorToken}`);
    assert.equal(ownerRes.status, 200);
    assert.equal(ownerRes.body.data.enrollments.length, 1);
    assert.equal(ownerRes.body.data.enrollments[0].student.email, 'stud1@test.com');

    const otherInstRes = await request(app)
      .get(`/api/courses/${futureCourseId}/enrollments`)
      .set('Authorization', `Bearer ${otherInstructorToken}`);
    assert.equal(otherInstRes.status, 403);

    const studentViewRes = await request(app)
      .get(`/api/courses/${futureCourseId}/enrollments`)
      .set('Authorization', `Bearer ${studentToken}`);
    assert.equal(studentViewRes.status, 403);
  });

  it('allows INSTRUCTOR to update own course & enrollment status, and blocks non-owner', async () => {
    const forbiddenUpdate = await request(app)
      .patch(`/api/courses/${futureCourseId}`)
      .set('Authorization', `Bearer ${otherInstructorToken}`)
      .send({ title: 'Hijacked Course' });
    assert.equal(forbiddenUpdate.status, 403);

    const validUpdate = await request(app)
      .patch(`/api/courses/${futureCourseId}`)
      .set('Authorization', `Bearer ${instructorToken}`)
      .send({ title: 'Advanced Backend Engineering' });
    assert.equal(validUpdate.status, 200);
    assert.equal(validUpdate.body.data.course.title, 'Advanced Backend Engineering');

    const statusUpdate = await request(app)
      .patch(`/api/enrollments/${enrollmentId}/status`)
      .set('Authorization', `Bearer ${instructorToken}`)
      .send({ status: 'COMPLETED' });
    assert.equal(statusUpdate.status, 200);
    assert.equal(statusUpdate.body.data.enrollment.status, 'COMPLETED');
  });

  it('allows owning INSTRUCTOR to delete a course from database', async () => {
    const res = await request(app)
      .delete(`/api/courses/${limitedCourseId}`)
      .set('Authorization', `Bearer ${instructorToken}`);
    assert.equal(res.status, 200);

    const getRes = await request(app)
      .get(`/api/courses/${limitedCourseId}`)
      .set('Authorization', `Bearer ${instructorToken}`);
    assert.equal(getRes.status, 404);
  });
});
