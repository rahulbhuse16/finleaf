package com.financialtracker.goal.service;

import com.financialtracker.goal.dto.Goals.*;
import com.financialtracker.goal.repository.GoalStore;
import com.financialtracker.goal.repository.GoalStore.Goal;
import com.financialtracker.user.repository.*;
import java.math.*;
import java.time.*;
import java.time.temporal.ChronoUnit;
import java.util.*;
import java.util.stream.Collectors;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.*;
import org.springframework.web.server.ResponseStatusException;
import static org.springframework.http.HttpStatus.*;

@Service
@Transactional(readOnly=true,isolation=Isolation.REPEATABLE_READ)
public class GoalService {
    private final GoalStore store;
    private final Accounts users;
    private final IdentityStore identity;
    public GoalService(GoalStore store,Accounts users,IdentityStore identity) {
        this.store=store;
        this.users=users;
        this.identity=identity;
    }
    private LocalDate today(UUID user) {
        return LocalDate.now(ZoneId.of(identity.profile(user).timezone()));
    }
    private ResponseStatusException missing() {
        return new ResponseStatusException(NOT_FOUND,"Goal or account not found.");
    }
    private ResponseStatusException conflict() {
        return new ResponseStatusException(CONFLICT,"This goal changed or the submission key was reused. Refresh and retry.");
    }
    private void lock(UUID user) {
        if(!users.lock(user).orElseThrow(this::missing).active()) throw new ResponseStatusException(FORBIDDEN,"Inactive account.");
    }
    private Goal owned(UUID user,UUID id) { return store.get(user,id).orElseThrow(this::missing); }
    private Goal live(UUID user,UUID id) {
        Goal g=owned(user,id);
        if(g.archived()) throw new ResponseStatusException(CONFLICT,"Archived goals are read-only.");
        return g;
    }
    private void validDate(Details body) {
        int year=body.targetDate().getYear();
        if(year<1 || year>9999) throw new ResponseStatusException(BAD_REQUEST,"Use a valid target date.");
    }
    private Card card(Goal g,List<Funding> funding,LocalDate now) {
        BigDecimal saved=funding.stream().map(f -> new BigDecimal(f.allocated())).reduce(BigDecimal.ZERO,BigDecimal::add);
        BigDecimal remaining=g.targetAmount().subtract(saved).max(BigDecimal.ZERO);
        boolean complete=remaining.signum()==0;
        boolean overdue=!g.archived() && !complete && now.isAfter(g.targetDate());
        String status=g.archived() ? "ARCHIVED" : complete ? "COMPLETED" : "ACTIVE";
        BigDecimal percent=saved.movePointRight(2).divide(g.targetAmount(),2,RoundingMode.HALF_UP);
        if(!complete) percent=percent.min(new BigDecimal("99.99"));
        String monthly=null;
        if(!overdue && !g.archived()) {
            long months=Math.max(1,ChronoUnit.MONTHS.between(YearMonth.from(now),YearMonth.from(g.targetDate()))+1);
            monthly=remaining.divide(BigDecimal.valueOf(months),2,RoundingMode.CEILING).toPlainString();
        }
        return new Card(g.id(),g.name(),g.currency(),g.targetAmount().toPlainString(),g.targetDate(),
            saved.toPlainString(),remaining.toPlainString(),monthly,percent.stripTrailingZeros().toPlainString(),
            status,overdue,g.version(),funding);
    }
    public List<Card> list(UUID user) {
        LocalDate date=today(user);
        var byGoal=store.funding(user,null).stream().collect(Collectors.groupingBy(Funding::goalId));
        return store.list(user).stream().map(g -> card(g,byGoal.getOrDefault(g.id(),List.of()),date)).toList();
    }
    public Card get(UUID user,UUID id) {
        return card(owned(user,id),store.funding(user,id),today(user));
    }
    public History history(UUID user,UUID id,int page,int size) {
        owned(user,id);
        if(page<0 || size<1 || size>100) throw new ResponseStatusException(BAD_REQUEST,"Invalid pagination.");
        return store.history(user,id,page,size);
    }
    @Transactional
    public Card create(UUID user,UUID key,Details d) {
        lock(user);
        validDate(d);
        var earlier=store.existing(user,key);
        if(earlier.isPresent()) {
            var g=earlier.get();
            if(!g.name().equals(d.name().strip()) || g.targetAmount().compareTo(d.targetAmount())!=0 ||
                !g.targetDate().equals(d.targetDate())) throw conflict();
            return get(user,g.id());
        }
        UUID id=store.create(user,key,d);
        identity.log(user,"CREATE_GOAL");
        return get(user,id);
    }
    @Transactional
    public Card edit(UUID user,UUID id,Details d) {
        lock(user);
        validDate(d);
        if(!Objects.equals(live(user,id).version(),d.version())) throw conflict();
        store.edit(user,id,d);
        identity.log(user,"EDIT_GOAL");
        return get(user,id);
    }
    @Transactional
    public void archive(UUID user,UUID id,long version) {
        lock(user);
        if(live(user,id).version()!=version) throw conflict();
        store.archive(user,id);
        identity.log(user,"ARCHIVE_GOAL");
    }
    @Transactional
    public Card move(UUID user,UUID id,UUID key,Allocation a,Kind kind) {
        lock(user);
        var previous=store.previous(user,key);
        if(previous.isPresent()) {
            var p=previous.get();
            if(!p.goalId().equals(id) || !p.accountId().equals(a.accountId()) ||
                !p.kind().equals(kind.name()) || p.amount().compareTo(a.amount())!=0) throw conflict();
            return get(user,id);
        }
        live(user,id);
        var available=store.available(user,a.accountId()).orElseThrow(this::missing);
        if(kind==Kind.CONTRIBUTION && a.amount().compareTo(available)>0)
            throw new ResponseStatusException(UNPROCESSABLE_ENTITY,"Not enough unreserved money in this account.");
        if(kind==Kind.WITHDRAWAL && a.amount().compareTo(store.allocated(user,id,a.accountId()))>0)
            throw new ResponseStatusException(UNPROCESSABLE_ENTITY,"This withdrawal exceeds the goal funds held in this account.");
        store.append(user,id,key,a,kind,today(user));
        identity.log(user,"GOAL_"+kind.name());
        return get(user,id);
    }
}

