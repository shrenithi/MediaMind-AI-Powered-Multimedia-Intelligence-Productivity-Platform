package com.mediamind.entity;

import jakarta.persistence.*;
import lombok.*;
import org.hibernate.annotations.CreationTimestamp;

import java.time.Instant;

@Entity
@Table(name = "speakers", uniqueConstraints = @UniqueConstraint(name = "uk_speakers_content_label", columnNames = {"content_id", "speaker_label"}))
@Getter
@Setter
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class Speaker {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "content_id", nullable = false)
    private ContentSource content;

    @Column(name = "speaker_label", nullable = false, length = 80)
    private String speakerLabel;

    @Column(name = "display_name", length = 120)
    private String displayName;

    @CreationTimestamp
    @Column(name = "created_at", nullable = false, updatable = false)
    private Instant createdAt;
}
