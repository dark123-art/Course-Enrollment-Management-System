# Course Enrollment Management System (FSD-23)

## Project Overview

The **Course Enrollment Management System** is a full-stack, role-based web application that enables instructors to create and manage courses with enrollment start-date deadlines and enables students to browse available courses, enroll, and track their enrollment status.

### Critical Business Rule
- **Enrollment Deadline Enforcement:** Enrollment is strictly **not allowed after the course `startDate`**. Any enrollment attempt after a course's start date is rejected (`400 Bad Request` with error code `ENROLLMENT_DEADLINE_PASSED`).

---

## Tech Stack Used

- **Frontend:** HTML5, CSS3, Modular Vanilla ES6+ JavaScript (zero-build SPA with JWT session & RBAC routing)
- **Backend Runtime:** Node.js (v22+)
- **Framework:** Express.js
- **Database & ORM:** SQLite (local default) / PostgreSQL-compatible via **Prisma ORM**
- **Authentication:** JSON Web Tokens (`jsonwebtoken`) + Password Hashing (`bcryptjs`)
- **Validation & Security:** `zod`, `helmet`, `cors`, `morgan`, `dotenv`
- **Testing:** Node.js built-in test runner (`node:test`) + `supertest`

---

## Folder Structure

```text
Course-Enrollment-Management-System/
├── backend/
│   ├── prisma/
│   │   ├── schema.prisma          # Database schema (User, Course, Enrollment)
│   │   └── seed.js                # Sample seed data (instructor, student, courses)
│   ├── src/
│   │   ├── config/
│   │   │   ├── db.js              # Prisma Client instance
│   │   │   └── env.js             # Environment variable validation & config
│   │   ├── controllers/
│   │   │   ├── auth.controller.js
│   │   │   ├── course.controller.js
│   │   │   └── enrollment.controller.js
│   │   ├── middleware/
│   │   │   ├── auth.js            # JWT verification & role-based access control
│   │   │   ├── errorHandler.js    # Centralized error formatting
│   │   │   └── validate.js        # Zod schema request validation
│   │   ├── routes/
│   │   │   ├── auth.routes.js
│   │   │   ├── course.routes.js
│   │   │   └── enrollment.routes.js
│   │   ├── services/
│   │   │   ├── auth.service.js
│   │   │   ├── course.service.js
│   │   │   └── enrollment.service.js
│   │   ├── utils/
│   │   │   ├── date.js            # Start-date parsing & deadline validation
│   │   │   └── errors.js          # Custom AppError class
│   │   ├── validators/
│   │   │   ├── auth.validator.js
│   │   │   ├── course.validator.js
│   │   │   └── enrollment.validator.js
│   │   ├── app.js                 # Express application setup
│   │   └── server.js              # HTTP server startup & graceful shutdown
│   ├── tests/
│   │   └── api.test.js            # End-to-end API integration tests
│   ├── .env.example
│   └── package.json
├── frontend/
│   ├── css/
│   │   └── styles.css             # Responsive UI theme & role dashboard styles
│   ├── js/
│   │   ├── components/
│   │   │   ├── modal.js           # Reusable accessible modal dialog
│   │   │   └── navbar.js          # Top nav, role chip, and API server switcher
│   │   ├── views/
│   │   │   ├── auth.js            # Login & Registration pages
│   │   │   ├── instructor.js      # Instructor dashboard, course CRUD, roster view
│   │   │   └── student.js         # Student dashboard, catalog, enroll & drop views
│   │   ├── api.js                 # Fetch client with JWT header & error handling
│   │   ├── app.js                 # Hash router & frontend RBAC guard
│   │   ├── config.js              # Live / local API endpoint configuration
│   │   ├── store.js               # Auth session & API status store
│   │   └── utils.js               # Date formatting, escaping, status badges
│   └── index.html                 # Application entry point
├── .gitignore
└── README.md
```

---

## User Roles and Permissions

| Capability | `STUDENT` | `INSTRUCTOR` |
| --- | :---: | :---: |
| Register & Log in (`/api/auth/*`) | Yes | Yes |
| View available courses & course details | Yes | Yes |
| Enroll in open courses (on/before `startDate`) | Yes | No (`403`) |
| View own enrolled courses & enrollment status | Yes | N/A |
| Drop own enrollment (`DROPPED`) | Yes | N/A |
| Create courses with `startDate` | No (`403`) | Yes |
| Update or delete own courses | No (`403`) | Yes (owner only) |
| View enrolled students for own courses | No (`403`) | Yes (owner only) |
| Update enrollment status for own courses | No (`403`) | Yes (owner only) |

---

## API Endpoints

All endpoints except `/api/health`, `/api/auth/register`, and `/api/auth/login` require an `Authorization: Bearer <jwt_token>` header.

### Health
| Method | Endpoint | Access | Description |
| --- | --- | --- | --- |
| `GET` | `/api/health` | Public | Verifies API and database connectivity |

