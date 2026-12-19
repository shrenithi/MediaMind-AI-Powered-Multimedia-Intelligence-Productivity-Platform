package com.mediamind.repository;

import com.mediamind.entity.TaskItem;
import com.mediamind.entity.enums.TaskStatus;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.JpaSpecificationExecutor;
import org.springframework.data.jpa.repository.Query;

import java.time.Instant;
import java.util.List;
import java.util.Optional;

public interface TaskItemRepository extends JpaRepository<TaskItem, Long>, JpaSpecificationExecutor<TaskItem> {
    Optional<TaskItem> findByIdAndUserId(Long id, Long userId);
    List<TaskItem> findByUserIdOrderByDueDateAscCreatedAtDesc(Long userId);
    long countByUserIdAndStatus(Long userId, TaskStatus status);
    long countByUserIdAndStatusNot(Long userId, TaskStatus status);
    long countByUserIdAndStatusNotAndDueDateBetween(Long userId, TaskStatus status, Instant from, Instant to);
    List<TaskItem> findTop6ByUserIdAndStatusNotOrderByDueDateAscCreatedAtDesc(Long userId, TaskStatus status);

    @Query("SELECT t FROM TaskItem t WHERE t.status IN ('TODO', 'IN_PROGRESS') AND t.dueDate IS NOT NULL AND t.dueDate < :now")
    List<TaskItem> findOverdueTasks(Instant now);

    @Query("SELECT t FROM TaskItem t WHERE t.status IN ('TODO', 'IN_PROGRESS') AND t.reminderSent = false AND t.dueDate IS NOT NULL AND t.dueDate BETWEEN :now AND :until")
    List<TaskItem> findTasksDueSoon(Instant now, Instant until);

    @Query("SELECT t FROM TaskItem t WHERE t.user.id = :userId AND (LOWER(t.title) LIKE LOWER(CONCAT('%', :query, '%')) OR LOWER(COALESCE(t.description,'')) LIKE LOWER(CONCAT('%', :query, '%')))")
    List<TaskItem> searchUserTasks(Long userId, String query);
}
