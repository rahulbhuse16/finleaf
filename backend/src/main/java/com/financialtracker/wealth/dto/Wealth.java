package com.financialtracker.wealth.dto;

import java.math.BigDecimal;
import java.time.*;
import java.util.*;
import jakarta.validation.constraints.*;

public final class Wealth {
    private Wealth() {}
    public enum Book {
        ASSET("assets","asset_valuations","FIXED_DEPOSITS","MUTUAL_FUNDS","STOCKS","GOLD","REAL_ESTATE","OTHER_ASSETS"),
        LIABILITY("liabilities","liability_valuations","PERSONAL_LOAN","EDUCATION_LOAN","CREDIT_CARD_DEBT","HOME_LOAN","OTHER_LIABILITIES");
        public final String table,history;
        public final Set<String> categories;
        Book(String table,String history,String... categories) {
            this.table=table;
            this.history=history;
            this.categories=Set.of(categories);
        }
    }
    public record Details(@NotBlank @Size(max=100) String name,@NotBlank String category,
        @NotNull @PositiveOrZero @Digits(integer=17,fraction=2) BigDecimal amount,@PositiveOrZero Long version) {}
    public record Update(@NotNull @PositiveOrZero @Digits(integer=17,fraction=2) BigDecimal amount,
                         @NotNull @PositiveOrZero Long version) {}
    public record Item(UUID id,String name,String category,String amount,long version,boolean archived) {}
    public record Value(Instant recordedAt,String amount) {}
    public record Point(LocalDate day,String totalAssets,String totalLiabilities,String netWorth) {}
    public record Slice(String category,String amount,String percent) {}
    public record Allocation(List<Slice> assets,List<Slice> investments,List<Slice> liabilities) {}
    public record Summary(String currency,Point current,Point previous,String growth,String growthPercent,
                          List<Item> accounts,Allocation allocation) {}
    public enum Period { DAILY, MONTHLY, YEARLY }
}
