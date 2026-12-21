package com.financialtracker.transaction.service;

import com.financialtracker.transaction.dto.Ledger.*;
import com.financialtracker.transaction.repository.Reports;
import com.financialtracker.user.repository.IdentityStore;
import java.io.*;
import java.math.*;
import java.util.*;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.*;
import org.springframework.web.server.ResponseStatusException;

@Service
@Transactional(readOnly=true,isolation=Isolation.REPEATABLE_READ)
public class ReportService {
    private final Reports reports;
    private final IdentityStore users;
    public ReportService(Reports reports,IdentityStore users) { this.reports=reports; this.users=users; }

    private void check(Filter f) {
        if(f.from()!=null && f.to()!=null && f.from().isAfter(f.to()))
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST,"Start date must be on or before end date.");
    }
    public Page list(UUID user,Filter filter,int page,int size) {
        check(filter);
        if(page<0 || size<1 || size>100) throw new ResponseStatusException(HttpStatus.BAD_REQUEST,"Invalid pagination.");
        long total=reports.count(user,filter);
        return new Page(reports.rows(user,filter,(long)page*size,size),total,page,size,(total+size-1)/size);
    }
    public Summary summary(UUID user,Filter filter) {
        check(filter);
        var t=reports.totals(user,filter);
        var flow=t.income().subtract(t.expenses());
        String rate=t.income().signum()==0 ? null :
            flow.movePointRight(2).divide(t.income(),2,RoundingMode.HALF_UP).toPlainString();
        return new Summary(users.profile(user).currency(),t.income().toPlainString(),t.expenses().toPlainString(),
            flow.toPlainString(),rate,t.entries(),reports.groups(user,filter));
    }
    private String cell(String value) {
        if(value==null || value.isEmpty()) return "";
        String clean=value.replaceAll("[\\p{Cntrl}]"," ").strip();
        if(!clean.isEmpty() && "=+-@".indexOf(clean.charAt(0))>=0) clean="'"+clean;
        return "\""+clean.replace("\"","\"\"")+"\"";
    }
    public void export(UUID user,Filter filter,Writer writer) throws IOException {
        check(filter);
        writer.write("\uFEFFDate,Type,Account,Destination,Category,Amount,Currency,Note\r\n");
        for(long offset=0;;offset+=500) {
            var rows=reports.rows(user,filter,offset,500);
            for(Entry e:rows) writer.write(String.join(",",e.postedOn().toString(),e.kind(),cell(e.accountName()),
                cell(e.destinationName()),cell(e.categoryName()),e.amount(),e.currency(),cell(e.note()))+"\r\n");
            if(rows.size()<500) break;
        }
        writer.flush();
    }
}
