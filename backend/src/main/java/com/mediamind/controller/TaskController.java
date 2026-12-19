package com.mediamind.controller;

import com.mediamind.dto.ApiResponse;
import com.mediamind.entity.enums.PriorityLevel;
import com.mediamind.entity.enums.TaskStatus;
import com.mediamind.security.SecurityUtils;
import com.mediamind.service.TaskService;
import com.mediamind.service.TaskService.TaskDto;
import com.mediamind.service.TaskService.TaskRequest;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api/v1/tasks")
@RequiredArgsConstructor
public class TaskController {

    private final TaskService taskService;

    @GetMapping
    public ResponseEntity<ApiResponse<List<TaskDto>>> list(
            @RequestParam(required = false) TaskStatus status,
            @RequestParam(required = false) PriorityLevel priority,
            @RequestParam(required = false) String query,
            @RequestParam(required = false) Long contentId
    ) {
        return ResponseEntity.ok(ApiResponse.ok(
                taskService.listTasks(SecurityUtils.currentUserId(), status, priority, query, contentId)
        ));
    }

    @PostMapping
    public ResponseEntity<ApiResponse<TaskDto>> create(@Valid @RequestBody TaskRequest request) {
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(ApiResponse.ok("Task created", taskService.createTask(SecurityUtils.currentUserId(), request)));
    }

    @PutMapping("/{taskId}")
    public ResponseEntity<ApiResponse<TaskDto>> update(
            @PathVariable Long taskId,
            @Valid @RequestBody TaskRequest request
    ) {
        return ResponseEntity.ok(ApiResponse.ok("Task updated", taskService.updateTask(SecurityUtils.currentUserId(), taskId, request)));
    }

    @PatchMapping("/{taskId}/status")
    public ResponseEntity<ApiResponse<TaskDto>> updateStatus(
            @PathVariable Long taskId,
            @RequestBody Map<String, TaskStatus> body
    ) {
        TaskStatus status = body.getOrDefault("status", TaskStatus.TODO);
        return ResponseEntity.ok(ApiResponse.ok("Task status updated", taskService.updateStatus(SecurityUtils.currentUserId(), taskId, status)));
    }

    @DeleteMapping("/{taskId}")
    public ResponseEntity<ApiResponse<Void>> delete(@PathVariable Long taskId) {
        taskService.deleteTask(SecurityUtils.currentUserId(), taskId);
        return ResponseEntity.ok(ApiResponse.ok("Task deleted", null));
    }
}
