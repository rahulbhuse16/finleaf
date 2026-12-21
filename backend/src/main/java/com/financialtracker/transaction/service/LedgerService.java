package com.financialtracker.transaction.service;

import com.financialtracker.transaction.dto.Ledger.*;
import com.financialtracker.transaction.repository.*;
import com.financialtracker.user.repository.*;
import java.time.*;
import java.math.BigDecimal;
import java.util.*;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;
import static org.springframework.http.HttpStatus.*;

@Service
@Transactional
public class LedgerService {
    private final LedgerStore store;
    private final Reports reports;
    private final Accounts users;
    private final IdentityStore identity;

    private final com.financialtracker.wealth.repository.WealthStore wealth;
    public LedgerService(com.financialtracker.wealth.repository.WealthStore wealth,LedgerStore store,Reports reports,Accounts users,IdentityStore identity) {
        this.store=store; this.wealth=wealth;
        this.reports=reports;
        this.users=users;
        this.identity=identity;
    }
    private ResponseStatusException missing() {
        return new ResponseStatusException(NOT_FOUND,"Record not found.");
    }
    private void lock(UUID user) {
        if(!users.lock(user).orElseThrow(this::missing).active())
            throw new ResponseStatusException(FORBIDDEN,"Account inactive.");
    }
    private void changed(int count) {
        if(count!=1) throw new ResponseStatusException(CONFLICT,"This record changed. Refresh before editing.");
    }
    private void checkFunds(UUID user) {
        if(store.overdrawn(user)) throw new ResponseStatusException(UNPROCESSABLE_ENTITY,
            "Insufficient funds. This change would leave a negative closing balance.");
        if(store.underfunded(user)) throw new ResponseStatusException(UNPROCESSABLE_ENTITY,
            "This change would spend funds reserved for goals. Withdraw from a goal first.");
    }
    @Transactional(readOnly=true)
    public List<Account> accounts(UUID user) { return store.accounts(user); }
    @Transactional(readOnly=true)
    public Account account(UUID user,UUID id) {
        return accounts(user).stream().filter(a -> a.id().equals(id)).findFirst().orElseThrow(this::missing);
    }
    public Account saveAccount(UUID user,UUID id,AccountInput input) {
        lock(user);
        if(store.assetName(user,input.name().strip())) throw new ResponseStatusException(CONFLICT,"This name belongs to an existing asset.");
        if(id==null) id=store.addAccount(user,input);
        else {
            account(user,id);
            changed(store.editAccount(user,id,input));
            checkFunds(user);
        }
        wealth.capture(user,java.time.LocalDate.now(java.time.ZoneId.of(identity.profile(user).timezone())));
        identity.log(user,"SAVE_ACCOUNT");
        return account(user,id);
    }
    @Transactional(readOnly=true)
    public List<Category> categories(UUID user) { return store.categories(user); }
    private Category category(UUID user,UUID id) {
        return categories(user).stream().filter(c -> c.id().equals(id)).findFirst().orElseThrow(this::missing);
    }
    public Category saveCategory(UUID user,UUID id,CategoryInput input) {
        lock(user);
        if(id==null) id=store.addCategory(user,input);
        else {
            category(user,id);
            changed(store.rename(user,id,input));
        }
        identity.log(user,"SAVE_CATEGORY");
        return category(user,id);
    }
    public void archive(UUID user,UUID id,long version) {
        lock(user);
        category(user,id);
        changed(store.archive(user,id,version));
        identity.log(user,"ARCHIVE_CATEGORY");
    }
    @Transactional(readOnly=true)
    public Entry entry(UUID user,UUID id) {
        return reports.entry(user,id).orElseThrow(this::missing);
    }
    private void validate(UUID user,EntryInput e,Entry prior) {
        var today=LocalDate.now(ZoneId.of(identity.profile(user).timezone()));
        if(e.postedOn().isAfter(today) || e.postedOn().getYear()<1)
            throw new ResponseStatusException(BAD_REQUEST,"Enter a valid posting date through today.");
        if(!store.ownedAccount(user,e.accountId())) throw missing();
        if(e.kind()==Kind.TRANSFER) {
            if(e.categoryId()!=null || e.destinationId()==null || e.destinationId().equals(e.accountId()))
                throw new ResponseStatusException(BAD_REQUEST,"Choose two different accounts and no category.");
            if(!store.ownedAccount(user,e.destinationId())) throw missing();
        } else {
            boolean retained=prior!=null && prior.kind().equals(e.kind().name())
                && Objects.equals(prior.categoryId(),e.categoryId());
            if(e.destinationId()!=null || e.categoryId()==null ||
                (!retained && !store.activeCategory(user,e.categoryId(),e.kind())))
                throw new ResponseStatusException(BAD_REQUEST,"Choose a matching category.");
        }
    }
    public Entry add(UUID user,UUID key,EntryInput input) {
        lock(user);
        var previous=store.previous(user,key);
        if(previous.isPresent()) {
            var prior=reports.entry(user,previous.get());
            if(prior.isPresent() && matches(prior.get(),input)) return prior.get();
            throw new ResponseStatusException(CONFLICT,"This submission key was already used.");
        }
        validate(user,input,null);
        UUID id=store.insert(user,key,input);
        checkFunds(user);
        wealth.capture(user,java.time.LocalDate.now(java.time.ZoneId.of(identity.profile(user).timezone())));
        identity.log(user,"CREATE_TRANSACTION");
        return entry(user,id);
    }
    private boolean matches(Entry e,EntryInput input) {
        return e.kind().equals(input.kind().name()) && e.accountId().equals(input.accountId())
            && Objects.equals(e.destinationId(),input.destinationId()) && Objects.equals(e.categoryId(),input.categoryId())
            && new BigDecimal(e.amount()).compareTo(input.amount())==0 && e.postedOn().equals(input.postedOn())
            && e.note().equals(input.memo());
    }
    public Entry edit(UUID user,UUID id,EntryInput input) {
        lock(user);
        validate(user,input,entry(user,id));
        changed(store.edit(user,id,input));
        checkFunds(user);
        wealth.capture(user,java.time.LocalDate.now(java.time.ZoneId.of(identity.profile(user).timezone())));
        identity.log(user,"EDIT_TRANSACTION");
        return entry(user,id);
    }
    public void delete(UUID user,UUID id,long version) {
        lock(user);
        entry(user,id);
        changed(store.remove(user,id,version));
        checkFunds(user);
        wealth.capture(user,java.time.LocalDate.now(java.time.ZoneId.of(identity.profile(user).timezone())));
        identity.log(user,"DELETE_TRANSACTION");
    }
}


