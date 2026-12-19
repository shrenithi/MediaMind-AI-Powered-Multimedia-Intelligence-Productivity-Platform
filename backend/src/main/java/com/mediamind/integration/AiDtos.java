package com.mediamind.integration;

import com.fasterxml.jackson.annotation.JsonProperty;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.util.List;

public class AiDtos {

    @Data
    @Builder
    @NoArgsConstructor
    @AllArgsConstructor
    public static class TranscribeFileRequest {
        @JsonProperty("file_path")
        private String filePath;
        @JsonProperty("source_type")
        private String sourceType;
        private String language;
    }

    @Data
    @Builder
    @NoArgsConstructor
    @AllArgsConstructor
    public static class YouTubeTranscriptRequest {
        private String url;
        @JsonProperty("fallback_transcript_text")
        private String fallbackTranscriptText;
    }

    @Data
    @NoArgsConstructor
    @AllArgsConstructor
    public static class TranscriptSegmentDto {
        @JsonProperty("segment_index")
        private int segmentIndex;
        @JsonProperty("start_seconds")
        private double startSeconds;
        @JsonProperty("end_seconds")
        private double endSeconds;
        private String text;
        @JsonProperty("speaker_label")
        private String speakerLabel;
    }

    @Data
    @NoArgsConstructor
    @AllArgsConstructor
    public static class TranscribeResponse {
        @JsonProperty("full_text")
        private String fullText;
        @JsonProperty("detected_language")
        private String detectedLanguage;
        @JsonProperty("duration_seconds")
        private double durationSeconds;
        @JsonProperty("word_count")
        private int wordCount;
        private String provider;
        @JsonProperty("title_hint")
        private String titleHint;
        @JsonProperty("thumbnail_url")
        private String thumbnailUrl;
        @JsonProperty("video_id")
        private String videoId;
        private List<TranscriptSegmentDto> segments;
    }

    @Data
    @Builder
    @NoArgsConstructor
    @AllArgsConstructor
    public static class SummarizeRequest {
        private String title;
        @JsonProperty("transcript_text")
        private String transcriptText;
        @JsonProperty("summary_type")
        private String summaryType;
    }

    @Data
    @NoArgsConstructor
    @AllArgsConstructor
    public static class SummarizeResponse {
        private String title;
        @JsonProperty("summary_type")
        private String summaryType;
        @JsonProperty("content_markdown")
        private String contentMarkdown;
        @JsonProperty("main_ideas")
        private List<String> mainIdeas;
        @JsonProperty("key_decisions")
        private List<String> keyDecisions;
        private List<String> definitions;
        private List<String> examples;
        private List<String> conclusions;
    }

    @Data
    @Builder
    @NoArgsConstructor
    @AllArgsConstructor
    public static class NotesRequest {
        private String title;
        @JsonProperty("transcript_text")
        private String transcriptText;
    }

    @Data
    @NoArgsConstructor
    @AllArgsConstructor
    public static class NotesResponse {
        private String title;
        @JsonProperty("content_markdown")
        private String contentMarkdown;
        private List<String> topics;
        private List<String> keywords;
        private List<String> definitions;
    }

    @Data
    @Builder
    @NoArgsConstructor
    @AllArgsConstructor
    public static class QaSegmentInput {
        @JsonProperty("segment_index")
        private int segmentIndex;
        @JsonProperty("start_seconds")
        private double startSeconds;
        @JsonProperty("end_seconds")
        private double endSeconds;
        private String text;
        @JsonProperty("speaker_label")
        private String speakerLabel;
    }

    @Data
    @Builder
    @NoArgsConstructor
    @AllArgsConstructor
    public static class QaRequest {
        private String question;
        @JsonProperty("transcript_text")
        private String transcriptText;
        private List<QaSegmentInput> segments;
    }

    @Data
    @NoArgsConstructor
    @AllArgsConstructor
    public static class CitationDto {
        @JsonProperty("segment_index")
        private int segmentIndex;
        @JsonProperty("start_seconds")
        private double startSeconds;
        @JsonProperty("end_seconds")
        private double endSeconds;
        private String excerpt;
    }

    @Data
    @NoArgsConstructor
    @AllArgsConstructor
    public static class QaResponse {
        private String answer;
        private boolean grounded;
        private List<CitationDto> citations;
    }

    @Data
    @Builder
    @NoArgsConstructor
    @AllArgsConstructor
    public static class QuizRequest {
        private String title;
        @JsonProperty("transcript_text")
        private String transcriptText;
        private String difficulty;
        @JsonProperty("question_type")
        private String questionType;
        @JsonProperty("question_count")
        private int questionCount;
    }

    @Data
    @NoArgsConstructor
    @AllArgsConstructor
    public static class QuizQuestionDto {
        @JsonProperty("question_index")
        private int questionIndex;
        @JsonProperty("question_type")
        private String questionType;
        @JsonProperty("question_text")
        private String questionText;
        private List<String> options;
        @JsonProperty("correct_answer")
        private String correctAnswer;
        private String explanation;
        private String topic;
    }

    @Data
    @NoArgsConstructor
    @AllArgsConstructor
    public static class QuizResponse {
        private String title;
        private List<QuizQuestionDto> questions;
    }

    @Data
    @Builder
    @NoArgsConstructor
    @AllArgsConstructor
    public static class FlashcardRequest {
        private String title;
        @JsonProperty("transcript_text")
        private String transcriptText;
        private int count;
    }

    @Data
    @NoArgsConstructor
    @AllArgsConstructor
    public static class FlashcardDto {
        private String question;
        private String answer;
        private String topic;
    }

    @Data
    @NoArgsConstructor
    @AllArgsConstructor
    public static class FlashcardResponse {
        private List<FlashcardDto> flashcards;
    }

    @Data
    @Builder
    @NoArgsConstructor
    @AllArgsConstructor
    public static class MeetingAnalyzeRequest {
        private String title;
        @JsonProperty("transcript_text")
        private String transcriptText;
        private List<QaSegmentInput> segments;
    }

    @Data
    @NoArgsConstructor
    @AllArgsConstructor
    public static class DecisionDto {
        private String title;
        private String description;
        @JsonProperty("related_topic")
        private String relatedTopic;
        @JsonProperty("timestamp_seconds")
        private Double timestampSeconds;
    }

    @Data
    @NoArgsConstructor
    @AllArgsConstructor
    public static class ActionItemDto {
        private String description;
        private String assignee;
        @JsonProperty("due_date_text")
        private String dueDateText;
        private String priority;
        @JsonProperty("related_discussion")
        private String relatedDiscussion;
        @JsonProperty("timestamp_seconds")
        private Double timestampSeconds;
    }

    @Data
    @NoArgsConstructor
    @AllArgsConstructor
    public static class MeetingAnalyzeResponse {
        @JsonProperty("meeting_title")
        private String meetingTitle;
        private List<String> participants;
        private List<String> agenda;
        @JsonProperty("discussion_points")
        private List<String> discussionPoints;
        private List<DecisionDto> decisions;
        private List<String> conclusions;
        @JsonProperty("follow_ups")
        private List<String> followUps;
        @JsonProperty("unresolved_questions")
        private List<String> unresolvedQuestions;
        @JsonProperty("action_items")
        private List<ActionItemDto> actionItems;
    }
}
