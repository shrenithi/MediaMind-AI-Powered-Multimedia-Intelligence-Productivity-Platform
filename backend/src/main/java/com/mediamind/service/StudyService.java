package com.mediamind.service;

import com.fasterxml.jackson.core.type.TypeReference;
import com.mediamind.entity.*;
import com.mediamind.entity.enums.DifficultyLevel;
import com.mediamind.entity.enums.FlashcardRating;
import com.mediamind.entity.enums.QuestionType;
import com.mediamind.exception.BadRequestException;
import com.mediamind.exception.ResourceNotFoundException;
import com.mediamind.integration.AiDtos.*;
import com.mediamind.integration.AiServiceClient;
import com.mediamind.repository.*;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Instant;
import java.util.*;

@Service
@RequiredArgsConstructor
public class StudyService {

    private final AiConversationRepository conversationRepository;
    private final AiMessageRepository messageRepository;
    private final QuizRepository quizRepository;
    private final QuizAttemptRepository attemptRepository;
    private final FlashcardRepository flashcardRepository;
    private final TranscriptRepository transcriptRepository;
    private final TranscriptSegmentRepository segmentRepository;
    private final ContentService contentService;
    private final AiServiceClient aiServiceClient;
    private final JsonHelper jsonHelper;

    // --- AI Question Answering ---

    @Transactional(readOnly = true)
    public List<ConversationDto> listConversations(Long userId, Long contentId) {
        List<AiConversation> list = contentId != null
                ? conversationRepository.findByUserIdAndContentIdOrderByUpdatedAtDesc(userId, contentId)
                : conversationRepository.findByUserIdOrderByUpdatedAtDesc(userId);
        return list.stream().map(this::toConversationDto).toList();
    }

    @Transactional
    public AskResponse askQuestion(Long userId, Long contentId, AskRequest request) {
        ContentSource content = contentService.getOwnedContent(userId, contentId);
        Transcript transcript = transcriptRepository.findByContentId(contentId)
                .orElseThrow(() -> new BadRequestException("Transcript is not ready yet"));
        List<TranscriptSegment> segments = segmentRepository.findByTranscriptIdOrderBySegmentIndexAsc(transcript.getId());

        AiConversation conv;
        if (request.getConversationId() != null) {
            conv = conversationRepository.findByIdAndUserId(request.getConversationId(), userId)
                    .orElseThrow(() -> new ResourceNotFoundException("Conversation not found"));
        } else {
            String title = request.getQuestion().length() > 60
                    ? request.getQuestion().substring(0, 57) + "..."
                    : request.getQuestion();
            conv = conversationRepository.save(AiConversation.builder()
                    .user(content.getUser())
                    .content(content)
                    .title(title)
                    .build());
        }

        AiMessage userMsg = messageRepository.save(AiMessage.builder()
                .conversation(conv)
                .role("USER")
                .messageText(request.getQuestion().trim())
                .grounded(true)
                .build());

        List<QaSegmentInput> qaSegments = segments.stream()
                .map(s -> QaSegmentInput.builder()
                        .segmentIndex(s.getSegmentIndex())
                        .startSeconds(s.getStartSeconds())
                        .endSeconds(s.getEndSeconds())
                        .text(s.getText())
                        .speakerLabel(s.getSpeaker() != null ? s.getSpeaker().getSpeakerLabel() : null)
                        .build())
                .toList();

        QaResponse qaResp = aiServiceClient.askQuestion(QaRequest.builder()
                .question(request.getQuestion().trim())
                .transcriptText(transcript.getFullText())
                .segments(qaSegments)
                .build());

        AiMessage assistantMsg = messageRepository.save(AiMessage.builder()
                .conversation(conv)
                .role("ASSISTANT")
                .messageText(qaResp.getAnswer())
                .citationsJson(jsonHelper.toJson(qaResp.getCitations()))
                .grounded(qaResp.isGrounded())
                .build());

        return AskResponse.builder()
                .conversationId(conv.getId())
                .userMessage(toMessageDto(userMsg))
                .assistantMessage(toMessageDto(assistantMsg))
                .build();
    }

