package com.galaxy.biportal.web;

import com.galaxy.biportal.access.dto.AccessDtos.PutMeContactRequest;
import com.galaxy.biportal.access.repository.AppUserRepository;
import com.galaxy.biportal.access.service.AccessAdminService;
import com.galaxy.biportal.security.oauth2.AppOAuth2User;
import com.galaxy.biportal.security.oauth2.AppOidcUser;
import com.galaxy.biportal.security.oauth2.Roles;
import jakarta.validation.Valid;
import java.util.LinkedHashMap;
import java.util.Map;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.ResponseEntity;
import org.springframework.security.authentication.AnonymousAuthenticationToken;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RestController;

@RestController
public class CurrentUserController {

    @Value("${biportal.security.oauth2-login-enabled:false}")
    private boolean oauth2LoginEnabled;

    private final AppUserRepository appUserRepository;
    private final AccessAdminService accessAdminService;

    public CurrentUserController(AppUserRepository appUserRepository, AccessAdminService accessAdminService) {
        this.appUserRepository = appUserRepository;
        this.accessAdminService = accessAdminService;
    }

    @GetMapping("/api/me")
    public ResponseEntity<?> me(@AuthenticationPrincipal Object principal, Authentication authentication) {
        if (!oauth2LoginEnabled) {
            return ResponseEntity.ok(Map.of("oauthLoginEnabled", false));
        }
        if (principal instanceof AppOidcUser oidcUser) {
            return ResponseEntity.ok(buildUserResponse(oidcUser));
        }
        if (principal instanceof AppOAuth2User user) {
            return ResponseEntity.ok(buildUserResponse(user));
        }
        Map<String, Object> body = new LinkedHashMap<>();
        body.put("oauthLoginEnabled", true);
        body.put("authenticated", authentication != null && authentication.isAuthenticated());
        body.put(
                "anonymous",
                authentication == null
                        || authentication instanceof AnonymousAuthenticationToken
                        || "anonymousUser".equals(authentication.getName()));
        body.put("principalType", principal == null ? "null" : principal.getClass().getSimpleName());
        body.put(
                "hint",
                "If anonymous is true, complete Google sign-in on the same host first (e.g. http://localhost:8080/oauth2/authorization/google), then call /api/me again with the same browser/cookies. "
                        + "If Google callback shows an error page, check backend logs for DB/runtime errors when saving app_users.");
        return ResponseEntity.status(401).body(body);
    }

    @PutMapping("/api/me")
    public ResponseEntity<?> putMe(
            @AuthenticationPrincipal Object principal,
            Authentication authentication,
            @Valid @RequestBody PutMeContactRequest body) {
        if (!oauth2LoginEnabled) {
            return ResponseEntity.status(404).build();
        }
        if (!(principal instanceof AppOidcUser) && !(principal instanceof AppOAuth2User)) {
            return ResponseEntity.status(401).build();
        }
        Long userId = appUserIdFromPrincipal(principal);
        accessAdminService.updateSelfContactEmail(userId, body);
        if (principal instanceof AppOidcUser oidcUser) {
            return ResponseEntity.ok(buildUserResponse(oidcUser));
        }
        return ResponseEntity.ok(buildUserResponse((AppOAuth2User) principal));
    }

    private CurrentUserResponse buildUserResponse(AppOidcUser oidcUser) {
        boolean platformAdmin =
                oidcUser.getAuthorities().stream().anyMatch(a -> Roles.ROLE_PLATFORM_ADMIN.equals(a.getAuthority()));
        String email = appUserRepository
                .findById(oidcUser.appUserId())
                .map(u -> u.getEmail())
                .orElse(null);
        return new CurrentUserResponse(
                true, oidcUser.appUserId(), oidcUser.actorLabel(), platformAdmin, email);
    }

    private CurrentUserResponse buildUserResponse(AppOAuth2User user) {
        boolean platformAdmin =
                user.getAuthorities().stream().anyMatch(a -> Roles.ROLE_PLATFORM_ADMIN.equals(a.getAuthority()));
        String email = appUserRepository
                .findById(user.appUserId())
                .map(u -> u.getEmail())
                .orElse(null);
        return new CurrentUserResponse(true, user.appUserId(), user.actorLabel(), platformAdmin, email);
    }

    private static Long appUserIdFromPrincipal(Object principal) {
        if (principal instanceof AppOidcUser u) {
            return u.appUserId();
        }
        if (principal instanceof AppOAuth2User u) {
            return u.appUserId();
        }
        throw new IllegalStateException("expected AppOidcUser or AppOAuth2User");
    }

    public record CurrentUserResponse(
            boolean oauthLoginEnabled, long userId, String displayName, boolean platformAdmin, String email) {}
}
