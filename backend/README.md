# FSD-23 Course Enrollment Management System — Spring Boot API

This backend replaces the previous Node.js/Express implementation with **Java 17+, Spring Boot 3.4, Spring Web, Spring Data JPA, Spring Security, JWT, Bean Validation and Swagger/OpenAPI**. The existing vanilla JavaScript frontend is retained and the REST response envelope and `/api/...` routes are kept compatible.

## Requirements
- JDK 17 or newer
- Apache Maven 3.9+
- MySQL 8+ (optional for local demo; H2 is the default)

## Run locally (H2)
```bash
cd backend
mvn spring-boot:run
```
The API starts at `http://localhost:8080`. H2 data is stored in `backend/data/`.

## Run with MySQL
Create a database or allow the JDBC URL to create it, then configure environment variables:
```bash
export SPRING_PROFILES_ACTIVE=mysql
export DATABASE_URL='jdbc:mysql://localhost:3306/course_enrollment?createDatabaseIfNotExist=true&useSSL=false&serverTimezone=UTC'
export DB_USERNAME=root
export DB_PASSWORD=your_password
export JWT_SECRET='use-a-long-random-secret-of-at-least-32-characters'
mvn spring-boot:run
```
On Windows PowerShell use `$env:SPRING_PROFILES_ACTIVE="mysql"` etc.

## API documentation
- Swagger UI: `http://localhost:8080/swagger-ui.html`
- OpenAPI JSON: `http://localhost:8080/v3/api-docs`
- Health: `GET http://localhost:8080/api/health`

## Main endpoints
| Method | Endpoint | Access |
|---|---|---|
| POST | `/api/auth/register` | Public |
| POST | `/api/auth/login` | Public |
| GET | `/api/auth/me` | Authenticated |
| GET | `/api/courses` | Authenticated |
| GET | `/api/courses/{id}` | Authenticated |
| POST | `/api/courses` | Instructor |
| PUT/PATCH | `/api/courses/{id}` | Owner instructor |
| DELETE | `/api/courses/{id}` | Owner instructor |
| GET | `/api/courses/{id}/enrollments` | Owner instructor |
| POST | `/api/courses/{id}/enroll` | Student |
| POST | `/api/enrollments` | Student |
| GET | `/api/enrollments` | Authenticated, role scoped |
| GET | `/api/enrollments/my` | Student |
| PATCH | `/api/enrollments/{id}/status` | Student/owner instructor |

Pass the JWT as `Authorization: Bearer <token>`. Registration accepts `name`, `email`, `password`, and optional `role` (`STUDENT` by default; `INSTRUCTOR` for instructor accounts).

## Business rules
- Passwords are stored as BCrypt hashes.
- JWT authentication is stateless; student and instructor permissions are enforced server-side.
- Students can only drop their own enrollment. Instructors can only manage courses and enrollments they own.
- Duplicate active enrollment is prevented; dropped enrollment can be reactivated.
- Enrollment is closed after the course start date. A date-only value (`YYYY-MM-DD`) remains open through that UTC calendar day.
- Optional course capacity is enforced before enrollment.

## Build and tests
```bash
mvn clean verify
```
The project includes a Spring application context test. Run the full command before submission and retain the terminal output as evidence.
