package com.mediamind.service;

import com.mediamind.dto.PagedResponse;
import com.mediamind.dto.content.ContentDtos.*;
import com.mediamind.entity.*;
import com.mediamind.entity.enums.ContentCategory;
import com.mediamind.entity.enums.ProcessingStatus;
import com.mediamind.entity.enums.SourceType;
import com.mediamind.exception.BadRequestException;
import com.mediamind.exception.ResourceNotFoundException;
import com.mediamind.integration.StorageService;
import com.mediamind.repository.*;
import jakarta.persistence.criteria.Join;
import jakarta.persistence.criteria.Predicate;
import lombok.RequiredArgsConstructor;
import org.springframework.core.io.Resource;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Sort;
import org.springframework.data.jpa.domain.Specification;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.transaction.support.TransactionSynchronization;
import org.springframework.transaction.support.TransactionSynchronizationManager;
import org.springframework.web.multipart.MultipartFile;

import java.time.Instant;
import java.util.*;

@Service
@RequiredArgsConstructor
public class ContentService {

    private final ContentSourceRepository contentRepository;
    private final UploadedFileRepository uploadedFileRepository;
    private final ProcessingJobRepository jobRepository;
    private final FolderRepository folderRepository;
    private final TagRepository tagRepository;
    private final UserService userService;
    private final StorageService storageService;
    private final ContentProcessingService processingService;

    @Transactional
    public ContentDto uploadMedia(
            Long userId,
            MultipartFile file,
            String title,
            SourceType sourceType,
            ContentCategory category,
            String description,
            Long folderId,
            List<String> tagNames
    ) {
        User user = userService.getRequiredUser(userId);
        StorageService.StoredFileInfo stored = storageService.storeMediaFile(userId, file);

        SourceType effectiveType = sourceType != null ? sourceType : inferSourceType(stored.originalFilename(), stored.mimeType());
        Folder folder = resolveFolder(userId, folderId);
        Set<Tag> tags = resolveTags(user, tagNames);

        ContentSource content = ContentSource.builder()
                .user(user)
                .folder(folder)
                .title(title != null && !title.isBlank() ? title.trim() : stored.originalFilename())
                .description(description)
                .sourceType(effectiveType)
                .category(category != null ? category : (effectiveType == SourceType.MEETING ? ContentCategory.MEETING : ContentCategory.OTHER))
                .status(ProcessingStatus.QUEUED)
                .tags(tags)
                .build();
        content = contentRepository.save(content);

        uploadedFileRepository.save(UploadedFile.builder()
                .content(content)
                .originalFilename(stored.originalFilename())
                .storedFilename(stored.storedFilename())
                .storagePath(stored.relativePath())
                .mimeType(stored.mimeType())
                .fileSizeBytes(stored.sizeBytes())
                .checksumSha256(stored.sha256())
                .build());

        ProcessingJob job = jobRepository.save(ProcessingJob.builder()
                .content(content)
                .user(user)
                .jobType("FULL_PIPELINE")
                .status(ProcessingStatus.QUEUED)
                .progressPercent(5)
                .currentStage("Queued for processing")
                .attempts(1)
                .build());

        Long contentId = content.getId();
        Long jobId = job.getId();
        triggerAfterCommit(() -> processingService.processAsync(contentId, jobId, null));

        return toDto(content);
    }

    @Transactional
    public ContentDto submitYoutube(Long userId, YoutubeContentRequest request) {
        String url = request.getSourceUrl().trim();
        if (!url.startsWith("http://") && !url.startsWith("https://")) {
            throw new BadRequestException("Invalid YouTube URL format");
        }
        User user = userService.getRequiredUser(userId);
        Folder folder = resolveFolder(userId, request.getFolderId());
        Set<Tag> tags = resolveTags(user, request.getTags());

        ContentSource content = ContentSource.builder()
                .user(user)
                .folder(folder)
                .title(request.getTitle().trim())
                .description(request.getDescription())
                .sourceType(SourceType.YOUTUBE)
                .category(request.getCategory() != null ? request.getCategory() : ContentCategory.LECTURE)
                .status(ProcessingStatus.QUEUED)
                .sourceUrl(url)
                .tags(tags)
                .build();
        content = contentRepository.save(content);

        ProcessingJob job = jobRepository.save(ProcessingJob.builder()
                .content(content)
                .user(user)
                .jobType("YOUTUBE_PIPELINE")
                .status(ProcessingStatus.QUEUED)
                .progressPercent(5)
                .currentStage("Queued for YouTube transcript processing")
                .attempts(1)
                .build());

        Long contentId = content.getId();
        Long jobId = job.getId();
        String fallback = request.getFallbackTranscriptText();
        triggerAfterCommit(() -> processingService.processAsync(contentId, jobId, fallback));

        return toDto(content);
    }

