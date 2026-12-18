package com.fsd23.courseenrollment.exception;
import org.springframework.http.*; import org.springframework.web.bind.MethodArgumentNotValidException; import org.springframework.web.bind.annotation.*; import java.util.*;
@RestControllerAdvice public class GlobalExceptionHandler {
 @ExceptionHandler(ApiException.class) ResponseEntity<?> api(ApiException e){return ResponseEntity.status(e.getStatus()).body(Map.of("success",false,"error",Map.of("code",e.getCode(),"message",e.getMessage())));}
 @ExceptionHandler(MethodArgumentNotValidException.class) ResponseEntity<?> validation(MethodArgumentNotValidException e){var details=e.getBindingResult().getFieldErrors().stream().map(x->Map.of("field",x.getField(),"message",Objects.toString(x.getDefaultMessage(),"Invalid value"))).toList();return ResponseEntity.badRequest().body(Map.of("success",false,"error",Map.of("code","VALIDATION_ERROR","message","Request validation failed.","details",details)));}
 @ExceptionHandler(Exception.class) ResponseEntity<?> other(Exception e){return ResponseEntity.status(500).body(Map.of("success",false,"error",Map.of("code","INTERNAL_ERROR","message","An unexpected server error occurred.")));}
}
