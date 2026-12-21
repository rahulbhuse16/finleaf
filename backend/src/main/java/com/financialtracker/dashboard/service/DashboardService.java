package com.financialtracker.dashboard.service;

import com.financialtracker.dashboard.dto.Dashboard.*;
import com.financialtracker.dashboard.repository.DashboardStore;
import com.financialtracker.goal.service.GoalService;
import com.financialtracker.habit.dto.Habits;
import com.financialtracker.habit.service.HabitService;
import com.financialtracker.transaction.dto.Ledger.Filter;
import com.financialtracker.transaction.repository.Reports;
import com.financialtracker.user.repository.IdentityStore;
import com.financialtracker.wealth.dto.Wealth.Period;
import com.financialtracker.wealth.repository.WealthStore;
import java.math.*;
import java.time.*;
import java.util.*;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.*;
import org.springframework.web.server.ResponseStatusException;
import static org.springframework.http.HttpStatus.BAD_REQUEST;

@Service
@Transactional(readOnly=true,isolation=Isolation.REPEATABLE_READ)
public class DashboardService {
    private final DashboardStore store;
    private final IdentityStore identity;
    private final Reports reports;
    private final HabitService habits;
    private final GoalService goals;
    private final WealthStore wealth;
    public DashboardService(DashboardStore store,IdentityStore identity,Reports reports,
                            HabitService habits,GoalService goals,WealthStore wealth) {
        this.store=store;
        this.identity=identity;
        this.reports=reports;
        this.habits=habits;
        this.goals=goals;
        this.wealth=wealth;
    }
    private YearMonth month(String value,LocalDate today) {
        if(value==null) return YearMonth.from(today);
        try {
            YearMonth m=YearMonth.parse(value);
            if(m.getYear()>=1 && !m.isAfter(YearMonth.from(today))) return m;
        } catch(DateTimeException ignored) {}
        throw new ResponseStatusException(BAD_REQUEST,"Choose a calendar month through today (YYYY-MM).");
    }
    private LocalDate today(UUID user) { return LocalDate.now(ZoneId.of(identity.profile(user).timezone())); }
    public List<Flow> flow(UUID user,String value) { return store.flow(user,month(value,today(user))); }
    public List<Spending> spending(UUID user,String value) { return store.spending(user,month(value,today(user))); }

    public Summary summary(UUID user,String value) {
        var profile=identity.profile(user);
        var today=LocalDate.now(ZoneId.of(profile.timezone()));
        var m=month(value,today);
        var trend=store.flow(user,m);
        var current=trend.getLast();
        var spending=store.spending(user,m);
        var filter=new Filter(m.atDay(1),m.atEndOfMonth(),null,null,null,null,null);
        var recent=reports.rows(user,filter,0,5);
        var balances=store.balances(user);
        var start=today.withDayOfMonth(1);
        String change=wealth.points(user,start.minusMonths(1),start,Period.MONTHLY).stream().findFirst()
            .map(p->new BigDecimal(balances.netWorth()).subtract(new BigDecimal(p.netWorth())).toPlainString()).orElse(null);

        var active=habits.activeCards(user,profile);
        var tasks=active.stream().map(h->new Habit(h.id(),h.name(),h.frequency().name(),
            h.current()!=null && h.current().event()!=null,h.due(),h.stats().current()))
            .sorted(Comparator.comparing(Habit::completed).thenComparing(Habit::due,Comparator.reverseOrder())
                .thenComparing(Habit::name)).toList();
        var targets=goals.list(user).stream().filter(g->g.status().equals("ACTIVE"))
            .map(g->new Goal(g.id(),g.name(),g.saved(),g.targetAmount(),g.percent(),g.targetDate(),g.overdue()))
            .sorted(Comparator.comparing(Goal::targetDate).thenComparing(Goal::name)).toList();
        var notes=insights(current,trend.get(4),spending,tasks,targets,change,
            m.equals(YearMonth.from(today)) ? profile.monthlyTarget() : "0");
        return new Summary(today,profile.currency(),current,trend,spending,recent,balances,change,tasks.size(),
            (int)tasks.stream().filter(Habit::completed).count(),tasks.stream().limit(5).toList(),
            calendar(today,active),targets.size(),targets.stream().limit(3).toList(),notes);
    }
    private List<Day> calendar(LocalDate today,List<Habits.Card> active) {
        Map<LocalDate,int[]> counts=new TreeMap<>();
        for(int i=13;i>=0;i--) counts.put(today.minusDays(i),new int[2]);
        for(var h:active) if(h.frequency()==Habits.Frequency.DAILY) {
            for(var slot:h.recent()) {
                var row=counts.get(slot.start());
                if(row==null || slot.state().equals("SKIPPED")) continue;
                row[1]++;
                if(slot.event()!=null) row[0]++;
            }
        }
        return counts.entrySet().stream().map(e->new Day(e.getKey(),e.getValue()[0],e.getValue()[1])).toList();
    }
    private List<Insight> insights(Flow flow,Flow previous,List<Spending> groups,List<Habit> tasks,
                                   List<Goal> targets,String change,String target) {
        List<Insight> notes=new ArrayList<>();
        var expenses=new BigDecimal(flow.expenses());
        var prior=new BigDecimal(previous.expenses());
        var saved=new BigDecimal(flow.savings());
        if(saved.signum()<0) notes.add(new Insight("transactions","Expenses exceed income for the selected month."));
        if(!groups.isEmpty()) {
            var top=groups.getFirst();
            notes.add(new Insight("transactions",top.name()+" accounts for "+top.percent()+"% of this month’s spending."));
        }
        if(prior.signum()>0 && expenses.signum()>0 && prior.compareTo(expenses)!=0) {
            var percent=expenses.subtract(prior).abs().movePointRight(2).divide(prior,2,RoundingMode.HALF_UP);
            notes.add(new Insight("transactions","Recorded spending is "+percent+"% "+
                (expenses.compareTo(prior)>0?"above":"below")+" the previous month’s total."));
        }
        if(new BigDecimal(target).signum()>0 && saved.compareTo(new BigDecimal(target))>=0)
            notes.add(new Insight("transactions","You reached your monthly savings target."));
        tasks.stream().filter(h->h.frequency().equals("DAILY") && h.streak()>=2)
            .max(Comparator.comparingInt(Habit::streak)).ifPresent(h->notes.add(
                new Insight("habits",h.name()+" has a "+h.streak()+"-day streak.")));
        targets.stream().filter(g->g.overdue() || new BigDecimal(g.saved()).signum()>0).findFirst()
            .ifPresent(g->notes.add(new Insight("goals",g.name()+(g.overdue()?" is past its target date.":" is "+g.percent()+"% funded."))));
        if(change!=null && new BigDecimal(change).signum()!=0)
            notes.add(new Insight("wealth","Net worth has "+(change.startsWith("-")?"fallen":"risen")+" since last month’s last snapshot."));
        return notes;
    }
}
