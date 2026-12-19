package com.mediamind.controller;

import com.mediamind.dto.ApiResponse;
import com.mediamind.entity.enums.SummaryType;
import com.mediamind.security.SecurityUtils;
import com.mediamind.service.KnowledgeService;
import com.mediamind.service.KnowledgeService.*;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/v1")
@RequiredArgsConstructor
public class KnowledgeController {

    private final KnowledgeService knowledgeService;

    @GetMapping("/contents/{contentId}/summaries")
    public ResponseEntity<ApiResponse<List<SummaryDto>>> listSummaries(@PathVariable Long contentId) {
        return ResponseEntity.ok(ApiResponse.ok(knowledgeService.listSummaries(SecurityUtils.currentUserId(), contentId)));
    }

    @PostMapping("/contents/{contentId}/summaries/generate")
    public ResponseEntity<ApiResponse<SummaryDto>> generateSummary(
            @PathVariable Long contentId,
            @RequestParam(defaultValue = "DETAILED") SummaryType summaryType
    ) {
        return ResponseEntity.ok(ApiResponse.ok("Summary generated",
                knowledgeService.generateSummary(SecurityUtils.currentUserId(), contentId, summaryType)));
    }

    @PutMapping("/summaries/{summaryId}")
    public ResponseEntity<ApiResponse<SummaryDto>> updateSummary(
            @PathVariable Long summaryId,
            @Valid @RequestBody UpdateSummaryRequest request
    ) {
        return ResponseEntity.ok(ApiResponse.ok("Summary updated",
                knowledgeService.updateSummary(SecurityUtils.currentUserId(), summaryId, request)));
    }

    @GetMapping("/contents/{contentId}/notes")
    public ResponseEntity<ApiResponse<List<NoteDto>>> listNotes(@PathVariable Long contentId) {
        return ResponseEntity.ok(ApiResponse.ok(knowledgeService.listNotes(SecurityUtils.currentUserId(), contentId)));
    }

    @PostMapping("/contents/{contentId}/notes/generate")
    public ResponseEntity<ApiResponse<NoteDto>> generateNotes(@PathVariable Long contentId) {
        return ResponseEntity.ok(ApiResponse.ok("Notes generated",
                knowledgeService.generateNotes(SecurityUtils.currentUserId(), contentId)));
    }

    @PutMapping("/notes/{noteId}")
    public ResponseEntity<ApiResponse<NoteDto>> updateNote(
            @PathVariable Long noteId,
            @RequestBody UpdateNoteRequest request
    ) {
        return ResponseEntity.ok(ApiResponse.ok("Note updated",
                knowledgeService.updateNote(SecurityUtils.currentUserId(), noteId, request)));
    }
}
