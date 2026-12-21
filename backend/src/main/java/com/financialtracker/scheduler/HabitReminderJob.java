package com.financialtracker.scheduler;

import com.financialtracker.habit.repository.HabitStore;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;

@Component
public class HabitReminderJob {
    private final HabitStore store;
    public HabitReminderJob(HabitStore store) { this.store=store; }

    @Scheduled(fixedDelay=30000)
    public void markDue() {
        for(int batch=0;batch<10;batch++) {
            if(store.markDue()<500) break;
        }
    }
}
