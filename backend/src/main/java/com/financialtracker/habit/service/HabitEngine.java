package com.financialtracker.habit.service;

import com.financialtracker.habit.dto.Habits.*;
import com.financialtracker.habit.entity.Habit;
import java.math.*;
import java.time.LocalDate;
import java.util.*;

final class HabitEngine {
    private HabitEngine() {}
    record Result(Card card,List<Slot> history) {}

    // Walk eligible periods in chronological order. An open miss never resets a run.
    static Result evaluate(Habit h,LocalDate today,Preferences prefs,boolean enabled,
                           List<Pause> pauses,Map<LocalDate,Event> events) {
        var frequency=h.frequency();
        LocalDate stop=h.archivedOn()==null ? today : h.archivedOn();
        var slots=new ArrayList<Slot>();
        int completed=0,eligible=0,run=0,longest=0;
        for(LocalDate start=frequency.start(h.startedOn()); !start.isAfter(stop); start=frequency.next(start)) {
            LocalDate end=frequency.next(start).minusDays(1);
            LocalDate first=start.isBefore(h.startedOn()) ? h.startedOn() : start;
            LocalDate last=end.isAfter(stop) ? stop : end;
            LocalDate allowed=eligibleDate(first,last,pauses);
            Event event=events.get(start);
            if(event!=null && event.completedOn().isAfter(last)) event=null;
            boolean open=!end.isBefore(stop);
            String state;
            if(event!=null) {
                completed++;
                eligible++;
                longest=Math.max(longest,++run);
                state="DONE";
            } else if(allowed==null || (open && h.status()==Status.ARCHIVED)) {
                state="SKIPPED";
            } else {
                eligible++;
                if(!open) run=0;
                state=open ? "OPEN" : "MISSED";
            }
            slots.add(new Slot(start,end,state,event,allowed));
        }
        Collections.reverse(slots);
        Slot current=slots.isEmpty() ? null : slots.getFirst();
        String percent=eligible==0 ? "0" : BigDecimal.valueOf(completed).movePointRight(2)
            .divide(BigDecimal.valueOf(eligible),1,RoundingMode.HALF_UP).stripTrailingZeros().toPlainString();
        boolean achieved=prefs.challenge()!=null && longest>=prefs.challenge();
        boolean due=enabled && h.status()==Status.ACTIVE && current!=null && current.state().equals("OPEN")
            && current.start().equals(prefs.duePeriod());
        var stats=new Stats(run,longest,completed,eligible,percent,achieved);
        var card=new Card(h.id(),h.name(),frequency,h.status(),h.rule(),h.destinationId(),prefs.destination(),
            h.minimum(),h.startedOn(),h.archivedOn(),prefs.reminder(),due,prefs.challenge(),h.version(),stats,
            current,List.copyOf(slots.subList(0,Math.min(14,slots.size()))));
        return new Result(card,slots);
    }

    // Pause intervals are sorted and half-open. A partial week/month is still eligible.
    private static LocalDate eligibleDate(LocalDate first,LocalDate last,List<Pause> pauses) {
        for(int i=pauses.size()-1;i>=0;i--) {
            Pause pause=pauses.get(i);
            if(pause.resumedOn()!=null && !last.isBefore(pause.resumedOn())) break;
            if(pause.contains(last)) last=pause.pausedOn().minusDays(1);
            if(last.isBefore(first)) return null;
        }
        return last.isBefore(first) ? null : last;
    }
}
