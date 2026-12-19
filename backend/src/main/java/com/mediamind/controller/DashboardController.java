package com.mediamind.controller;

import com.mediamind.dto.ApiResponse;
import com.mediamind.security.SecurityUtils;
import com.mediamind.service.DashboardService;
import com.mediamind.service.DashboardService.DashboardOverviewDto;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/v1/dashboard")
@RequiredArgsConstructor
public class DashboardController {

    private final DashboardService dashboardService;

    @GetMapping
    public ResponseEntity<ApiResponse<DashboardOverviewDto>> overview() {
        return ResponseEntity.ok(ApiResponse.ok(dashboardService.getOverview(SecurityUtils.currentUserId())));
    }
}
