package com.financialtracker.wealth.service;

import com.financialtracker.wealth.repository.WealthStore;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;

@Component
public class SnapshotJob {
    private final WealthStore store;
    public SnapshotJob(WealthStore store) { this.store=store; }
    @Scheduled(fixedDelayString="${wealth.interval-ms:900000}")
    public void capture() { store.captureMissing(); }
}
