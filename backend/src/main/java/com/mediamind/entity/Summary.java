package com.mediamind.entity;

import com.mediamind.entity.enums.SummaryType;
import jakarta.persistence.*;
import lombok.*;
import org.hibernate.annotations.CreationTimestamp;
import org.hibernate.annotations.UpdateTimestamp;

import java.time.Instant;

@Entity
@Table(name = "summaries")
@Getter
@Setter
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class Summary {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "content_id", nullable = false)
    private ContentSource content;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "user_id", nullable = false)
    private User user;

    @Enumerated(EnumType.STRING)
    @Column(name = "summary_type", nullable = false, length = 30)
    private SummaryType summaryType;

    @Column(nullable = false, length = 255)
    private String title;

    @Column(name = "content_markdown", nullable = false, columnDefinition = "LONGTEXT")
    private String contentMarkdown;

    @Column(name = "main_ideas_json", columnDefinition = "LONGTEXT")
    private String mainIdeasJson;

    @Column(name = "key_decisions_json", columnDefinition = "LONGTEXT")
    private String keyDecisionsJson;

    @Column(name = "definitions_json", columnDefinition = "LONGTEXT")
    private String definitionsJson;

    @Column(name = "examples_json", columnDefinition = "LONGTEXT")
    private String examplesJson;

    @Column(name = "conclusions_json", columnDefinition = "LONGTEXT")
    private String conclusionsJson;

    @Column(name = "is_edited", nullable = false)
    @Builder.Default
    private boolean edited = false;

    @CreationTimestamp
    @Column(name = "created_at", nullable = false, updatable = false)
    private Instant createdAt;

    @UpdateTimestamp
    @Column(name = "updated_at", nullable = false)
    private Instant updatedAt;
}
