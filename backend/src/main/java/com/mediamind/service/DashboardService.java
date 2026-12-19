package com.mediamind.service;

import com.mediamind.dto.content.ContentDtos.ContentDto;
import com.mediamind.entity.ContentSource;
import com.mediamind.entity.QuizAttempt;
import com.mediamind.entity.Summary;
import com.mediamind.entity.TaskItem;
import com.mediamind.entity.enums.ProcessingStatus;
import com.mediamind.entity.enums.SourceType;
import com.mediamind.entity.enums.TaskStatus;
import com.mediamind.repository.*;
import com.mediamind.service.TaskService.TaskDto;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneOffset;
import java.time.format.DateTimeFormatter;
import java.time.temporal.ChronoUnit;
import java.util.*;

@Service
@RequiredArgsConstructor
public class DashboardService {

    private final ContentSourceRepository contentRepository;
    private final SummaryRepository summaryRepository;
    private final TaskItemRepository taskRepository;
    private final ProcessingJobRepository jobRepository;
    private final QuizAttemptRepository attemptRepository;
    private final FlashcardRepository flashcardRepository;
    private final ContentService contentService;
    private final TaskService taskService;

    @Transactional(readOnly = true)
    public DashboardOverviewDto getOverview(Long userId) {
        Instant now = Instant.now();
        Instant sevenDaysLater = now.plus(7, ChronoUnit.DAYS);

        long totalFiles = contentRepository.countByUserId(userId);
        long processedRecordings = contentRepository.countByUserIdAndStatus(userId, ProcessingStatus.COMPLETED);
        long generatedSummaries = summaryRepository.countByUserId(userId);
        long completedTasks = taskRepository.countByUserIdAndStatus(userId, TaskStatus.COMPLETED);
        long pendingTasks = taskRepository.countByUserIdAndStatusNot(userId, TaskStatus.COMPLETED);
        long upcomingDeadlines = taskRepository.countByUserIdAndStatusNotAndDueDateBetween(
                userId, TaskStatus.COMPLETED, now, sevenDaysLater);

        List<ContentDto> recentContent = contentRepository.findTop5ByUserIdOrderByCreatedAtDesc(userId)
                .stream().map(contentService::toDto).toList();

        List<TaskDto> upcomingTaskList = taskRepository
                .findTop6ByUserIdAndStatusNotOrderByDueDateAscCreatedAtDesc(userId, TaskStatus.COMPLETED)
                .stream().map(taskService::toDto).toList();

        List<RecentSummaryItem> recentSummaries = summaryRepository.findTop5ByUserIdOrderByCreatedAtDesc(userId)
                .stream()
                .map(s -> RecentSummaryItem.builder()
                        .id(s.getId())
                        .contentId(s.getContent().getId())
                        .contentTitle(s.getContent().getTitle())
                        .summaryType(s.getSummaryType().name())
                        .title(s.getTitle())
                        .createdAt(s.getCreatedAt())
                        .build())
                .toList();

        List<ActivityItem> recentActivities = jobRepository.findTop10ByUserIdOrderByCreatedAtDesc(userId)
                .stream()
                .map(j -> ActivityItem.builder()
                        .id(j.getId())
                        .contentId(j.getContent().getId())
                        .contentTitle(j.getContent().getTitle())
                        .stage(j.getCurrentStage())
                        .status(j.getStatus().name())
                        .progressPercent(j.getProgressPercent())
                        .timestamp(j.getUpdatedAt())
                        .build())
                .toList();

        List<ChartPoint> contentTypeDistribution = List.of(
                new ChartPoint("Audio", contentRepository.countByUserIdAndSourceType(userId, SourceType.AUDIO)),
                new ChartPoint("Video", contentRepository.countByUserIdAndSourceType(userId, SourceType.VIDEO)),
                new ChartPoint("YouTube", contentRepository.countByUserIdAndSourceType(userId, SourceType.YOUTUBE)),
                new ChartPoint("Meeting", contentRepository.countByUserIdAndSourceType(userId, SourceType.MEETING))
        );

        List<ChartPoint> taskBreakdown = List.of(
                new ChartPoint("To Do", taskRepository.countByUserIdAndStatus(userId, TaskStatus.TODO)),
                new ChartPoint("In Progress", taskRepository.countByUserIdAndStatus(userId, TaskStatus.IN_PROGRESS)),
                new ChartPoint("Completed", completedTasks),
                new ChartPoint("Overdue", taskRepository.countByUserIdAndStatus(userId, TaskStatus.OVERDUE))
        );

        List<WeeklyUsagePoint> weeklyActivity = buildWeeklyActivity(userId);

        return DashboardOverviewDto.builder()
                .stats(DashboardStats.builder()
                        .totalFiles(totalFiles)
                        .processedRecordings(processedRecordings)
                        .generatedSummaries(generatedSummaries)
                        .completedTasks(completedTasks)
                        .pendingTasks(pendingTasks)
                        .upcomingDeadlines(upcomingDeadlines)
                        .totalFlashcards(flashcardRepository.countByUserId(userId))
                        .completedQuizzes(attemptRepository.countByUserId(userId))
                        .build())
                .recentContent(recentContent)
                .upcomingTasks(upcomingTaskList)
                .recentSummaries(recentSummaries)
                .recentActivities(recentActivities)
                .contentTypeDistribution(contentTypeDistribution)
                .taskBreakdown(taskBreakdown)
                .weeklyActivity(weeklyActivity)
                .build();
    }

