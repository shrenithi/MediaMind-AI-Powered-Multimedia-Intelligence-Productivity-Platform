package com.mediamind.service;

import com.lowagie.text.Document;
import com.lowagie.text.Font;
import com.lowagie.text.FontFactory;
import com.lowagie.text.Paragraph;
import com.lowagie.text.pdf.PdfWriter;
import com.mediamind.entity.*;
import com.mediamind.exception.ResourceNotFoundException;
import com.mediamind.repository.*;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.awt.Color;
import java.io.ByteArrayOutputStream;
import java.nio.charset.StandardCharsets;
import java.util.List;

@Service
@RequiredArgsConstructor
public class ExportService {

    private final ContentService contentService;
    private final TranscriptRepository transcriptRepository;
    private final TranscriptSegmentRepository segmentRepository;
    private final SummaryRepository summaryRepository;
    private final NoteRepository noteRepository;
    private final MeetingRepository meetingRepository;
    private final MeetingDecisionRepository decisionRepository;
    private final ActionItemRepository actionItemRepository;
    private final QuizAttemptRepository attemptRepository;
    private final JsonHelper jsonHelper;

    @Transactional(readOnly = true)
    public byte[] exportTranscriptTxt(Long userId, Long contentId) {
        ContentSource c = contentService.getOwnedContent(userId, contentId);
        Transcript t = transcriptRepository.findByContentIdAndContentUserId(contentId, userId)
                .orElseThrow(() -> new ResourceNotFoundException("Transcript not found"));
        List<TranscriptSegment> segments = segmentRepository.findByTranscriptIdOrderBySegmentIndexAsc(t.getId());

        StringBuilder sb = new StringBuilder();
        sb.append("MEDIAMIND TRANSCRIPT\n");
        sb.append("Title: ").append(c.getTitle()).append("\n");
        sb.append("Language: ").append(t.getDetectedLanguage() != null ? t.getDetectedLanguage() : "unknown").append("\n");
        sb.append("========================================\n\n");
        for (TranscriptSegment seg : segments) {
            sb.append("[").append(formatTs(seg.getStartSeconds())).append("] ");
            if (seg.getSpeaker() != null) {
                sb.append(seg.getSpeaker().getDisplayName()).append(": ");
            }
            sb.append(seg.getText()).append("\n");
        }
        return sb.toString().getBytes(StandardCharsets.UTF_8);
    }

    @Transactional(readOnly = true)
    public byte[] exportTranscriptPdf(Long userId, Long contentId) {
        ContentSource c = contentService.getOwnedContent(userId, contentId);
        Transcript t = transcriptRepository.findByContentIdAndContentUserId(contentId, userId)
                .orElseThrow(() -> new ResourceNotFoundException("Transcript not found"));
        List<TranscriptSegment> segments = segmentRepository.findByTranscriptIdOrderBySegmentIndexAsc(t.getId());

        return renderPdf("MediaMind Transcript", c.getTitle(), doc -> {
            addMeta(doc, "Language: " + safe(t.getDetectedLanguage()) + " | Words: " + t.getWordCount());
            for (TranscriptSegment seg : segments) {
                String prefix = "[" + formatTs(seg.getStartSeconds()) + "] "
                        + (seg.getSpeaker() != null ? seg.getSpeaker().getDisplayName() + ": " : "");
                addParagraph(doc, prefix + seg.getText());
            }
        });
    }

    @Transactional(readOnly = true)
    public byte[] exportSummaryPdf(Long userId, Long summaryId) {
        Summary s = summaryRepository.findByIdAndUserId(summaryId, userId)
                .orElseThrow(() -> new ResourceNotFoundException("Summary not found"));

        return renderPdf("MediaMind Summary Report", s.getTitle(), doc -> {
            addMeta(doc, "Source: " + s.getContent().getTitle() + " | Type: " + s.getSummaryType());
            addMarkdownBlocks(doc, s.getContentMarkdown());
            addListSection(doc, "Main Ideas", jsonHelper.toStringList(s.getMainIdeasJson()));
            addListSection(doc, "Key Decisions", jsonHelper.toStringList(s.getKeyDecisionsJson()));
            addListSection(doc, "Conclusions", jsonHelper.toStringList(s.getConclusionsJson()));
        });
    }

    @Transactional(readOnly = true)
    public byte[] exportNotePdf(Long userId, Long noteId) {
        Note n = noteRepository.findByIdAndUserId(noteId, userId)
                .orElseThrow(() -> new ResourceNotFoundException("Note not found"));

        return renderPdf("MediaMind Smart Notes", n.getTitle(), doc -> {
            addMeta(doc, "Source: " + n.getContent().getTitle());
            addMarkdownBlocks(doc, n.getContentMarkdown());
            if (n.getPersonalNotes() != null && !n.getPersonalNotes().isBlank()) {
                addSectionTitle(doc, "Personal Notes");
                addParagraph(doc, n.getPersonalNotes());
            }
        });
    }

