package com.mediamind.service;

import com.mediamind.dto.PagedResponse;
import com.mediamind.entity.Notification;
import com.mediamind.entity.User;
import com.mediamind.entity.enums.NotificationType;
import com.mediamind.exception.ResourceNotFoundException;
import com.mediamind.repository.NotificationRepository;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.PageRequest;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Instant;

@Service
@RequiredArgsConstructor
public class NotificationService {

    private final NotificationRepository notificationRepository;

    @Transactional
    public void create(User user, NotificationType type, String title, String message, String refType, Long refId) {
        notificationRepository.save(Notification.builder()
                .user(user)
                .type(type)
                .title(title)
                .message(message)
                .referenceType(refType)
                .referenceId(refId)
                .read(false)
                .build());
    }

    @Transactional(readOnly = true)
    public PagedResponse<NotificationDto> list(Long userId, int page, int size) {
        var result = notificationRepository.findByUserIdOrderByCreatedAtDesc(userId, PageRequest.of(page, size))
                .map(NotificationDto::from);
        return PagedResponse.from(result);
    }

    @Transactional(readOnly = true)
    public long unreadCount(Long userId) {
        return notificationRepository.countByUserIdAndReadFalse(userId);
    }

    @Transactional
    public void markRead(Long userId, Long notificationId) {
        Notification n = notificationRepository.findByIdAndUserId(notificationId, userId)
                .orElseThrow(() -> new ResourceNotFoundException("Notification not found"));
        n.setRead(true);
        notificationRepository.save(n);
    }

    @Transactional
    public void markAllRead(Long userId) {
        notificationRepository.markAllReadByUserId(userId);
    }

    @Data
    @Builder
    @NoArgsConstructor
    @AllArgsConstructor
    public static class NotificationDto {
        private Long id;
        private NotificationType type;
        private String title;
        private String message;
        private String referenceType;
        private Long referenceId;
        private boolean read;
        private Instant createdAt;

        public static NotificationDto from(Notification n) {
            return NotificationDto.builder()
                    .id(n.getId())
                    .type(n.getType())
                    .title(n.getTitle())
                    .message(n.getMessage())
                    .referenceType(n.getReferenceType())
                    .referenceId(n.getReferenceId())
                    .read(n.isRead())
                    .createdAt(n.getCreatedAt())
                    .build();
        }
    }
}
