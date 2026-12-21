package com.financialtracker.auth.controller;

import com.financialtracker.auth.service.IdentityService;
import com.financialtracker.auth.service.IdentityService.Issued;
import com.financialtracker.user.dto.Identity.*;
import jakarta.validation.Valid;
import java.time.*;
import org.springframework.core.env.Environment;
import org.springframework.http.*;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/v1/auth")
public class AuthController {
    private final IdentityService service;
    private final boolean secure;
    public AuthController(IdentityService service, Environment env) {
        this.service=service;
        secure=!env.matchesProfiles("local & !prod");
    }
    private String cookie(String value,long seconds) {
        return ResponseCookie.from("finleaf_refresh",value).httpOnly(true).secure(secure)
            .sameSite("Strict").path("/api/v1/auth").maxAge(seconds).build().toString();
    }
    private ResponseEntity<Session> respond(Issued session,HttpStatus status) {
        long ttl=Math.max(0,Duration.between(Instant.now(),session.expiry()).getSeconds());
        return ResponseEntity.status(status).header(HttpHeaders.SET_COOKIE,cookie(session.cookie(),ttl))
            .body(session.body());
    }
    @PostMapping("/register")
    ResponseEntity<Session> register(@Valid @RequestBody Registration request) {
        return respond(service.register(request),HttpStatus.CREATED);
    }
    @PostMapping("/login")
    ResponseEntity<Session> login(@Valid @RequestBody Login request) {
        return respond(service.login(request),HttpStatus.OK);
    }
    @PostMapping("/refresh")
    ResponseEntity<Session> refresh(@CookieValue(name="finleaf_refresh",defaultValue="") String token) {
        return respond(service.refresh(token),HttpStatus.OK);
    }
    @PostMapping("/logout")
    ResponseEntity<Void> logout(@CookieValue(name="finleaf_refresh",defaultValue="") String token) {
        service.logout(token);
        return ResponseEntity.noContent().header(HttpHeaders.SET_COOKIE,cookie("",0)).build();
    }
}
