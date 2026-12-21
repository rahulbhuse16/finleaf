package com.financialtracker.config;

import com.financialtracker.common.exception.Errors;
import com.financialtracker.security.RequestGuard;
import java.util.List;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.context.annotation.*;
import org.springframework.core.env.Environment;
import org.springframework.http.*;
import org.springframework.security.config.annotation.web.builders.HttpSecurity;
import org.springframework.security.config.http.SessionCreationPolicy;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.security.oauth2.server.resource.authentication.*;
import org.springframework.security.web.*;
import org.springframework.security.web.authentication.*;
import org.springframework.security.web.access.AccessDeniedHandler;
import org.springframework.web.cors.*;
import org.springframework.web.filter.CorsFilter;

@Configuration
class WebSecurity {
    @Bean BCryptPasswordEncoder passwords() { return new BCryptPasswordEncoder(12); }

    @Bean
    SecurityFilterChain filterChain(HttpSecurity http, Environment env,Errors errors,
                                    @Value("${app.origin}") String origin) throws Exception {
        boolean local=env.matchesProfiles("local & !prod");
        if(!local && !origin.matches("https://[a-zA-Z0-9.-]+(:[0-9]+)?"))
            throw new IllegalArgumentException("Set FRONTEND_URL to one HTTPS origin");
        var cors=new CorsConfiguration();
        cors.setAllowedOrigins(List.of(origin));
        cors.setAllowedMethods(List.of("GET","POST","PATCH","DELETE","OPTIONS"));
        cors.setAllowedHeaders(List.of("Accept","Content-Type","Authorization","X-Finleaf","Idempotency-Key"));
        cors.setAllowCredentials(true);
        var source=new UrlBasedCorsConfigurationSource();
        source.registerCorsConfiguration("/**",cors);
        var roles=new JwtGrantedAuthoritiesConverter();
        roles.setAuthoritiesClaimName("role");
        roles.setAuthorityPrefix("ROLE_");
        var converter=new JwtAuthenticationConverter();
        converter.setJwtGrantedAuthoritiesConverter(roles);
        AuthenticationEntryPoint unauth=(req,res,e) -> errors.reject(req,res,HttpStatus.UNAUTHORIZED,"Please sign in again.");
        AccessDeniedHandler denied=(req,res,e) -> errors.reject(req,res,HttpStatus.FORBIDDEN,"Access denied.");
        return http.cors(c -> c.configurationSource(source))
            .csrf(c -> c.ignoringRequestMatchers("/api/v1/**"))
            .addFilterAfter(new RequestGuard(origin,errors),CorsFilter.class)
            .sessionManagement(s -> s.sessionCreationPolicy(SessionCreationPolicy.STATELESS))
            .logout(l -> l.disable())
            .oauth2ResourceServer(o -> o.jwt(j -> j.jwtAuthenticationConverter(converter))
                .authenticationEntryPoint(unauth).accessDeniedHandler(denied))
            .exceptionHandling(e -> e.authenticationEntryPoint(unauth).accessDeniedHandler(denied))
            .authorizeHttpRequests(a -> {
                a.requestMatchers(HttpMethod.GET,"/actuator/health").permitAll();
                if(local) a.requestMatchers(HttpMethod.GET,"/swagger-ui.html","/swagger-ui/**",
                    "/v3/api-docs","/v3/api-docs/**").permitAll();
                a.requestMatchers(HttpMethod.POST,"/api/v1/auth/register","/api/v1/auth/login",
                    "/api/v1/auth/refresh","/api/v1/auth/logout").permitAll();
                a.requestMatchers("/api/v1/admin/**").hasRole("ADMIN");
                a.requestMatchers("/api/v1/auth/me","/api/v1/users/me","/api/v1/users/me/password").authenticated();
                a.requestMatchers("/api/v1/notifications/**","/api/v1/feedback/**","/api/v1/dashboard/**","/api/v1/assets/**","/api/v1/liabilities/**","/api/v1/wealth/**","/api/v1/goals/**","/api/v1/habits/**","/api/v1/accounts/**","/api/v1/categories/**","/api/v1/transactions/**").authenticated();
                a.anyRequest().denyAll();
            }).build();
    }
}





