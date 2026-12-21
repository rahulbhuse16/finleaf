package com.financialtracker.wealth.repository;

import com.financialtracker.wealth.dto.Wealth.*;
import java.time.LocalDate;
import java.util.*;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Repository;

@Repository
public class WealthStore {
    private final JdbcClient db;
    public WealthStore(JdbcClient db) { this.db=db; }
    // Only the server-side Book enum supplies identifiers.
    private String select(Book book) {
        return "select id,name,category,amount::text as amount,version,archived from tracker."+book.table+" where user_id=?";
    }
    public List<Item> list(UUID user,Book book,boolean archived) {
        return db.sql(select(book)+" and archived=? order by amount::numeric desc,name,id")
            .params(user,archived).query(Item.class).list();
    }
    public Optional<Item> item(UUID user,Book book,UUID id) {
        return db.sql(select(book)+" and id=?").params(user,id).query(Item.class).optional();
    }
    public List<Item> accounts(UUID user) {
        return db.sql("select id,name,kind category,balance::text amount,version,false archived from tracker.account_funds where user_id=? order by name")
            .param(user).query(Item.class).list();
    }
    public boolean taken(UUID user,Book book,String name,UUID id) {
        String sources=book==Book.ASSET ? "source<>'LIABILITY'" : "source='LIABILITY'";
        return db.sql("select exists(select from tracker.wealth_items where user_id=? and lower(name)=lower(?) and id is distinct from ? and "+sources+")")
            .param(user).param(name).param(3,id,java.sql.Types.OTHER).query(Boolean.class).single();
    }
    public Item save(UUID user,Book book,Item old,Details d) {
        UUID id;
        if(old==null) {
            id=db.sql("insert into tracker."+book.table+"(user_id,currency,name,category,amount) "+
                "select user_id,currency,?,?,? from tracker.user_profiles where user_id=? returning id")
                .params(d.name().strip(),d.category(),d.amount(),user).query(UUID.class).single();
        } else {
            id=old.id();
            db.sql("update tracker."+book.table+" set name=?,category=?,amount=?,version=version+1 where user_id=? and id=?")
                .params(d.name().strip(),d.category(),d.amount(),user,id).update();
        }
        if(old==null || d.amount().compareTo(new java.math.BigDecimal(old.amount()))!=0)
            db.sql("insert into tracker."+book.history+"(user_id,item_id,amount,version) "+
                "select user_id,id,amount,version from tracker."+book.table+" where user_id=? and id=?")
                .params(user,id).update();
        return item(user,book,id).orElseThrow();
    }
    public void archive(UUID user,Book book,UUID id) {
        db.sql("update tracker."+book.table+" set archived=true,version=version+1 where user_id=? and id=?")
            .params(user,id).update();
    }
    public List<Value> values(UUID user,Book book,UUID id) {
        return db.sql("select recorded_at,amount::text from tracker."+book.history+" where user_id=? and item_id=? order by version desc")
            .params(user,id).query(Value.class).list();
    }
    public void capture(UUID user,LocalDate day) {
        db.sql("select tracker.capture_wealth(?,?)").params(user,day).query().listOfRows();
    }
    public void captureMissing() {
        db.sql("""
            insert into tracker.wealth_snapshots(user_id,day,total_assets,total_liabilities)
            select p.user_id,d.day,coalesce(t.total_assets,0.00),coalesce(t.total_liabilities,0.00)
            from tracker.user_profiles p join tracker.users u on u.id=p.user_id
            join pg_timezone_names z on z.name=p.timezone
            cross join lateral (select (now() at time zone z.name)::date as day) d
            left join tracker.wealth_totals t on t.user_id=p.user_id
            where u.status='ACTIVE' and (t.user_id is not null or exists
                (select from tracker.wealth_snapshots s where s.user_id=p.user_id))
            and not exists(select from tracker.wealth_snapshots s where s.user_id=p.user_id and s.day=d.day)
            on conflict(user_id,day) do nothing
            """).update();
    }
    public Point current(UUID user,LocalDate today) {
        return db.sql("""
            select cast(? as date) as day,coalesce(total_assets,0.00)::text total_assets,
                coalesce(total_liabilities,0.00)::text total_liabilities,
                coalesce(total_assets-total_liabilities,0.00)::text net_worth
            from (select cast(? as uuid) id) u left join tracker.wealth_totals t on t.user_id=u.id
            """).params(today,user).query(Point.class).single();
    }
    public List<Point> points(UUID user,LocalDate from,LocalDate until,Period period) {
        String unit=switch(period){ case DAILY -> "day"; case MONTHLY -> "month"; case YEARLY -> "year"; };
        return db.sql("""
            select distinct on (date_trunc('%1$s',day::timestamp)) day,total_assets::text,total_liabilities::text,net_worth::text
            from tracker.wealth_snapshots where user_id=? and day>=? and day<?
            order by date_trunc('%1$s',day::timestamp),day desc
            """.formatted(unit))
            .params(user,from,until).query(Point.class).list();
    }
    public List<Slice> slices(UUID user,String group) {
        String filter=switch(group) {
            case "assets" -> "source<>'LIABILITY'";
            case "investments" -> "category in ('FIXED_DEPOSITS','MUTUAL_FUNDS','STOCKS','GOLD','REAL_ESTATE')";
            default -> "source='LIABILITY'";
        };
        return db.sql("""
            select category,sum(amount)::text amount,
              round(sum(amount)*100/sum(sum(amount)) over (),2)::text as percent
            from tracker.wealth_items where user_id=? and amount>0 and %s
            group by category order by sum(amount) desc,category
            """.formatted(filter)).param(user).query(Slice.class).list();
    }
}


