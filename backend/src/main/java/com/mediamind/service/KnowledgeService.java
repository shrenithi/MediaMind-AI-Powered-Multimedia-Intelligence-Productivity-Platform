package com.mediamind.service;

import com.mediamind.entity.ContentSource;
import com.mediamind.entity.Note;
import com.mediamind.entity.Summary;
import com.mediamind.entity.Transcript;
import com.mediamind.entity.enums.SummaryType;
import com.mediamind.exception.BadRequestException;
import com.mediamind.exception.ResourceNotFoundException;
import com.mediamind.integration.AiDtos.*;
import com.mediamind.integration.AiServiceClient;
import com.mediamind.repository.NoteRepository;
import com.mediamind.repository.SummaryRepository;
import com.mediamind.repository.TranscriptRepository;
import jakarta.validation.constraints.NotBlank;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Instant;
import java.util.List;

@Service
@RequiredArgsConstructor
public class KnowledgeService {

    private final SummaryRepository summaryRepository;
    private final NoteRepository noteRepository;
    private final TranscriptRepository transcriptRepository;
    private final ContentService contentService;
    private final AiServiceClient aiServiceClient;
    private final JsonHelper jsonHelper;

    @Transactional(readOnly = true)
    public List<SummaryDto> listSummaries(Long userId, Long contentId) {
        contentService.getOwnedContent(userId, contentId);
        return summaryRepository.findByContentIdAndUserIdOrderByUpdatedAtDesc(contentId, userId).stream()
                .map(this::toSummaryDto)
                .toList();
    }

    @Transactional
    public SummaryDto generateSummary(Long userId, Long contentId, SummaryType type) {
        ContentSource content = contentService.getOwnedContent(userId, contentId);
        Transcript transcript = requireTranscript(contentId);

        SummarizeResponse resp = aiServiceClient.summarize(SummarizeRequest.builder()
                .title(content.getTitle())
                .transcriptText(transcript.getFullText())
                .summaryType(type.name())
                .build());

        Summary summary = summaryRepository.findByContentIdAndUserIdAndSummaryType(contentId, userId, type)
                .orElseGet(() -> Summary.builder()
                        .content(content)
                        .user(content.getUser())
                        .summaryType(type)
                        .build());
        summary.setTitle(resp.getTitle());
        summary.setContentMarkdown(resp.getContentMarkdown());
        summary.setMainIdeasJson(jsonHelper.toJson(resp.getMainIdeas()));
        summary.setKeyDecisionsJson(jsonHelper.toJson(resp.getKeyDecisions()));
        summary.setDefinitionsJson(jsonHelper.toJson(resp.getDefinitions()));
        summary.setExamplesJson(jsonHelper.toJson(resp.getExamples()));
        summary.setConclusionsJson(jsonHelper.toJson(resp.getConclusions()));
        summary.setEdited(false);

        return toSummaryDto(summaryRepository.save(summary));
    }

    @Transactional
    public SummaryDto updateSummary(Long userId, Long summaryId, UpdateSummaryRequest request) {
        Summary summary = summaryRepository.findByIdAndUserId(summaryId, userId)
                .orElseThrow(() -> new ResourceNotFoundException("Summary not found"));
        if (request.getTitle() != null && !request.getTitle().isBlank()) {
            summary.setTitle(request.getTitle().trim());
        }
        summary.setContentMarkdown(request.getContentMarkdown());
        summary.setEdited(true);
        return toSummaryDto(summaryRepository.save(summary));
    }

    @Transactional(readOnly = true)
    public List<NoteDto> listNotes(Long userId, Long contentId) {
        contentService.getOwnedContent(userId, contentId);
        return noteRepository.findByContentIdAndUserIdOrderByUpdatedAtDesc(contentId, userId).stream()
                .map(this::toNoteDto)
                .toList();
    }

    @Transactional
    public NoteDto generateNotes(Long userId, Long contentId) {
        ContentSource content = contentService.getOwnedContent(userId, contentId);
        Transcript transcript = requireTranscript(contentId);

        NotesResponse resp = aiServiceClient.generateNotes(NotesRequest.builder()
                .title(content.getTitle())
                .transcriptText(transcript.getFullText())
                .build());

        List<Note> existing = noteRepository.findByContentIdAndUserIdOrderByUpdatedAtDesc(contentId, userId);
        Note note = existing.isEmpty()
                ? Note.builder().content(content).user(content.getUser()).build()
                : existing.get(0);
        note.setTitle(resp.getTitle());
        note.setContentMarkdown(resp.getContentMarkdown());
        note.setTopicsJson(jsonHelper.toJson(resp.getTopics()));
        note.setKeywordsJson(jsonHelper.toJson(resp.getKeywords()));
        note.setDefinitionsJson(jsonHelper.toJson(resp.getDefinitions()));

        return toNoteDto(noteRepository.save(note));
    }

