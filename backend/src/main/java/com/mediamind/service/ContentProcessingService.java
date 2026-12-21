package com.mediamind.service;

import com.mediamind.entity.*;
import com.mediamind.entity.enums.*;
import com.mediamind.integration.AiDtos.*;
import com.mediamind.integration.AiServiceClient;
import com.mediamind.integration.StorageService;
import com.mediamind.repository.*;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.scheduling.annotation.Async;
import org.springframework.stereotype.Service;
import org.springframework.transaction.support.TransactionTemplate;
import org.springframework.web.client.ResourceAccessException;
import org.springframework.web.client.RestClientResponseException;

import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneOffset;
import java.util.*;

@Slf4j
@Service
@RequiredArgsConstructor
public class ContentProcessingService {

    private final ContentSourceRepository contentRepository;
    private final UploadedFileRepository uploadedFileRepository;
    private final ProcessingJobRepository jobRepository;
    private final TranscriptRepository transcriptRepository;
    private final SpeakerRepository speakerRepository;
    private final SummaryRepository summaryRepository;
    private final NoteRepository noteRepository;
    private final MeetingRepository meetingRepository;
    private final MeetingDecisionRepository decisionRepository;
    private final ActionItemRepository actionItemRepository;
    private final TaskItemRepository taskRepository;
    private final FlashcardRepository flashcardRepository;
    private final UserPreferenceRepository preferenceRepository;
    private final NotificationService notificationService;
    private final AiServiceClient aiServiceClient;
    private final StorageService storageService;
    private final JsonHelper jsonHelper;
    private final TransactionTemplate transactionTemplate;

    @Async("mediaProcessingExecutor")
    public void processAsync(Long contentId, Long jobId, String fallbackTranscriptText) {
        try {
            updateStage(contentId, jobId, ProcessingStatus.PROCESSING, 10, "Preparing media source");

            ContentSource content = contentRepository.findById(contentId).orElseThrow();
            User user = content.getUser();

            TranscribeResponse transcriptResp;
            if (content.getSourceType() == SourceType.YOUTUBE) {
                updateStage(contentId, jobId, ProcessingStatus.PROCESSING, 25, "Retrieving YouTube captions");
                transcriptResp = aiServiceClient.processYoutube(
                        YouTubeTranscriptRequest.builder()
                                .url(content.getSourceUrl())
                                .fallbackTranscriptText(fallbackTranscriptText)
                                .build()
                );
            } else {
                UploadedFile uf = uploadedFileRepository.findByContentId(contentId)
                        .orElseThrow(() -> new IllegalStateException("Uploaded file record missing"));
                java.nio.file.Path absPath = storageService.resolvePath(uf.getStoragePath()).toAbsolutePath();
                updateStage(contentId, jobId, ProcessingStatus.PROCESSING, 30, "Extracting audio & running Whisper transcription");
                boolean isVideoFile = content.getSourceType() == SourceType.VIDEO || isVideoFilename(uf.getOriginalFilename());
                transcriptResp = aiServiceClient.transcribeUpload(
                        absPath,
                        isVideoFile ? "VIDEO" : "AUDIO",
                        null
                );
            }

            transactionTemplate.executeWithoutResult(status -> saveTranscriptAndMeta(contentId, transcriptResp));
            updateStage(contentId, jobId, ProcessingStatus.PROCESSING, 55, "Generating AI summary");

            String fullText = transcriptResp.getFullText() != null ? transcriptResp.getFullText() : "";
            ContentSource refreshed = contentRepository.findById(contentId).orElseThrow();
            String effectiveTitle = refreshed.getTitle();

            UserPreference pref = preferenceRepository.findByUserId(user.getId()).orElse(null);
            SummaryType defaultType = resolveDefaultSummaryType(refreshed, pref);

            if (!fullText.isBlank()) {
                SummarizeResponse sumResp = aiServiceClient.summarize(
                        SummarizeRequest.builder()
                                .title(effectiveTitle)
                                .transcriptText(fullText)
                                .summaryType(defaultType.name())
                                .build()
                );
                transactionTemplate.executeWithoutResult(s -> saveSummary(contentId, user.getId(), defaultType, sumResp));

                updateStage(contentId, jobId, ProcessingStatus.PROCESSING, 70, "Creating structured smart notes");
                NotesResponse notesResp = aiServiceClient.generateNotes(
                        NotesRequest.builder()
                                .title(effectiveTitle)
                                .transcriptText(fullText)
                                .build()
                );
                transactionTemplate.executeWithoutResult(s -> saveNotes(contentId, user.getId(), notesResp));

                updateStage(contentId, jobId, ProcessingStatus.PROCESSING, 85, "Extracting meeting insights & action items");
                MeetingAnalyzeResponse meetingResp = aiServiceClient.analyzeMeeting(
                        MeetingAnalyzeRequest.builder()
                                .title(effectiveTitle)
                                .transcriptText(fullText)
                                .segments(toQaSegments(transcriptResp.getSegments()))
                                .build()
                );
                boolean autoTasks = pref == null || pref.isAutoExtractTasks();
                transactionTemplate.executeWithoutResult(s -> saveMeetingIntelligence(contentId, user.getId(), meetingResp, autoTasks));

                updateStage(contentId, jobId, ProcessingStatus.PROCESSING, 95, "Generating study flashcards");
                FlashcardResponse fcResp = aiServiceClient.generateFlashcards(
                        FlashcardRequest.builder()
                                .title(effectiveTitle)
                                .transcriptText(fullText)
                                .count(6)
                                .build()
                );
                transactionTemplate.executeWithoutResult(s -> saveFlashcards(contentId, user.getId(), fcResp));
            }

            transactionTemplate.executeWithoutResult(s -> {
                ContentSource c = contentRepository.findById(contentId).orElseThrow();
                c.setStatus(ProcessingStatus.COMPLETED);
                c.setErrorMessage(null);
                contentRepository.save(c);

                ProcessingJob job = jobRepository.findById(jobId).orElseThrow();
                job.setStatus(ProcessingStatus.COMPLETED);
                job.setProgressPercent(100);
                job.setCurrentStage("Completed");
                job.setCompletedAt(Instant.now());
                jobRepository.save(job);

                notificationService.create(
                        c.getUser(),
                        NotificationType.PROCESSING_COMPLETED,
                        "Processing completed",
                        "'" + c.getTitle() + "' is ready with transcript, summary, notes, and insights.",
                        "CONTENT",
                        c.getId()
                );
            });
        } catch (Exception ex) {
            String readableError = formatProcessingError(ex);
            log.error("Processing failed for contentId={}: {}", contentId, readableError, ex);
            transactionTemplate.executeWithoutResult(s -> {
                contentRepository.findById(contentId).ifPresent(c -> {
                    c.setStatus(ProcessingStatus.FAILED);
                    c.setErrorMessage(truncate(readableError, 1500));
                    contentRepository.save(c);
                    notificationService.create(
                            c.getUser(),
                            NotificationType.PROCESSING_FAILED,
                            "Processing failed",
                            "Processing failed for '" + c.getTitle() + "': " + truncate(readableError, 200),
                            "CONTENT",
                            c.getId()
                    );
                });
                jobRepository.findById(jobId).ifPresent(j -> {
                    j.setStatus(ProcessingStatus.FAILED);
                    j.setCurrentStage("Failed");
                    j.setErrorMessage(truncate(readableError, 1500));
                    j.setCompletedAt(Instant.now());
                    jobRepository.save(j);
                });
            });
        }
    }

