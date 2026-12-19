package com.mediamind.repository;

import com.mediamind.entity.Flashcard;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;

public interface FlashcardRepository extends JpaRepository<Flashcard, Long> {
    List<Flashcard> findByContentIdAndUserIdOrderByCreatedAtAsc(Long contentId, Long userId);
    List<Flashcard> findByUserIdOrderByUpdatedAtDesc(Long userId);
    Optional<Flashcard> findByIdAndUserId(Long id, Long userId);
    long countByUserId(Long userId);
}
