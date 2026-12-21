package com.financialtracker.user.repository;

import com.financialtracker.user.dto.Identity.*;
import java.util.UUID;
import java.util.Optional;
import java.time.Instant;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Repository;

@Repository
public class IdentityStore {
    private final JdbcClient db;
    public IdentityStore(JdbcClient db) { this.db = db; }

    public void create(UUID user, String name) {
        db.sql("insert into tracker.user_profiles(user_id,display_name) values (?,?)")
            .params(user,name).update();
    }
    public Profile profile(UUID user) {
        return db.sql("""
            select u.id,p.display_name as name,u.email,u.role,p.currency,p.timezone,
                   p.monthly_target::text as monthly_target,p.spending_limit::text as spending_limit,p.reminders,p.notifications,
                   (exists(select 1 from tracker.financial_accounts where user_id=u.id)
                     or exists(select 1 from tracker.assets where user_id=u.id) or exists(select 1 from tracker.liabilities where user_id=u.id) or exists(select 1 from tracker.savings_goals where user_id=u.id)
                     or exists(select 1 from tracker.habits where user_id=u.id and rule='GOAL')) currency_locked
            from tracker.users u join tracker.user_profiles p on u.id=p.user_id where u.id=?
            """).param(user).query(Profile.class).single();
    }
    public void edit(UUID user, Edit e) {
        db.sql("""
            update tracker.user_profiles set display_name=?,currency=?,timezone=?,monthly_target=?,
                spending_limit=coalesce(?,spending_limit),reminders=?,notifications=?,updated_at=now() where user_id=?
            """).params(e.name().strip(),e.currency(),e.timezone(),e.monthlyTarget(),
                e.spendingLimit(),e.reminders(),e.notifications(),user).update();
    }
    public void log(UUID user, String event) {
        db.sql("insert into tracker.user_activity_logs(user_id,event) values (?,?)").params(user,event).update();
    }
    public void open(UUID session, UUID user, String digest, Instant expires) {
        db.sql("insert into tracker.refresh_tokens(id,user_id,token_hash,expires_at) values (?,?,?,?)")
            .params(session,user,digest,java.sql.Timestamp.from(expires)).update();
    }
    public record Stored(UUID id, UUID userId, java.sql.Timestamp expiresAt) {}
    public Optional<Stored> find(String digest) {
        return db.sql("""
            select id,user_id,expires_at from tracker.refresh_tokens
            where token_hash=? and revoked_at is null and expires_at>now()
            """).param(digest).query(Stored.class).optional();
    }
    public boolean rotate(UUID session, String prior, String next) {
        return db.sql("""
            update tracker.refresh_tokens set token_hash=?,rotated_at=now()
            where id=? and token_hash=? and revoked_at is null and expires_at>clock_timestamp()
            """).params(next,session,prior).update()==1;
    }
    public boolean valid(UUID session, UUID user, String role) {
        return db.sql("""
            select exists(select 1 from tracker.refresh_tokens t join tracker.users u on t.user_id=u.id
            where t.id=? and u.id=? and u.status='ACTIVE' and u.role=?
              and t.revoked_at is null and t.expires_at>now())
            """).params(session,user,role).query(Boolean.class).single();
    }
    public void close(String digest) {
        db.sql("update tracker.refresh_tokens set revoked_at=now() where token_hash=? and revoked_at is null")
            .param(digest).update();
    }
    public void revokeAll(UUID user) {
        db.sql("update tracker.refresh_tokens set revoked_at=now() where user_id=? and revoked_at is null")
            .param(user).update();
    }
}