    // --- Quizzes ---

    @Transactional(readOnly = true)
    public List<QuizDto> listQuizzes(Long userId, Long contentId) {
        List<Quiz> list = contentId != null
                ? quizRepository.findByContentIdAndUserIdOrderByCreatedAtDesc(contentId, userId)
                : quizRepository.findByUserIdOrderByCreatedAtDesc(userId);
        return list.stream().map(this::toQuizDto).toList();
    }

    @Transactional
    public QuizDto generateQuiz(Long userId, Long contentId, GenerateQuizRequest request) {
        ContentSource content = contentService.getOwnedContent(userId, contentId);
        Transcript transcript = transcriptRepository.findByContentId(contentId)
                .orElseThrow(() -> new BadRequestException("Transcript is not ready yet"));

        DifficultyLevel difficulty = request.getDifficulty() != null ? request.getDifficulty() : DifficultyLevel.MEDIUM;
        QuestionType qType = request.getQuestionType() != null ? request.getQuestionType() : QuestionType.MIXED;
        int count = request.getQuestionCount() > 0 ? request.getQuestionCount() : 5;

        QuizResponse aiQuiz = aiServiceClient.generateQuiz(QuizRequest.builder()
                .title(content.getTitle())
                .transcriptText(transcript.getFullText())
                .difficulty(difficulty.name())
                .questionType(qType.name())
                .questionCount(count)
                .build());

        Quiz quiz = Quiz.builder()
                .content(content)
                .user(content.getUser())
                .title(aiQuiz.getTitle() != null ? aiQuiz.getTitle() : "Quiz: " + content.getTitle())
                .difficulty(difficulty)
                .questionType(qType)
                .totalQuestions(aiQuiz.getQuestions() != null ? aiQuiz.getQuestions().size() : 0)
                .build();

        if (aiQuiz.getQuestions() != null) {
            for (QuizQuestionDto qDto : aiQuiz.getQuestions()) {
                quiz.getQuestions().add(Question.builder()
                        .quiz(quiz)
                        .questionIndex(qDto.getQuestionIndex())
                        .questionType(QuestionType.valueOf(qDto.getQuestionType()))
                        .questionText(qDto.getQuestionText())
                        .optionsJson(jsonHelper.toJson(qDto.getOptions()))
                        .correctAnswer(qDto.getCorrectAnswer())
                        .explanation(qDto.getExplanation())
                        .topic(qDto.getTopic())
                        .build());
            }
        }

        return toQuizDto(quizRepository.save(quiz));
    }

    @Transactional
    public QuizAttemptResultDto submitQuizAttempt(Long userId, Long quizId, SubmitQuizRequest request) {
        Quiz quiz = quizRepository.findByIdAndUserId(quizId, userId)
                .orElseThrow(() -> new ResourceNotFoundException("Quiz not found"));

        Map<Long, String> submitted = request.getAnswers() != null ? request.getAnswers() : Map.of();
        int score = 0;
        Set<String> weakAreas = new LinkedHashSet<>();
        List<QuestionFeedbackDto> feedback = new ArrayList<>();

        for (Question q : quiz.getQuestions()) {
            String userAns = submitted.getOrDefault(q.getId(), "").trim();
            boolean correct = !userAns.isEmpty() && userAns.equalsIgnoreCase(q.getCorrectAnswer().trim());
            if (correct) {
                score++;
            } else if (q.getTopic() != null && !q.getTopic().isBlank()) {
                weakAreas.add(q.getTopic());
            }
            feedback.add(QuestionFeedbackDto.builder()
                    .questionId(q.getId())
                    .questionText(q.getQuestionText())
                    .userAnswer(userAns)
                    .correctAnswer(q.getCorrectAnswer())
                    .correct(correct)
                    .explanation(q.getExplanation())
                    .topic(q.getTopic())
                    .build());
        }

        int total = quiz.getQuestions().size();
        double pct = total > 0 ? Math.round((score * 1000.0) / total) / 10.0 : 0.0;

        QuizAttempt attempt = attemptRepository.save(QuizAttempt.builder()
                .quiz(quiz)
                .user(quiz.getUser())
                .answersJson(jsonHelper.toJson(submitted))
                .score(score)
                .totalQuestions(total)
                .percentage(pct)
                .weakAreasJson(jsonHelper.toJson(new ArrayList<>(weakAreas)))
                .completedAt(Instant.now())
                .build());

        return QuizAttemptResultDto.builder()
                .attemptId(attempt.getId())
                .quizId(quiz.getId())
                .quizTitle(quiz.getTitle())
                .score(score)
                .totalQuestions(total)
                .percentage(pct)
                .weakAreas(new ArrayList<>(weakAreas))
                .feedback(feedback)
                .completedAt(attempt.getCompletedAt())
                .build();
    }

