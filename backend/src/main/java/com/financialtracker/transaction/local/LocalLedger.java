package com.financialtracker.transaction.local;

import com.financialtracker.transaction.dto.Ledger.*;
import com.financialtracker.goal.dto.Goals;
import com.financialtracker.wealth.service.WealthService;
import com.financialtracker.wealth.dto.Wealth.*;
import com.financialtracker.goal.service.GoalService;
import com.financialtracker.transaction.service.LedgerService;
import com.financialtracker.user.repository.*;
import java.math.BigDecimal;
import java.time.*;
import java.util.UUID;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.*;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.context.annotation.Profile;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

/** Opt-in example for a named, empty local development profile only. */
@Component
@Profile("local & !prod")
@ConditionalOnProperty(name="demo.owner")
public class LocalLedger implements ApplicationRunner {
    private final UUID owner;
    private final Accounts users;
    private final IdentityStore identity;
    private final LedgerService ledger;
    private final GoalService goals;
    private final WealthService wealth;

    public LocalLedger(@Value("${demo.owner}") UUID owner,Accounts users,IdentityStore identity,LedgerService ledger,GoalService goals,WealthService wealth) {
        this.wealth=wealth;
        this.goals=goals;
        this.owner=owner;
        this.users=users;
        this.identity=identity;
        this.ledger=ledger;
    }
    @Override
    @Transactional
    public void run(ApplicationArguments args) {
        if(users.lock(owner).filter(a -> a.active() && a.role().equals("USER")).isEmpty()) return;
        var profile=identity.profile(owner);
        if(profile.currencyLocked() || !profile.currency().equals("INR") || !ledger.accounts(owner).isEmpty() || !goals.list(owner).isEmpty()) return;
        var categories=ledger.categories(owner);
        if(categories.size()!=15 || categories.stream().anyMatch(c -> c.archived() || c.version()!=0)) return;
        var bank=ledger.saveAccount(owner,null,new AccountInput("Salary account","BANK",new BigDecimal("42000"),null));
        var wallet=ledger.saveAccount(owner,null,new AccountInput("Cash wallet","CASH",new BigDecimal("800"),null));
        LocalDate today=LocalDate.now(ZoneId.of(profile.timezone()));
        record Example(int day,String category,String amount,String note) {}
        var rows=java.util.List.of(
            new Example(1,"Salary","65000","Monthly salary"),
            new Example(2,"Rent","15000","Apartment"),
            new Example(3,"Food and Dining","5500","Groceries"),
            new Example(4,"Transportation","3000","Commuter pass"),
            new Example(6,"Utilities","2200","Electricity and water"),
            new Example(8,"Freelancing","12000","Design project"),
            new Example(10,"Healthcare","1800","Dental visit"),
            new Example(12,"Subscriptions","999","Music and video"),
            new Example(15,"Food and Dining","3500","Family dinner"));
        for(var row:rows) {
            var category=categories.stream().filter(c -> c.name().equals(row.category())).findFirst().orElseThrow();
            ledger.add(owner,UUID.randomUUID(),new EntryInput(Kind.valueOf(category.kind()),bank.id(),null,
                category.id(),new BigDecimal(row.amount()),today.withDayOfMonth(Math.min(row.day(),today.getDayOfMonth())),
                row.note(),null));
        }
        ledger.add(owner,UUID.randomUUID(),new EntryInput(Kind.TRANSFER,bank.id(),wallet.id(),null,
            new BigDecimal("2000"),today,"ATM withdrawal",null));
        var emergency=goals.create(owner,UUID.randomUUID(),new Goals.Details(
            "Emergency fund",new BigDecimal("150000"),today.plusMonths(10),null));
        var trip=goals.create(owner,UUID.randomUUID(),new Goals.Details(
            "Holiday fund",new BigDecimal("50000"),today.plusMonths(5),null));
        goals.move(owner,emergency.id(),UUID.randomUUID(),new Goals.Allocation(bank.id(),
            new BigDecimal("30000")),Goals.Kind.CONTRIBUTION);
        goals.move(owner,trip.id(),UUID.randomUUID(),new Goals.Allocation(bank.id(),
            new BigDecimal("15000")),Goals.Kind.CONTRIBUTION);
        goals.move(owner,trip.id(),UUID.randomUUID(),new Goals.Allocation(bank.id(),
            new BigDecimal("2000")),Goals.Kind.WITHDRAWAL);
        var fund=wealth.save(owner,Book.ASSET,null,new Details("Index fund","MUTUAL_FUNDS",new BigDecimal("115000"),null));
        wealth.value(owner,fund.id(),new Update(new BigDecimal("120000"),fund.version()));
        wealth.save(owner,Book.ASSET,null,new Details("Term deposit","FIXED_DEPOSITS",new BigDecimal("75000"),null));
        wealth.save(owner,Book.ASSET,null,new Details("Gold coins","GOLD",new BigDecimal("40000"),null));
        wealth.save(owner,Book.LIABILITY,null,new Details("Student loan","EDUCATION_LOAN",new BigDecimal("90000"),null));
        wealth.save(owner,Book.LIABILITY,null,new Details("Credit card","CREDIT_CARD_DEBT",new BigDecimal("8500"),null));
    }
}


