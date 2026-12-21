package com.financialtracker.transaction.dto;

import jakarta.validation.constraints.*;
import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.*;

public final class Ledger {
    private Ledger() {}
    public enum Kind { INCOME, EXPENSE, TRANSFER }
    public enum Sort { NEWEST, OLDEST, HIGHEST, LOWEST }

    public record AccountInput(@NotBlank @Size(max=60) String name,
        @NotNull @Pattern(regexp="BANK|CASH") String kind,
        @NotNull @PositiveOrZero @Digits(integer=17,fraction=2) BigDecimal openingBalance,
        @PositiveOrZero Long version) {}
    public record Account(UUID id,String name,String kind,String currency,String openingBalance,
                          String balance,String reserved,String available,long version) {}
    public record CategoryInput(@NotBlank @Size(max=60) String name,
        @NotNull @Pattern(regexp="INCOME|EXPENSE") String kind,@PositiveOrZero Long version) {}
    public record Category(UUID id,String name,String kind,boolean archived,long version) {}

    public record EntryInput(@NotNull Kind kind,@NotNull UUID accountId,UUID destinationId,
        UUID categoryId,@NotNull @Positive @Digits(integer=17,fraction=2) BigDecimal amount,
        @NotNull LocalDate postedOn,@Size(max=240) String note,@PositiveOrZero Long version) {
        public String memo() { return note==null ? "" : note.strip(); }
    }
    public record Entry(UUID id,String kind,UUID accountId,String accountName,UUID destinationId,
        String destinationName,UUID categoryId,String categoryName,String amount,String currency,
        LocalDate postedOn,String note,long version) {}
    public record Filter(LocalDate from, LocalDate to, Kind kind, UUID categoryId, UUID accountId,
        @Size(max=120) String search, Sort sort) {}
    public record Page(List<Entry> items,long total,int page,int size,long totalPages) {}
    public record Group(String kind,String name,String amount) {}
    public record Totals(BigDecimal income,BigDecimal expenses,long entries) {}
    public record Summary(String currency,String income,String expenses,String netCashFlow,
        String savingsRate,long entries,List<Group> categories) {}
}