    private void updateStage(Long contentId, Long jobId, ProcessingStatus status, int progress, String stage) {
        transactionTemplate.executeWithoutResult(s -> {
            contentRepository.findById(contentId).ifPresent(c -> {
                c.setStatus(status);
                contentRepository.save(c);
            });
            jobRepository.findById(jobId).ifPresent(j -> {
                j.setStatus(status);
                j.setProgressPercent(progress);
                j.setCurrentStage(stage);
                if (j.getStartedAt() == null) {
                    j.setStartedAt(Instant.now());
                }
                jobRepository.save(j);
            });
        });
    }

    private void saveTranscriptAndMeta(Long contentId, TranscribeResponse resp) {
        ContentSource c = contentRepository.findById(contentId).orElseThrow();
        c.setDurationSeconds(resp.getDurationSeconds());
        c.setLanguage(resp.getDetectedLanguage());
        if (resp.getThumbnailUrl() != null && c.getThumbnailUrl() == null) {
            c.setThumbnailUrl(resp.getThumbnailUrl());
        }
        if (resp.getVideoId() != null && c.getExternalVideoId() == null) {
            c.setExternalVideoId(resp.getVideoId());
        }
        contentRepository.save(c);

        transcriptRepository.findByContentId(contentId).ifPresent(existing -> {
            transcriptRepository.delete(existing);
            transcriptRepository.flush();
        });

        Transcript transcript = Transcript.builder()
                .content(c)
                .fullText(resp.getFullText() != null ? resp.getFullText() : "")
                .detectedLanguage(resp.getDetectedLanguage())
                .wordCount(resp.getWordCount())
                .durationSeconds(resp.getDurationSeconds())
                .provider(resp.getProvider())
                .build();

        Map<String, Speaker> speakerCache = new HashMap<>();
        if (resp.getSegments() != null) {
            for (TranscriptSegmentDto segDto : resp.getSegments()) {
                Speaker speaker = null;
                if (segDto.getSpeakerLabel() != null && !segDto.getSpeakerLabel().isBlank()) {
                    speaker = speakerCache.computeIfAbsent(segDto.getSpeakerLabel(), label ->
                            speakerRepository.findByContentIdAndSpeakerLabel(contentId, label)
                                    .orElseGet(() -> speakerRepository.save(Speaker.builder()
                                            .content(c)
                                            .speakerLabel(label)
                                            .displayName(label)
                                            .build())));
                }
                transcript.getSegments().add(TranscriptSegment.builder()
                        .transcript(transcript)
                        .speaker(speaker)
                        .segmentIndex(segDto.getSegmentIndex())
                        .startSeconds(segDto.getStartSeconds())
                        .endSeconds(segDto.getEndSeconds())
                        .text(segDto.getText())
                        .build());
            }
        }
        transcriptRepository.save(transcript);
    }

