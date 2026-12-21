package com.financialtracker.scheduler;

import com.financialtracker.notification.repository.Inbox;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;

@Component
public class NotificationJob {
    private final Inbox inbox;
    public NotificationJob(Inbox inbox) { this.inbox=inbox; }
    @Scheduled(fixedDelayString="${alerts.interval-ms:60000}")
    public void process() {
        for(int batch=0;batch<10;batch++) if(inbox.deliver()<500) break;
    }
}
