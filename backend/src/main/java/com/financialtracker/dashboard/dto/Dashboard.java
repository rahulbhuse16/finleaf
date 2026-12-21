package com.financialtracker.dashboard.dto;

import com.financialtracker.transaction.dto.Ledger.Entry;
import java.time.LocalDate;
import java.util.*;

public final class Dashboard {
    private Dashboard() {}
    public record Flow(String month,String income,String expenses,String savings,String savingsRate) {}
    public record Spending(String name,String amount,String percent) {}
    public record Balances(String availableCash,String reserved,String investments,String netWorth) {}
    public record Habit(UUID id,String name,String frequency,boolean completed,boolean due,int streak) {}
    public record Day(LocalDate date,int completed,int eligible) {}
    public record Goal(UUID id,String name,String saved,String targetAmount,String percent,LocalDate targetDate,boolean overdue) {}
    public record Insight(String topic,String text) {}
    public record Summary(LocalDate today,String currency,Flow selected,List<Flow> cashFlow,
        List<Spending> spending,List<Entry> recent,Balances balances,String wealthChange,
        int activeHabits,int completedHabits,List<Habit> habits,List<Day> calendar,
        int activeGoals,List<Goal> goals,List<Insight> insights) {}
}
