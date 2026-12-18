package com.fsd23.courseenrollment;
import org.junit.jupiter.api.Test; import org.springframework.beans.factory.annotation.Autowired; import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc; import org.springframework.boot.test.context.SpringBootTest; import org.springframework.http.MediaType; import org.springframework.test.web.servlet.MockMvc;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*; import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;
@SpringBootTest @AutoConfigureMockMvc class ApiSmokeTest {
 @Autowired MockMvc mvc;
 @Test void healthEndpointIsPublic() throws Exception {mvc.perform(get("/api/health")).andExpect(status().isOk()).andExpect(jsonPath("$.status").value("ok"));}
 @Test void registrationReturnsJwtAndSanitizedUser() throws Exception {mvc.perform(post("/api/auth/register").contentType(MediaType.APPLICATION_JSON).content("{\"name\":\"Test Student\",\"email\":\"student-smoke@example.com\",\"password\":\"secret123\"}")).andExpect(status().isCreated()).andExpect(jsonPath("$.data.token").isNotEmpty()).andExpect(jsonPath("$.data.user.role").value("STUDENT")).andExpect(jsonPath("$.data.user.passwordHash").doesNotExist());}
}
