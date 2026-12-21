package com.financialtracker.feedback.service;

import com.financialtracker.feedback.dto.Feedback.*;
import com.financialtracker.common.PageResult;
import com.financialtracker.user.repository.IdentityStore;
import java.util.*;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.*;
import org.springframework.web.server.ResponseStatusException;
import static org.springframework.http.HttpStatus.*;

@Service
@Transactional
public class FeedbackService {
    private final JdbcClient db;
    private final IdentityStore identity;
    private static final String FIELDS="id,kind,subject,message,status,version,created_at,updated_at";
    public FeedbackService(JdbcClient db,IdentityStore identity) { this.db=db; this.identity=identity; }

    public Ticket submit(UUID user,UUID key,Submission body) {
        var created=db.sql("insert into tracker.user_feedback(user_id,request_id,kind,subject,message) "+
            "values (?,?,?,?,?) on conflict(user_id,request_id) do nothing returning "+FIELDS)
            .params(user,key,body.kind().name(),body.subject().strip(),body.message().strip()).query(Ticket.class).optional();
        if(created.isPresent()) {
            identity.log(user,"SUBMIT_FEEDBACK");
            return created.get();
        }
        var prior=db.sql("select "+FIELDS+" from tracker.user_feedback where user_id=? and request_id=?")
            .params(user,key).query(Ticket.class).single();
        if(prior.kind().equals(body.kind().name()) && prior.subject().equals(body.subject().strip())
            && prior.message().equals(body.message().strip())) return prior;
        throw new ResponseStatusException(CONFLICT,"Submission key already used.");
    }
    @Transactional(readOnly=true,isolation=Isolation.REPEATABLE_READ)
    public PageResult<Ticket> list(UUID owner,Status status,Kind kind,int page,int size) {
        long offset=PageResult.offset(page,size);
        String where=" from tracker.user_feedback where true";
        Map<String,Object> args=new HashMap<>();
        if(owner!=null) { where+=" and user_id=:owner"; args.put("owner",owner); }
        if(status!=null) { where+=" and status=:status"; args.put("status",status.name()); }
        if(kind!=null) { where+=" and kind=:kind"; args.put("kind",kind.name()); }
        var total=db.sql("select count(*)"+where).params(args).query(Long.class).single();
        var items=db.sql("select "+FIELDS+where+" order by created_at desc,id limit :size offset :offset")
            .params(args).param("size",size).param("offset",offset).query(Ticket.class).list();
        return new PageResult<>(items,total,page,size);
    }
    public Ticket update(UUID actor,UUID id,Change change) {
        var before=db.sql("select "+FIELDS+" from tracker.user_feedback where id=? for update")
            .param(id).query(Ticket.class).optional().orElseThrow(()->new ResponseStatusException(NOT_FOUND,"Feedback not found."));
        if(before.version()!=change.version()) throw new ResponseStatusException(CONFLICT,"Feedback changed. Refresh and retry.");
        if(before.status().equals(change.status().name())) return before;
        var result=db.sql("update tracker.user_feedback set status=?,updated_by=?,updated_at=now(),version=version+1 where id=? returning "+FIELDS)
            .params(change.status().name(),actor,id).query(Ticket.class).single();
        db.sql("""
            insert into tracker.notifications(user_id,event_key,kind,title,message)
            select f.user_id,?,'ACCOUNT','Feedback update',?
            from tracker.user_feedback f join tracker.user_profiles p on p.user_id=f.user_id
            where f.id=? and p.notifications
            """).params("feedback:"+id+":"+result.version(),"Your request is now "+result.status().toLowerCase(Locale.ROOT).replace('_',' ')+".",id).update();
        identity.log(actor,"REVIEW_FEEDBACK");
        return result;
    }
}
