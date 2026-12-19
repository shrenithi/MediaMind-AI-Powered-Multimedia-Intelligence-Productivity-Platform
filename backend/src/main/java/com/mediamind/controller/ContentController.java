package com.mediamind.controller;

import com.mediamind.dto.ApiResponse;
import com.mediamind.dto.PagedResponse;
import com.mediamind.dto.content.ContentDtos.*;
import com.mediamind.entity.enums.ContentCategory;
import com.mediamind.entity.enums.ProcessingStatus;
import com.mediamind.entity.enums.SourceType;
import com.mediamind.security.SecurityUtils;
import com.mediamind.service.ContentService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.core.io.Resource;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.multipart.MultipartFile;

import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api/v1/contents")
@RequiredArgsConstructor
public class ContentController {

    private final ContentService contentService;

    @PostMapping(value = "/upload", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    public ResponseEntity<ApiResponse<ContentDto>> upload(
            @RequestParam("file") MultipartFile file,
            @RequestParam(value = "title", required = false) String title,
            @RequestParam(value = "sourceType", required = false) SourceType sourceType,
            @RequestParam(value = "category", required = false) ContentCategory category,
            @RequestParam(value = "description", required = false) String description,
            @RequestParam(value = "folderId", required = false) Long folderId,
            @RequestParam(value = "tags", required = false) List<String> tags
    ) {
        ContentDto dto = contentService.uploadMedia(
                SecurityUtils.currentUserId(), file, title, sourceType, category, description, folderId, tags
        );
        return ResponseEntity.status(HttpStatus.CREATED).body(ApiResponse.ok("File uploaded and queued for processing", dto));
    }

    @PostMapping("/youtube")
    public ResponseEntity<ApiResponse<ContentDto>> submitYoutube(@Valid @RequestBody YoutubeContentRequest request) {
        ContentDto dto = contentService.submitYoutube(SecurityUtils.currentUserId(), request);
        return ResponseEntity.status(HttpStatus.CREATED).body(ApiResponse.ok("YouTube source queued for processing", dto));
    }

    @GetMapping
    public ResponseEntity<ApiResponse<PagedResponse<ContentDto>>> list(
            @RequestParam(required = false) String query,
            @RequestParam(required = false) SourceType sourceType,
            @RequestParam(required = false) ProcessingStatus status,
            @RequestParam(required = false) Long folderId,
            @RequestParam(required = false) Boolean favorite,
            @RequestParam(required = false) Boolean archived,
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "12") int size,
            @RequestParam(defaultValue = "createdAt") String sortBy,
            @RequestParam(defaultValue = "desc") String sortDir
    ) {
        return ResponseEntity.ok(ApiResponse.ok(contentService.listContents(
                SecurityUtils.currentUserId(), query, sourceType, status, folderId, favorite, archived, page, size, sortBy, sortDir
        )));
    }

    @GetMapping("/{id}")
    public ResponseEntity<ApiResponse<ContentDto>> getOne(@PathVariable Long id) {
        return ResponseEntity.ok(ApiResponse.ok(contentService.getContent(SecurityUtils.currentUserId(), id)));
    }

    @PutMapping("/{id}")
    public ResponseEntity<ApiResponse<ContentDto>> update(@PathVariable Long id, @Valid @RequestBody UpdateContentRequest request) {
        return ResponseEntity.ok(ApiResponse.ok("Content updated", contentService.updateContent(SecurityUtils.currentUserId(), id, request)));
    }

    @PostMapping("/{id}/retry")
    public ResponseEntity<ApiResponse<ContentDto>> retry(
            @PathVariable Long id,
            @RequestBody(required = false) Map<String, String> body
    ) {
        String fallback = body != null ? body.get("fallbackTranscriptText") : null;
        return ResponseEntity.ok(ApiResponse.ok("Retry queued", contentService.retryProcessing(SecurityUtils.currentUserId(), id, fallback)));
    }

    @GetMapping("/{id}/jobs")
    public ResponseEntity<ApiResponse<List<ProcessingJobDto>>> jobs(@PathVariable Long id) {
        return ResponseEntity.ok(ApiResponse.ok(contentService.listJobs(SecurityUtils.currentUserId(), id)));
    }

    @GetMapping("/{id}/media")
    public ResponseEntity<Resource> streamMedia(@PathVariable Long id) {
        Resource resource = contentService.loadMediaFile(SecurityUtils.currentUserId(), id);
        return ResponseEntity.ok()
                .header(HttpHeaders.CONTENT_DISPOSITION, "inline; filename=\"" + resource.getFilename() + "\"")
                .body(resource);
    }

    @DeleteMapping("/{id}")
    public ResponseEntity<ApiResponse<Void>> delete(@PathVariable Long id) {
        contentService.deleteContent(SecurityUtils.currentUserId(), id);
        return ResponseEntity.ok(ApiResponse.ok("Content deleted", null));
    }
}
