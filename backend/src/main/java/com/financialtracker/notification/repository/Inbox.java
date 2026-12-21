package com.financialtracker.notification.repository;

import com.financialtracker.common.PageResult;
import java.time.Instant;
import java.util.UUID;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Repository;
import org.springframework.transaction.annotation.*;
import org.springframework.web.server.ResponseStatusException;
import static org.springframework.http.HttpStatus.NOT_FOUND;

@Repository
public class Inbox {
    public record Notice(UUID id,String kind,String title,String message,Instant createdAt,Instant readAt) {}
    private final JdbcClient db;
    public Inbox(JdbcClient db) { this.db=db; }

    @Transactional(readOnly=true,isolation=Isolation.REPEATABLE_READ)
    public PageResult<Notice> list(UUID user,int page,int size) {
        long offset=PageResult.offset(page,size);
        var items=db.sql("""
            select id,kind,title,message,created_at,read_at from tracker.notifications
            where user_id=? order by created_at desc,id limit ? offset ?
            """).params(user,size,offset).query(Notice.class).list();
        long total=db.sql("select count(*) from tracker.notifications where user_id=?").param(user).query(Long.class).single();
        return new PageResult<>(items,total,page,size);
    }
    public long unread(UUID user) {
        return db.sql("select count(*) from tracker.notifications where user_id=? and read_at is null")
            .param(user).query(Long.class).single();
    }
    public void read(UUID user,UUID id) {
        if(db.sql("update tracker.notifications set read_at=coalesce(read_at,now()) where user_id=? and id=?")
            .params(user,id).update()==0) throw new ResponseStatusException(NOT_FOUND,"Notification not found.");
    }
    public void readAll(UUID user) {
        db.sql("update tracker.notifications set read_at=now() where user_id=? and read_at is null").param(user).update();
    }
    public int deliver() {
        return db.sql("""
            insert into tracker.notifications(user_id,event_key,kind,title,message)
            select a.user_id,a.event_key,a.kind,a.title,a.message from tracker.pending_alerts a
            where not exists(select from tracker.notifications n where n.user_id=a.user_id and n.event_key=a.event_key)
              and (a.kind<>'MILESTONE' or not exists(
                select from tracker.notifications n where n.user_id=a.user_id
                  and (n.event_key='complete:'||split_part(a.event_key,':',2)
                  or (n.kind='MILESTONE' and split_part(n.event_key,':',2)=split_part(a.event_key,':',2)
                    and split_part(n.event_key,':',3)>split_part(a.event_key,':',3)))))
            order by a.user_id,a.event_key limit 500 on conflict(user_id,event_key) do nothing
            """).update();
    }
}