### Authentication
| Method | Endpoint | Access | Description |
| --- | --- | --- | --- |
| `POST` | `/api/auth/register` | Public | Register a new `STUDENT` or `INSTRUCTOR` |
| `POST` | `/api/auth/login` | Public | Authenticate user and return JWT token |
| `GET` | `/api/auth/me` | Authenticated | Return current authenticated user profile |

### Courses
| Method | Endpoint | Access | Description |
| --- | --- | --- | --- |
| `GET` | `/api/courses` | Authenticated | List courses (`?search=`, `?openOnly=true`, `?mine=true`) |
| `GET` | `/api/courses/:id` | Authenticated | Get course details dynamically from database |
| `POST` | `/api/courses` | `INSTRUCTOR` | Create a new course with `startDate` |
| `PUT` / `PATCH` | `/api/courses/:id` | `INSTRUCTOR` (owner) | Update an existing course |
| `DELETE` | `/api/courses/:id` | `INSTRUCTOR` (owner) | Delete a course |
| `GET` | `/api/courses/:id/enrollments` | `INSTRUCTOR` (owner) | View enrolled students for a course |
| `POST` | `/api/courses/:id/enroll` | `STUDENT` | Enroll in the specified course (alias) |

### Enrollments
| Method | Endpoint | Access | Description |
| --- | --- | --- | --- |
| `POST` | `/api/enrollments` | `STUDENT` | Enroll in a course (`{ courseId }`); rejected if past `startDate` |
| `GET` | `/api/enrollments/my` | `STUDENT` | View current student's enrolled courses and statuses |
| `GET` | `/api/enrollments` | Authenticated | Role-aware list (student's own or instructor's courses) |
| `GET` | `/api/enrollments/course/:courseId` | `INSTRUCTOR` (owner) | View enrolled students for a course |
| `PATCH` | `/api/enrollments/:id/status` | `STUDENT` / `INSTRUCTOR` | Update enrollment status (`ENROLLED`, `DROPPED`, `COMPLETED`) |

---

## Database Schema

Defined in [`backend/prisma/schema.prisma`](backend/prisma/schema.prisma):

1. **`User`**
   - `id` (Int, PK, Auto-increment)
   - `name` (String)
   - `email` (String, Unique)
   - `passwordHash` (String)
   - `role` (String: `STUDENT` | `INSTRUCTOR`)
   - `createdAt`, `updatedAt` (DateTime)
2. **`Course`**
   - `id` (Int, PK, Auto-increment)
   - `code` (String, Unique, Optional)
   - `title` (String)
   - `description` (String)
   - `startDate` (DateTime — enrollment deadline)
   - `capacity` (Int, Optional)
   - `instructorId` (Int, FK -> `User.id`, Cascade Delete)
   - `createdAt`, `updatedAt` (DateTime)
3. **`Enrollment`**
   - `id` (Int, PK, Auto-increment)
   - `studentId` (Int, FK -> `User.id`, Cascade Delete)
   - `courseId` (Int, FK -> `Course.id`, Cascade Delete)
   - `status` (String: `ENROLLED` | `DROPPED` | `COMPLETED`)
   - `enrolledAt`, `updatedAt` (DateTime)
   - Unique constraint on `(studentId, courseId)`

---

## Steps to Run the Project Locally

1. **Clone the repository**
   ```bash
   git clone https://github.com/dark123-art/Course-Enrollment-Management-System.git
   cd Course-Enrollment-Management-System/backend
   ```

2. **Install dependencies**
   ```bash
   npm install
   ```

3. **Configure environment variables**
   ```bash
   cp .env.example .env
   ```
   Update `JWT_SECRET` (and `DATABASE_URL` if using PostgreSQL/MySQL) in `.env`.

4. **Initialize the database & (optionally) seed sample data**
   ```bash
   npm run db:generate
   npm run db:push
   npm run db:seed
   ```
   Seed credentials (for local testing):
   - Instructor: `instructor@example.com` / `Password123!`
   - Student: `student@example.com` / `Password123!`

5. **Run the backend server**
   ```bash
   npm run dev
   ```
   The API will run on `http://localhost:5000`.

6. **Run automated integration tests**
   ```bash
   npm test
   ```

7. **Run the frontend locally**
   From the repository root, serve the static `frontend/` directory with any HTTP server (no build step required):
   ```bash
   python -m http.server 3000 -d frontend
   ```
   Or using Node/VS Code Live Server:
   ```bash
   npx serve frontend -p 3000
   ```
   Open `http://localhost:3000`. By default, the frontend connects to the live Render backend (`https://course-enrollment-backend-feoa.onrender.com`); click the **API Connected** pill in the top bar to switch to `http://localhost:5000` when testing against a local backend.

---

## Live Deployment Links

- **Live Backend URL:** [https://course-enrollment-backend-feoa.onrender.com](https://course-enrollment-backend-feoa.onrender.com) (Health check: `/api/health`)
- **Live Frontend URL:** _Pending frontend deployment_
