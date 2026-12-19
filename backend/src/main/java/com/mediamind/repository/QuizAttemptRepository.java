package com.mediamind.repository;

import com.mediamind.entity.QuizAttempt;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;

public interface QuizAttemptRepository extends JpaRepository<QuizAttempt, Long> {
    List<QuizAttempt> findByUserIdOrderByCompletedAtDesc(Long userId);
    List<QuizAttempt> findByQuizIdAndUserIdOrderByCompletedAtDesc(Long quizId, Long userId);
    Optional<QuizAttempt> findByIdAndUserId(Long id, Long userId);
    long countByUserId(Long userId);
}
