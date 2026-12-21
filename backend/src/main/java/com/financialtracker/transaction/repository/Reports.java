package com.financialtracker.transaction.repository;

import com.financialtracker.transaction.dto.Ledger.*;
import java.util.*;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Repository;

@Repository
public class Reports {
    private final JdbcClient db;
    public Reports(JdbcClient db) { this.db=db; }

    private static final String SELECT="""
        select id,kind,account_id,account_name,destination_id,destination_name,category_id,
          category_name,amount::text as amount,currency,posted_on,note,version
        """;
    public Optional<Entry> entry(UUID user,UUID id) {
        return db.sql(SELECT+" from tracker.ledger where user_id=? and id=?")
            .params(user,id).query(Entry.class).optional();
    }

    private record Where(String sql,Map<String,Object> args) {}
    private Where scope(UUID user,Filter f) {
        String sql=" from tracker.ledger l where user_id=:user";
        Map<String,Object> args=new HashMap<>();
        args.put("user",user);
        if(f.from()!=null) { sql+=" and posted_on>=:start"; args.put("start",f.from()); }
        if(f.to()!=null) { sql+=" and posted_on<=:endDate"; args.put("endDate",f.to()); }
        if(f.kind()!=null) { sql+=" and kind=:kind"; args.put("kind",f.kind().name()); }
        if(f.categoryId()!=null) { sql+=" and category_id=:cat"; args.put("cat",f.categoryId()); }
        if(f.accountId()!=null) {
            sql+=" and (account_id=:account or destination_id=:account)";
            args.put("account",f.accountId());
        }
        if(f.search()!=null && !f.search().isBlank()) {
            sql+=" and strpos(lower(concat_ws(' ',note,category_name,account_name,destination_name)),lower(:term))>0";
            args.put("term",f.search().strip());
        }
        return new Where(sql,args);
    }
    private String ordered(Filter filter) {
        return " order by "+switch(filter.sort()==null ? Sort.NEWEST : filter.sort()) {
            case NEWEST -> "posted_on desc,created_at desc,id";
            case OLDEST -> "posted_on,created_at,id";
            case HIGHEST -> "l.amount desc,posted_on desc,id";
            case LOWEST -> "l.amount,posted_on desc,id";
        };
    }
    public List<Entry> rows(UUID user,Filter f,long offset,int size) {
        var w=scope(user,f);
        return db.sql(SELECT+w.sql()+ordered(f)+" limit :limit offset :offset")
            .params(w.args()).param("offset",offset).param("limit",size).query(Entry.class).list();
    }
    public long count(UUID user,Filter f) {
        var w=scope(user,f);
        return db.sql("select count(*)"+w.sql()).params(w.args()).query(Long.class).single();
    }
    public Totals totals(UUID user,Filter f) {
        var w=scope(user,f);
        return db.sql("""
            select coalesce(sum(amount) filter(where kind='INCOME'),0) income,
              coalesce(sum(amount) filter(where kind='EXPENSE'),0) expenses,count(*) entries
            """+w.sql()).params(w.args()).query(Totals.class).single();
    }
    public List<Group> groups(UUID user,Filter f) {
        var w=scope(user,f);
        return db.sql("select kind,category_name as name,sum(amount)::text as amount"+w.sql()+
            " and kind<>'TRANSFER' group by kind,category_name order by kind,sum(l.amount) desc,category_name")
            .params(w.args()).query(Group.class).list();
    }
}