    @Transactional(readOnly = true)
    public PagedResponse<ContentDto> listContents(
            Long userId,
            String query,
            SourceType sourceType,
            ProcessingStatus status,
            Long folderId,
            Boolean favorite,
            Boolean archived,
            int page,
            int size,
            String sortBy,
            String sortDir
    ) {
        Sort sort = Sort.by("desc".equalsIgnoreCase(sortDir) ? Sort.Direction.DESC : Sort.Direction.ASC,
                sortBy != null && !sortBy.isBlank() ? sortBy : "createdAt");

        Specification<ContentSource> spec = (root, cq, cb) -> {
            List<Predicate> preds = new ArrayList<>();
            preds.add(cb.equal(root.get("user").get("id"), userId));
            if (query != null && !query.isBlank()) {
                String pattern = "%" + query.trim().toLowerCase(Locale.ROOT) + "%";
                preds.add(cb.or(
                        cb.like(cb.lower(root.get("title")), pattern),
                        cb.like(cb.lower(cb.coalesce(root.get("description"), "")), pattern)
                ));
            }
            if (sourceType != null) {
                preds.add(cb.equal(root.get("sourceType"), sourceType));
            }
            if (status != null) {
                preds.add(cb.equal(root.get("status"), status));
            }
            if (folderId != null) {
                preds.add(cb.equal(root.get("folder").get("id"), folderId));
            }
            if (Boolean.TRUE.equals(favorite)) {
                preds.add(cb.isTrue(root.get("favorite")));
            }
            if (archived != null) {
                preds.add(cb.equal(root.get("archived"), archived));
            } else {
                preds.add(cb.isFalse(root.get("archived")));
            }
            return cb.and(preds.toArray(new Predicate[0]));
        };

        Page<ContentDto> result = contentRepository.findAll(spec, PageRequest.of(page, size, sort)).map(this::toDto);
        return PagedResponse.from(result);
    }

    @Transactional
    public ContentDto getContent(Long userId, Long contentId) {
        ContentSource content = getOwnedContent(userId, contentId);
        content.setLastViewedAt(Instant.now());
        contentRepository.save(content);
        return toDto(content);
    }

    @Transactional
    public ContentDto updateContent(Long userId, Long contentId, UpdateContentRequest request) {
        ContentSource content = getOwnedContent(userId, contentId);
        content.setTitle(request.getTitle().trim());
        if (request.getDescription() != null) content.setDescription(request.getDescription());
        if (request.getCategory() != null) content.setCategory(request.getCategory());
        if (request.getFolderId() != null) content.setFolder(resolveFolder(userId, request.getFolderId()));
        if (request.getTags() != null) content.setTags(resolveTags(content.getUser(), request.getTags()));
        if (request.getFavorite() != null) content.setFavorite(request.getFavorite());
        if (request.getArchived() != null) content.setArchived(request.getArchived());
        return toDto(contentRepository.save(content));
    }

