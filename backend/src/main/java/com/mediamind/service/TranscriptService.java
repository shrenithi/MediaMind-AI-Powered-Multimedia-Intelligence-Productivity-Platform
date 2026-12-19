package com.mediamind.service;

import com.mediamind.entity.*;
import com.mediamind.exception.ResourceNotFoundException;
import com.mediamind.repository.*;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Instant;
import java.util.List;
import java.util.Locale;

@Service
@RequiredArgsConstructor
public class TranscriptService {

    private final TranscriptRepository transcriptRepository;
    private final TranscriptSegmentRepository segmentRepository;
    private final SpeakerRepository speakerRepository;
    private final BookmarkRepository bookmarkRepository;
    private final ContentService contentService;

    @Transactional(readOnly = true)
    public TranscriptDto getTranscript(Long userId, Long contentId, String search) {
        contentService.getOwnedContent(userId, contentId);
        Transcript t = transcriptRepository.findByContentIdAndContentUserId(contentId, userId)
                .orElseThrow(() -> new ResourceNotFoundException("Transcript not available yet"));

        List<TranscriptSegment> rawSegments = segmentRepository.findByTranscriptIdOrderBySegmentIndexAsc(t.getId());
        String q = search != null && !search.isBlank() ? search.trim().toLowerCase(Locale.ROOT) : null;

        List<SegmentDto> segments = rawSegments.stream()
                .filter(s -> q == null || s.getText().toLowerCase(Locale.ROOT).contains(q))
                .map(s -> SegmentDto.builder()
                        .id(s.getId())
                        .segmentIndex(s.getSegmentIndex())
                        .startSeconds(s.getStartSeconds())
                        .endSeconds(s.getEndSeconds())
                        .text(s.getText())
                        .highlighted(s.isHighlighted())
                        .speakerId(s.getSpeaker() != null ? s.getSpeaker().getId() : null)
                        .speakerName(s.getSpeaker() != null
                                ? (s.getSpeaker().getDisplayName() != null ? s.getSpeaker().getDisplayName() : s.getSpeaker().getSpeakerLabel())
                                : null)
                        .build())
                .toList();

        List<SpeakerDto> speakers = speakerRepository.findByContentId(contentId).stream()
                .map(sp -> SpeakerDto.builder()
                        .id(sp.getId())
                        .speakerLabel(sp.getSpeakerLabel())
                        .displayName(sp.getDisplayName())
                        .build())
                .toList();

        return TranscriptDto.builder()
                .id(t.getId())
                .contentId(contentId)
                .fullText(t.getFullText())
                .detectedLanguage(t.getDetectedLanguage())
                .wordCount(t.getWordCount())
                .durationSeconds(t.getDurationSeconds())
                .provider(t.getProvider())
                .speakers(speakers)
                .segments(segments)
                .createdAt(t.getCreatedAt())
                .build();
    }

    @Transactional
    public SegmentDto toggleHighlight(Long userId, Long segmentId) {
        TranscriptSegment seg = segmentRepository.findByIdAndTranscriptContentUserId(segmentId, userId)
                .orElseThrow(() -> new ResourceNotFoundException("Transcript segment not found"));
        seg.setHighlighted(!seg.isHighlighted());
        segmentRepository.save(seg);
        return SegmentDto.builder()
                .id(seg.getId())
                .segmentIndex(seg.getSegmentIndex())
                .startSeconds(seg.getStartSeconds())
                .endSeconds(seg.getEndSeconds())
                .text(seg.getText())
                .highlighted(seg.isHighlighted())
                .speakerId(seg.getSpeaker() != null ? seg.getSpeaker().getId() : null)
                .speakerName(seg.getSpeaker() != null ? seg.getSpeaker().getDisplayName() : null)
                .build();
    }

