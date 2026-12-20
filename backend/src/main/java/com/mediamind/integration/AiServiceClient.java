package com.mediamind.integration;

import com.mediamind.integration.AiDtos.*;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.core.io.FileSystemResource;
import org.springframework.http.MediaType;
import org.springframework.stereotype.Component;
import org.springframework.util.LinkedMultiValueMap;
import org.springframework.util.MultiValueMap;
import org.springframework.web.client.RestClient;

import java.nio.file.Path;

@Slf4j
@Component
@RequiredArgsConstructor
public class AiServiceClient {

    private final RestClient aiServiceRestClient;

    public boolean isHealthy() {
        try {
            aiServiceRestClient.get()
                    .uri("/health")
                    .retrieve()
                    .toBodilessEntity();
            return true;
        } catch (Exception ex) {
            log.debug("AI service health check failed: {}", ex.getMessage());
            return false;
        }
    }

    public TranscribeResponse transcribeFile(TranscribeFileRequest request) {
        return aiServiceRestClient.post()
                .uri("/api/internal/transcribe")
                .contentType(MediaType.APPLICATION_JSON)
                .body(request)
                .retrieve()
                .body(TranscribeResponse.class);
    }

    public TranscribeResponse transcribeUpload(Path filePath, String sourceType, String language) {
        MultiValueMap<String, Object> body = new LinkedMultiValueMap<>();
        body.add("file", new FileSystemResource(filePath));
        body.add("source_type", sourceType);
        if (language != null && !language.isBlank()) {
            body.add("language", language);
        }
        return aiServiceRestClient.post()
                .uri("/api/internal/transcribe-upload")
                .contentType(MediaType.MULTIPART_FORM_DATA)
                .body(body)
                .retrieve()
                .body(TranscribeResponse.class);
    }

    public TranscribeResponse processYoutube(YouTubeTranscriptRequest request) {
        return aiServiceRestClient.post()
                .uri("/api/internal/youtube-transcript")
                .contentType(MediaType.APPLICATION_JSON)
                .body(request)
                .retrieve()
                .body(TranscribeResponse.class);
    }

    public SummarizeResponse summarize(SummarizeRequest request) {
        return aiServiceRestClient.post()
                .uri("/api/internal/summarize")
                .contentType(MediaType.APPLICATION_JSON)
                .body(request)
                .retrieve()
                .body(SummarizeResponse.class);
    }

    public NotesResponse generateNotes(NotesRequest request) {
        return aiServiceRestClient.post()
                .uri("/api/internal/notes")
                .contentType(MediaType.APPLICATION_JSON)
                .body(request)
                .retrieve()
                .body(NotesResponse.class);
    }

    public QaResponse askQuestion(QaRequest request) {
        return aiServiceRestClient.post()
                .uri("/api/internal/qa")
                .contentType(MediaType.APPLICATION_JSON)
                .body(request)
                .retrieve()
                .body(QaResponse.class);
    }

    public QuizResponse generateQuiz(QuizRequest request) {
        return aiServiceRestClient.post()
                .uri("/api/internal/quiz")
                .contentType(MediaType.APPLICATION_JSON)
                .body(request)
                .retrieve()
                .body(QuizResponse.class);
    }

    public FlashcardResponse generateFlashcards(FlashcardRequest request) {
        return aiServiceRestClient.post()
                .uri("/api/internal/flashcards")
                .contentType(MediaType.APPLICATION_JSON)
                .body(request)
                .retrieve()
                .body(FlashcardResponse.class);
    }

    public MeetingAnalyzeResponse analyzeMeeting(MeetingAnalyzeRequest request) {
        return aiServiceRestClient.post()
                .uri("/api/internal/meeting-analyze")
                .contentType(MediaType.APPLICATION_JSON)
                .body(request)
                .retrieve()
                .body(MeetingAnalyzeResponse.class);
    }
}