    @Transactional(readOnly = true)
    public List<QuizAttemptSummaryDto> listAttempts(Long userId) {
        return attemptRepository.findByUserIdOrderByCompletedAtDesc(userId).stream()
                .map(a -> QuizAttemptSummaryDto.builder()
                        .id(a.getId())
                        .quizId(a.getQuiz().getId())
                        .quizTitle(a.getQuiz().getTitle())
                        .contentId(a.getQuiz().getContent().getId())
                        .contentTitle(a.getQuiz().getContent().getTitle())
                        .score(a.getScore())
                        .totalQuestions(a.getTotalQuestions())
                        .percentage(a.getPercentage())
                        .weakAreas(jsonHelper.toStringList(a.getWeakAreasJson()))
                        .completedAt(a.getCompletedAt())
                        .build())
                .toList();
    }

    // --- Flashcards ---

    @Transactional(readOnly = true)
    public List<FlashcardItemDto> listFlashcards(Long userId, Long contentId) {
        List<Flashcard> cards = contentId != null
                ? flashcardRepository.findByContentIdAndUserIdOrderByCreatedAtAsc(contentId, userId)
                : flashcardRepository.findByUserIdOrderByUpdatedAtDesc(userId);
        return cards.stream().map(this::toFlashcardDto).toList();
    }

    @Transactional
    public List<FlashcardItemDto> generateFlashcards(Long userId, Long contentId, int count) {
        ContentSource content = contentService.getOwnedContent(userId, contentId);
        Transcript transcript = transcriptRepository.findByContentId(contentId)
                .orElseThrow(() -> new BadRequestException("Transcript is not ready yet"));

        FlashcardResponse resp = aiServiceClient.generateFlashcards(FlashcardRequest.builder()
                .title(content.getTitle())
                .transcriptText(transcript.getFullText())
                .count(Math.max(1, Math.min(20, count)))
                .build());

        List<Flashcard> created = new ArrayList<>();
        if (resp.getFlashcards() != null) {
            for (FlashcardDto fc : resp.getFlashcards()) {
                created.add(flashcardRepository.save(Flashcard.builder()
                        .content(content)
                        .user(content.getUser())
                        .question(fc.getQuestion())
                        .answer(fc.getAnswer())
                        .topic(fc.getTopic())
                        .difficultyRating(FlashcardRating.NEW)
                        .build()));
            }
        }
        return created.stream().map(this::toFlashcardDto).toList();
    }

    @Transactional
    public FlashcardItemDto reviewFlashcard(Long userId, Long flashcardId, FlashcardRating rating) {
        Flashcard card = flashcardRepository.findByIdAndUserId(flashcardId, userId)
                .orElseThrow(() -> new ResourceNotFoundException("Flashcard not found"));
        card.setDifficultyRating(rating);
        card.setReviewCount(card.getReviewCount() + 1);
        card.setLastReviewedAt(Instant.now());
        return toFlashcardDto(flashcardRepository.save(card));
    }

