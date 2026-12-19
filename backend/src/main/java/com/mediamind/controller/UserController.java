package com.mediamind.controller;

import com.mediamind.dto.ApiResponse;
import com.mediamind.dto.auth.AuthDtos.*;
import com.mediamind.security.SecurityUtils;
import com.mediamind.service.UserService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.core.io.Resource;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.multipart.MultipartFile;

@RestController
@RequestMapping("/api/v1/users")
@RequiredArgsConstructor
public class UserController {

    private final UserService userService;

    @GetMapping("/me")
    public ResponseEntity<ApiResponse<UserDto>> getMe() {
        return ResponseEntity.ok(ApiResponse.ok(userService.getCurrentUser(SecurityUtils.currentUserId())));
    }

    @PutMapping("/me")
    public ResponseEntity<ApiResponse<UserDto>> updateProfile(@Valid @RequestBody UpdateProfileRequest request) {
        return ResponseEntity.ok(ApiResponse.ok("Profile updated", userService.updateProfile(SecurityUtils.currentUserId(), request)));
    }

    @PostMapping(value = "/me/avatar", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    public ResponseEntity<ApiResponse<UserDto>> uploadAvatar(@RequestParam("file") MultipartFile file) {
        return ResponseEntity.ok(ApiResponse.ok("Avatar updated", userService.uploadAvatar(SecurityUtils.currentUserId(), file)));
    }

    @GetMapping("/me/avatar")
    public ResponseEntity<Resource> getAvatar() {
        Resource resource = userService.loadAvatar(SecurityUtils.currentUserId());
        return ResponseEntity.ok().contentType(MediaType.IMAGE_PNG).body(resource);
    }

    @PutMapping("/me/preferences")
    public ResponseEntity<ApiResponse<PreferencesDto>> updatePreferences(@RequestBody PreferencesDto request) {
        return ResponseEntity.ok(ApiResponse.ok("Preferences updated", userService.updatePreferences(SecurityUtils.currentUserId(), request)));
    }

    @PostMapping("/me/change-password")
    public ResponseEntity<ApiResponse<Void>> changePassword(@Valid @RequestBody ChangePasswordRequest request) {
        userService.changePassword(SecurityUtils.currentUserId(), request);
        return ResponseEntity.ok(ApiResponse.ok("Password changed successfully", null));
    }
}