    @Transactional
    public ContentDto retryProcessing(Long userId, Long contentId, String fallbackTranscriptText) {
        ContentSource content = getOwnedContent(userId, contentId);
        boolean hasFallback = fallbackTranscriptText != null && !fallbackTranscriptText.isBlank();
        if (content.getSourceType() == SourceType.YOUTUBE
                && content.getStatus() == ProcessingStatus.FAILED
                && !hasFallback
                && isPermanentYoutubeCaptionBlock(content.getErrorMessage())) {
            throw new BadRequestException(
                    "YouTube blocked automated caption retrieval from this server's cloud IP. " +
                    "Retrying the URL alone will fail again. Please paste a transcript (or upload .SRT/.VTT/.TXT) " +
                    "or upload an audio/video file instead."
            );
        }

        int prevAttempts = jobRepository.findTopByContentIdOrderByCreatedAtDesc(contentId)
                .map(ProcessingJob::getAttempts)
                .orElse(0);

        content.setStatus(ProcessingStatus.QUEUED);
        content.setErrorMessage(null);
        contentRepository.save(content);

        ProcessingJob job = jobRepository.save(ProcessingJob.builder()
                .content(content)
                .user(content.getUser())
                .jobType(content.getSourceType() == SourceType.YOUTUBE ? "YOUTUBE_PIPELINE" : "FULL_PIPELINE")
                .status(ProcessingStatus.QUEUED)
                .progressPercent(5)
                .currentStage("Retry queued")
                .attempts(prevAttempts + 1)
                .build());

        Long jobId = job.getId();
        triggerAfterCommit(() -> processingService.processAsync(contentId, jobId, fallbackTranscriptText));
        return toDto(content);
    }

    @Transactional
    public void deleteContent(Long userId, Long contentId) {
        ContentSource content = getOwnedContent(userId, contentId);
        uploadedFileRepository.findByContentId(contentId).ifPresent(uf -> storageService.deleteIfExists(uf.getStoragePath()));
        contentRepository.delete(content);
    }

    @Transactional(readOnly = true)
    public List<ProcessingJobDto> listJobs(Long userId, Long contentId) {
        getOwnedContent(userId, contentId);
        return jobRepository.findByContentIdAndUserIdOrderByCreatedAtDesc(contentId, userId).stream()
                .map(this::toJobDto)
                .toList();
    }

    @Transactional(readOnly = true)
    public Resource loadMediaFile(Long userId, Long contentId) {
        getOwnedContent(userId, contentId);
        UploadedFile uf = uploadedFileRepository.findByContentId(contentId)
                .orElseThrow(() -> new ResourceNotFoundException("No uploaded media file for this content"));
        return storageService.loadAsResource(uf.getStoragePath());
    }

    @Transactional(readOnly = true)
    public ContentSource getOwnedContent(Long userId, Long contentId) {
        return contentRepository.findByIdAndUserId(contentId, userId)
                .orElseThrow(() -> new ResourceNotFoundException("Content not found"));
    }

    // --- Folders & Tags ---

    @Transactional(readOnly = true)
    public List<FolderDto> listFolders(Long userId) {
        return folderRepository.findByUserIdOrderByNameAsc(userId).stream()
                .map(f -> FolderDto.builder()
                        .id(f.getId())
                        .name(f.getName())
                        .color(f.getColor())
                        .parentId(f.getParent() != null ? f.getParent().getId() : null)
                        .createdAt(f.getCreatedAt())
                        .build())
                .toList();
    }

    @Transactional
    public FolderDto createFolder(Long userId, FolderRequest request) {
        User user = userService.getRequiredUser(userId);
        Folder parent = request.getParentId() != null ? resolveFolder(userId, request.getParentId()) : null;
        Folder folder = folderRepository.save(Folder.builder()
                .user(user)
                .name(request.getName().trim())
                .color(request.getColor() != null ? request.getColor() : "#6366f1")
                .parent(parent)
                .build());
        return FolderDto.builder()
                .id(folder.getId())
                .name(folder.getName())
                .color(folder.getColor())
                .parentId(parent != null ? parent.getId() : null)
                .createdAt(folder.getCreatedAt())
                .build();
    }

    @Transactional
    public void deleteFolder(Long userId, Long folderId) {
        Folder folder = folderRepository.findByIdAndUserId(folderId, userId)
                .orElseThrow(() -> new ResourceNotFoundException("Folder not found"));
        folderRepository.delete(folder);
    }

    @Transactional(readOnly = true)
    public List<TagDto> listTags(Long userId) {
        return tagRepository.findByUserIdOrderByNameAsc(userId).stream()
                .map(t -> TagDto.builder().id(t.getId()).name(t.getName()).color(t.getColor()).build())
                .toList();
    }

