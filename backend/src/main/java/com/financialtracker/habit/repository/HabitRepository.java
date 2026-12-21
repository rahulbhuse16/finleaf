package com.financialtracker.habit.repository;

import java.util.*;
import com.financialtracker.habit.entity.Habit;
import org.springframework.data.jpa.repository.JpaRepository;

public interface HabitRepository extends JpaRepository<Habit,UUID> {
    List<Habit> findByUserIdOrderByStartedOnDescNameAsc(UUID user);
    Optional<Habit> findByUserIdAndId(UUID user,UUID id);
}
