package com.mediamind.service;

import com.mediamind.dto.auth.AuthDtos.*;
import com.mediamind.entity.User;
import com.mediamind.entity.UserPreference;
import com.mediamind.entity.UserProfile;
import com.mediamind.exception.BadRequestException;
import com.mediamind.exception.ResourceNotFoundException;
import com.mediamind.integration.StorageService;
import com.mediamind.repository.UserPreferenceRepository;
import com.mediamind.repository.UserProfileRepository;
import com.mediamind.repository.UserRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.core.io.Resource;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.multipart.MultipartFile;

@Service
@RequiredArgsConstructor
public class UserService {

    private final UserRepository userRepository;
    private final UserProfileRepository profileRepository;
    private final UserPreferenceRepository preferenceRepository;
    private final PasswordEncoder passwordEncoder;
    private final StorageService storageService;

    @Transactional(readOnly = true)
    public User getRequiredUser(Long userId) {
        return userRepository.findById(userId)
                .orElseThrow(() -> new ResourceNotFoundException("User not found"));
    }

    @Transactional(readOnly = true)
    public UserDto getCurrentUser(Long userId) {
        return getUserDto(getRequiredUser(userId));
    }

    @Transactional(readOnly = true)
    public UserDto getUserDto(User user) {
        UserProfile profile = profileRepository.findByUserId(user.getId()).orElse(null);
        UserPreference prefs = preferenceRepository.findByUserId(user.getId()).orElse(null);

        PreferencesDto prefsDto = PreferencesDto.builder()
                .theme(prefs != null ? prefs.getTheme() : "system")
                .defaultSummaryType(prefs != null ? prefs.getDefaultSummaryType() : "DETAILED")
                .emailNotifications(prefs == null || prefs.isEmailNotifications())
                .deadlineReminderHours(prefs != null ? prefs.getDeadlineReminderHours() : 24)
                .autoExtractTasks(prefs == null || prefs.isAutoExtractTasks())
                .build();

        return UserDto.builder()
                .id(user.getId())
                .email(user.getEmail())
                .fullName(user.getFullName())
                .role(user.getRole())
                .avatarUrl(profile != null ? profile.getAvatarUrl() : null)
                .jobTitle(profile != null ? profile.getJobTitle() : null)
                .organization(profile != null ? profile.getOrganization() : null)
                .bio(profile != null ? profile.getBio() : null)
                .timezone(profile != null ? profile.getTimezone() : "UTC")
                .preferences(prefsDto)
                .build();
    }

    @Transactional
    public UserDto updateProfile(Long userId, UpdateProfileRequest request) {
        User user = getRequiredUser(userId);
        user.setFullName(request.getFullName().trim());
        userRepository.save(user);

        UserProfile profile = profileRepository.findByUserId(userId)
                .orElseGet(() -> UserProfile.builder().user(user).build());
        profile.setJobTitle(request.getJobTitle());
        profile.setOrganization(request.getOrganization());
        profile.setBio(request.getBio());
        if (request.getTimezone() != null && !request.getTimezone().isBlank()) {
            profile.setTimezone(request.getTimezone().trim());
        }
        profileRepository.save(profile);

        return getUserDto(user);
    }

    @Transactional
    public UserDto uploadAvatar(Long userId, MultipartFile file) {
        User user = getRequiredUser(userId);
        UserProfile profile = profileRepository.findByUserId(userId)
                .orElseGet(() -> UserProfile.builder().user(user).build());

        if (profile.getAvatarUrl() != null && profile.getAvatarUrl().startsWith("avatars/")) {
            storageService.deleteIfExists(profile.getAvatarUrl());
        }
        StorageService.StoredFileInfo info = storageService.storeAvatar(userId, file);
        profile.setAvatarUrl(info.relativePath());
        profileRepository.save(profile);
        return getUserDto(user);
    }

    @Transactional(readOnly = true)
    public Resource loadAvatar(Long userId) {
        UserProfile profile = profileRepository.findByUserId(userId)
                .orElseThrow(() -> new ResourceNotFoundException("Avatar not found"));
        if (profile.getAvatarUrl() == null || profile.getAvatarUrl().isBlank()) {
            throw new ResourceNotFoundException("Avatar not found");
        }
        return storageService.loadAsResource(profile.getAvatarUrl());
    }

    @Transactional
    public PreferencesDto updatePreferences(Long userId, PreferencesDto request) {
        User user = getRequiredUser(userId);
        UserPreference pref = preferenceRepository.findByUserId(userId)
                .orElseGet(() -> UserPreference.builder().user(user).build());

        if (request.getTheme() != null && !request.getTheme().isBlank()) {
            pref.setTheme(request.getTheme());
        }
        if (request.getDefaultSummaryType() != null && !request.getDefaultSummaryType().isBlank()) {
            pref.setDefaultSummaryType(request.getDefaultSummaryType());
        }
        pref.setEmailNotifications(request.isEmailNotifications());
        if (request.getDeadlineReminderHours() > 0) {
            pref.setDeadlineReminderHours(request.getDeadlineReminderHours());
        }
        pref.setAutoExtractTasks(request.isAutoExtractTasks());
        preferenceRepository.save(pref);

        return PreferencesDto.builder()
                .theme(pref.getTheme())
                .defaultSummaryType(pref.getDefaultSummaryType())
                .emailNotifications(pref.isEmailNotifications())
                .deadlineReminderHours(pref.getDeadlineReminderHours())
                .autoExtractTasks(pref.isAutoExtractTasks())
                .build();
    }

    @Transactional
    public void changePassword(Long userId, ChangePasswordRequest request) {
        User user = getRequiredUser(userId);
        if (!passwordEncoder.matches(request.getCurrentPassword(), user.getPasswordHash())) {
            throw new BadRequestException("Current password is incorrect");
        }
        user.setPasswordHash(passwordEncoder.encode(request.getNewPassword()));
        userRepository.save(user);
    }
}
