package com.fsd23.courseenrollment.entity;
import jakarta.persistence.*; import java.time.Instant;
@Entity @Table(name="enrollments",uniqueConstraints=@UniqueConstraint(columnNames={"student_id","course_id"})) public class Enrollment {
 @Id @GeneratedValue(strategy=GenerationType.IDENTITY) private Long id; @ManyToOne(optional=false,fetch=FetchType.LAZY) @JoinColumn(name="student_id") private User student;
 @ManyToOne(optional=false,fetch=FetchType.LAZY) @JoinColumn(name="course_id") private Course course; @Column(nullable=false,length=20) private String status="ENROLLED";
 @Column(nullable=false) private Instant enrolledAt=Instant.now(); @Column(nullable=false) private Instant updatedAt=Instant.now(); @PreUpdate void touch(){updatedAt=Instant.now();}
 public Long getId(){return id;} public User getStudent(){return student;} public void setStudent(User v){student=v;} public Course getCourse(){return course;} public void setCourse(Course v){course=v;} public String getStatus(){return status;} public void setStatus(String v){status=v;} public Instant getEnrolledAt(){return enrolledAt;} public void setEnrolledAt(Instant v){enrolledAt=v;} public Instant getUpdatedAt(){return updatedAt;}
}
