package com.financialtracker.habit.entity;

import com.financialtracker.habit.dto.Habits.*;
import jakarta.persistence.*;
import java.math.BigDecimal;
import java.time.*;
import java.util.UUID;

@Entity
@Table(name="habits",schema="tracker")
public class Habit {
    @Id private UUID id;
    @Column(name="user_id") private UUID userId;
    @Column(length=100) private String name;
    @Enumerated(EnumType.STRING) @Column(length=12) private Frequency frequency;
    @Enumerated(EnumType.STRING) @Column(length=12) private Status status;
    @Enumerated(EnumType.STRING) @Column(length=16) private Rule rule;
    @Column(name="destination_id") private UUID destinationId;
    @Column(precision=19,scale=2) private BigDecimal minimum;
    @Column(name="started_on") private LocalDate startedOn;
    @Column(name="archived_on") private LocalDate archivedOn;
    @Column(name="updated_at") private Instant updatedAt;
    @Version private Long version;

    protected Habit() {}
    public Habit(UUID user,Create data,LocalDate today) {
        id=UUID.randomUUID();
        userId=user;
        name=data.name().strip();
        frequency=data.frequency();
        rule=data.rule();
        destinationId=data.destinationId();
        minimum=data.minimum();
        startedOn=today;
        status=Status.ACTIVE;
        updatedAt=Instant.now();
    }
    public void change(String nextName,Status next,LocalDate today) {
        name=nextName.strip();
        status=next;
        updatedAt=Instant.now();
        if(next==Status.ARCHIVED) archivedOn=today;
    }
    public UUID id() { return id; }
    public String name() { return name; }
    public Status status() { return status; }
    public Frequency frequency() { return frequency; }
    public Rule rule() { return rule; }
    public UUID destinationId() { return destinationId; }
    public String minimum() { return minimum==null ? null : minimum.toPlainString(); }
    public LocalDate startedOn() { return startedOn; }
    public LocalDate archivedOn() { return archivedOn; }
    public Long version() { return version; }
}
