package com.financialtracker.habit.dto;

import java.math.BigDecimal;
import java.time.*;
import java.time.temporal.TemporalAdjusters;
import java.util.*;
import jakarta.validation.constraints.*;

public final class Habits {
    private Habits() {}
    public enum Frequency {
        DAILY, WEEKLY, MONTHLY;
        public LocalDate start(LocalDate date) {
            return switch(this) {
                case DAILY -> date;
                case WEEKLY -> date.with(TemporalAdjusters.previousOrSame(DayOfWeek.MONDAY));
                case MONTHLY -> date.withDayOfMonth(1);
            };
        }
        public LocalDate next(LocalDate start) {
            return switch(this) {
                case DAILY -> start.plusDays(1);
                case WEEKLY -> start.plusWeeks(1);
                case MONTHLY -> start.plusMonths(1);
            };
        }
    }
    public enum Status { ACTIVE, PAUSED, ARCHIVED }
    public enum Rule { MANUAL, EXPENSE, INCOME, TRANSFER, GOAL }
    public record Create(@NotBlank @Size(max=100) String name,@NotNull Frequency frequency,
        @NotNull Rule rule, UUID destinationId,
        @Positive @Digits(integer=17,fraction=2) BigDecimal minimum,LocalTime reminder,
        @Min(2) @Max(365) Integer challenge) {}
    public record Edit(@NotBlank @Size(max=100) String name,@NotNull Status status,
        LocalTime reminder,@Min(2) @Max(365) Integer challenge,@NotNull @PositiveOrZero Long version) {}
    public record CheckIn(LocalDate date) {}
    public record Pause(UUID habitId,LocalDate pausedOn,LocalDate resumedOn) {
        public boolean contains(LocalDate day) {
            return !day.isBefore(pausedOn) && (resumedOn==null || day.isBefore(resumedOn));
        }
    }
    public record Event(UUID habitId,LocalDate periodStart,LocalDate completedOn,UUID id,String source) {}
    public record Preferences(UUID habitId,LocalTime reminder,LocalDate duePeriod,Integer challenge,String destination) {}
    public record Slot(LocalDate start,LocalDate end,String state,Event event,LocalDate checkInDate) {}
    public record Stats(int current,int longest,int completed,int eligible,String percent,boolean achieved) {}
    public record Card(UUID id,String name,Frequency frequency,Status status,Rule rule,UUID destinationId,
        String destination,String minimum,LocalDate startedOn,LocalDate archivedOn,LocalTime reminder,
        boolean due,Integer challenge,long version,Stats stats,Slot current,List<Slot> recent) {}
    public record History(List<Slot> items,int page,int size,int total,int totalPages) {}
    public record Summary(LocalDate today,String timezone,boolean remindersEnabled,int active,
        int done,int paused,int archived,int achieved,List<String> due) {}
}

