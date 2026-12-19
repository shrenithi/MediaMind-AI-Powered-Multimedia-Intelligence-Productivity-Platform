package com.mediamind.scheduler;

import com.mediamind.entity.TaskItem;
import com.mediamind.entity.enums.NotificationType;
import com.mediamind.entity.enums.TaskStatus;
import com.mediamind.repository.TaskItemRepository;
import com.mediamind.service.NotificationService;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.List;

@Slf4j
@Component
@RequiredArgsConstructor
public class DeadlineNotificationScheduler {

    private final TaskItemRepository taskRepository;
    private final NotificationService notificationService;

    @Scheduled(fixedDelay = 300000)
    @Transactional
    public void checkDeadlinesAndOverdueTasks() {
        Instant now = Instant.now();

        List<TaskItem> overdue = taskRepository.findOverdueTasks(now);
        for (TaskItem t : overdue) {
            t.setStatus(TaskStatus.OVERDUE);
            taskRepository.save(t);
            notificationService.create(
                    t.getUser(),
                    NotificationType.TASK_OVERDUE,
                    "Task overdue",
                    "Task '" + t.getTitle() + "' has passed its due date.",
                    "TASK",
                    t.getId()
            );
        }

        Instant in24Hours = now.plus(24, ChronoUnit.HOURS);
        List<TaskItem> dueSoon = taskRepository.findTasksDueSoon(now, in24Hours);
        for (TaskItem t : dueSoon) {
            t.setReminderSent(true);
            taskRepository.save(t);
            notificationService.create(
                    t.getUser(),
                    NotificationType.DEADLINE_UPCOMING,
                    "Upcoming deadline",
                    "Task '" + t.getTitle() + "' is due within 24 hours.",
                    "TASK",
                    t.getId()
            );
        }
    }
}
