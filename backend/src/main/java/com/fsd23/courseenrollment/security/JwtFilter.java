package com.fsd23.courseenrollment.security;
import com.fsd23.courseenrollment.repository.UserRepository; import com.fsd23.courseenrollment.entity.User;
import jakarta.servlet.*; import jakarta.servlet.http.*; import org.springframework.security.authentication.UsernamePasswordAuthenticationToken; import org.springframework.security.core.authority.SimpleGrantedAuthority; import org.springframework.security.core.context.SecurityContextHolder; import org.springframework.stereotype.Component; import org.springframework.web.filter.OncePerRequestFilter; import io.jsonwebtoken.Claims; import java.io.IOException; import java.util.List;
@Component public class JwtFilter extends OncePerRequestFilter {
 private final JwtService jwt; private final UserRepository users; public JwtFilter(JwtService j,UserRepository u){jwt=j;users=u;}
 @Override protected void doFilterInternal(HttpServletRequest req,HttpServletResponse res,FilterChain chain)throws ServletException,IOException{
  String h=req.getHeader("Authorization"); if(h!=null&&h.startsWith("Bearer ")) try{Claims c=jwt.parse(h.substring(7));Long id=Long.valueOf(c.getSubject());User user=users.findById(id).orElse(null);if(user!=null&&SecurityContextHolder.getContext().getAuthentication()==null){var auth=new UsernamePasswordAuthenticationToken(user,null,List.of(new SimpleGrantedAuthority("ROLE_"+user.getRole())));SecurityContextHolder.getContext().setAuthentication(auth);}}catch(Exception ignored){}
  chain.doFilter(req,res);
 }
}
