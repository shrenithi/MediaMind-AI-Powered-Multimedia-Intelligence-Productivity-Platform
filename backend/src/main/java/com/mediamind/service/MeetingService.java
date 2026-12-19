package com.mediamind.service;

import com.mediamind.entity.*;
import com.mediamind.entity.enums.PriorityLevel;
import com.mediamind.entity.enums.TaskStatus;
import com.mediamind.exception.BadRequestException;
import com.mediamind.exception.ResourceNotFoundException;
import com.mediamind.integration.AiDtos.*;
import com.mediamind.integration.AiServiceClient;
import com.mediamind.repository.*;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneOffset;
import java.util.List;

@Service
@RequiredArgsConstructor
public class MeetingService {

    private final MeetingRepository meetingRepository;
    private final MeetingDecisionRepository decisionRepository;
    private final ActionItemRepository actionItemRepository;
    private final TaskItemRepository taskRepository;
    private final TranscriptRepository transcriptRepository;
    private final TranscriptSegmentRepository segmentRepository;
    private final ContentService contentService;
    private final AiServiceClient aiServiceClient;
    private final JsonHelper jsonHelper;

    @Transactional(readOnly = true)
    public MeetingMinutesDto getMeetingMinutes(Long userId, Long contentId) {
        contentService.getOwnedContent(userId, contentId);
        Meeting m = meetingRepository.findByContentIdAndUserId(contentId, userId)
                .orElseThrow(() -> new ResourceNotFoundException("Meeting minutes not available yet"));
        return toMeetingDto(m, contentId, userId);
    }

    @Transactional(readOnly = true)
    public List<MeetingMinutesDto> listMeetings(Long userId) {
        return meetingRepository.findByUserIdOrderByCreatedAtDesc(userId).stream()
                .map(m -> toMeetingDto(m, m.getContent().getId(), userId))
                .toList();
    }

    @Transactional
    public MeetingMinutesDto analyzeMeeting(Long userId, Long contentId) {
        ContentSource content = contentService.getOwnedContent(userId, contentId);
        Transcript transcript = transcriptRepository.findByContentId(contentId)
                .orElseThrow(() -> new BadRequestException("Transcript is not ready yet"));
        List<TranscriptSegment> segments = segmentRepository.findByTranscriptIdOrderBySegmentIndexAsc(transcript.getId());

        MeetingAnalyzeResponse resp = aiServiceClient.analyzeMeeting(MeetingAnalyzeRequest.builder()
                .title(content.getTitle())
                .transcriptText(transcript.getFullText())
                .segments(segments.stream().map(s -> QaSegmentInput.builder()
                        .segmentIndex(s.getSegmentIndex())
                        .startSeconds(s.getStartSeconds())
                        .endSeconds(s.getEndSeconds())
                        .text(s.getText())
                        .speakerLabel(s.getSpeaker() != null ? s.getSpeaker().getSpeakerLabel() : null)
                        .build()).toList())
                .build());

        meetingRepository.findByContentIdAndUserId(contentId, userId).ifPresent(m -> {
            meetingRepository.delete(m);
            meetingRepository.flush();
        });

        Meeting meeting = meetingRepository.save(Meeting.builder()
                .content(content)
                .user(content.getUser())
                .meetingTitle(resp.getMeetingTitle() != null ? resp.getMeetingTitle() : content.getTitle())
                .meetingDate(content.getCreatedAt() != null ? content.getCreatedAt() : Instant.now())
                .participantsJson(jsonHelper.toJson(resp.getParticipants()))
                .agendaJson(jsonHelper.toJson(resp.getAgenda()))
                .discussionPointsJson(jsonHelper.toJson(resp.getDiscussionPoints()))
                .conclusionsJson(jsonHelper.toJson(resp.getConclusions()))
                .followUpsJson(jsonHelper.toJson(resp.getFollowUps()))
                .unresolvedQuestionsJson(jsonHelper.toJson(resp.getUnresolvedQuestions()))
                .build());

        if (resp.getDecisions() != null) {
            for (DecisionDto d : resp.getDecisions()) {
                decisionRepository.save(MeetingDecision.builder()
                        .meeting(meeting)
                        .content(content)
                        .title(d.getTitle())
                        .description(d.getDescription())
                        .relatedTopic(d.getRelatedTopic())
                        .timestampSeconds(d.getTimestampSeconds())
                        .build());
            }
        }

        if (resp.getActionItems() != null && actionItemRepository.findByContentIdAndUserIdOrderByCreatedAtAsc(contentId, userId).isEmpty()) {
            for (ActionItemDto ai : resp.getActionItems()) {
                PriorityLevel p;
                try {
                    p = PriorityLevel.valueOf(ai.getPriority());
                } catch (Exception ex) {
                    p = PriorityLevel.MEDIUM;
                }
                actionItemRepository.save(ActionItem.builder()
                        .content(content)
                        .meeting(meeting)
                        .user(content.getUser())
                        .description(ai.getDescription())
                        .assignee(ai.getAssignee() != null && !ai.getAssignee().isBlank() ? ai.getAssignee() : "Unassigned")
                        .priority(p)
                        .relatedDiscussion(ai.getRelatedDiscussion())
                        .timestampSeconds(ai.getTimestampSeconds())
                        .build());
            }
        }

        return toMeetingDto(meeting, contentId, userId);
    }

