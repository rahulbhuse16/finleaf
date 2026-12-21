package com.financialtracker.user.entity;

import jakarta.persistence.*;
import java.util.UUID;

@Entity
@Table(name="users", schema="tracker")
public class Account {
    @Id private UUID id;
    @Column(length=254) private String email;
    @Column(name="password_hash", length=100) private String passwordHash;
    @Column(length=16) private String role;
    @Column(length=16) private String status;
    @Column(name="updated_at") private java.time.Instant updatedAt;

    protected Account() {}
    public Account(String email, String hash) {
        id = UUID.randomUUID();
        this.email = email;
        passwordHash = hash;
        role = "USER";
        status = "ACTIVE";
        updatedAt = java.time.Instant.now();
    }
    public UUID id() { return id; }
    public String hash() { return passwordHash; }
    public String role() { return role; }
    public boolean active() { return "ACTIVE".equals(status); }
    public void status(String value) { status = value; updatedAt = java.time.Instant.now(); }
    public void password(String hash) { passwordHash = hash; updatedAt = java.time.Instant.now(); }
}