    private Folder resolveFolder(Long userId, Long folderId) {
        if (folderId == null) return null;
        return folderRepository.findByIdAndUserId(folderId, userId)
                .orElseThrow(() -> new ResourceNotFoundException("Folder not found"));
    }

    private Set<Tag> resolveTags(User user, List<String> tagNames) {
        if (tagNames == null || tagNames.isEmpty()) return new HashSet<>();
        Set<Tag> tags = new HashSet<>();
        for (String raw : tagNames) {
            if (raw == null || raw.isBlank()) continue;
            String clean = raw.trim();
            Tag tag = tagRepository.findByUserIdAndNameIgnoreCase(user.getId(), clean)
                    .orElseGet(() -> tagRepository.save(Tag.builder().user(user).name(clean).build()));
            tags.add(tag);
        }
        return tags;
    }

    private SourceType inferSourceType(String filename, String mimeType) {
        String lower = filename.toLowerCase(Locale.ROOT);
        if (lower.endsWith(".mp4") || lower.endsWith(".mov") || lower.endsWith(".webm")
                || (mimeType != null && mimeType.toLowerCase(Locale.ROOT).startsWith("video/"))) {
            return SourceType.VIDEO;
        }
        return SourceType.AUDIO;
    }

    private void triggerAfterCommit(Runnable runnable) {
        if (TransactionSynchronizationManager.isSynchronizationActive()) {
            TransactionSynchronizationManager.registerSynchronization(new TransactionSynchronization() {
                @Override
                public void afterCommit() {
                    runnable.run();
                }
            });
        } else {
            runnable.run();
        }
    }

    public ContentDto toDto(ContentSource c) {
        UploadedFile uf = uploadedFileRepository.findByContentId(c.getId()).orElse(null);
        ProcessingJob job = jobRepository.findTopByContentIdOrderByCreatedAtDesc(c.getId()).orElse(null);

        return ContentDto.builder()
                .id(c.getId())
                .title(c.getTitle())
                .description(c.getDescription())
                .sourceType(c.getSourceType())
                .category(c.getCategory())
                .status(c.getStatus())
                .sourceUrl(c.getSourceUrl())
                .externalVideoId(c.getExternalVideoId())
                .durationSeconds(c.getDurationSeconds())
                .language(c.getLanguage())
                .thumbnailUrl(c.getThumbnailUrl())
                .favorite(c.isFavorite())
                .archived(c.isArchived())
                .lastViewedAt(c.getLastViewedAt())
                .errorMessage(c.getErrorMessage())
                .folder(c.getFolder() != null ? FolderDto.builder()
                        .id(c.getFolder().getId())
                        .name(c.getFolder().getName())
                        .color(c.getFolder().getColor())
                        .build() : null)
                .tags(c.getTags().stream()
                        .map(t -> TagDto.builder().id(t.getId()).name(t.getName()).color(t.getColor()).build())
                        .toList())
                .originalFilename(uf != null ? uf.getOriginalFilename() : null)
                .fileSizeBytes(uf != null ? uf.getFileSizeBytes() : null)
                .mimeType(uf != null ? uf.getMimeType() : null)
                .latestJob(job != null ? toJobDto(job) : null)
                .createdAt(c.getCreatedAt())
                .updatedAt(c.getUpdatedAt())
                .build();
    }

    private boolean isPermanentYoutubeCaptionBlock(String errorMessage) {
        if (errorMessage == null || errorMessage.isBlank()) {
            return false;
        }
        String lower = errorMessage.toLowerCase(Locale.ROOT);
        return lower.contains("blocked automated caption")
                || lower.contains("cloud ip")
                || lower.contains("blocking requests from your ip")
                || lower.contains("captions are unavailable");
    }

    private ProcessingJobDto toJobDto(ProcessingJob job) {
        return ProcessingJobDto.builder()
                .id(job.getId())
                .jobType(job.getJobType())
                .status(job.getStatus())
                .progressPercent(job.getProgressPercent())
                .currentStage(job.getCurrentStage())
                .errorMessage(job.getErrorMessage())
                .attempts(job.getAttempts())
                .startedAt(job.getStartedAt())
                .completedAt(job.getCompletedAt())
                .createdAt(job.getCreatedAt())
                .build();
    }
}
