package com.financialtracker.transaction.controller;

import com.financialtracker.transaction.dto.Ledger.*;
import com.financialtracker.transaction.service.*;
import jakarta.validation.Valid;
import jakarta.servlet.http.HttpServletResponse;
import java.io.IOException;
import java.util.*;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;
import static org.springframework.http.HttpStatus.*;

@RestController
@RequestMapping("/api/v1")
public class LedgerController {
    private final LedgerService ledger;
    private final ReportService reports;
    public LedgerController(LedgerService ledger,ReportService reports) { this.ledger=ledger; this.reports=reports; }
    private UUID owner(Authentication auth) { return UUID.fromString(auth.getName()); }

    @GetMapping("/accounts")
    List<Account> accounts(Authentication auth) { return ledger.accounts(owner(auth)); }
    @GetMapping("/accounts/{id}")
    Account account(Authentication auth,@PathVariable UUID id) { return ledger.account(owner(auth),id); }
    @PostMapping("/accounts") @ResponseStatus(CREATED)
    Account addAccount(Authentication auth,@Valid @RequestBody AccountInput body) {
        return ledger.saveAccount(owner(auth),null,body);
    }
    @PatchMapping("/accounts/{id}")
    Account editAccount(Authentication auth,@PathVariable UUID id,@Valid @RequestBody AccountInput body) {
        return ledger.saveAccount(owner(auth),id,body);
    }
    @GetMapping("/categories")
    List<Category> categories(Authentication auth) { return ledger.categories(owner(auth)); }
    @PostMapping("/categories") @ResponseStatus(CREATED)
    Category addCategory(Authentication auth,@Valid @RequestBody CategoryInput body) {
        return ledger.saveCategory(owner(auth),null,body);
    }
    @PatchMapping("/categories/{id}")
    Category editCategory(Authentication auth,@PathVariable UUID id,@Valid @RequestBody CategoryInput body) {
        return ledger.saveCategory(owner(auth),id,body);
    }
    @DeleteMapping("/categories/{id}") @ResponseStatus(NO_CONTENT)
    void archive(Authentication auth,@PathVariable UUID id,@RequestParam long version) {
        ledger.archive(owner(auth),id,version);
    }
    @GetMapping("/transactions")
    Page transactions(Authentication auth,@Valid @ModelAttribute Filter filter,
                      @RequestParam(defaultValue="0") int page,@RequestParam(defaultValue="10") int size) {
        return reports.list(owner(auth),filter,page,size);
    }
    @GetMapping("/transactions/{id}")
    Entry entry(Authentication auth,@PathVariable UUID id) { return ledger.entry(owner(auth),id); }
    @PostMapping("/transactions") @ResponseStatus(CREATED)
    Entry add(Authentication auth,@RequestHeader("Idempotency-Key") UUID key,@Valid @RequestBody EntryInput body) {
        return ledger.add(owner(auth),key,body);
    }
    @PatchMapping("/transactions/{id}")
    Entry edit(Authentication auth,@PathVariable UUID id,@Valid @RequestBody EntryInput body) {
        return ledger.edit(owner(auth),id,body);
    }
    @DeleteMapping("/transactions/{id}") @ResponseStatus(NO_CONTENT)
    void remove(Authentication auth,@PathVariable UUID id,@RequestParam long version) {
        ledger.delete(owner(auth),id,version);
    }
    @GetMapping("/transactions/summary")
    Summary summary(Authentication auth,@Valid @ModelAttribute Filter filter) {
        return reports.summary(owner(auth),filter);
    }
    @GetMapping("/transactions/export")
    void export(Authentication auth,@Valid @ModelAttribute Filter filter,HttpServletResponse response) throws IOException {
        response.setContentType("text/csv;charset=UTF-8");
        response.setHeader("Content-Disposition","attachment; filename=transactions.csv");
        reports.export(owner(auth),filter,response.getWriter());
    }
}
