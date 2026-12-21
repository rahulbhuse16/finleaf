package com.financialtracker.feedback.dto;

import java.time.Instant;
import java.util.UUID;
import jakarta.validation.constraints.*;

public final class Feedback {
    private Feedback() {}
    public enum Kind { FEEDBACK, COMPLAINT }
    public enum Status { PENDING, IN_PROGRESS, RESOLVED }
    public record Submission(@NotNull Kind kind,@NotBlank @Size(max=120) String subject,
                             @NotBlank @Size(max=2000) String message) {}
    public record Change(@NotNull Status status,@NotNull @PositiveOrZero Long version) {}
    public record Ticket(UUID id,String kind,String subject,String message,String status,long version,
                         Instant createdAt,Instant updatedAt) {}
}