    private void saveSummary(Long contentId, Long userId, SummaryType type, SummarizeResponse resp) {
        ContentSource c = contentRepository.findById(contentId).orElseThrow();
        Summary summary = summaryRepository.findByContentIdAndUserIdAndSummaryType(contentId, userId, type)
                .orElseGet(() -> Summary.builder().content(c).user(c.getUser()).summaryType(type).build());
        summary.setTitle(resp.getTitle());
        summary.setContentMarkdown(resp.getContentMarkdown());
        summary.setMainIdeasJson(jsonHelper.toJson(resp.getMainIdeas()));
        summary.setKeyDecisionsJson(jsonHelper.toJson(resp.getKeyDecisions()));
        summary.setDefinitionsJson(jsonHelper.toJson(resp.getDefinitions()));
        summary.setExamplesJson(jsonHelper.toJson(resp.getExamples()));
        summary.setConclusionsJson(jsonHelper.toJson(resp.getConclusions()));
        summary.setEdited(false);
        summaryRepository.save(summary);
    }

    private void saveNotes(Long contentId, Long userId, NotesResponse resp) {
        ContentSource c = contentRepository.findById(contentId).orElseThrow();
        List<Note> existing = noteRepository.findByContentIdAndUserIdOrderByUpdatedAtDesc(contentId, userId);
        Note note = existing.isEmpty()
                ? Note.builder().content(c).user(c.getUser()).build()
                : existing.get(0);
        note.setTitle(resp.getTitle());
        note.setContentMarkdown(resp.getContentMarkdown());
        note.setTopicsJson(jsonHelper.toJson(resp.getTopics()));
        note.setKeywordsJson(jsonHelper.toJson(resp.getKeywords()));
        note.setDefinitionsJson(jsonHelper.toJson(resp.getDefinitions()));
        noteRepository.save(note);
    }

    private void saveMeetingIntelligence(Long contentId, Long userId, MeetingAnalyzeResponse resp, boolean autoTasks) {
        ContentSource c = contentRepository.findById(contentId).orElseThrow();
        meetingRepository.findByContentIdAndUserId(contentId, userId).ifPresent(m -> {
            meetingRepository.delete(m);
            meetingRepository.flush();
        });

        Meeting meeting = Meeting.builder()
                .content(c)
                .user(c.getUser())
                .meetingTitle(resp.getMeetingTitle() != null ? resp.getMeetingTitle() : c.getTitle())
                .meetingDate(c.getCreatedAt() != null ? c.getCreatedAt() : Instant.now())
                .participantsJson(jsonHelper.toJson(resp.getParticipants()))
                .agendaJson(jsonHelper.toJson(resp.getAgenda()))
                .discussionPointsJson(jsonHelper.toJson(resp.getDiscussionPoints()))
                .conclusionsJson(jsonHelper.toJson(resp.getConclusions()))
                .followUpsJson(jsonHelper.toJson(resp.getFollowUps()))
                .unresolvedQuestionsJson(jsonHelper.toJson(resp.getUnresolvedQuestions()))
                .build();
        meeting = meetingRepository.save(meeting);

        if (resp.getDecisions() != null) {
            for (DecisionDto d : resp.getDecisions()) {
                decisionRepository.save(MeetingDecision.builder()
                        .meeting(meeting)
                        .content(c)
                        .title(d.getTitle())
                        .description(d.getDescription())
                        .relatedTopic(d.getRelatedTopic())
                        .timestampSeconds(d.getTimestampSeconds())
                        .build());
            }
        }

        if (resp.getActionItems() != null && actionItemRepository.findByContentIdAndUserIdOrderByCreatedAtAsc(contentId, userId).isEmpty()) {
            for (ActionItemDto ai : resp.getActionItems()) {
                PriorityLevel priority = parsePriority(ai.getPriority());
                LocalDate dueDate = parseIsoDateOrNull(ai.getDueDateText());
                ActionItem savedAi = actionItemRepository.save(ActionItem.builder()
                        .content(c)
                        .meeting(meeting)
                        .user(c.getUser())
                        .description(ai.getDescription())
                        .assignee(ai.getAssignee() != null && !ai.getAssignee().isBlank() ? ai.getAssignee() : "Unassigned")
                        .dueDate(dueDate)
                        .priority(priority)
                        .relatedDiscussion(ai.getRelatedDiscussion())
                        .timestampSeconds(ai.getTimestampSeconds())
                        .build());

                if (autoTasks) {
                    TaskItem task = taskRepository.save(TaskItem.builder()
                            .user(c.getUser())
                            .content(c)
                            .actionItem(savedAi)
                            .title(truncate(ai.getDescription(), 240))
                            .description("Extracted from '" + c.getTitle() + "' (Assignee: " + savedAi.getAssignee() + ")")
                            .status(TaskStatus.TODO)
                            .priority(priority)
                            .dueDate(dueDate != null ? dueDate.atStartOfDay(ZoneOffset.UTC).toInstant() : null)
                            .build());
                    savedAi.setConvertedTaskId(task.getId());
                    actionItemRepository.save(savedAi);
                }
            }
        }
    }