    @Transactional(readOnly = true)
    public LearningProgressDto getLearningProgress(Long userId) {
        List<QuizAttempt> attempts = attemptRepository.findByUserIdOrderByCompletedAtDesc(userId);
        List<Flashcard> cards = flashcardRepository.findByUserIdOrderByUpdatedAtDesc(userId);
        double avgScore = attempts.isEmpty() ? 0.0
                : Math.round(attempts.stream().mapToDouble(QuizAttempt::getPercentage).average().orElse(0.0) * 10.0) / 10.0;
        long mastered = cards.stream().filter(c -> c.getDifficultyRating() == FlashcardRating.EASY || c.getDifficultyRating() == FlashcardRating.MASTERED).count();
        long needsReview = cards.stream().filter(c -> c.getDifficultyRating() == FlashcardRating.HARD || c.getDifficultyRating() == FlashcardRating.NEW).count();
        Set<String> topics = new LinkedHashSet<>();
        cards.forEach(c -> {
            if (c.getTopic() != null && !c.getTopic().isBlank()) topics.add(c.getTopic());
        });

        return LearningProgressDto.builder()
                .completedQuizzes(attempts.size())
                .averageQuizScore(avgScore)
                .totalFlashcards(cards.size())
                .masteredFlashcards(mastered)
                .needsReviewFlashcards(needsReview)
                .topicsStudied(new ArrayList<>(topics))
                .recentAttempts(attempts.stream().limit(5).map(a -> QuizAttemptSummaryDto.builder()
                        .id(a.getId())
                        .quizId(a.getQuiz().getId())
                        .quizTitle(a.getQuiz().getTitle())
                        .contentId(a.getQuiz().getContent().getId())
                        .contentTitle(a.getQuiz().getContent().getTitle())
                        .score(a.getScore())
                        .totalQuestions(a.getTotalQuestions())
                        .percentage(a.getPercentage())
                        .weakAreas(jsonHelper.toStringList(a.getWeakAreasJson()))
                        .completedAt(a.getCompletedAt())
                        .build()).toList())
                .build();
    }

    private ConversationDto toConversationDto(AiConversation c) {
        List<AiMessage> msgs = messageRepository.findByConversationIdOrderByCreatedAtAsc(c.getId());
        return ConversationDto.builder()
                .id(c.getId())
                .contentId(c.getContent() != null ? c.getContent().getId() : null)
                .title(c.getTitle())
                .messages(msgs.stream().map(this::toMessageDto).toList())
                .updatedAt(c.getUpdatedAt())
                .build();
    }

    private MessageDto toMessageDto(AiMessage m) {
        List<CitationDto> citations = jsonHelper.toList(m.getCitationsJson(), new TypeReference<>() {});
        return MessageDto.builder()
                .id(m.getId())
                .role(m.getRole())
                .messageText(m.getMessageText())
                .citations(citations)
                .grounded(m.isGrounded())
                .createdAt(m.getCreatedAt())
                .build();
    }

    private QuizDto toQuizDto(Quiz q) {
        return QuizDto.builder()
                .id(q.getId())
                .contentId(q.getContent().getId())
                .title(q.getTitle())
                .difficulty(q.getDifficulty())
                .questionType(q.getQuestionType())
                .totalQuestions(q.getTotalQuestions())
                .createdAt(q.getCreatedAt())
                .questions(q.getQuestions().stream().map(item -> QuestionDto.builder()
                        .id(item.getId())
                        .questionIndex(item.getQuestionIndex())
                        .questionType(item.getQuestionType())
                        .questionText(item.getQuestionText())
                        .options(jsonHelper.toStringList(item.getOptionsJson()))
                        .topic(item.getTopic())
                        .build()).toList())
                .build();
    }

