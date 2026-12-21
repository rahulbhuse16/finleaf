package com.financialtracker.habit.repository;

import java.time.*;
import java.util.*;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Repository;
import com.financialtracker.habit.dto.Habits.*;

@Repository
public class HabitStore {
    private final JdbcClient db;
    public HabitStore(JdbcClient db) { this.db=db; }

    public List<Pause> pauses(UUID user) {
        return db.sql("""
            select p.habit_id,p.paused_on,p.resumed_on from tracker.habit_pauses p
            join tracker.habits h on h.id=p.habit_id where h.user_id=? order by p.paused_on
            """).param(user).query(Pause.class).list();
    }
    public List<Event> events(UUID user) {
        return db.sql("""
            select habit_id,period_start,completed_on,id,source from tracker.habit_events where user_id=?
            """).param(user).query(Event.class).list();
    }
    public List<Preferences> preferences(UUID user) {
        return db.sql("""
            select h.id habit_id,r.remind_at reminder,r.due_period,c.target_periods challenge,a.name destination
            from tracker.habits h left join tracker.habit_reminders r on r.habit_id=h.id
            left join tracker.financial_challenges c on c.habit_id=h.id
            left join tracker.financial_accounts a on a.id=h.destination_id where h.user_id=?
            """).param(user).query(Preferences.class).list();
    }
    public void configure(UUID id,LocalTime time,Integer target) {
        if(time==null) db.sql("delete from tracker.habit_reminders where habit_id=?").param(id).update();
        else db.sql("""
            insert into tracker.habit_reminders(habit_id,remind_at) values(?,?)
            on conflict(habit_id) do update set remind_at=excluded.remind_at,due_period=null
            """).params(id,time).update();
        if(target==null) db.sql("delete from tracker.financial_challenges where habit_id=?").param(id).update();
        else db.sql("""
            insert into tracker.financial_challenges(habit_id,target_periods) values(?,?)
            on conflict(habit_id) do update set target_periods=excluded.target_periods
            """).params(id,target).update();
    }
    public void pause(UUID id,LocalDate date) {
        db.sql("insert into tracker.habit_pauses(habit_id,paused_on) values(?,?)").params(id,date).update();
    }
    public void resume(UUID id,LocalDate date) {
        db.sql("""
            update tracker.habit_pauses set resumed_on=greatest(paused_on,?)
            where habit_id=? and resumed_on is null
            """).params(date,id).update();
    }
    public void complete(UUID id,LocalDate start,LocalDate date) {
        db.sql("insert into tracker.habit_completions(habit_id,period_start,completed_on) values(?,?,?)")
            .params(id,start,date).update();
    }
    public int undo(UUID habit,UUID event) {
        return db.sql("delete from tracker.habit_completions where habit_id=? and id=?").params(habit,event).update();
    }
    public int markDue() {
        return db.sql("""
            with ready as (
              select r.id,tracker.period_start(h.frequency,local_now::date) as period
              from tracker.habit_reminders r join tracker.habits h on h.id=r.habit_id
              join tracker.users u on u.id=h.user_id
              join tracker.user_profiles p on p.user_id=u.id
              cross join lateral (select now() at time zone p.timezone local_now) clock
              where u.status='ACTIVE' and h.status='ACTIVE' and p.reminders and p.notifications
              and local_now::date>=h.started_on and local_now::time>=r.remind_at
              and r.due_period is distinct from tracker.period_start(h.frequency,local_now::date)
              order by r.id limit 500 for update of r skip locked
            )
            update tracker.habit_reminders r set due_period=ready.period from ready where r.id=ready.id
            """).update();
    }
}