    private void saveFlashcards(Long contentId, Long userId, FlashcardResponse resp) {
        if (resp.getFlashcards() == null || !flashcardRepository.findByContentIdAndUserIdOrderByCreatedAtAsc(contentId, userId).isEmpty()) {
            return;
        }
        ContentSource c = contentRepository.findById(contentId).orElseThrow();
        for (FlashcardDto fc : resp.getFlashcards()) {
            flashcardRepository.save(Flashcard.builder()
                    .content(c)
                    .user(c.getUser())
                    .question(fc.getQuestion())
                    .answer(fc.getAnswer())
                    .topic(fc.getTopic())
                    .difficultyRating(FlashcardRating.NEW)
                    .build());
        }
    }

    private SummaryType resolveDefaultSummaryType(ContentSource content, UserPreference pref) {
        if (content.getSourceType() == SourceType.MEETING || content.getCategory() == ContentCategory.MEETING) {
            return SummaryType.MEETING;
        }
        if (pref != null && pref.getDefaultSummaryType() != null) {
            try {
                return SummaryType.valueOf(pref.getDefaultSummaryType());
            } catch (IllegalArgumentException ignored) {
            }
        }
        return SummaryType.DETAILED;
    }

    private List<QaSegmentInput> toQaSegments(List<TranscriptSegmentDto> segments) {
        if (segments == null) {
            return List.of();
        }
        return segments.stream()
                .map(s -> QaSegmentInput.builder()
                        .segmentIndex(s.getSegmentIndex())
                        .startSeconds(s.getStartSeconds())
                        .endSeconds(s.getEndSeconds())
                        .text(s.getText())
                        .speakerLabel(s.getSpeakerLabel())
                        .build())
                .toList();
    }

    private PriorityLevel parsePriority(String raw) {
        if (raw == null) return PriorityLevel.MEDIUM;
        try {
            return PriorityLevel.valueOf(raw.toUpperCase(Locale.ROOT));
        } catch (IllegalArgumentException e) {
            return PriorityLevel.MEDIUM;
        }
    }

    private LocalDate parseIsoDateOrNull(String raw) {
        if (raw == null || raw.isBlank()) return null;
        try {
            return LocalDate.parse(raw.trim());
        } catch (Exception e) {
            return null;
        }
    }

    private boolean isVideoFilename(String filename) {
        if (filename == null) return false;
        String lower = filename.toLowerCase(Locale.ROOT);
        return lower.endsWith(".mp4") || lower.endsWith(".mov") || lower.endsWith(".webm");
    }

    private String formatProcessingError(Exception ex) {
        if (ex instanceof RestClientResponseException rce) {
            String detail = jsonHelper.extractErrorDetail(rce.getResponseBodyAsString());
            if (detail != null && !detail.isBlank()) {
                return detail;
            }
            if (rce.getStatusCode().value() == 502 || rce.getStatusCode().value() == 504) {
                return "AI processing service timed out or was waking up. Please wait a moment and retry.";
            }
        }
        if (ex instanceof ResourceAccessException) {
            return "Unable to reach the AI processing service or the request timed out. Please retry in a moment.";
        }
        return ex.getMessage() != null ? ex.getMessage() : "Unexpected processing failure";
    }

    private String truncate(String s, int max) {
        if (s == null) return "";
        return s.length() <= max ? s : s.substring(0, max - 3) + "...";
    }
}
