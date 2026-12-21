package com.financialtracker.habit.controller;

import com.financialtracker.habit.dto.Habits.*;
import com.financialtracker.habit.service.HabitService;
import jakarta.validation.Valid;
import java.util.*;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;
import static org.springframework.http.HttpStatus.*;

@RestController
@RequestMapping("/api/v1/habits")
public class HabitController {
    private final HabitService service;
    public HabitController(HabitService service) { this.service=service; }
    private UUID owner(Authentication auth) { return UUID.fromString(auth.getName()); }

    @GetMapping
    List<Card> list(Authentication auth) { return service.list(owner(auth)); }
    @GetMapping("/summary")
    Summary summary(Authentication auth) { return service.summary(owner(auth)); }
    @GetMapping("/{id}")
    Card one(Authentication auth,@PathVariable UUID id) { return service.one(owner(auth),id); }
    @GetMapping("/{id}/history")
    History history(Authentication auth,@PathVariable UUID id,@RequestParam(defaultValue="0") int page,
                    @RequestParam(defaultValue="35") int size) {
        return service.history(owner(auth),id,page,size);
    }
    @PostMapping @ResponseStatus(CREATED)
    Card create(Authentication auth,@Valid @RequestBody Create body) { return service.create(owner(auth),body); }
    @PatchMapping("/{id}")
    Card edit(Authentication auth,@PathVariable UUID id,@Valid @RequestBody Edit body) {
        return service.edit(owner(auth),id,body);
    }
    @DeleteMapping("/{id}") @ResponseStatus(NO_CONTENT)
    void archive(Authentication auth,@PathVariable UUID id,@RequestParam long version) {
        service.archive(owner(auth),id,version);
    }
    @PostMapping("/{id}/complete") @ResponseStatus(CREATED)
    Card complete(Authentication auth,@PathVariable UUID id,@RequestBody(required=false) CheckIn body) {
        return service.complete(owner(auth),id,body==null ? null : body.date());
    }
    @DeleteMapping("/{id}/completions/{completionId}")
    Card undo(Authentication auth,@PathVariable UUID id,@PathVariable UUID completionId) {
        return service.undo(owner(auth),id,completionId);
    }
}
