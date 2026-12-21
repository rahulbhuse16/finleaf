package com.financialtracker.auth.service;

import com.financialtracker.security.TokenService;

import com.financialtracker.user.dto.Identity.*;
import com.financialtracker.user.entity.Account;
import com.financialtracker.user.repository.*;
import java.nio.charset.StandardCharsets;
import java.time.*;
import java.util.*;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;
import static org.springframework.http.HttpStatus.*;

@Service
@Transactional
public class IdentityService {
    private final Accounts accounts;
    private final IdentityStore store;
    private final BCryptPasswordEncoder passwords;
    private final TokenService tokens;
    private final String dummy;


    public IdentityService(Accounts accounts, IdentityStore store, BCryptPasswordEncoder passwords, TokenService tokens) {

        this.accounts=accounts;
        this.store=store;
        this.passwords=passwords;
        this.tokens=tokens;
        dummy=passwords.encode(UUID.randomUUID().toString());
    }
    public record Issued(Session body,String cookie,Instant expiry) {}
    private ResponseStatusException invalid() {
        return new ResponseStatusException(UNAUTHORIZED,"Invalid credentials or inactive session.");
    }
    private Account active(UUID id) {
        return accounts.lock(id).filter(Account::active).orElseThrow(this::invalid);
    }
    private String checked(String password) {
        if(password.getBytes(StandardCharsets.UTF_8).length>72 || password.indexOf(0)>=0)
            throw new ResponseStatusException(BAD_REQUEST,"Use a password of at most 72 UTF-8 bytes without null characters.");
        return password;
    }
    public Issued register(Registration r) {
        var account=new Account(r.email().toLowerCase(Locale.ROOT),passwords.encode(checked(r.password())));
        accounts.saveAndFlush(account);
        store.create(account.id(),r.name().strip());
        store.log(account.id(),"REGISTER");
        return start(account);
    }
    public Issued login(Login login) {
        var found=accounts.findByEmail(login.email().toLowerCase(Locale.ROOT));
        boolean ok=passwords.matches(checked(login.password()),found.map(Account::hash).orElse(dummy));
        if(!ok || found.isEmpty()) throw invalid();
        Account account=active(found.get().id());
        store.log(account.id(),"LOGIN");
        return start(account);
    }
    private Issued start(Account account) {
        UUID sid=UUID.randomUUID();
        String raw=tokens.refresh();
        Instant expiry=Instant.now().plusSeconds(tokens.refreshSeconds);
        store.open(sid,account.id(),tokens.digest(raw),expiry);
        return issue(account,sid,raw,expiry);
    }
    private Issued issue(Account account,UUID sid,String raw,Instant expiry) {
        return new Issued(new Session(tokens.access(account,sid),tokens.accessSeconds,store.profile(account.id())),raw,expiry);
    }
    public Issued refresh(String raw) {
        String prior=tokens.digest(raw);
        var previous=store.find(prior).orElseThrow(this::invalid);
        Account account=active(previous.userId());
        String next=tokens.refresh();
        if(!store.rotate(previous.id(),prior,tokens.digest(next))) throw invalid();
        return issue(account,previous.id(),next,previous.expiresAt().toInstant());
    }
    public void logout(String raw) { store.close(tokens.digest(raw)); }

    @Transactional(readOnly=true)
    public Profile profile(UUID id) { return store.profile(id); }

    public Profile edit(UUID id,Edit edit) {
        active(id);
        if(!ZoneId.getAvailableZoneIds().contains(edit.timezone()))
            throw new ResponseStatusException(BAD_REQUEST,"Choose a valid IANA time zone.");
        try {
            if(Currency.getInstance(edit.currency()).getDefaultFractionDigits()<0) throw new IllegalArgumentException();
        } catch(IllegalArgumentException e) {
            throw new ResponseStatusException(BAD_REQUEST,"Choose a valid currency.");
        }
        Profile existing=store.profile(id);
        if(!existing.currency().equals(edit.currency()) && existing.currencyLocked())
            throw new ResponseStatusException(CONFLICT,"Currency is fixed by your financial records.");
        store.edit(id,edit);
        store.log(id,"EDIT_PROFILE");
        return store.profile(id);
    }
    public void password(UUID id,Password change) {
        Account account=active(id);
        if(!passwords.matches(checked(change.currentPassword()),account.hash()))
            throw new ResponseStatusException(BAD_REQUEST,"The current password is incorrect.");
        if(change.currentPassword().equals(change.newPassword()))
            throw new ResponseStatusException(BAD_REQUEST,"Choose a different password.");
        account.password(passwords.encode(checked(change.newPassword())));
        store.revokeAll(id);
        store.log(id,"CHANGE_PASSWORD");
    }
    public void status(UUID actor,UUID id,Status change) {
        if(actor.equals(id)) throw new ResponseStatusException(FORBIDDEN,"You cannot change your own status.");
        var account=accounts.lock(id).orElseThrow(() -> new ResponseStatusException(NOT_FOUND,"User not found."));
        if(!account.role().equals("USER")) throw new ResponseStatusException(FORBIDDEN,"Only member accounts can be changed.");
        if(account.active()==change.status().equals("ACTIVE")) return;
        account.status(change.status());
        if(!account.active()) store.revokeAll(id);
        store.log(id,"STATUS_"+change.status());
    }
}




