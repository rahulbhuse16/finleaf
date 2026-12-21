package com.financialtracker.habit.local;

import com.financialtracker.habit.dto.Habits.*;
import com.financialtracker.habit.entity.Habit;
import com.financialtracker.habit.repository.*;
import com.financialtracker.user.repository.*;
import java.time.*;
import java.util.UUID;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.*;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.context.annotation.Profile;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

@Component
@Profile("local & !prod")
@ConditionalOnProperty(name="demo.habits")
public class LocalHabits implements ApplicationRunner {
    private final UUID user;
    private final Accounts users;
    private final IdentityStore identity;
    private final HabitRepository habits;
    private final HabitStore store;
    public LocalHabits(@Value("${demo.habits}") UUID user,Accounts users,IdentityStore identity,
                       HabitRepository habits,HabitStore store) {
        this.user=user;
        this.users=users;
        this.identity=identity;
        this.habits=habits;
        this.store=store;
    }
    @Override
    @Transactional
    public void run(ApplicationArguments args) {
        if(users.lock(user).filter(a -> a.active() && a.role().equals("USER")).isEmpty()
            || !habits.findByUserIdOrderByStartedOnDescNameAsc(user).isEmpty()) return;
        var today=LocalDate.now(ZoneId.of(identity.profile(user).timezone()));
        var daily=example("Record daily expenses",Frequency.DAILY,today.minusDays(41),7);
        store.pause(daily,today.minusDays(12));
        store.resume(daily,today.minusDays(9));
        for(int i=41;i>=1;i--) {
            if(i>=10 && i<=12 || i==37 || i==29 || i==22 || i==15 || i==7) continue;
            var date=today.minusDays(i);
            store.complete(daily,date,date);
        }
        var monday=Frequency.WEEKLY.start(today);
        var weekly=example("Review weekly spending",Frequency.WEEKLY,monday.minusWeeks(8),4);
        for(int i=8;i>=1;i--) if(i!=5) {
            var week=monday.minusWeeks(i);
            store.complete(weekly,week,week.plusDays(5));
        }
        var first=today.withDayOfMonth(1);
        var monthly=example("Plan next month’s budget",Frequency.MONTHLY,first.minusMonths(6),6);
        for(int i=6;i>=0;i--) {
            var month=first.minusMonths(i);
            store.complete(monthly,month,i==0 ? today : month.plusMonths(1).minusDays(1));
        }
    }
    private UUID example(String name,Frequency frequency,LocalDate first,int target) {
        var input=new Create(name,frequency,Rule.MANUAL,null,null,null,target);
        var h=habits.saveAndFlush(new Habit(user,input,first));
        store.configure(h.id(),null,target);
        return h.id();
    }
}
