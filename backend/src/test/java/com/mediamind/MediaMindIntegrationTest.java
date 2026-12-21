package com.mediamind;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.mediamind.integration.AiDtos.*;
import com.mediamind.integration.AiServiceClient;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.MediaType;
import org.springframework.mock.web.MockMultipartFile;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.MvcResult;

import java.nio.charset.StandardCharsets;
import java.util.List;
import java.util.Map;

import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.web.client.HttpClientErrorException;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.when;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
class MediaMindIntegrationTest {

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private ObjectMapper objectMapper;

    @MockitoBean
    private AiServiceClient aiServiceClient;

    @BeforeEach
    void setupAiMocks() {
        when(aiServiceClient.isHealthy()).thenReturn(true);

        TranscribeResponse tr = new TranscribeResponse();
        tr.setFullText("Alice: We decided to deploy MediaMind using Docker Compose. Bob will finalize the tests.");
        tr.setDetectedLanguage("en");
        tr.setDurationSeconds(18.5);
        tr.setWordCount(14);
        tr.setProvider("faster-whisper-tiny");
        tr.setSegments(List.of(
                new TranscriptSegmentDto(0, 0.0, 9.0, "We decided to deploy MediaMind using Docker Compose.", "Alice"),
                new TranscriptSegmentDto(1, 9.0, 18.5, "Bob will finalize the tests.", "Alice")
        ));
        when(aiServiceClient.transcribeFile(any())).thenReturn(tr);
        when(aiServiceClient.transcribeUpload(any(), any(), any())).thenReturn(tr);

        SummarizeResponse sr = new SummarizeResponse();
        sr.setTitle("Sprint Sync — Detailed Summary");
        sr.setSummaryType("DETAILED");
        sr.setContentMarkdown("## Summary\nTeam decided on Docker Compose deployment.");
        sr.setMainIdeas(List.of("Docker Compose deployment"));
        sr.setKeyDecisions(List.of("Deploy MediaMind using Docker Compose"));
        sr.setDefinitions(List.of());
        sr.setExamples(List.of());
        sr.setConclusions(List.of("Finalize integration tests"));
        when(aiServiceClient.summarize(any())).thenReturn(sr);

        NotesResponse nr = new NotesResponse();
        nr.setTitle("Notes: Sprint Sync");
        nr.setContentMarkdown("# Sprint Sync\n## Deployment\n- Docker Compose");
        nr.setTopics(List.of("Deployment"));
        nr.setKeywords(List.of("docker", "mediamind"));
        nr.setDefinitions(List.of());
        when(aiServiceClient.generateNotes(any())).thenReturn(nr);

        MeetingAnalyzeResponse mr = new MeetingAnalyzeResponse();
        mr.setMeetingTitle("Sprint Sync");
        mr.setParticipants(List.of("Alice"));
        mr.setAgenda(List.of("Deployment"));
        mr.setDiscussionPoints(List.of("Docker Compose chosen"));
        mr.setDecisions(List.of(new DecisionDto("Use Docker Compose", "Deploy MediaMind using Docker Compose.", "Deployment", 2.0)));
        mr.setConclusions(List.of("Proceed to QA"));
        mr.setFollowUps(List.of("Review load test metrics"));
        mr.setUnresolvedQuestions(List.of());
        mr.setActionItems(List.of(new ActionItemDto("Bob will finalize the tests.", "Bob", null, "HIGH", "Testing", 9.0)));
        when(aiServiceClient.analyzeMeeting(any())).thenReturn(mr);

        FlashcardResponse fr = new FlashcardResponse();
        fr.setFlashcards(List.of(new FlashcardDto("How is MediaMind deployed?", "Using Docker Compose.", "Deployment")));
        when(aiServiceClient.generateFlashcards(any())).thenReturn(fr);

        QaResponse qar = new QaResponse();
        qar.setAnswer("We decided to deploy MediaMind using Docker Compose.");
        qar.setGrounded(true);
        qar.setCitations(List.of(new CitationDto(0, 0.0, 9.0, "We decided to deploy MediaMind using Docker Compose.")));
        when(aiServiceClient.askQuestion(any())).thenReturn(qar);

        QuizResponse qr = new QuizResponse();
        qr.setTitle("Quiz: Sprint Sync");
        qr.setQuestions(List.of(
                new QuizQuestionDto(0, "MCQ", "What deployment tool was chosen?", List.of("Docker Compose", "FTP"), "Docker Compose", "Agreed in meeting", "Deployment")
        ));
        when(aiServiceClient.generateQuiz(any())).thenReturn(qr);
    }

