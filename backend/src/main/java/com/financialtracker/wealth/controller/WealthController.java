package com.financialtracker.wealth.controller;

import com.financialtracker.wealth.dto.Wealth.*;
import com.financialtracker.wealth.service.WealthService;
import jakarta.validation.Valid;
import java.util.*;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;
import static org.springframework.http.HttpStatus.*;

@RestController
@RequestMapping("/api/v1")
public class WealthController {
    private final WealthService service;
    public WealthController(WealthService service) { this.service=service; }
    private UUID user(Authentication auth) { return UUID.fromString(auth.getName()); }
    private Book book(String kind) { return kind.equals("assets") ? Book.ASSET : Book.LIABILITY; }

    @GetMapping("/{kind:assets|liabilities}")
    List<Item> list(Authentication auth,@PathVariable String kind,@RequestParam(defaultValue="false") boolean archived) {
        return service.list(user(auth),book(kind),archived);
    }
    @PostMapping("/{kind:assets|liabilities}") @ResponseStatus(CREATED)
    Item create(Authentication auth,@PathVariable String kind,@Valid @RequestBody Details body) {
        return service.save(user(auth),book(kind),null,body);
    }
    @PatchMapping("/{kind:assets|liabilities}/{id}")
    Item edit(Authentication auth,@PathVariable String kind,@PathVariable UUID id,@Valid @RequestBody Details body) {
        return service.save(user(auth),book(kind),id,body);
    }
    @DeleteMapping("/{kind:assets|liabilities}/{id}") @ResponseStatus(NO_CONTENT)
    void archive(Authentication auth,@PathVariable String kind,@PathVariable UUID id,@RequestParam long version) {
        service.archive(user(auth),book(kind),id,version);
    }
    @PostMapping("/assets/{id}/valuations") @ResponseStatus(CREATED)
    Item value(Authentication auth,@PathVariable UUID id,@Valid @RequestBody Update body) {
        return service.value(user(auth),id,body);
    }
    @GetMapping("/{kind:assets|liabilities}/{id}/valuations")
    List<Value> values(Authentication auth,@PathVariable String kind,@PathVariable UUID id) {
        return service.values(user(auth),book(kind),id);
    }
    @GetMapping("/wealth/summary")
    Summary summary(Authentication auth) { return service.summary(user(auth)); }
    @GetMapping("/wealth/history")
    List<Point> history(Authentication auth,@RequestParam(defaultValue="MONTHLY") Period period) {
        return service.history(user(auth),period);
    }
    @GetMapping("/wealth/allocation")
    Allocation allocation(Authentication auth) { return service.allocation(user(auth)); }
}
