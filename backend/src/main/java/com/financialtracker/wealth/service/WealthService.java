package com.financialtracker.wealth.service;

import com.financialtracker.wealth.dto.Wealth.*;
import com.financialtracker.wealth.repository.WealthStore;
import com.financialtracker.user.repository.*;
import java.time.LocalDate;
import java.time.ZoneId;
import java.math.*;
import java.util.*;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.*;
import org.springframework.web.server.ResponseStatusException;
import static org.springframework.http.HttpStatus.*;

@Service
@Transactional(readOnly=true,isolation=Isolation.REPEATABLE_READ)
public class WealthService {
    private final WealthStore store;
    private final Accounts users;
    private final IdentityStore identity;
    public WealthService(WealthStore store,Accounts users,IdentityStore identity) {
        this.store=store;
        this.users=users;
        this.identity=identity;
    }
    private LocalDate today(UUID user) { return LocalDate.now(ZoneId.of(identity.profile(user).timezone())); }
    private void lock(UUID user) {
        if(users.lock(user).filter(a->a.active()).isEmpty()) throw new ResponseStatusException(FORBIDDEN);
    }
    private Item owned(UUID user,Book book,UUID id) {
        return store.item(user,book,id).orElseThrow(()->new ResponseStatusException(NOT_FOUND,"Record not found."));
    }
    private Item editable(UUID user,Book book,UUID id,Long version) {
        Item item=owned(user,book,id);
        if(item.archived() || !Objects.equals(item.version(),version))
            throw new ResponseStatusException(CONFLICT,"Record changed or archived. Close and reopen it.");
        return item;
    }
    public List<Item> list(UUID user,Book book,boolean archived) { return store.list(user,book,archived); }
    public List<Value> values(UUID user,Book book,UUID id) {
        owned(user,book,id);
        return store.values(user,book,id);
    }
    private Item write(UUID user,Book book,Item old,Details d) {
        if(!book.categories.contains(d.category()))
            throw new ResponseStatusException(BAD_REQUEST,"Choose a valid category. Manage bank and cash in Transactions.");
        if(store.taken(user,book,d.name().strip(),old==null ? null : old.id()))
            throw new ResponseStatusException(CONFLICT,"This name is already in use. Check your accounts and holdings.");
        Item item=store.save(user,book,old,d);
        store.capture(user,today(user));
        identity.log(user,"SAVE_"+book);
        return item;
    }
    @Transactional
    public Item save(UUID user,Book book,UUID id,Details d) {
        lock(user);
        return write(user,book,id==null?null:editable(user,book,id,d.version()),d);
    }
    @Transactional
    public Item value(UUID user,UUID id,Update v) {
        lock(user);
        Item old=editable(user,Book.ASSET,id,v.version());
        return write(user,Book.ASSET,old,new Details(old.name(),old.category(),v.amount(),v.version()));
    }
    @Transactional
    public void archive(UUID user,Book book,UUID id,long version) {
        lock(user);
        editable(user,book,id,version);
        store.archive(user,book,id);
        store.capture(user,today(user));
        identity.log(user,"ARCHIVE_"+book);
    }
    public Allocation allocation(UUID user) {
        return new Allocation(store.slices(user,"assets"),store.slices(user,"investments"),store.slices(user,"liabilities"));
    }
    public Summary summary(UUID user) {
        LocalDate now=today(user),start=now.withDayOfMonth(1);
        Point current=store.current(user,now);
        Point last=store.points(user,start.minusMonths(1),start,Period.MONTHLY).stream().findFirst().orElse(null);
        String growth=null,percent=null;
        if(last!=null) {
            var base=new BigDecimal(last.netWorth());
            var delta=new BigDecimal(current.netWorth()).subtract(base);
            growth=delta.toPlainString();
            if(base.signum()>0) percent=delta.movePointRight(2).divide(base,2,RoundingMode.HALF_UP).toPlainString();
        }
        return new Summary(identity.profile(user).currency(),current,last,growth,percent,store.accounts(user),allocation(user));
    }
    public List<Point> history(UUID user,Period period) {
        LocalDate now=today(user);
        LocalDate start=switch(period){
            case DAILY -> now.minusDays(29);
            case MONTHLY -> now.withDayOfMonth(1).minusMonths(11);
            case YEARLY -> now.withDayOfYear(1).minusYears(9);
        };
        return store.points(user,start,now.plusDays(1),period);
    }
}
