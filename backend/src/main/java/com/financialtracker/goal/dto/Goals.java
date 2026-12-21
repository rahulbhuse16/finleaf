package com.financialtracker.goal.dto;

import jakarta.validation.constraints.*;
import java.math.BigDecimal;
import java.time.*;
import java.util.*;

public final class Goals {
    private Goals() {}
    public enum Kind { CONTRIBUTION, WITHDRAWAL }
    public record Details(@NotBlank @Size(max=100) String name,
        @NotNull @Positive @Digits(integer=17,fraction=2) BigDecimal targetAmount,
        @NotNull LocalDate targetDate,@PositiveOrZero Long version) {}
    public record Allocation(@NotNull UUID accountId,
        @NotNull @Positive @Digits(integer=17,fraction=2) BigDecimal amount) {}
    public record Funding(UUID goalId,UUID accountId,String accountName,String allocated) {}
    public record Card(UUID id,String name,String currency,String targetAmount,LocalDate targetDate,
        String saved,String remaining,String monthlyRequired,String percent,String status,
        boolean overdue,long version,List<Funding> funding) {}
    public record Movement(UUID id,UUID accountId,String accountName,String kind,String amount,
        LocalDate postedOn,Instant createdAt) {}
    public record History(List<Movement> items,long total,int page,int size,long totalPages) {}
}