    private List<WeeklyUsagePoint> buildWeeklyActivity(Long userId) {
        LocalDate today = LocalDate.now(ZoneOffset.UTC);
        Map<LocalDate, WeeklyUsagePoint> buckets = new LinkedHashMap<>();
        DateTimeFormatter fmt = DateTimeFormatter.ofPattern("MMM dd");

        for (int i = 6; i >= 0; i--) {
            LocalDate day = today.minusDays(i);
            buckets.put(day, new WeeklyUsagePoint(day.format(fmt), 0, 0, 0));
        }

        List<ContentSource> userContents = contentRepository.findAll(
                (root, q, cb) -> cb.equal(root.get("user").get("id"), userId));
        for (ContentSource c : userContents) {
            if (c.getCreatedAt() == null) continue;
            LocalDate d = c.getCreatedAt().atZone(ZoneOffset.UTC).toLocalDate();
            if (buckets.containsKey(d)) {
                buckets.get(d).setUploads(buckets.get(d).getUploads() + 1);
            }
        }

        List<TaskItem> userTasks = taskRepository.findByUserIdOrderByDueDateAscCreatedAtDesc(userId);
        for (TaskItem t : userTasks) {
            if (t.getCompletedAt() == null) continue;
            LocalDate d = t.getCompletedAt().atZone(ZoneOffset.UTC).toLocalDate();
            if (buckets.containsKey(d)) {
                buckets.get(d).setTasksCompleted(buckets.get(d).getTasksCompleted() + 1);
            }
        }

        List<QuizAttempt> attempts = attemptRepository.findByUserIdOrderByCompletedAtDesc(userId);
        for (QuizAttempt a : attempts) {
            if (a.getCompletedAt() == null) continue;
            LocalDate d = a.getCompletedAt().atZone(ZoneOffset.UTC).toLocalDate();
            if (buckets.containsKey(d)) {
                buckets.get(d).setStudySessions(buckets.get(d).getStudySessions() + 1);
            }
        }

        return new ArrayList<>(buckets.values());
    }

    @Data
    @Builder
    @NoArgsConstructor
    @AllArgsConstructor
    public static class DashboardOverviewDto {
        private DashboardStats stats;
        private List<ContentDto> recentContent;
        private List<TaskDto> upcomingTasks;
        private List<RecentSummaryItem> recentSummaries;
        private List<ActivityItem> recentActivities;
        private List<ChartPoint> contentTypeDistribution;
        private List<ChartPoint> taskBreakdown;
        private List<WeeklyUsagePoint> weeklyActivity;
    }

    @Data
    @Builder
    @NoArgsConstructor
    @AllArgsConstructor
    public static class DashboardStats {
        private long totalFiles;
        private long processedRecordings;
        private long generatedSummaries;
        private long completedTasks;
        private long pendingTasks;
        private long upcomingDeadlines;
        private long totalFlashcards;
        private long completedQuizzes;
    }

    @Data
    @Builder
    @NoArgsConstructor
    @AllArgsConstructor
    public static class RecentSummaryItem {
        private Long id;
        private Long contentId;
        private String contentTitle;
        private String summaryType;
        private String title;
        private Instant createdAt;
    }

    @Data
    @Builder
    @NoArgsConstructor
    @AllArgsConstructor
    public static class ActivityItem {
        private Long id;
        private Long contentId;
        private String contentTitle;
        private String stage;
        private String status;
        private int progressPercent;
        private Instant timestamp;
    }

    @Data
    @AllArgsConstructor
    @NoArgsConstructor
    public static class ChartPoint {
        private String name;
        private long value;
    }

    @Data
    @AllArgsConstructor
    @NoArgsConstructor
    public static class WeeklyUsagePoint {
        private String date;
        private long uploads;
        private long tasksCompleted;
        private long studySessions;
    }
}
