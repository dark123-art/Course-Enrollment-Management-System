package com.fsd23.courseenrollment.entity;
import jakarta.persistence.*; import java.time.Instant;
@Entity @Table(name="courses") public class Course {
 @Id @GeneratedValue(strategy=GenerationType.IDENTITY) private Long id; @Column(unique=true,length=20) private String code;
 @Column(nullable=false,length=150) private String title; @Column(nullable=false,length=2000) private String description;
 @Column(nullable=false) private Instant startDate; private Integer capacity;
 @ManyToOne(fetch=FetchType.LAZY,optional=false) @JoinColumn(name="instructor_id") private User instructor;
 @Column(nullable=false,updatable=false) private Instant createdAt=Instant.now(); @Column(nullable=false) private Instant updatedAt=Instant.now(); @PreUpdate void touch(){updatedAt=Instant.now();}
 public Long getId(){return id;} public String getCode(){return code;} public void setCode(String v){code=v;} public String getTitle(){return title;} public void setTitle(String v){title=v;} public String getDescription(){return description;} public void setDescription(String v){description=v;} public Instant getStartDate(){return startDate;} public void setStartDate(Instant v){startDate=v;} public Integer getCapacity(){return capacity;} public void setCapacity(Integer v){capacity=v;} public User getInstructor(){return instructor;} public void setInstructor(User v){instructor=v;} public Instant getCreatedAt(){return createdAt;} public Instant getUpdatedAt(){return updatedAt;}
}
