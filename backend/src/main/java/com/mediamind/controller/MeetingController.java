package com.mediamind.controller;

import com.mediamind.dto.ApiResponse;
import com.mediamind.security.SecurityUtils;
import com.mediamind.service.MeetingService;
import com.mediamind.service.MeetingService.*;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api/v1")
@RequiredArgsConstructor
public class MeetingController {

    private final MeetingService meetingService;

    @GetMapping("/meetings")
    public ResponseEntity<ApiResponse<List<MeetingMinutesDto>>> listMeetings() {
        return ResponseEntity.ok(ApiResponse.ok(meetingService.listMeetings(SecurityUtils.currentUserId())));
    }

    @GetMapping("/contents/{contentId}/meeting")
    public ResponseEntity<ApiResponse<MeetingMinutesDto>> getMeeting(@PathVariable Long contentId) {
        return ResponseEntity.ok(ApiResponse.ok(meetingService.getMeetingMinutes(SecurityUtils.currentUserId(), contentId)));
    }

    @PostMapping("/contents/{contentId}/meeting/analyze")
    public ResponseEntity<ApiResponse<MeetingMinutesDto>> analyzeMeeting(@PathVariable Long contentId) {
        return ResponseEntity.ok(ApiResponse.ok("Meeting analyzed", meetingService.analyzeMeeting(SecurityUtils.currentUserId(), contentId)));
    }

    @GetMapping("/contents/{contentId}/action-items")
    public ResponseEntity<ApiResponse<List<ActionItemViewDto>>> listContentActionItems(@PathVariable Long contentId) {
        return ResponseEntity.ok(ApiResponse.ok(meetingService.listActionItems(SecurityUtils.currentUserId(), contentId)));
    }

    @GetMapping("/action-items")
    public ResponseEntity<ApiResponse<List<ActionItemViewDto>>> listAllActionItems() {
        return ResponseEntity.ok(ApiResponse.ok(meetingService.listActionItems(SecurityUtils.currentUserId(), null)));
    }

    @PostMapping("/action-items/{actionItemId}/convert-task")
    public ResponseEntity<ApiResponse<Map<String, Long>>> convertToTask(@PathVariable Long actionItemId) {
        Long taskId = meetingService.convertActionItemToTask(SecurityUtils.currentUserId(), actionItemId);
        return ResponseEntity.ok(ApiResponse.ok("Task created from action item", Map.of("taskId", taskId)));
    }
}
