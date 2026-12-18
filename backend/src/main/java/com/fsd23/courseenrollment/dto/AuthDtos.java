package com.fsd23.courseenrollment.dto;
import jakarta.validation.constraints.*;
public class AuthDtos {
 public record Register(@NotBlank @Size(min=2,max=100) String name,@NotBlank @Email String email,@NotBlank @Size(min=6,max=128) String password,String role){}
 public record Login(@NotBlank @Email String email,@NotBlank String password){}
 public record UserView(Long id,String name,String email,String role,Object createdAt){}
 public record AuthData(UserView user,String token){}
}
