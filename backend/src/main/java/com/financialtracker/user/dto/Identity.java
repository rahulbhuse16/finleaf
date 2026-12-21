package com.financialtracker.user.dto;

import java.math.BigDecimal;
import java.util.UUID;
import jakarta.validation.constraints.*;

public final class Identity {
    private Identity() {}
    public record Registration(@NotBlank @Size(max=80) String name,
        @NotBlank @Email @Size(max=254) String email,
        @NotBlank @Size(min=12,max=72) String password) {}
    public record Login(@NotBlank @Email @Size(max=254) String email,
        @NotBlank @Size(max=72) String password) {}
    public record Profile(UUID id, String name, String email, String role, String currency,
        String timezone, String monthlyTarget, String spendingLimit, boolean reminders, boolean notifications, boolean currencyLocked) {}
    public record Edit(@NotBlank @Size(max=80) String name,
        @NotBlank @Pattern(regexp="[A-Z]{3}") String currency,
        @NotBlank @Size(max=64) String timezone,
        @NotNull @PositiveOrZero @Digits(integer=17,fraction=2) BigDecimal monthlyTarget,
        @PositiveOrZero @Digits(integer=17,fraction=2) BigDecimal spendingLimit,
        @NotNull Boolean reminders, @NotNull Boolean notifications) {}
    public record Password(@NotBlank @Size(max=72) String currentPassword,
        @NotBlank @Size(min=12,max=72) String newPassword) {}
    public record Status(@NotNull @Pattern(regexp="ACTIVE|SUSPENDED") String status) {}
    public record Session(String accessToken, long expiresIn, Profile user) {}
}


