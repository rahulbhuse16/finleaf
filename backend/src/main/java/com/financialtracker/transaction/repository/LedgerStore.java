package com.financialtracker.transaction.repository;

import com.financialtracker.transaction.dto.Ledger.*;
import java.util.*;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Repository;

@Repository
public class LedgerStore {
    private final JdbcClient db;
    public LedgerStore(JdbcClient db) { this.db=db; }

    public boolean assetName(UUID user,String name) {
        return db.sql("select exists(select from tracker.assets where user_id=? and lower(name)=lower(?) and not archived)")
            .params(user,name).query(Boolean.class).single();
    }

    public List<Account> accounts(UUID user) {
        return db.sql("""
            select a.id,a.name,a.kind,a.currency,a.opening_balance::text opening_balance,
              a.balance::text balance,a.reserved::text reserved,a.available::text available,a.version
            from tracker.account_funds a join tracker.financial_accounts f on f.id=a.id
            where a.user_id=? order by f.created_at,a.id
            """).param(user).query(Account.class).list();
    }
    public boolean underfunded(UUID user) {
        return db.sql("select exists(select 1 from tracker.account_funds where user_id=? and available<0)")
            .param(user).query(Boolean.class).single();
    }
    public UUID addAccount(UUID user,AccountInput a) {
        return db.sql("""
            insert into tracker.financial_accounts(user_id,currency,name,kind,opening_balance)
            select user_id,currency,?,?,? from tracker.user_profiles where user_id=? returning id
            """).params(a.name().strip(),a.kind(),a.openingBalance(),user).query(UUID.class).single();
    }
    public int editAccount(UUID user,UUID id,AccountInput a) {
        return db.sql("""
            update tracker.financial_accounts set name=?,kind=?,opening_balance=?,version=version+1,updated_at=now()
            where user_id=? and id=? and version=?
            """).params(a.name().strip(),a.kind(),a.openingBalance(),user,id,a.version()).update();
    }
    public List<Category> categories(UUID user) {
        return db.sql("""
            select id,name,kind,archived,version from tracker.transaction_categories
            where user_id=? order by archived,kind,lower(name)
            """).param(user).query(Category.class).list();
    }
    public UUID addCategory(UUID user,CategoryInput c) {
        return db.sql("""
            insert into tracker.transaction_categories(user_id,name,kind) values(?,?,?) returning id
            """).params(user,c.name().strip(),c.kind()).query(UUID.class).single();
    }
    public int rename(UUID user,UUID id,CategoryInput c) {
        return db.sql("""
            update tracker.transaction_categories set name=?,version=version+1,updated_at=now()
            where user_id=? and id=? and kind=? and version=? and not archived
            """).params(c.name().strip(),user,id,c.kind(),c.version()).update();
    }
    public int archive(UUID user,UUID id,long version) {
        return db.sql("""
            update tracker.transaction_categories set archived=true,version=version+1,updated_at=now()
            where user_id=? and id=? and version=? and not archived
            """).params(user,id,version).update();
    }
    public boolean activeCategory(UUID user,UUID id,Kind kind) {
        return db.sql("""
            select exists(select 1 from tracker.transaction_categories
            where user_id=? and id=? and kind=? and not archived)
            """).params(user,id,kind.name()).query(Boolean.class).single();
    }
    public boolean ownedAccount(UUID user,UUID id) {
        return db.sql("select exists(select 1 from tracker.financial_accounts where user_id=? and id=?)")
            .params(user,id).query(Boolean.class).single();
    }

    public Optional<UUID> previous(UUID user,UUID key) {
        return db.sql("select id from tracker.transactions where user_id=? and request_id=?")
            .params(user,key).query(UUID.class).optional();
    }
    public UUID insert(UUID user,UUID key,EntryInput e) {
        return db.sql("""
            insert into tracker.transactions(user_id,request_id,kind,account_id,destination_id,category_id,amount,posted_on,note)
            values(?,?,?,?,?,?,?,?,?) returning id
            """).params(user,key,e.kind().name(),e.accountId(),e.destinationId(),e.categoryId(),
                e.amount(),e.postedOn(),e.memo()).query(UUID.class).single();
    }
    public int edit(UUID user,UUID id,EntryInput e) {
        return db.sql("""
            update tracker.transactions set kind=?,account_id=?,destination_id=?,category_id=?,amount=?,
              posted_on=?,note=?,version=version+1,updated_at=now()
            where user_id=? and id=? and version=? and deleted_at is null
            """).params(e.kind().name(),e.accountId(),e.destinationId(),e.categoryId(),
                e.amount(),e.postedOn(),e.memo(),user,id,e.version()).update();
    }
    public int remove(UUID user,UUID id,long version) {
        return db.sql("""
            update tracker.transactions set deleted_at=now(),updated_at=now(),version=version+1
            where user_id=? and id=? and version=? and deleted_at is null
            """).params(user,id,version).update();
    }
    // Recheck all end-of-day balances for this owner, including the old legs of edited transfers.
    public boolean overdrawn(UUID user) {
        return db.sql("""
            select exists (
              select 1 from (
                select account_id,sum(sum(delta)) over(partition by account_id order by posted_on) as movement
                from tracker.postings where user_id=? group by account_id,posted_on
              ) d join tracker.financial_accounts a on a.id=d.account_id
              where a.user_id=? and a.opening_balance+d.movement<0
            )
            """).params(user,user).query(Boolean.class).single();
    }
}



