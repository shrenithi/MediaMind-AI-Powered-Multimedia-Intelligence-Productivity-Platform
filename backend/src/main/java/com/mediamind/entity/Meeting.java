package com.mediamind.entity;

import jakarta.persistence.*;
import lombok.*;
import org.hibernate.annotations.CreationTimestamp;
import org.hibernate.annotations.UpdateTimestamp;

import java.time.Instant;
import java.util.ArrayList;
import java.util.List;

@Entity
@Table(name = "meetings")
@Getter
@Setter
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class Meeting {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @OneToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "content_id", nullable = false, unique = true)
    private ContentSource content;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "user_id", nullable = false)
    private User user;

    @Column(name = "meeting_title", nullable = false, length = 255)
    private String meetingTitle;

    @Column(name = "meeting_date")
    private Instant meetingDate;

    @Column(name = "participants_json", columnDefinition = "LONGTEXT")
    private String participantsJson;

    @Column(name = "agenda_json", columnDefinition = "LONGTEXT")
    private String agendaJson;

    @Column(name = "discussion_points_json", columnDefinition = "LONGTEXT")
    private String discussionPointsJson;

    @Column(name = "conclusions_json", columnDefinition = "LONGTEXT")
    private String conclusionsJson;

    @Column(name = "follow_ups_json", columnDefinition = "LONGTEXT")
    private String followUpsJson;

    @Column(name = "unresolved_questions_json", columnDefinition = "LONGTEXT")
    private String unresolvedQuestionsJson;

    @OneToMany(mappedBy = "meeting", cascade = CascadeType.ALL, orphanRemoval = true)
    @Builder.Default
    private List<MeetingDecision> decisions = new ArrayList<>();

    @OneToMany(mappedBy = "meeting")
    @Builder.Default
    private List<ActionItem> actionItems = new ArrayList<>();

    @CreationTimestamp
    @Column(name = "created_at", nullable = false, updatable = false)
    private Instant createdAt;

    @UpdateTimestamp
    @Column(name = "updated_at", nullable = false)
    private Instant updatedAt;
}