    @Transactional
    public SpeakerDto renameSpeaker(Long userId, Long contentId, Long speakerId, String displayName) {
        contentService.getOwnedContent(userId, contentId);
        Speaker sp = speakerRepository.findById(speakerId)
                .filter(s -> s.getContent().getId().equals(contentId))
                .orElseThrow(() -> new ResourceNotFoundException("Speaker not found"));
        sp.setDisplayName(displayName.trim());
        speakerRepository.save(sp);
        return SpeakerDto.builder()
                .id(sp.getId())
                .speakerLabel(sp.getSpeakerLabel())
                .displayName(sp.getDisplayName())
                .build();
    }

    @Transactional(readOnly = true)
    public List<BookmarkDto> listBookmarks(Long userId, Long contentId) {
        contentService.getOwnedContent(userId, contentId);
        return bookmarkRepository.findByContentIdAndUserIdOrderByCreatedAtDesc(contentId, userId).stream()
                .map(BookmarkDto::from)
                .toList();
    }

    @Transactional
    public BookmarkDto createBookmark(Long userId, Long contentId, CreateBookmarkRequest request) {
        ContentSource content = contentService.getOwnedContent(userId, contentId);
        TranscriptSegment seg = null;
        if (request.getSegmentId() != null) {
            seg = segmentRepository.findByIdAndTranscriptContentUserId(request.getSegmentId(), userId)
                    .orElseThrow(() -> new ResourceNotFoundException("Segment not found"));
        }
        Bookmark b = bookmarkRepository.save(Bookmark.builder()
                .user(content.getUser())
                .content(content)
                .segment(seg)
                .title(request.getTitle().trim())
                .timestampSeconds(request.getTimestampSeconds() != null ? request.getTimestampSeconds()
                        : (seg != null ? seg.getStartSeconds() : null))
                .noteText(request.getNoteText())
                .build());
        return BookmarkDto.from(b);
    }

    @Transactional
    public void deleteBookmark(Long userId, Long bookmarkId) {
        Bookmark b = bookmarkRepository.findByIdAndUserId(bookmarkId, userId)
                .orElseThrow(() -> new ResourceNotFoundException("Bookmark not found"));
        bookmarkRepository.delete(b);
    }

    @Data
    @Builder
    @NoArgsConstructor
    @AllArgsConstructor
    public static class TranscriptDto {
        private Long id;
        private Long contentId;
        private String fullText;
        private String detectedLanguage;
        private int wordCount;
        private Double durationSeconds;
        private String provider;
        private List<SpeakerDto> speakers;
        private List<SegmentDto> segments;
        private Instant createdAt;
    }

    @Data
    @Builder
    @NoArgsConstructor
    @AllArgsConstructor
    public static class SegmentDto {
        private Long id;
        private int segmentIndex;
        private double startSeconds;
        private double endSeconds;
        private String text;
        private boolean highlighted;
        private Long speakerId;
        private String speakerName;
    }

    @Data
    @Builder
    @NoArgsConstructor
    @AllArgsConstructor
    public static class SpeakerDto {
        private Long id;
        private String speakerLabel;
        private String displayName;
    }

    @Data
    public static class CreateBookmarkRequest {
        private Long segmentId;
        private String title;
        private Double timestampSeconds;
        private String noteText;
    }

    @Data
    @Builder
    @NoArgsConstructor
    @AllArgsConstructor
    public static class BookmarkDto {
        private Long id;
        private Long contentId;
        private Long segmentId;
        private String title;
        private Double timestampSeconds;
        private String noteText;
        private Instant createdAt;

        public static BookmarkDto from(Bookmark b) {
            return BookmarkDto.builder()
                    .id(b.getId())
                    .contentId(b.getContent().getId())
                    .segmentId(b.getSegment() != null ? b.getSegment().getId() : null)
                    .title(b.getTitle())
                    .timestampSeconds(b.getTimestampSeconds())
                    .noteText(b.getNoteText())
                    .createdAt(b.getCreatedAt())
                    .build();
        }
    }
}
