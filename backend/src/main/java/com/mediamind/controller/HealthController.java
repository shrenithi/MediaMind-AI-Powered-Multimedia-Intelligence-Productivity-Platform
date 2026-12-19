package com.mediamind.controller;

import com.mediamind.dto.ApiResponse;
import com.mediamind.integration.AiServiceClient;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.Map;

@RestController
@RequestMapping("/api/v1/health")
@RequiredArgsConstructor
public class HealthController {

    private final AiServiceClient aiServiceClient;

    @GetMapping
    public ResponseEntity<ApiResponse<Map<String, Object>>> health() {
        boolean aiUp = aiServiceClient.isHealthy();
        return ResponseEntity.ok(ApiResponse.ok(Map.of(
                "backend", "UP",
                "aiService", aiUp ? "UP" : "DOWN"
        )));
    }
}
