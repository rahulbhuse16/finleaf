package com.financialtracker.habit.service;

import com.financialtracker.habit.dto.Habits.*;
import com.financialtracker.habit.entity.Habit;
import com.financialtracker.habit.repository.*;
import com.financialtracker.transaction.repository.LedgerStore;
import com.financialtracker.user.dto.Identity.Profile;
import com.financialtracker.user.repository.*;
import java.time.*;
import java.util.*;
import java.util.stream.Collectors;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.*;
import org.springframework.web.server.ResponseStatusException;
import static org.springframework.http.HttpStatus.*;

@Service
@Transactional(readOnly=true,isolation=Isolation.REPEATABLE_READ)
public class HabitService {
    private final HabitRepository habits;
    private final HabitStore store;
    private final IdentityStore identity;
    private final Accounts users;
    private final LedgerStore ledger;
    public HabitService(HabitRepository habits,HabitStore store,IdentityStore identity,Accounts users,LedgerStore ledger) {
        this.habits=habits;
        this.store=store;
        this.identity=identity;
        this.users=users;
        this.ledger=ledger;
    }
    private ResponseStatusException missing() { return new ResponseStatusException(NOT_FOUND,"Habit or check-in not found."); }
    private ResponseStatusException conflict(String reason) { return new ResponseStatusException(CONFLICT,reason); }
    private LocalDate today(Profile p) { return LocalDate.now(ZoneId.of(p.timezone())); }
    private Habit owned(UUID user,UUID id) { return habits.findByUserIdAndId(user,id).orElseThrow(this::missing); }
    private void lock(UUID user) {
        if(!users.lock(user).orElseThrow(this::missing).active()) throw new ResponseStatusException(FORBIDDEN,"Inactive account.");
    }
    private Habit editable(UUID user,UUID id) {
        lock(user);
        var habit=owned(user,id);
        if(habit.status()==Status.ARCHIVED) throw conflict("Archived habits are read-only.");
        return habit;
    }
    private record Snapshot(LocalDate today,boolean enabled,Map<UUID,Preferences> prefs,
            Map<UUID,List<Pause>> pauses,Map<UUID,Map<LocalDate,Event>> events) {
        HabitEngine.Result evaluate(Habit h) {
            return HabitEngine.evaluate(h,today,prefs.get(h.id()),enabled,
                pauses.getOrDefault(h.id(),List.of()),events.getOrDefault(h.id(),Map.of()));
        }
    }
    private Snapshot snapshot(UUID user,Profile p) {
        return new Snapshot(today(p),p.reminders() && p.notifications(),
            store.preferences(user).stream().collect(Collectors.toMap(Preferences::habitId,x -> x)),
            store.pauses(user).stream().collect(Collectors.groupingBy(Pause::habitId)),
            store.events(user).stream().collect(Collectors.groupingBy(Event::habitId,Collectors.toMap(Event::periodStart,x -> x))));
    }
    private HabitEngine.Result evaluate(UUID user,Habit h) {
        return snapshot(user,identity.profile(user)).evaluate(h);
    }
    public Card one(UUID user,UUID id) { return evaluate(user,owned(user,id)).card(); }
    public List<Card> activeCards(UUID user,Profile profile) {
        var snapshot=snapshot(user,profile);
        return habits.findByUserIdOrderByStartedOnDescNameAsc(user).stream()
            .filter(h -> h.status()==Status.ACTIVE)
            .map(h -> snapshot.evaluate(h).card()).toList();
    }
    public List<Card> list(UUID user) {
        var snapshot=snapshot(user,identity.profile(user));
        return habits.findByUserIdOrderByStartedOnDescNameAsc(user).stream()
            .map(h -> snapshot.evaluate(h).card()).toList();
    }
    public Summary summary(UUID user) {
        Profile profile=identity.profile(user);
        var snapshot=snapshot(user,profile);
        int active=0,paused=0,archived=0,done=0,achieved=0;
        List<String> due=new ArrayList<>();
        for(var h:habits.findByUserIdOrderByStartedOnDescNameAsc(user)) {
            if(h.status()==Status.ARCHIVED) { archived++; continue; }
            if(h.status()==Status.PAUSED) { paused++; continue; }
            active++;
            var card=snapshot.evaluate(h).card();
            if(card.current()!=null && card.current().event()!=null) done++;
            if(card.stats().achieved()) achieved++;
            if(card.due()) due.add(h.name());
        }
        return new Summary(snapshot.today(),profile.timezone(),snapshot.enabled(),active,done,paused,archived,achieved,due);
    }
    public History history(UUID user,UUID id,int page,int size) {
        if(page<0 || size<1 || size>100) throw new ResponseStatusException(BAD_REQUEST,"Invalid pagination.");
        var slots=evaluate(user,owned(user,id)).history();
        int count=slots.size();
        int first=(int)Math.min(count,(long)page*size);
        return new History(slots.subList(first,Math.min(count,first+size)),page,size,count,(count+size-1)/size);
    }
    @Transactional
    public Card create(UUID user,Create body) {
        lock(user);
        if(body.rule()==Rule.TRANSFER) {
            if(body.minimum()==null || body.destinationId()==null || !ledger.ownedAccount(user,body.destinationId()))
                throw new ResponseStatusException(BAD_REQUEST,"Choose your destination account and a positive minimum.");
        } else if(body.rule()==Rule.GOAL) {
            if(body.minimum()==null || body.destinationId()!=null)
                throw new ResponseStatusException(BAD_REQUEST,"Choose a positive savings minimum without an account.");
        } else if(body.destinationId()!=null || body.minimum()!=null)
            throw new ResponseStatusException(BAD_REQUEST,"Invalid link settings for this rule.");
        var habit=habits.saveAndFlush(new Habit(user,body,today(identity.profile(user))));
        store.configure(habit.id(),body.reminder(),body.challenge());
        identity.log(user,"CREATE_HABIT");
        return evaluate(user,habit).card();
    }
    private void revision(Habit h,long version) {
        if(h.version()!=version) throw conflict("Habit changed. Refresh before editing.");
    }
    @Transactional
    public Card edit(UUID user,UUID id,Edit body) {
        var h=editable(user,id);
        revision(h,body.version());
        if(body.status()==Status.ARCHIVED) throw new ResponseStatusException(BAD_REQUEST,"Use the archive action.");
        LocalDate now=today(identity.profile(user));
        if(h.status()!=body.status()) {
            if(body.status()==Status.PAUSED) store.pause(id,now);
            else store.resume(id,now);
        }
        h.change(body.name(),body.status(),now);
        habits.flush();
        store.configure(id,body.reminder(),body.challenge());
        identity.log(user,"EDIT_HABIT");
        return evaluate(user,h).card();
    }
    @Transactional
    public void archive(UUID user,UUID id,long version) {
        var h=editable(user,id);
        revision(h,version);
        h.change(h.name(),Status.ARCHIVED,today(identity.profile(user)));
        identity.log(user,"ARCHIVE_HABIT");
    }
    @Transactional
    public Card complete(UUID user,UUID id,LocalDate requested) {
        var h=editable(user,id);
        if(h.status()!=Status.ACTIVE) throw conflict("Resume this habit before checking in.");
        var view=snapshot(user,identity.profile(user));
        LocalDate date=requested==null ? view.today() : requested;
        if(date.isBefore(h.startedOn()) || date.isAfter(view.today()) ||
            view.pauses().getOrDefault(id,List.of()).stream().anyMatch(p -> p.contains(date)))
            throw new ResponseStatusException(BAD_REQUEST,"Choose an active date from creation through today.");
        LocalDate start=h.frequency().start(date);
        if(view.events().getOrDefault(id,Map.of()).containsKey(start)) throw conflict("Already completed for this period.");
        store.complete(id,start,date);
        identity.log(user,"COMPLETE_HABIT");
        return evaluate(user,h).card();
    }
    @Transactional
    public Card undo(UUID user,UUID id,UUID event) {
        var h=editable(user,id);
        if(store.undo(h.id(),event)!=1) throw missing();
        identity.log(user,"UNDO_HABIT");
        return evaluate(user,h).card();
    }
}


