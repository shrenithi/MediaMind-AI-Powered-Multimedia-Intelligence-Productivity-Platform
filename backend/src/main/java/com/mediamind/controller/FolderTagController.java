package com.mediamind.controller;

import com.mediamind.dto.ApiResponse;
import com.mediamind.dto.content.ContentDtos.FolderDto;
import com.mediamind.dto.content.ContentDtos.FolderRequest;
import com.mediamind.dto.content.ContentDtos.TagDto;
import com.mediamind.security.SecurityUtils;
import com.mediamind.service.ContentService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/v1")
@RequiredArgsConstructor
public class FolderTagController {

    private final ContentService contentService;

    @GetMapping("/folders")
    public ResponseEntity<ApiResponse<List<FolderDto>>> listFolders() {
        return ResponseEntity.ok(ApiResponse.ok(contentService.listFolders(SecurityUtils.currentUserId())));
    }

    @PostMapping("/folders")
    public ResponseEntity<ApiResponse<FolderDto>> createFolder(@Valid @RequestBody FolderRequest request) {
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(ApiResponse.ok("Folder created", contentService.createFolder(SecurityUtils.currentUserId(), request)));
    }

    @DeleteMapping("/folders/{id}")
    public ResponseEntity<ApiResponse<Void>> deleteFolder(@PathVariable Long id) {
        contentService.deleteFolder(SecurityUtils.currentUserId(), id);
        return ResponseEntity.ok(ApiResponse.ok("Folder deleted", null));
    }

    @GetMapping("/tags")
    public ResponseEntity<ApiResponse<List<TagDto>>> listTags() {
        return ResponseEntity.ok(ApiResponse.ok(contentService.listTags(SecurityUtils.currentUserId())));
    }
}
