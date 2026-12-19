package com.mediamind.repository;

import com.mediamind.entity.Note;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;

import java.util.List;
import java.util.Optional;

public interface NoteRepository extends JpaRepository<Note, Long> {
    List<Note> findByContentIdAndUserIdOrderByUpdatedAtDesc(Long contentId, Long userId);
    Optional<Note> findByIdAndUserId(Long id, Long userId);
    List<Note> findByUserIdAndBookmarkedTrueOrderByUpdatedAtDesc(Long userId);

    @Query("SELECT n FROM Note n WHERE n.user.id = :userId AND (LOWER(n.title) LIKE LOWER(CONCAT('%', :query, '%')) OR LOWER(n.contentMarkdown) LIKE LOWER(CONCAT('%', :query, '%')))")
    List<Note> searchUserNotes(Long userId, String query);
}
