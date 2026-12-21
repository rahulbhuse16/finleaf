package com.financialtracker.admin.dto;

import java.time.Instant;
import java.util.UUID;

public final class Admin {
    private Admin() {}
    public enum Status { ACTIVE, SUSPENDED }
    public record Member(UUID id,String name,String email,String role,String status,Instant createdAt,Instant lastLogin) {}
    public record Metrics(long registered,long active,long suspended,long activeHabits,String habitRate,
                          long completedGoals,long goals,String goalRate,long pendingFeedback,long dailyActive) {}
    public record Usage(String month,long registrations,long monthlyActive,long transactions,long registered,String engagement) {}
}
