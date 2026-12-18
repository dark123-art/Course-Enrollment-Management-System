package com.fsd23.courseenrollment.dto;
import jakarta.validation.constraints.*;
public class CourseDtos {
 public record CourseInput(@Size(min=2,max=20) String code,@NotBlank @Size(min=3,max=150) String title,@NotBlank @Size(min=5,max=2000) String description,@NotBlank String startDate,@Min(1) @Max(10000) Integer capacity){}
 public record CourseView(Long id,String code,String title,String description,Object startDate,Integer capacity,boolean enrollmentOpen,long enrolledCount,Object instructor,Object myEnrollment,Object createdAt,Object updatedAt){}
}