    @Transactional(readOnly = true)
    public byte[] exportMeetingMinutesPdf(Long userId, Long contentId) {
        ContentSource c = contentService.getOwnedContent(userId, contentId);
        Meeting m = meetingRepository.findByContentIdAndUserId(contentId, userId)
                .orElseThrow(() -> new ResourceNotFoundException("Meeting minutes not found"));
        List<MeetingDecision> decisions = decisionRepository.findByContentIdOrderByTimestampSecondsAsc(contentId);
        List<ActionItem> items = actionItemRepository.findByContentIdAndUserIdOrderByCreatedAtAsc(contentId, userId);

        return renderPdf("MediaMind Meeting Minutes", m.getMeetingTitle(), doc -> {
            addMeta(doc, "Source: " + c.getTitle());
            addListSection(doc, "Participants", jsonHelper.toStringList(m.getParticipantsJson()));
            addListSection(doc, "Agenda", jsonHelper.toStringList(m.getAgendaJson()));
            addListSection(doc, "Discussion Points", jsonHelper.toStringList(m.getDiscussionPointsJson()));
            if (!decisions.isEmpty()) {
                addSectionTitle(doc, "Decisions");
                for (MeetingDecision d : decisions) {
                    addParagraph(doc, "- " + d.getTitle() + ": " + d.getDescription());
                }
            }
            if (!items.isEmpty()) {
                addSectionTitle(doc, "Action Items");
                for (ActionItem ai : items) {
                    addParagraph(doc, "- [" + ai.getPriority() + "] " + ai.getDescription()
                            + " (Assignee: " + ai.getAssignee() + ")");
                }
            }
            addListSection(doc, "Follow-Ups", jsonHelper.toStringList(m.getFollowUpsJson()));
            addListSection(doc, "Conclusions", jsonHelper.toStringList(m.getConclusionsJson()));
        });
    }

    @Transactional(readOnly = true)
    public byte[] exportActionItemsPdf(Long userId) {
        List<ActionItem> items = actionItemRepository.findByUserIdOrderByCreatedAtDesc(userId);
        return renderPdf("MediaMind Action Items Report", "All Extracted Action Items", doc -> {
            addMeta(doc, "Total items: " + items.size());
            for (ActionItem ai : items) {
                addParagraph(doc, "- [" + ai.getPriority() + "] " + ai.getDescription()
                        + " | Assignee: " + ai.getAssignee()
                        + " | Source: " + ai.getContent().getTitle());
            }
        });
    }

    @Transactional(readOnly = true)
    public byte[] exportQuizPerformancePdf(Long userId) {
        List<QuizAttempt> attempts = attemptRepository.findByUserIdOrderByCompletedAtDesc(userId);
        return renderPdf("MediaMind Quiz Performance Report", "Learning & Quiz Analytics", doc -> {
            addMeta(doc, "Total Completed Attempts: " + attempts.size());
            for (QuizAttempt a : attempts) {
                addParagraph(doc, "- " + a.getQuiz().getTitle()
                        + " | Score: " + a.getScore() + "/" + a.getTotalQuestions()
                        + " (" + a.getPercentage() + "%)");
            }
        });
    }

    @FunctionalInterface
    private interface PdfBodyWriter {
        void write(Document doc) throws Exception;
    }

    private byte[] renderPdf(String brandHeader, String title, PdfBodyWriter writer) {
        try (ByteArrayOutputStream out = new ByteArrayOutputStream()) {
            Document doc = new Document();
            PdfWriter.getInstance(doc, out);
            doc.open();

            Font brandFont = FontFactory.getFont(FontFactory.HELVETICA_BOLD, 10, new Color(79, 70, 229));
            Font titleFont = FontFactory.getFont(FontFactory.HELVETICA_BOLD, 18, new Color(17, 24, 39));
            doc.add(new Paragraph(brandHeader, brandFont));
            Paragraph titleP = new Paragraph(title, titleFont);
            titleP.setSpacingAfter(8f);
            doc.add(titleP);

            writer.write(doc);
            doc.close();
            return out.toByteArray();
        } catch (Exception e) {
            throw new IllegalStateException("Failed to generate PDF export", e);
        }
    }

    private void addMeta(Document doc, String text) throws Exception {
        Font metaFont = FontFactory.getFont(FontFactory.HELVETICA, 10, new Color(107, 114, 128));
        Paragraph p = new Paragraph(text, metaFont);
        p.setSpacingAfter(12f);
        doc.add(p);
    }

    private void addSectionTitle(Document doc, String text) throws Exception {
        Font hFont = FontFactory.getFont(FontFactory.HELVETICA_BOLD, 13, new Color(31, 41, 55));
        Paragraph p = new Paragraph(text, hFont);
        p.setSpacingBefore(10f);
        p.setSpacingAfter(4f);
        doc.add(p);
    }

    private void addParagraph(Document doc, String text) throws Exception {
        Font bodyFont = FontFactory.getFont(FontFactory.HELVETICA, 10, new Color(31, 41, 55));
        Paragraph p = new Paragraph(text, bodyFont);
        p.setSpacingAfter(4f);
        doc.add(p);
    }

    private void addMarkdownBlocks(Document doc, String markdown) throws Exception {
        if (markdown == null) return;
        for (String line : markdown.split("\n")) {
            String trimmed = line.trim();
            if (trimmed.isEmpty()) continue;
            if (trimmed.startsWith("#")) {
                addSectionTitle(doc, trimmed.replaceFirst("^#+\\s*", ""));
            } else {
                addParagraph(doc, trimmed.replace("**", ""));
            }
        }
    }

    private void addListSection(Document doc, String heading, List<String> items) throws Exception {
        if (items == null || items.isEmpty()) return;
        addSectionTitle(doc, heading);
        for (String item : items) {
            addParagraph(doc, "- " + item);
        }
    }

    private String formatTs(double seconds) {
        int s = Math.max(0, (int) seconds);
        return String.format("%02d:%02d", s / 60, s % 60);
    }

    private String safe(String s) {
        return s != null ? s : "unknown";
    }
}
