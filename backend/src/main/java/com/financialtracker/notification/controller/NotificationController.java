package com.financialtracker.notification.controller;

import com.financialtracker.common.PageResult;
import com.financialtracker.notification.repository.Inbox;
import java.util.*;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;
import static org.springframework.http.HttpStatus.NO_CONTENT;

@RestController
@RequestMapping("/api/v1/notifications")
public class NotificationController {
    private final Inbox inbox;
    public NotificationController(Inbox inbox) { this.inbox=inbox; }
    private UUID user(Authentication auth) { return UUID.fromString(auth.getName()); }
    @GetMapping
    PageResult<Inbox.Notice> list(Authentication auth,@RequestParam(defaultValue="0") int page,
                                  @RequestParam(defaultValue="8") int size) {
        return inbox.list(user(auth),page,size);
    }
    @GetMapping("/unread-count")
    Map<String,Long> unread(Authentication auth) { return Map.of("count",inbox.unread(user(auth))); }
    @PatchMapping("/{id}/read") @ResponseStatus(NO_CONTENT)
    void read(Authentication auth,@PathVariable UUID id) { inbox.read(user(auth),id); }
    @PatchMapping("/read-all") @ResponseStatus(NO_CONTENT)
    void all(Authentication auth) { inbox.readAll(user(auth)); }
}
