package com.mediamind.service;

import com.mediamind.entity.*;
import com.mediamind.repository.*;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.ArrayList;
import java.util.List;

@Service
@RequiredArgsConstructor
public class GlobalSearchService {

    private final ContentSourceRepository contentRepository;
    private final TranscriptSegmentRepository segmentRepository;
    private final SummaryRepository summaryRepository;
    private final NoteRepository noteRepository;
    private final TaskItemRepository taskRepository;
    private final MeetingDecisionRepository decisionRepository;

    @Transactional(readOnly = true)
    public GlobalSearchResultDto search(Long userId, String query) {
        String q = query != null ? query.trim() : "";
        if (q.isEmpty()) {
            return GlobalSearchResultDto.builder().query(q).results(List.of()).build();
        }

        List<SearchMatch> results = new ArrayList<>();

        for (ContentSource c : contentRepository.findTop8ByUserIdAndTitleContainingIgnoreCase(userId, q)) {
            results.add(SearchMatch.builder()
                    .type("CONTENT")
                    .id(c.getId())
                    .contentId(c.getId())
                    .title(c.getTitle())
                    .snippet(c.getDescription() != null ? c.getDescription() : c.getSourceType().name() + " • " + c.getStatus().name())
                    .build());
        }

        segmentRepository.searchUserSegments(userId, q).stream().limit(10).forEach(seg ->
                results.add(SearchMatch.builder()
                        .type("TRANSCRIPT")
                        .id(seg.getId())
                        .contentId(seg.getTranscript().getContent().getId())
                        .title(seg.getTranscript().getContent().getTitle())
                        .snippet(seg.getText())
                        .timestampSeconds(seg.getStartSeconds())
                        .build())
        );

        summaryRepository.findTop10ByUserIdAndContentMarkdownContainingIgnoreCase(userId, q).stream().limit(6).forEach(s ->
                results.add(SearchMatch.builder()
                        .type("SUMMARY")
                        .id(s.getId())
                        .contentId(s.getContent().getId())
                        .title(s.getTitle())
                        .snippet(excerpt(s.getContentMarkdown(), q))
                        .build())
        );

        noteRepository.searchUserNotes(userId, q).stream().limit(6).forEach(n ->
                results.add(SearchMatch.builder()
                        .type("NOTE")
                        .id(n.getId())
                        .contentId(n.getContent().getId())
                        .title(n.getTitle())
                        .snippet(excerpt(n.getContentMarkdown(), q))
                        .build())
        );

        taskRepository.searchUserTasks(userId, q).stream().limit(6).forEach(t ->
                results.add(SearchMatch.builder()
                        .type("TASK")
                        .id(t.getId())
                        .contentId(t.getContent() != null ? t.getContent().getId() : null)
                        .title(t.getTitle())
                        .snippet(t.getStatus().name() + " • " + t.getPriority().name())
                        .build())
        );

        decisionRepository.searchUserDecisions(userId, q).stream().limit(6).forEach(d ->
                results.add(SearchMatch.builder()
                        .type("DECISION")
                        .id(d.getId())
                        .contentId(d.getContent().getId())
                        .title(d.getTitle())
                        .snippet(d.getDescription())
                        .timestampSeconds(d.getTimestampSeconds())
                        .build())
        );

        return GlobalSearchResultDto.builder().query(q).results(results).build();
    }

    private String excerpt(String text, String query) {
        if (text == null) return "";
        int idx = text.toLowerCase().indexOf(query.toLowerCase());
        if (idx < 0) return text.substring(0, Math.min(140, text.length()));
        int start = Math.max(0, idx - 40);
        int end = Math.min(text.length(), idx + query.length() + 100);
        return (start > 0 ? "..." : "") + text.substring(start, end) + (end < text.length() ? "..." : "");
    }

    @Data
    @Builder
    @NoArgsConstructor
    @AllArgsConstructor
    public static class GlobalSearchResultDto {
        private String query;
        private List<SearchMatch> results;
    }

    @Data
    @Builder
    @NoArgsConstructor
    @AllArgsConstructor
    public static class SearchMatch {
        private String type;
        private Long id;
        private Long contentId;
        private String title;
        private String snippet;
        private Double timestampSeconds;
    }
}
