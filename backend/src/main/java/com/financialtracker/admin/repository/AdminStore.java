package com.financialtracker.admin.repository;

import com.financialtracker.admin.dto.Admin.*;
import com.financialtracker.common.PageResult;
import java.util.*;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Repository;
import org.springframework.transaction.annotation.*;
import org.springframework.web.server.ResponseStatusException;
import static org.springframework.http.HttpStatus.*;

@Repository
@Transactional(readOnly=true,isolation=Isolation.REPEATABLE_READ)
public class AdminStore {
    private final JdbcClient db;
    public AdminStore(JdbcClient db) { this.db=db; }
    private static final String MEMBER="""
        select u.id,p.display_name as name,u.email,u.role,u.status,u.created_at,
        (select max(l.created_at) from tracker.user_activity_logs l where l.user_id=u.id and event='LOGIN') last_login
        """;
    private static final String USERS=" from tracker.users u join tracker.user_profiles p on p.user_id=u.id where u.role='USER'";
    private static final String MEANINGFUL="""
        l.event not in ('REGISTER','LOGIN','STATUS_ACTIVE','STATUS_SUSPENDED','REVIEW_FEEDBACK')
        """;
    public Member member(UUID id) {
        return db.sql(MEMBER+USERS+" and u.id=?").param(id).query(Member.class).optional()
            .orElseThrow(()->new ResponseStatusException(NOT_FOUND,"Member not found."));
    }
    public PageResult<Member> users(String search,Status status,int page,int size) {
        long offset=PageResult.offset(page,size);
        if(search.length()>120) throw new ResponseStatusException(BAD_REQUEST,"Search is limited to 120 characters.");
        String scope=USERS+" and strpos(lower(concat_ws(' ',p.display_name,u.email)),lower(:term))>0";
        var args=new HashMap<String,Object>();
        args.put("term",search.strip());
        if(status!=null) { scope+=" and u.status=:status"; args.put("status",status.name()); }
        long total=db.sql("select count(*)"+scope).params(args).query(Long.class).single();
        var items=db.sql(MEMBER+scope+" order by u.created_at desc,u.id limit :size offset :offset")
            .params(args).param("size",size).param("offset",offset).query(Member.class).list();
        return new PageResult<>(items,total,page,size);
    }
    public Metrics metrics() {
        return db.sql("""
            with members as (select id,status from tracker.users where role='USER'),
            habit_stats as (
                select h.id,avg(a.completed::int) rate from tracker.habits h join members m on h.user_id=m.id
                left join tracker.active_habit_periods a on a.habit_id=h.id
                where h.status='ACTIVE' group by h.id
            ), goals as (select g.* from tracker.goal_progress g join members m on g.user_id=m.id)
            select count(*) as registered,count(*) filter(where status='ACTIVE') as active,
                count(*) filter(where status='SUSPENDED') as suspended,
                (select count(*) from habit_stats) as active_habits,
                (select round(avg(rate)*100,2)::text from habit_stats) as habit_rate,
                (select count(*) from goals where saved>=target_amount) as completed_goals,
                (select count(*) from goals) as goals,
                (select round(avg(least(1,saved/target_amount))*100,2)::text from goals) as goal_rate,
                (select count(*) from tracker.user_feedback where status<>'RESOLVED') as pending_feedback,
                (select count(distinct l.user_id) from tracker.user_activity_logs l join members m on m.id=l.user_id
                  where l.created_at>=date_trunc('day',now(),'UTC') and %s) as daily_active
            from members
            """.formatted(MEANINGFUL)).query(Metrics.class).single();
    }
    public List<Usage> analytics() {
        return db.sql("""
            with bounds as (select date_trunc('month',now() at time zone 'UTC') as current_month),
            months as (
                select generate_series(current_month-interval '5 months',current_month,interval '1 month') as m from bounds
            ), members as (select id,created_at from tracker.users where role='USER'),
            population as (
                select m,count(id) registered,count(id) filter(where created_at>=m at time zone 'UTC') registrations
                from months left join members on created_at<(m+interval '1 month') at time zone 'UTC' group by m
            ), activity as (
                select date_trunc('month',l.created_at at time zone 'UTC') as m,
                  count(distinct l.user_id) as engaged,count(*) filter(where l.event='CREATE_TRANSACTION') as submissions
                from tracker.user_activity_logs l join members u on u.id=l.user_id
                where l.created_at>=(select min(m) from months) at time zone 'UTC' and %s group by 1
            )
            select to_char(p.m,'YYYY-MM') as month,p.registrations,coalesce(a.engaged,0) as monthly_active,
                coalesce(a.submissions,0) as transactions,p.registered,
                round(coalesce(a.engaged,0)*100.0/nullif(p.registered,0),2)::text engagement
            from population p left join activity a using(m) order by p.m
            """.formatted(MEANINGFUL)).query(Usage.class).list();
    }
}
