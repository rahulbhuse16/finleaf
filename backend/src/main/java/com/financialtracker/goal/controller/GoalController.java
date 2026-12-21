package com.financialtracker.goal.controller;

import com.financialtracker.goal.dto.Goals.*;
import com.financialtracker.goal.service.GoalService;
import jakarta.validation.Valid;
import java.util.*;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;
import static org.springframework.http.HttpStatus.*;

@RestController
@RequestMapping("/api/v1/goals")
public class GoalController {
    private final GoalService service;
    public GoalController(GoalService service) { this.service=service; }
    private UUID user(Authentication auth) { return UUID.fromString(auth.getName()); }

    @GetMapping
    List<Card> list(Authentication auth) { return service.list(user(auth)); }
    @GetMapping("/{id}")
    Card get(Authentication auth,@PathVariable UUID id) { return service.get(user(auth),id); }
    @PostMapping @ResponseStatus(CREATED)
    Card create(Authentication auth,@RequestHeader("Idempotency-Key") UUID key,@Valid @RequestBody Details body) {
        return service.create(user(auth),key,body);
    }
    @PatchMapping("/{id}")
    Card edit(Authentication auth,@PathVariable UUID id,@Valid @RequestBody Details body) {
        return service.edit(user(auth),id,body);
    }
    @DeleteMapping("/{id}") @ResponseStatus(NO_CONTENT)
    void archive(Authentication auth,@PathVariable UUID id,@RequestParam long version) {
        service.archive(user(auth),id,version);
    }
    @PostMapping("/{id}/contributions") @ResponseStatus(CREATED)
    Card contribute(Authentication auth,@PathVariable UUID id,@RequestHeader("Idempotency-Key") UUID key,
                    @Valid @RequestBody Allocation body) {
        return service.move(user(auth),id,key,body,Kind.CONTRIBUTION);
    }
    @PostMapping("/{id}/withdrawals") @ResponseStatus(CREATED)
    Card withdraw(Authentication auth,@PathVariable UUID id,@RequestHeader("Idempotency-Key") UUID key,
                  @Valid @RequestBody Allocation body) {
        return service.move(user(auth),id,key,body,Kind.WITHDRAWAL);
    }
    @GetMapping("/{id}/contributions")
    History history(Authentication auth,@PathVariable UUID id,@RequestParam(defaultValue="0") int page,
                    @RequestParam(defaultValue="10") int size) {
        return service.history(user(auth),id,page,size);
    }
}