    @Test
    void fullWorkflowAndUserIsolation() throws Exception {
        // 1. Unauthenticated request blocked
        mockMvc.perform(get("/api/v1/dashboard"))
                .andExpect(status().isUnauthorized());

        // 2. Register User A and User B
        String tokenA = registerAndGetToken("Alice Admin", "alice@mediamind.test", "StrongPass123!");
        String tokenB = registerAndGetToken("Bob Intruder", "bob@mediamind.test", "StrongPass123!");

        // 3. Reject invalid file extension
        MockMultipartFile badFile = new MockMultipartFile("file", "malware.exe", "application/octet-stream", "abc".getBytes());
        mockMvc.perform(multipart("/api/v1/contents/upload")
                        .file(badFile)
                        .param("title", "Bad Upload")
                        .header("Authorization", "Bearer " + tokenA))
                .andExpect(status().isBadRequest());

        // 4. Upload valid WAV audio
        MockMultipartFile wavFile = new MockMultipartFile("file", "sync.wav", "audio/wav", new byte[]{1, 2, 3, 4, 5});
        MvcResult uploadRes = mockMvc.perform(multipart("/api/v1/contents/upload")
                        .file(wavFile)
                        .param("title", "Sprint Sync")
                        .param("sourceType", "MEETING")
                        .param("category", "MEETING")
                        .header("Authorization", "Bearer " + tokenA))
                .andExpect(status().isCreated())
                .andReturn();

        long contentId = objectMapper.readTree(uploadRes.getResponse().getContentAsString())
                .path("data").path("id").asLong();

        // Wait briefly for async processing to finish
        String status = "QUEUED";
        for (int i = 0; i < 30; i++) {
            MvcResult poll = mockMvc.perform(get("/api/v1/contents/" + contentId)
                            .header("Authorization", "Bearer " + tokenA))
                    .andExpect(status().isOk())
                    .andReturn();
            status = objectMapper.readTree(poll.getResponse().getContentAsString())
                    .path("data").path("status").asText();
            if ("COMPLETED".equals(status) || "FAILED".equals(status)) break;
            Thread.sleep(150);
        }
        assertThat(status).isEqualTo("COMPLETED");

        // 5. Verify Transcript, Summary, Notes, Meeting, Action Items, Tasks, Exports
        mockMvc.perform(get("/api/v1/contents/" + contentId + "/transcript")
                        .header("Authorization", "Bearer " + tokenA))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.wordCount").value(14));

        MvcResult sumRes = mockMvc.perform(get("/api/v1/contents/" + contentId + "/summaries")
                        .header("Authorization", "Bearer " + tokenA))
                .andExpect(status().isOk())
                .andReturn();
        long summaryId = objectMapper.readTree(sumRes.getResponse().getContentAsString())
                .path("data").get(0).path("id").asLong();

        // Ask AI question
        mockMvc.perform(post("/api/v1/contents/" + contentId + "/ask")
                        .header("Authorization", "Bearer " + tokenA)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of("question", "How do we deploy?"))))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.assistantMessage.grounded").value(true));

        // Generate & submit Quiz
        MvcResult quizRes = mockMvc.perform(post("/api/v1/contents/" + contentId + "/quizzes/generate")
                        .header("Authorization", "Bearer " + tokenA)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{}"))
                .andExpect(status().isOk())
                .andReturn();
        JsonNode quizNode = objectMapper.readTree(quizRes.getResponse().getContentAsString()).path("data");
        long quizId = quizNode.path("id").asLong();
        long questionId = quizNode.path("questions").get(0).path("id").asLong();

        mockMvc.perform(post("/api/v1/quizzes/" + quizId + "/submit")
                        .header("Authorization", "Bearer " + tokenA)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of("answers", Map.of(questionId, "Docker Compose")))))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.score").value(1));

        // Global search
        mockMvc.perform(get("/api/v1/search").param("q", "Docker")
                        .header("Authorization", "Bearer " + tokenA))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.results").isNotEmpty());

        // Exports (TXT + PDF)
        MvcResult pdfRes = mockMvc.perform(get("/api/v1/exports/summaries/" + summaryId + "/pdf")
                        .header("Authorization", "Bearer " + tokenA))
                .andExpect(status().isOk())
                .andReturn();
        assertThat(pdfRes.getResponse().getContentAsByteArray().length).isGreaterThan(500);

        mockMvc.perform(get("/api/v1/exports/contents/" + contentId + "/transcript.txt")
                        .header("Authorization", "Bearer " + tokenA))
                .andExpect(status().isOk());

        // Dashboard stats
        mockMvc.perform(get("/api/v1/dashboard")
                        .header("Authorization", "Bearer " + tokenA))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.stats.totalFiles").value(1))
                .andExpect(jsonPath("$.data.stats.processedRecordings").value(1));

        // 6. User B cannot access User A's private data
        mockMvc.perform(get("/api/v1/contents/" + contentId)
                        .header("Authorization", "Bearer " + tokenB))
                .andExpect(status().isNotFound());

        mockMvc.perform(get("/api/v1/exports/summaries/" + summaryId + "/pdf")
                        .header("Authorization", "Bearer " + tokenB))
                .andExpect(status().isNotFound());
    }

    @Test
    void videoUploadFailureExtractsCleanAiServiceDetail() throws Exception {
        String token = registerAndGetToken("Video QA", "videoqa@mediamind.test", "StrongPass123!");

        byte[] errBody = "{\"detail\":\"This media file does not contain an audio track to transcribe.\"}".getBytes(StandardCharsets.UTF_8);
        when(aiServiceClient.transcribeUpload(any(), any(), any()))
                .thenThrow(HttpClientErrorException.create(
                        HttpStatus.UNPROCESSABLE_ENTITY,
                        "Unprocessable Entity",
                        HttpHeaders.EMPTY,
                        errBody,
                        StandardCharsets.UTF_8
                ));

        MockMultipartFile mp4File = new MockMultipartFile("file", "silent.mp4", "video/mp4", new byte[]{0, 0, 0, 24, 102, 116, 121, 112});
        MvcResult uploadRes = mockMvc.perform(multipart("/api/v1/contents/upload")
                        .file(mp4File)
                        .param("title", "Silent Screen Recording")
                        .param("sourceType", "VIDEO")
                        .param("category", "OTHER")
                        .header("Authorization", "Bearer " + token))
                .andExpect(status().isCreated())
                .andReturn();

        long contentId = objectMapper.readTree(uploadRes.getResponse().getContentAsString())
                .path("data").path("id").asLong();

        String status = "QUEUED";
        String errorMessage = "";
        for (int i = 0; i < 30; i++) {
            MvcResult poll = mockMvc.perform(get("/api/v1/contents/" + contentId)
                            .header("Authorization", "Bearer " + token))
                    .andExpect(status().isOk())
                    .andReturn();
            JsonNode data = objectMapper.readTree(poll.getResponse().getContentAsString()).path("data");
            status = data.path("status").asText();
            errorMessage = data.path("errorMessage").asText();
            if ("FAILED".equals(status) || "COMPLETED".equals(status)) break;
            Thread.sleep(100);
        }

        assertThat(status).isEqualTo("FAILED");
        assertThat(errorMessage).isEqualTo("This media file does not contain an audio track to transcribe.");
    }

    @Test
    void youtubeIpBlockRetryRequiresTranscriptOrRejectsBlindRetry() throws Exception {
        String token = registerAndGetToken("YT Retry QA", "ytretry@mediamind.test", "StrongPass123!");

        byte[] errBody = "{\"detail\":\"YouTube blocked automated caption retrieval from this server's cloud IP. Please paste the video's transcript manually in the Manual Transcript Fallback field and retry.\"}".getBytes(StandardCharsets.UTF_8);
        when(aiServiceClient.processYoutube(any()))
                .thenThrow(HttpClientErrorException.create(
                        HttpStatus.UNPROCESSABLE_ENTITY,
                        "Unprocessable Entity",
                        HttpHeaders.EMPTY,
                        errBody,
                        StandardCharsets.UTF_8
                ))
                .thenAnswer(inv -> {
                    TranscribeResponse tr = new TranscribeResponse();
                    tr.setFullText("Manual fallback transcript processed successfully.");
                    tr.setDetectedLanguage("en");
                    tr.setDurationSeconds(10.0);
                    tr.setWordCount(5);
                    tr.setProvider("user-provided-transcript");
                    tr.setSegments(List.of(new TranscriptSegmentDto(0, 0.0, 10.0, "Manual fallback transcript processed successfully.", null)));
                    return tr;
                });

        MvcResult submitRes = mockMvc.perform(post("/api/v1/contents/youtube")
                        .header("Authorization", "Bearer " + token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "title", "Blocked YT Video",
                                "sourceUrl", "https://www.youtube.com/watch?v=Ol1yCwCsFco",
                                "category", "LECTURE"
                        ))))
                .andExpect(status().isCreated())
                .andReturn();

        long contentId = objectMapper.readTree(submitRes.getResponse().getContentAsString())
                .path("data").path("id").asLong();

        String status = "QUEUED";
        for (int i = 0; i < 30; i++) {
            MvcResult poll = mockMvc.perform(get("/api/v1/contents/" + contentId)
                            .header("Authorization", "Bearer " + token))
                    .andExpect(status().isOk())
                    .andReturn();
            status = objectMapper.readTree(poll.getResponse().getContentAsString()).path("data").path("status").asText();
            if ("FAILED".equals(status) || "COMPLETED".equals(status)) break;
            Thread.sleep(100);
        }
        assertThat(status).isEqualTo("FAILED");

        // Blind retry without fallback transcript must be rejected (400 Bad Request)
        mockMvc.perform(post("/api/v1/contents/" + contentId + "/retry")
                        .header("Authorization", "Bearer " + token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{}"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.message").value(org.hamcrest.Matchers.containsString("cloud IP")));

        // Retry WITH fallback transcript succeeds
        mockMvc.perform(post("/api/v1/contents/" + contentId + "/retry")
                        .header("Authorization", "Bearer " + token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "fallbackTranscriptText", "Manual fallback transcript processed successfully."
                        ))))
                .andExpect(status().isOk());

        for (int i = 0; i < 30; i++) {
            MvcResult poll = mockMvc.perform(get("/api/v1/contents/" + contentId)
                            .header("Authorization", "Bearer " + token))
                    .andExpect(status().isOk())
                    .andReturn();
            status = objectMapper.readTree(poll.getResponse().getContentAsString()).path("data").path("status").asText();
            if ("COMPLETED".equals(status) || "FAILED".equals(status)) break;
            Thread.sleep(100);
        }
        assertThat(status).isEqualTo("COMPLETED");
    }

    private String registerAndGetToken(String name, String email, String password) throws Exception {
        MvcResult res = mockMvc.perform(post("/api/v1/auth/register")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "fullName", name,
                                "email", email,
                                "password", password
                        ))))
                .andExpect(status().isCreated())
                .andReturn();
        return objectMapper.readTree(res.getResponse().getContentAsString())
                .path("data").path("accessToken").asText();
    }
}
