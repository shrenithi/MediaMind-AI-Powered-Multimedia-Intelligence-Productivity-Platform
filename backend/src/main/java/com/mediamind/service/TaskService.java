package com.mediamind.service;

import com.mediamind.entity.ContentSource;
import com.mediamind.entity.TaskItem;
import com.mediamind.entity.User;
import com.mediamind.entity.enums.NotificationType;
import com.mediamind.entity.enums.PriorityLevel;
import com.mediamind.entity.enums.TaskStatus;
import com.mediamind.exception.ResourceNotFoundException;
import com.mediamind.repository.TaskItemRepository;
import jakarta.persistence.criteria.Predicate;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.Sort;
import org.springframework.data.jpa.domain.Specification;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Instant;
import java.util.ArrayList;
import java.util.List;
import java.util.Locale;

@Service
@RequiredArgsConstructor
public class TaskService {

    private final TaskItemRepository taskRepository;
    private final UserService userService;
    private final ContentService contentService;
    private final NotificationService notificationService;

    @Transactional(readOnly = true)
    public List<TaskDto> listTasks(Long userId, TaskStatus status, PriorityLevel priority, String query, Long contentId) {
        Specification<TaskItem> spec = (root, cq, cb) -> {
            List<Predicate> preds = new ArrayList<>();
            preds.add(cb.equal(root.get("user").get("id"), userId));
            if (status != null) {
                preds.add(cb.equal(root.get("status"), status));
            }
            if (priority != null) {
                preds.add(cb.equal(root.get("priority"), priority));
            }
            if (contentId != null) {
                preds.add(cb.equal(root.get("content").get("id"), contentId));
            }
            if (query != null && !query.isBlank()) {
                String pat = "%" + query.trim().toLowerCase(Locale.ROOT) + "%";
                preds.add(cb.or(
                        cb.like(cb.lower(root.get("title")), pat),
                        cb.like(cb.lower(cb.coalesce(root.get("description"), "")), pat)
                ));
            }
            return cb.and(preds.toArray(new Predicate[0]));
        };

        return taskRepository.findAll(spec, Sort.by(Sort.Direction.ASC, "dueDate").and(Sort.by(Sort.Direction.DESC, "createdAt")))
                .stream()
                .map(this::toDto)
                .toList();
    }

    @Transactional
    public TaskDto createTask(Long userId, TaskRequest request) {
        User user = userService.getRequiredUser(userId);
        ContentSource content = request.getContentId() != null
                ? contentService.getOwnedContent(userId, request.getContentId())
                : null;

        TaskStatus initialStatus = request.getStatus() != null ? request.getStatus() : TaskStatus.TODO;
        if (request.getDueDate() != null && request.getDueDate().isBefore(Instant.now()) && initialStatus != TaskStatus.COMPLETED) {
            initialStatus = TaskStatus.OVERDUE;
        }

        TaskItem task = taskRepository.save(TaskItem.builder()
                .user(user)
                .content(content)
                .title(request.getTitle().trim())
                .description(request.getDescription())
                .status(initialStatus)
                .priority(request.getPriority() != null ? request.getPriority() : PriorityLevel.MEDIUM)
                .dueDate(request.getDueDate())
                .completedAt(initialStatus == TaskStatus.COMPLETED ? Instant.now() : null)
                .build());
        return toDto(task);
    }

    @Transactional
    public TaskDto updateTask(Long userId, Long taskId, TaskRequest request) {
        TaskItem task = taskRepository.findByIdAndUserId(taskId, userId)
                .orElseThrow(() -> new ResourceNotFoundException("Task not found"));

        TaskStatus prevStatus = task.getStatus();
        task.setTitle(request.getTitle().trim());
        task.setDescription(request.getDescription());
        if (request.getPriority() != null) task.setPriority(request.getPriority());
        if (request.getDueDate() != null) task.setDueDate(request.getDueDate());
        if (request.getStatus() != null) {
            task.setStatus(request.getStatus());
            if (request.getStatus() == TaskStatus.COMPLETED && task.getCompletedAt() == null) {
                task.setCompletedAt(Instant.now());
                if (prevStatus != TaskStatus.COMPLETED) {
                    notificationService.create(
                            task.getUser(),
                            NotificationType.TASK_COMPLETED,
                            "Task completed",
                            "Completed task: " + task.getTitle(),
                            "TASK",
                            task.getId()
                    );
                }
            } else if (request.getStatus() != TaskStatus.COMPLETED) {
                task.setCompletedAt(null);
            }
        }
        return toDto(taskRepository.save(task));
    }

    @Transactional
    public TaskDto updateStatus(Long userId, Long taskId, TaskStatus status) {
        TaskItem task = taskRepository.findByIdAndUserId(taskId, userId)
                .orElseThrow(() -> new ResourceNotFoundException("Task not found"));
        TaskStatus prev = task.getStatus();
        task.setStatus(status);
        if (status == TaskStatus.COMPLETED) {
            task.setCompletedAt(Instant.now());
            if (prev != TaskStatus.COMPLETED) {
                notificationService.create(
                        task.getUser(),
                        NotificationType.TASK_COMPLETED,
                        "Task completed",
                        "Completed task: " + task.getTitle(),
                        "TASK",
                        task.getId()
                );
            }
        } else {
            task.setCompletedAt(null);
        }
        return toDto(taskRepository.save(task));
    }

    @Transactional
    public void deleteTask(Long userId, Long taskId) {
        TaskItem task = taskRepository.findByIdAndUserId(taskId, userId)
                .orElseThrow(() -> new ResourceNotFoundException("Task not found"));
        taskRepository.delete(task);
    }

    public TaskDto toDto(TaskItem t) {
        return TaskDto.builder()
                .id(t.getId())
                .title(t.getTitle())
                .description(t.getDescription())
                .status(t.getStatus())
                .priority(t.getPriority())
                .dueDate(t.getDueDate())
                .completedAt(t.getCompletedAt())
                .contentId(t.getContent() != null ? t.getContent().getId() : null)
                .contentTitle(t.getContent() != null ? t.getContent().getTitle() : null)
                .actionItemId(t.getActionItem() != null ? t.getActionItem().getId() : null)
                .createdAt(t.getCreatedAt())
                .updatedAt(t.getUpdatedAt())
                .build();
    }

    @Data
    public static class TaskRequest {
        @NotBlank(message = "Task title is required")
        @Size(max = 255)
        private String title;
        private String description;
        private TaskStatus status;
        private PriorityLevel priority;
        private Instant dueDate;
        private Long contentId;
    }

    @Data
    @Builder
    @NoArgsConstructor
    @AllArgsConstructor
    public static class TaskDto {
        private Long id;
        private String title;
        private String description;
        private TaskStatus status;
        private PriorityLevel priority;
        private Instant dueDate;
        private Instant completedAt;
        private Long contentId;
        private String contentTitle;
        private Long actionItemId;
        private Instant createdAt;
        private Instant updatedAt;
    }
}