    @Transactional
    public NoteDto updateNote(Long userId, Long noteId, UpdateNoteRequest request) {
        Note note = noteRepository.findByIdAndUserId(noteId, userId)
                .orElseThrow(() -> new ResourceNotFoundException("Note not found"));
        if (request.getTitle() != null && !request.getTitle().isBlank()) {
            note.setTitle(request.getTitle().trim());
        }
        if (request.getContentMarkdown() != null) {
            note.setContentMarkdown(request.getContentMarkdown());
        }
        if (request.getPersonalNotes() != null) {
            note.setPersonalNotes(request.getPersonalNotes());
        }
        if (request.getBookmarked() != null) {
            note.setBookmarked(request.getBookmarked());
        }
        return toNoteDto(noteRepository.save(note));
    }

    private Transcript requireTranscript(Long contentId) {
        Transcript t = transcriptRepository.findByContentId(contentId)
                .orElseThrow(() -> new BadRequestException("Transcript is not ready yet"));
        if (t.getFullText() == null || t.getFullText().isBlank()) {
            throw new BadRequestException("Transcript text is empty");
        }
        return t;
    }

    private SummaryDto toSummaryDto(Summary s) {
        return SummaryDto.builder()
                .id(s.getId())
                .contentId(s.getContent().getId())
                .summaryType(s.getSummaryType())
                .title(s.getTitle())
                .contentMarkdown(s.getContentMarkdown())
                .mainIdeas(jsonHelper.toStringList(s.getMainIdeasJson()))
                .keyDecisions(jsonHelper.toStringList(s.getKeyDecisionsJson()))
                .definitions(jsonHelper.toStringList(s.getDefinitionsJson()))
                .examples(jsonHelper.toStringList(s.getExamplesJson()))
                .conclusions(jsonHelper.toStringList(s.getConclusionsJson()))
                .edited(s.isEdited())
                .createdAt(s.getCreatedAt())
                .updatedAt(s.getUpdatedAt())
                .build();
    }

    private NoteDto toNoteDto(Note n) {
        return NoteDto.builder()
                .id(n.getId())
                .contentId(n.getContent().getId())
                .title(n.getTitle())
                .contentMarkdown(n.getContentMarkdown())
                .topics(jsonHelper.toStringList(n.getTopicsJson()))
                .keywords(jsonHelper.toStringList(n.getKeywordsJson()))
                .definitions(jsonHelper.toStringList(n.getDefinitionsJson()))
                .personalNotes(n.getPersonalNotes())
                .bookmarked(n.isBookmarked())
                .createdAt(n.getCreatedAt())
                .updatedAt(n.getUpdatedAt())
                .build();
    }

    @Data
    public static class UpdateSummaryRequest {
        private String title;
        @NotBlank(message = "Summary content is required")
        private String contentMarkdown;
    }

    @Data
    public static class UpdateNoteRequest {
        private String title;
        private String contentMarkdown;
        private String personalNotes;
        private Boolean bookmarked;
    }

    @Data
    @Builder
    @NoArgsConstructor
    @AllArgsConstructor
    public static class SummaryDto {
        private Long id;
        private Long contentId;
        private SummaryType summaryType;
        private String title;
        private String contentMarkdown;
        private List<String> mainIdeas;
        private List<String> keyDecisions;
        private List<String> definitions;
        private List<String> examples;
        private List<String> conclusions;
        private boolean edited;
        private Instant createdAt;
        private Instant updatedAt;
    }

    @Data
    @Builder
    @NoArgsConstructor
    @AllArgsConstructor
    public static class NoteDto {
        private Long id;
        private Long contentId;
        private String title;
        private String contentMarkdown;
        private List<String> topics;
        private List<String> keywords;
        private List<String> definitions;
        private String personalNotes;
        private boolean bookmarked;
        private Instant createdAt;
        private Instant updatedAt;
    }
}
