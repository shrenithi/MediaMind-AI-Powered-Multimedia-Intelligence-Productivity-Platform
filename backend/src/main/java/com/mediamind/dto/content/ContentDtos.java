package com.mediamind.dto.content;

import com.mediamind.entity.enums.ContentCategory;
import com.mediamind.entity.enums.ProcessingStatus;
import com.mediamind.entity.enums.SourceType;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.time.Instant;
import java.util.List;

public class ContentDtos {

    @Data
    public static class YoutubeContentRequest {
        @NotBlank(message = "Title is required")
        @Size(max = 255)
        private String title;

        @NotBlank(message = "YouTube URL is required")
        private String sourceUrl;

        private ContentCategory category = ContentCategory.LECTURE;
        private String description;
        private Long folderId;
        private List<String> tags;
        private String fallbackTranscriptText;
    }

    @Data
    public static class UpdateContentRequest {
        @NotBlank(message = "Title is required")
        @Size(max = 255)
        private String title;
        private String description;
        private ContentCategory category;
        private Long folderId;
        private List<String> tags;
        private Boolean favorite;
        private Boolean archived;
    }

    @Data
    public static class FolderRequest {
        @NotBlank(message = "Folder name is required")
        @Size(max = 120)
        private String name;
        private String color;
        private Long parentId;
    }

    @Data
    @Builder
    @NoArgsConstructor
    @AllArgsConstructor
    public static class FolderDto {
        private Long id;
        private String name;
        private String color;
        private Long parentId;
        private Instant createdAt;
    }

    @Data
    @Builder
    @NoArgsConstructor
    @AllArgsConstructor
    public static class TagDto {
        private Long id;
        private String name;
        private String color;
    }

    @Data
    @Builder
    @NoArgsConstructor
    @AllArgsConstructor
    public static class ProcessingJobDto {
        private Long id;
        private String jobType;
        private ProcessingStatus status;
        private int progressPercent;
        private String currentStage;
        private String errorMessage;
        private int attempts;
        private Instant startedAt;
        private Instant completedAt;
        private Instant createdAt;
    }

    @Data
    @Builder
    @NoArgsConstructor
    @AllArgsConstructor
    public static class ContentDto {
        private Long id;
        private String title;
        private String description;
        private SourceType sourceType;
        private ContentCategory category;
        private ProcessingStatus status;
        private String sourceUrl;
        private String externalVideoId;
        private Double durationSeconds;
        private String language;
        private String thumbnailUrl;
        private boolean favorite;
        private boolean archived;
        private Instant lastViewedAt;
        private String errorMessage;
        private FolderDto folder;
        private List<TagDto> tags;
        private String originalFilename;
        private Long fileSizeBytes;
        private String mimeType;
        private ProcessingJobDto latestJob;
        private Instant createdAt;
        private Instant updatedAt;
    }
}
