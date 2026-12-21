package com.financialtracker.feedback.controller;

import com.financialtracker.feedback.dto.Feedback.*;
import com.financialtracker.feedback.service.FeedbackService;
import com.financialtracker.common.PageResult;
import jakarta.validation.Valid;
import java.util.UUID;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;
import static org.springframework.http.HttpStatus.CREATED;

@RestController
@RequestMapping("/api/v1")
public class FeedbackController {
    private final FeedbackService service;
    public FeedbackController(FeedbackService service) { this.service=service; }
    @PostMapping("/feedback") @ResponseStatus(CREATED)
    Ticket create(Authentication auth,@RequestHeader("Idempotency-Key") UUID key,@Valid @RequestBody Submission body) {
        return service.submit(UUID.fromString(auth.getName()),key,body);
    }
    @GetMapping("/feedback/me")
    PageResult<Ticket> personal(Authentication auth,@RequestParam(defaultValue="0") int page,@RequestParam(defaultValue="5") int size) {
        return service.list(UUID.fromString(auth.getName()),null,null,page,size);
    }
    @GetMapping("/admin/feedback")
    PageResult<Ticket> queue(@RequestParam(required=false) Status status,@RequestParam(required=false) Kind kind,
            @RequestParam(defaultValue="0") int page,@RequestParam(defaultValue="10") int size) {
        return service.list(null,status,kind,page,size);
    }
    @PatchMapping("/admin/feedback/{id}/status")
    Ticket status(Authentication auth,@PathVariable UUID id,@Valid @RequestBody Change body) {
        return service.update(UUID.fromString(auth.getName()),id,body);
    }
}
