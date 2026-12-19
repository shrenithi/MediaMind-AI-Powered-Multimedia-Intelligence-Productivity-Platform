package com.mediamind.controller;

import com.mediamind.dto.ApiResponse;
import com.mediamind.entity.enums.FlashcardRating;
import com.mediamind.security.SecurityUtils;
import com.mediamind.service.StudyService;
import com.mediamind.service.StudyService.*;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api/v1")
@RequiredArgsConstructor
public class StudyController {

    private final StudyService studyService;

    @GetMapping("/contents/{contentId}/conversations")
    public ResponseEntity<ApiResponse<List<ConversationDto>>> listConversations(@PathVariable Long contentId) {
        return ResponseEntity.ok(ApiResponse.ok(studyService.listConversations(SecurityUtils.currentUserId(), contentId)));
    }

    @PostMapping("/contents/{contentId}/ask")
    public ResponseEntity<ApiResponse<AskResponse>> ask(
            @PathVariable Long contentId,
            @Valid @RequestBody AskRequest request
    ) {
        return ResponseEntity.ok(ApiResponse.ok(studyService.askQuestion(SecurityUtils.currentUserId(), contentId, request)));
    }

    @GetMapping("/contents/{contentId}/quizzes")
    public ResponseEntity<ApiResponse<List<QuizDto>>> listQuizzes(@PathVariable Long contentId) {
        return ResponseEntity.ok(ApiResponse.ok(studyService.listQuizzes(SecurityUtils.currentUserId(), contentId)));
    }

    @GetMapping("/study/quizzes")
    public ResponseEntity<ApiResponse<List<QuizDto>>> listAllQuizzes() {
        return ResponseEntity.ok(ApiResponse.ok(studyService.listQuizzes(SecurityUtils.currentUserId(), null)));
    }

    @PostMapping("/contents/{contentId}/quizzes/generate")
    public ResponseEntity<ApiResponse<QuizDto>> generateQuiz(
            @PathVariable Long contentId,
            @Valid @RequestBody(required = false) GenerateQuizRequest request
    ) {
        GenerateQuizRequest effective = request != null ? request : new GenerateQuizRequest();
        return ResponseEntity.ok(ApiResponse.ok("Quiz generated", studyService.generateQuiz(SecurityUtils.currentUserId(), contentId, effective)));
    }

    @PostMapping("/quizzes/{quizId}/submit")
    public ResponseEntity<ApiResponse<QuizAttemptResultDto>> submitQuiz(
            @PathVariable Long quizId,
            @RequestBody SubmitQuizRequest request
    ) {
        return ResponseEntity.ok(ApiResponse.ok(studyService.submitQuizAttempt(SecurityUtils.currentUserId(), quizId, request)));
    }

    @GetMapping("/study/attempts")
    public ResponseEntity<ApiResponse<List<QuizAttemptSummaryDto>>> listAttempts() {
        return ResponseEntity.ok(ApiResponse.ok(studyService.listAttempts(SecurityUtils.currentUserId())));
    }

    @GetMapping("/contents/{contentId}/flashcards")
    public ResponseEntity<ApiResponse<List<FlashcardItemDto>>> listFlashcards(@PathVariable Long contentId) {
        return ResponseEntity.ok(ApiResponse.ok(studyService.listFlashcards(SecurityUtils.currentUserId(), contentId)));
    }

    @GetMapping("/study/flashcards")
    public ResponseEntity<ApiResponse<List<FlashcardItemDto>>> listAllFlashcards() {
        return ResponseEntity.ok(ApiResponse.ok(studyService.listFlashcards(SecurityUtils.currentUserId(), null)));
    }

    @PostMapping("/contents/{contentId}/flashcards/generate")
    public ResponseEntity<ApiResponse<List<FlashcardItemDto>>> generateFlashcards(
            @PathVariable Long contentId,
            @RequestParam(defaultValue = "8") int count
    ) {
        return ResponseEntity.ok(ApiResponse.ok("Flashcards generated",
                studyService.generateFlashcards(SecurityUtils.currentUserId(), contentId, count)));
    }

    @PatchMapping("/flashcards/{flashcardId}/review")
    public ResponseEntity<ApiResponse<FlashcardItemDto>> reviewFlashcard(
            @PathVariable Long flashcardId,
            @RequestBody Map<String, FlashcardRating> body
    ) {
        FlashcardRating rating = body.getOrDefault("rating", FlashcardRating.EASY);
        return ResponseEntity.ok(ApiResponse.ok(studyService.reviewFlashcard(SecurityUtils.currentUserId(), flashcardId, rating)));
    }

    @GetMapping("/study/progress")
    public ResponseEntity<ApiResponse<LearningProgressDto>> progress() {
        return ResponseEntity.ok(ApiResponse.ok(studyService.getLearningProgress(SecurityUtils.currentUserId())));
    }
}
