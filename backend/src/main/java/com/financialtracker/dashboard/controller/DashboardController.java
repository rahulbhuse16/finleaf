package com.financialtracker.dashboard.controller;

import com.financialtracker.dashboard.dto.Dashboard.*;
import com.financialtracker.dashboard.service.DashboardService;
import java.util.*;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/v1/dashboard")
public class DashboardController {
    private final DashboardService service;
    public DashboardController(DashboardService service) { this.service=service; }
    private UUID user(Authentication auth) { return UUID.fromString(auth.getName()); }

    @GetMapping("/summary")
    Summary summary(Authentication auth,@RequestParam(required=false) String month) {
        return service.summary(user(auth),month);
    }
    @GetMapping("/cash-flow")
    List<Flow> cashFlow(Authentication auth,@RequestParam(required=false) String month) {
        return service.flow(user(auth),month);
    }
    @GetMapping("/spending")
    List<Spending> spending(Authentication auth,@RequestParam(required=false) String month) {
        return service.spending(user(auth),month);
    }
    @GetMapping("/insights")
    List<Insight> insights(Authentication auth,@RequestParam(required=false) String month) {
        return service.summary(user(auth),month).insights();
    }
}
