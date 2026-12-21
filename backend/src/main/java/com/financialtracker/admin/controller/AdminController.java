package com.financialtracker.admin.controller;

import com.financialtracker.admin.dto.Admin.*;
import com.financialtracker.admin.repository.AdminStore;
import com.financialtracker.common.PageResult;
import java.util.*;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/v1/admin")
public class AdminController {
    private final AdminStore store;
    public AdminController(AdminStore store) { this.store=store; }
    @GetMapping("/dashboard")
    Metrics dashboard() { return store.metrics(); }
    @GetMapping("/analytics")
    List<Usage> analytics() { return store.analytics(); }
    @GetMapping("/users")
    PageResult<Member> users(@RequestParam(defaultValue="") String search,@RequestParam(required=false) Status status,
        @RequestParam(defaultValue="0") int page,@RequestParam(defaultValue="10") int size) {
        return store.users(search,status,page,size);
    }
    @GetMapping("/users/{id}")
    Member member(@PathVariable UUID id) { return store.member(id); }
}
