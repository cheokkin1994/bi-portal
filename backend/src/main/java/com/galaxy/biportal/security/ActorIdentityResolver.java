package com.galaxy.biportal.security;

import com.galaxy.biportal.security.oauth2.AppOAuth2User;
import com.galaxy.biportal.security.oauth2.AppOidcUser;
import jakarta.servlet.http.HttpServletRequest;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.stereotype.Component;
import org.springframework.util.StringUtils;
import org.springframework.web.context.request.RequestContextHolder;
import org.springframework.web.context.request.ServletRequestAttributes;

/**
 * Resolves {@code app_users.id} for audits and mutations. Uses {@link AppOidcUser} (Google OIDC) or {@link AppOAuth2User};
 * optional legacy headers when {@link #allowLegacyActorHeaders} is enabled (development only).
 */
@Component
public class ActorIdentityResolver {

    private final boolean allowLegacyActorHeaders;

    public ActorIdentityResolver(
            @Value("${biportal.security.allow-legacy-actor-headers:false}") boolean allowLegacyActorHeaders) {
        this.allowLegacyActorHeaders = allowLegacyActorHeaders;
    }

    public Long actorUserIdOrNull() {
        HttpServletRequest req = currentRequest();

        Authentication auth = SecurityContextHolder.getContext().getAuthentication();
        if (auth != null && auth.isAuthenticated()) {
            Object p = auth.getPrincipal();
            if (p instanceof AppOidcUser u) {
                return u.appUserId();
            }
            if (p instanceof AppOAuth2User u) {
                return u.appUserId();
            }
        }

        if (allowLegacyActorHeaders && req != null) {
            return parseLegacyUserId(req.getHeader("X-Actor-UserId"));
        }
        return null;
    }

    /**
     * Human-readable actor; prefers login profile when present, otherwise optional legacy header {@code X-Actor}.
     */
    public String actorDisplayLabelOrNull() {
        HttpServletRequest req = currentRequest();

        Authentication auth = SecurityContextHolder.getContext().getAuthentication();
        if (auth != null && auth.isAuthenticated()) {
            Object p = auth.getPrincipal();
            if (p instanceof AppOidcUser u) {
                return u.actorLabel();
            }
            if (p instanceof AppOAuth2User u) {
                return u.actorLabel();
            }
        }

        if (allowLegacyActorHeaders && req != null) {
            String h = req.getHeader("X-Actor");
            if (StringUtils.hasText(h)) {
                return h.trim();
            }
        }
        return null;
    }

    private static HttpServletRequest currentRequest() {
        var attrs = RequestContextHolder.getRequestAttributes();
        if (attrs instanceof ServletRequestAttributes s) {
            return s.getRequest();
        }
        return null;
    }

    private static Long parseLegacyUserId(String raw) {
        if (raw == null || raw.isBlank()) return null;
        try {
            return Long.parseLong(raw.trim());
        } catch (NumberFormatException e) {
            return null;
        }
    }
}