    private FlashcardItemDto toFlashcardDto(Flashcard f) {
        return FlashcardItemDto.builder()
                .id(f.getId())
                .contentId(f.getContent().getId())
                .question(f.getQuestion())
                .answer(f.getAnswer())
                .topic(f.getTopic())
                .difficultyRating(f.getDifficultyRating())
                .reviewCount(f.getReviewCount())
                .lastReviewedAt(f.getLastReviewedAt())
                .build();
    }

    @Data
    public static class AskRequest {
        private Long conversationId;
        @NotBlank(message = "Question is required")
        private String question;
    }

    @Data
    @Builder
    @NoArgsConstructor
    @AllArgsConstructor
    public static class AskResponse {
        private Long conversationId;
        private MessageDto userMessage;
        private MessageDto assistantMessage;
    }

    @Data
    @Builder
    @NoArgsConstructor
    @AllArgsConstructor
    public static class ConversationDto {
        private Long id;
        private Long contentId;
        private String title;
        private List<MessageDto> messages;
        private Instant updatedAt;
    }

    @Data
    @Builder
    @NoArgsConstructor
    @AllArgsConstructor
    public static class MessageDto {
        private Long id;
        private String role;
        private String messageText;
        private List<CitationDto> citations;
        private boolean grounded;
        private Instant createdAt;
    }

    @Data
    public static class GenerateQuizRequest {
        private DifficultyLevel difficulty = DifficultyLevel.MEDIUM;
        private QuestionType questionType = QuestionType.MIXED;
        @Min(1) @Max(20)
        private int questionCount = 5;
    }

    @Data
    public static class SubmitQuizRequest {
        private Map<Long, String> answers;
    }

    @Data
    @Builder
    @NoArgsConstructor
    @AllArgsConstructor
    public static class QuizDto {
        private Long id;
        private Long contentId;
        private String title;
        private DifficultyLevel difficulty;
        private QuestionType questionType;
        private int totalQuestions;
        private List<QuestionDto> questions;
        private Instant createdAt;
    }

    @Data
    @Builder
    @NoArgsConstructor
    @AllArgsConstructor
    public static class QuestionDto {
        private Long id;
        private int questionIndex;
        private QuestionType questionType;
        private String questionText;
        private List<String> options;
        private String topic;
    }

    @Data
    @Builder
    @NoArgsConstructor
    @AllArgsConstructor
    public static class QuestionFeedbackDto {
        private Long questionId;
        private String questionText;
        private String userAnswer;
        private String correctAnswer;
        private boolean correct;
        private String explanation;
        private String topic;
    }

    @Data
    @Builder
    @NoArgsConstructor
    @AllArgsConstructor
    public static class QuizAttemptResultDto {
        private Long attemptId;
        private Long quizId;
        private String quizTitle;
        private int score;
        private int totalQuestions;
        private double percentage;
        private List<String> weakAreas;
        private List<QuestionFeedbackDto> feedback;
        private Instant completedAt;
    }

    @Data
    @Builder
    @NoArgsConstructor
    @AllArgsConstructor
    public static class QuizAttemptSummaryDto {
        private Long id;
        private Long quizId;
        private String quizTitle;
        private Long contentId;
        private String contentTitle;
        private int score;
        private int totalQuestions;
        private double percentage;
        private List<String> weakAreas;
        private Instant completedAt;
    }

    @Data
    @Builder
    @NoArgsConstructor
    @AllArgsConstructor
    public static class FlashcardItemDto {
        private Long id;
        private Long contentId;
        private String question;
        private String answer;
        private String topic;
        private FlashcardRating difficultyRating;
        private int reviewCount;
        private Instant lastReviewedAt;
    }

    @Data
    @Builder
    @NoArgsConstructor
    @AllArgsConstructor
    public static class LearningProgressDto {
        private int completedQuizzes;
        private double averageQuizScore;
        private int totalFlashcards;
        private long masteredFlashcards;
        private long needsReviewFlashcards;
        private List<String> topicsStudied;
        private List<QuizAttemptSummaryDto> recentAttempts;
    }
}
