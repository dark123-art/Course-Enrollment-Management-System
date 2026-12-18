# FSD-23 — Course Enrollment Management System

A full-stack, role-based course enrollment application. Instructors create and manage courses; students browse courses, enroll before the course start date, and track enrollment status.

## Technology stack
- **Frontend:** HTML5, CSS3, Vanilla JavaScript (existing UI retained)
- **Backend:** Java 17+, Spring Boot 3.4, Spring Web REST APIs
- **Persistence:** Spring Data JPA; H2 for local development and MySQL for deployment
- **Security:** Spring Security, JWT authentication, BCrypt password hashing, role-based authorization
- **Validation/API docs:** Jakarta Bean Validation and Swagger UI / OpenAPI

## Run the application
### 1. Start backend
Install JDK 17+ and Maven 3.9+, then:
```bash
cd backend
mvn spring-boot:run
```
The backend runs at `http://localhost:8080` using a local H2 database by default.

### 2. Open frontend
Serve the `frontend` folder using VS Code Live Server, or run `python -m http.server 5500` from the `frontend` directory. The frontend defaults to `http://localhost:8080` for its API.

### 3. API documentation
- Swagger UI: `http://localhost:8080/swagger-ui.html`
- OpenAPI JSON: `http://localhost:8080/v3/api-docs`
- Health check: `http://localhost:8080/api/health`

## Core features
- Student and instructor registration/login
- JWT-protected endpoints and role-based access control
- Instructor course CRUD and course roster management
- Student course discovery, enrollment, and enrollment tracking
- Enrollment deadline enforcement, duplicate enrollment prevention, and optional course capacity
- Student drop and instructor enrollment-status management

## Main API routes
| Method | Endpoint | Purpose |
|---|---|---|
| POST | `/api/auth/register` | Register a student/instructor |
| POST | `/api/auth/login` | Login and receive JWT |
| GET | `/api/auth/me` | Current authenticated user |
| GET | `/api/courses` | List/search courses |
| GET | `/api/courses/{id}` | Course details |
| POST | `/api/courses` | Create course (instructor) |
| PUT/PATCH | `/api/courses/{id}` | Update course (owner instructor) |
| DELETE | `/api/courses/{id}` | Delete course (owner instructor) |
| GET | `/api/courses/{id}/enrollments` | Course roster (owner instructor) |
| POST | `/api/enrollments` | Enroll student |
| GET | `/api/enrollments/my` | Student's enrollments |
| GET | `/api/enrollments` | Role-scoped enrollment list |
| PATCH | `/api/enrollments/{id}/status` | Update enrollment status |

## Business rules
- Enrollment is accepted through the course start date and rejected after it passes.
- A date-only start date (`YYYY-MM-DD`) remains open until the end of that UTC day.
- A student cannot create a duplicate active enrollment; a dropped enrollment may be reactivated.
- Course capacity is enforced when configured.
- Students can only drop their own enrollments. Instructors can only manage their own courses and their course enrollments.

See [`backend/README.md`](backend/README.md) for detailed setup, environment variables, and database configuration. Run `cd backend && mvn clean verify` before submission.
