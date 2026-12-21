package com.financialtracker.user.controller;

import com.financialtracker.auth.service.IdentityService;
import com.financialtracker.user.dto.Identity.*;
import jakarta.validation.Valid;
import java.util.UUID;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/v1")
public class UserController {
    private final IdentityService service;
    public UserController(IdentityService service) { this.service=service; }
    @GetMapping({"/auth/me","/users/me"})
    Profile me(Authentication auth) { return service.profile(UUID.fromString(auth.getName())); }
    @PatchMapping("/users/me")
    Profile edit(Authentication auth,@Valid @RequestBody Edit edit) {
        return service.edit(UUID.fromString(auth.getName()),edit);
    }
    @PatchMapping("/users/me/password")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    void password(Authentication auth,@Valid @RequestBody Password change) {
        service.password(UUID.fromString(auth.getName()),change);
    }
    @PatchMapping("/admin/users/{id}/status")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    void status(Authentication auth,@PathVariable UUID id,@Valid @RequestBody Status status) {
        service.status(UUID.fromString(auth.getName()),id,status);
    }
}
