package com.mediamind.controller;

import com.mediamind.dto.ApiResponse;
import com.mediamind.security.SecurityUtils;
import com.mediamind.service.TranscriptService;
import com.mediamind.service.TranscriptService.*;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api/v1")
@RequiredArgsConstructor
public class TranscriptController {

    private final TranscriptService transcriptService;

    @GetMapping("/contents/{contentId}/transcript")
    public ResponseEntity<ApiResponse<TranscriptDto>> getTranscript(
            @PathVariable Long contentId,
            @RequestParam(required = false) String search
    ) {
        return ResponseEntity.ok(ApiResponse.ok(
                transcriptService.getTranscript(SecurityUtils.currentUserId(), contentId, search)
        ));
    }

    @PatchMapping("/transcript-segments/{segmentId}/highlight")
    public ResponseEntity<ApiResponse<SegmentDto>> toggleHighlight(@PathVariable Long segmentId) {
        return ResponseEntity.ok(ApiResponse.ok(
                transcriptService.toggleHighlight(SecurityUtils.currentUserId(), segmentId)
        ));
    }

    @PatchMapping("/contents/{contentId}/speakers/{speakerId}")
    public ResponseEntity<ApiResponse<SpeakerDto>> renameSpeaker(
            @PathVariable Long contentId,
            @PathVariable Long speakerId,
            @RequestBody Map<String, String> body
    ) {
        return ResponseEntity.ok(ApiResponse.ok(
                transcriptService.renameSpeaker(SecurityUtils.currentUserId(), contentId, speakerId, body.getOrDefault("displayName", ""))
        ));
    }

    @GetMapping("/contents/{contentId}/bookmarks")
    public ResponseEntity<ApiResponse<List<BookmarkDto>>> listBookmarks(@PathVariable Long contentId) {
        return ResponseEntity.ok(ApiResponse.ok(
                transcriptService.listBookmarks(SecurityUtils.currentUserId(), contentId)
        ));
    }

    @PostMapping("/contents/{contentId}/bookmarks")
    public ResponseEntity<ApiResponse<BookmarkDto>> createBookmark(
            @PathVariable Long contentId,
            @RequestBody CreateBookmarkRequest request
    ) {
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(ApiResponse.ok("Bookmark created", transcriptService.createBookmark(SecurityUtils.currentUserId(), contentId, request)));
    }

    @DeleteMapping("/bookmarks/{bookmarkId}")
    public ResponseEntity<ApiResponse<Void>> deleteBookmark(@PathVariable Long bookmarkId) {
        transcriptService.deleteBookmark(SecurityUtils.currentUserId(), bookmarkId);
        return ResponseEntity.ok(ApiResponse.ok("Bookmark deleted", null));
    }
}
