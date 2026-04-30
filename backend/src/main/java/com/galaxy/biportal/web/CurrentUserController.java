package com.galaxy.biportal.web;

import com.galaxy.biportal.security.oauth2.AppOAuth2User;
import com.galaxy.biportal.security.oauth2.Roles;
import java.util.Map;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
public class CurrentUserController {

    @Value("${biportal.security.oauth2-login-enabled:false}")
    private boolean oauth2LoginEnabled;

    @GetMapping("/api/me")
    public ResponseEntity<?> me(@AuthenticationPrincipal Object principal) {
        if (!oauth2LoginEnabled) {
            return ResponseEntity.ok(Map.of("oauthLoginEnabled", false));
        }
        if (!(principal instanceof AppOAuth2User user)) {
            return ResponseEntity.status(401).body(Map.of("oauthLoginEnabled", true));
        }
        boolean platformAdmin =
                user.getAuthorities().stream().anyMatch(a -> Roles.ROLE_PLATFORM_ADMIN.equals(a.getAuthority()));
        return ResponseEntity.ok(new CurrentUserResponse(
                true, user.appUserId(), user.actorLabel(), platformAdmin));
    }

    public record CurrentUserResponse(
            boolean oauthLoginEnabled, long userId, String displayName, boolean platformAdmin) {}
}
