const bcrypt = require('bcryptjs');
const prisma = require('../src/config/db');

async function seed() {
  const passwordHash = await bcrypt.hash('Password123!', 10);

  const instructor = await prisma.user.upsert({
    where: { email: 'instructor@example.com' },
    update: {},
    create: {
      name: 'Dr. Priya Sharma',
      email: 'instructor@example.com',
      passwordHash,
      role: 'INSTRUCTOR',
    },
  });

  const student = await prisma.user.upsert({
    where: { email: 'student@example.com' },
    update: {},
    create: {
      name: 'Arjun Verma',
      email: 'student@example.com',
      passwordHash,
      role: 'STUDENT',
    },
  });

  const futureDate = new Date(Date.now() + 14 * 24 * 60 * 60 * 1000);
  const pastDate = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000);

  const openCourse = await prisma.course.upsert({
    where: { code: 'FSD101' },
    update: {},
    create: {
      code: 'FSD101',
      title: 'Full Stack Web Development',
      description: 'Build production REST APIs and modern frontend apps with JWT authentication and SQL databases.',
      startDate: futureDate,
      capacity: 50,
      instructorId: instructor.id,
    },
  });

  const closedCourse = await prisma.course.upsert({
    where: { code: 'DSA100' },
    update: {},
    create: {
      code: 'DSA100',
      title: 'Data Structures & Algorithms',
      description: 'Intensive placement-oriented problem solving cohort (enrollment closed after start date).',
      startDate: pastDate,
      capacity: 40,
      instructorId: instructor.id,
    },
  });

  console.log('Seed completed:', {
    instructor: instructor.email,
    student: student.email,
    courses: [openCourse.code, closedCourse.code],
  });
}

seed()
  .catch((err) => {
    console.error('Seed failed:', err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
