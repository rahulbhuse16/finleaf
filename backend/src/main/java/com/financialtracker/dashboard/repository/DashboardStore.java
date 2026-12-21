package com.financialtracker.dashboard.repository;

import com.financialtracker.dashboard.dto.Dashboard.*;
import java.time.YearMonth;
import java.util.*;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Repository;

@Repository
public class DashboardStore {
    private final JdbcClient db;
    public DashboardStore(JdbcClient db) { this.db=db; }

    public List<Flow> flow(UUID user,YearMonth month) {
        return db.sql("""
            with totals as (
                select date_trunc('month',posted_on::timestamp) as m,
                    sum(amount) filter(where kind='INCOME') as income,
                    sum(amount) filter(where kind='EXPENSE') as expenses
                from tracker.transactions
                where user_id=:owner and deleted_at is null and kind<>'TRANSFER'
                  and posted_on>=:first and posted_on<:until
                group by 1
            ), series as (
                select m,coalesce(income,0.00) as i,coalesce(expenses,0.00) as e
                from generate_series(cast(:first as timestamp),cast(:last as timestamp),interval '1 month') s(m)
                left join totals using(m)
            )
            select to_char(m,'YYYY-MM') as month,i::text as income,e::text as expenses,
                (i-e)::text as savings,round((i-e)*100/nullif(i,0),2)::text as savings_rate
            from series order by m
            """).param("owner",user).param("first",month.minusMonths(5).atDay(1))
            .param("last",month.atDay(1)).param("until",month.plusMonths(1).atDay(1)).query(Flow.class).list();
    }
    public List<Spending> spending(UUID user,YearMonth month) {
        return db.sql("""
            select category_name as name,sum(amount)::text as amount,
                round(sum(amount)*100/sum(sum(amount)) over (),2)::text as percent
            from tracker.ledger l where user_id=? and kind='EXPENSE' and posted_on>=? and posted_on<?
            group by category_name order by sum(l.amount) desc,category_name
            """).params(user,month.atDay(1),month.plusMonths(1).atDay(1)).query(Spending.class).list();
    }
    public Balances balances(UUID user) {
        return db.sql("""
            with cash as (
                select coalesce(sum(available),0.00) as available,coalesce(sum(reserved),0.00) as reserved,
                    coalesce(sum(balance),0.00) as balance from tracker.account_funds where user_id=:owner
            ), holdings as (
                select coalesce(sum(amount),0.00) as total,
                    coalesce(sum(amount) filter(where category<>'OTHER_ASSETS'),0.00) as investments
                from tracker.assets where user_id=:owner and not archived
            ), debt as (
                select coalesce(sum(amount),0.00) as owed from tracker.liabilities where user_id=:owner and not archived
            )
            select available::text as available_cash,reserved::text as reserved,investments::text as investments,
                (balance+total-owed)::text as net_worth from cash,holdings,debt
            """).param("owner",user).query(Balances.class).single();
    }
}
