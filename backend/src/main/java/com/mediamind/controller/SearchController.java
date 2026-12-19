package com.mediamind.controller;

import com.mediamind.dto.ApiResponse;
import com.mediamind.security.SecurityUtils;
import com.mediamind.service.GlobalSearchService;
import com.mediamind.service.GlobalSearchService.GlobalSearchResultDto;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/v1/search")
@RequiredArgsConstructor
public class SearchController {

    private final GlobalSearchService searchService;

    @GetMapping
    public ResponseEntity<ApiResponse<GlobalSearchResultDto>> search(@RequestParam("q") String query) {
        return ResponseEntity.ok(ApiResponse.ok(searchService.search(SecurityUtils.currentUserId(), query)));
    }
}
