package com.mediamind.repository;

import com.mediamind.entity.TranscriptSegment;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;

import java.util.List;
import java.util.Optional;

public interface TranscriptSegmentRepository extends JpaRepository<TranscriptSegment, Long> {
    List<TranscriptSegment> findByTranscriptIdOrderBySegmentIndexAsc(Long transcriptId);
    Optional<TranscriptSegment> findByIdAndTranscriptContentUserId(Long id, Long userId);

    @Query("SELECT s FROM TranscriptSegment s WHERE s.transcript.content.user.id = :userId AND LOWER(s.text) LIKE LOWER(CONCAT('%', :query, '%')) ORDER BY s.createdAt DESC")
    List<TranscriptSegment> searchUserSegments(Long userId, String query);
}
