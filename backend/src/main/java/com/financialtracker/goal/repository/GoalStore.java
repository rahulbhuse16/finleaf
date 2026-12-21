package com.financialtracker.goal.repository;

import com.financialtracker.goal.dto.Goals.*;
import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.*;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Repository;

@Repository
public class GoalStore {
    public record Goal(UUID id,String name,String currency,BigDecimal targetAmount,LocalDate targetDate,
                       boolean archived,long version) {}
    public record Prior(UUID goalId,UUID accountId,BigDecimal amount,String kind) {}
    private final JdbcClient db;
    public GoalStore(JdbcClient db) { this.db=db; }

    private static final String GOALS="""
        select id,name,currency,target_amount,target_date,archived_at is not null as archived,version
        from tracker.savings_goals where user_id=?
        """;
    public List<Goal> list(UUID user) {
        return db.sql(GOALS+" order by archived_at nulls first,target_date,created_at,id")
            .param(user).query(Goal.class).list();
    }
    public Optional<Goal> get(UUID user,UUID id) {
        return db.sql(GOALS+" and id=?").params(user,id).query(Goal.class).optional();
    }
    public Optional<Goal> existing(UUID user,UUID key) {
        return db.sql(GOALS+" and request_id=?").params(user,key).query(Goal.class).optional();
    }
    public List<Funding> funding(UUID user,UUID id) {
        var query=db.sql("""
            select x.goal_id,x.account_id,a.name account_name,x.allocated::text allocated
            from tracker.goal_allocations x join tracker.financial_accounts a on a.id=x.account_id
            where x.user_id=? and x.allocated>0
            """+(id==null ? "" : " and x.goal_id=?")+" order by a.name").param(user);
        if(id!=null) query.param(id);
        return query.query(Funding.class).list();
    }
    public UUID create(UUID user,UUID key,Details d) {
        return db.sql("""
            insert into tracker.savings_goals(user_id,currency,request_id,name,target_amount,target_date)
            select user_id,currency,?,?,?,? from tracker.user_profiles where user_id=? returning id
            """).params(key,d.name().strip(),d.targetAmount(),d.targetDate(),user).query(UUID.class).single();
    }
    public void edit(UUID user,UUID id,Details d) {
        db.sql("""
            update tracker.savings_goals set name=?,target_amount=?,target_date=?,updated_at=now(),version=version+1
            where user_id=? and id=?
            """).params(d.name().strip(),d.targetAmount(),d.targetDate(),user,id).update();
    }
    public void archive(UUID user,UUID id) {
        db.sql("""
            update tracker.savings_goals set archived_at=now(),updated_at=now(),version=version+1
            where user_id=? and id=?
            """).params(user,id).update();
    }
    public Optional<Prior> previous(UUID user,UUID key) {
        return db.sql("""
            select goal_id,account_id,amount,kind from tracker.goal_contributions
            where user_id=? and request_id=?
            """).params(user,key).query(Prior.class).optional();
    }
    public Optional<BigDecimal> available(UUID user,UUID account) {
        return db.sql("select available from tracker.account_funds where user_id=? and id=?")
            .params(user,account).query(BigDecimal.class).optional();
    }
    public BigDecimal allocated(UUID user,UUID id,UUID account) {
        return db.sql("""
            select allocated from tracker.goal_allocations where user_id=? and goal_id=? and account_id=?
            """).params(user,id,account).query(BigDecimal.class).optional().orElse(BigDecimal.ZERO);
    }
    public void append(UUID user,UUID id,UUID key,Allocation a,Kind kind,LocalDate date) {
        db.sql("""
            insert into tracker.goal_contributions(user_id,goal_id,account_id,kind,amount,posted_on,request_id)
            values(?,?,?,?,?,?,?)
            """).params(user,id,a.accountId(),kind.name(),a.amount(),date,key).update();
        db.sql("update tracker.savings_goals set version=version+1,updated_at=now() where user_id=? and id=?")
            .params(user,id).update();
    }
    public History history(UUID user,UUID id,int page,int size) {
        long total=db.sql("select count(*) from tracker.goal_contributions where user_id=? and goal_id=?")
            .params(user,id).query(Long.class).single();
        var rows=db.sql("""
            select c.id,c.account_id,a.name account_name,c.kind,c.amount::text amount,c.posted_on,c.created_at
            from tracker.goal_contributions c join tracker.financial_accounts a on c.account_id=a.id
            where c.user_id=? and c.goal_id=? order by c.created_at desc,c.id limit ? offset ?
            """).params(user,id,size,(long)page*size).query(Movement.class).list();
        return new History(rows,total,page,size,(total+size-1)/size);
    }
}