    @Transactional(readOnly = true)
    public List<ActionItemViewDto> listActionItems(Long userId, Long contentId) {
        List<ActionItem> items = contentId != null
                ? actionItemRepository.findByContentIdAndUserIdOrderByCreatedAtAsc(contentId, userId)
                : actionItemRepository.findByUserIdOrderByCreatedAtDesc(userId);
        return items.stream().map(this::toActionItemDto).toList();
    }

    @Transactional
    public Long convertActionItemToTask(Long userId, Long actionItemId) {
        ActionItem ai = actionItemRepository.findByIdAndUserId(actionItemId, userId)
                .orElseThrow(() -> new ResourceNotFoundException("Action item not found"));
        if (ai.getConvertedTaskId() != null && taskRepository.findByIdAndUserId(ai.getConvertedTaskId(), userId).isPresent()) {
            return ai.getConvertedTaskId();
        }
        String title = ai.getDescription().length() > 240 ? ai.getDescription().substring(0, 237) + "..." : ai.getDescription();
        TaskItem task = taskRepository.save(TaskItem.builder()
                .user(ai.getUser())
                .content(ai.getContent())
                .actionItem(ai)
                .title(title)
                .description("Assignee: " + ai.getAssignee() + (ai.getRelatedDiscussion() != null ? "\n" + ai.getRelatedDiscussion() : ""))
                .status(TaskStatus.TODO)
                .priority(ai.getPriority())
                .dueDate(ai.getDueDate() != null ? ai.getDueDate().atStartOfDay(ZoneOffset.UTC).toInstant() : null)
                .build());
        ai.setConvertedTaskId(task.getId());
        actionItemRepository.save(ai);
        return task.getId();
    }

    private MeetingMinutesDto toMeetingDto(Meeting m, Long contentId, Long userId) {
        List<DecisionViewDto> decisions = decisionRepository.findByContentIdOrderByTimestampSecondsAsc(contentId).stream()
                .map(d -> DecisionViewDto.builder()
                        .id(d.getId())
                        .title(d.getTitle())
                        .description(d.getDescription())
                        .relatedTopic(d.getRelatedTopic())
                        .timestampSeconds(d.getTimestampSeconds())
                        .build())
                .toList();
        List<ActionItemViewDto> actionItems = actionItemRepository.findByContentIdAndUserIdOrderByCreatedAtAsc(contentId, userId).stream()
                .map(this::toActionItemDto)
                .toList();

        return MeetingMinutesDto.builder()
                .id(m.getId())
                .contentId(contentId)
                .meetingTitle(m.getMeetingTitle())
                .meetingDate(m.getMeetingDate())
                .participants(jsonHelper.toStringList(m.getParticipantsJson()))
                .agenda(jsonHelper.toStringList(m.getAgendaJson()))
                .discussionPoints(jsonHelper.toStringList(m.getDiscussionPointsJson()))
                .conclusions(jsonHelper.toStringList(m.getConclusionsJson()))
                .followUps(jsonHelper.toStringList(m.getFollowUpsJson()))
                .unresolvedQuestions(jsonHelper.toStringList(m.getUnresolvedQuestionsJson()))
                .decisions(decisions)
                .actionItems(actionItems)
                .createdAt(m.getCreatedAt())
                .build();
    }

    private ActionItemViewDto toActionItemDto(ActionItem a) {
        return ActionItemViewDto.builder()
                .id(a.getId())
                .contentId(a.getContent().getId())
                .contentTitle(a.getContent().getTitle())
                .description(a.getDescription())
                .assignee(a.getAssignee())
                .dueDate(a.getDueDate())
                .priority(a.getPriority())
                .relatedDiscussion(a.getRelatedDiscussion())
                .timestampSeconds(a.getTimestampSeconds())
                .convertedTaskId(a.getConvertedTaskId())
                .createdAt(a.getCreatedAt())
                .build();
    }

    @Data
    @Builder
    @NoArgsConstructor
    @AllArgsConstructor
    public static class MeetingMinutesDto {
        private Long id;
        private Long contentId;
        private String meetingTitle;
        private Instant meetingDate;
        private List<String> participants;
        private List<String> agenda;
        private List<String> discussionPoints;
        private List<String> conclusions;
        private List<String> followUps;
        private List<String> unresolvedQuestions;
        private List<DecisionViewDto> decisions;
        private List<ActionItemViewDto> actionItems;
        private Instant createdAt;
    }

    @Data
    @Builder
    @NoArgsConstructor
    @AllArgsConstructor
    public static class DecisionViewDto {
        private Long id;
        private String title;
        private String description;
        private String relatedTopic;
        private Double timestampSeconds;
    }

    @Data
    @Builder
    @NoArgsConstructor
    @AllArgsConstructor
    public static class ActionItemViewDto {
        private Long id;
        private Long contentId;
        private String contentTitle;
        private String description;
        private String assignee;
        private LocalDate dueDate;
        private PriorityLevel priority;
        private String relatedDiscussion;
        private Double timestampSeconds;
        private Long convertedTaskId;
        private Instant createdAt;
    }
}
