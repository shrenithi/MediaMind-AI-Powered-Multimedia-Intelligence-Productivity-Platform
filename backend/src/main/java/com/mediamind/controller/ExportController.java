package com.mediamind.controller;

import com.mediamind.security.SecurityUtils;
import com.mediamind.service.ExportService;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/v1/exports")
@RequiredArgsConstructor
public class ExportController {

    private final ExportService exportService;

    @GetMapping("/contents/{contentId}/transcript.txt")
    public ResponseEntity<byte[]> transcriptTxt(@PathVariable Long contentId) {
        byte[] data = exportService.exportTranscriptTxt(SecurityUtils.currentUserId(), contentId);
        return ResponseEntity.ok()
                .header(HttpHeaders.CONTENT_DISPOSITION, "attachment; filename=\"transcript-" + contentId + ".txt\"")
                .contentType(MediaType.TEXT_PLAIN)
                .body(data);
    }

    @GetMapping("/contents/{contentId}/transcript.pdf")
    public ResponseEntity<byte[]> transcriptPdf(@PathVariable Long contentId) {
        return pdfResponse(exportService.exportTranscriptPdf(SecurityUtils.currentUserId(), contentId), "transcript-" + contentId + ".pdf");
    }

    @GetMapping("/summaries/{summaryId}/pdf")
    public ResponseEntity<byte[]> summaryPdf(@PathVariable Long summaryId) {
        return pdfResponse(exportService.exportSummaryPdf(SecurityUtils.currentUserId(), summaryId), "summary-" + summaryId + ".pdf");
    }

    @GetMapping("/notes/{noteId}/pdf")
    public ResponseEntity<byte[]> notePdf(@PathVariable Long noteId) {
        return pdfResponse(exportService.exportNotePdf(SecurityUtils.currentUserId(), noteId), "notes-" + noteId + ".pdf");
    }

    @GetMapping("/contents/{contentId}/meeting.pdf")
    public ResponseEntity<byte[]> meetingPdf(@PathVariable Long contentId) {
        return pdfResponse(exportService.exportMeetingMinutesPdf(SecurityUtils.currentUserId(), contentId), "meeting-minutes-" + contentId + ".pdf");
    }

    @GetMapping("/action-items.pdf")
    public ResponseEntity<byte[]> actionItemsPdf() {
        return pdfResponse(exportService.exportActionItemsPdf(SecurityUtils.currentUserId()), "action-items-report.pdf");
    }

    @GetMapping("/quiz-performance.pdf")
    public ResponseEntity<byte[]> quizPerformancePdf() {
        return pdfResponse(exportService.exportQuizPerformancePdf(SecurityUtils.currentUserId()), "quiz-performance-report.pdf");
    }

    private ResponseEntity<byte[]> pdfResponse(byte[] bytes, String filename) {
        return ResponseEntity.ok()
                .header(HttpHeaders.CONTENT_DISPOSITION, "attachment; filename=\"" + filename + "\"")
                .contentType(MediaType.APPLICATION_PDF)
                .body(bytes);
    }
}
