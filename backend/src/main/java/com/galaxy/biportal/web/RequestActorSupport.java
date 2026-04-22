package com.galaxy.biportal.web;

import jakarta.servlet.http.HttpServletRequest;
import org.springframework.web.context.request.RequestContextHolder;
import org.springframework.web.context.request.ServletRequestAttributes;

/**
 * Reads actor identity from the same headers as {@link com.galaxy.biportal.audit.AuditService}
 * ({@code X-Actor-UserId}, {@code X-Actor}).
 */
public final class RequestActorSupport {

    private RequestActorSupport() {}

    public static Long actorUserIdOrNull() {
        HttpServletRequest req = currentRequest();
        if (req == null) return null;
        String v = req.getHeader("X-Actor-UserId");
        if (v == null || v.isBlank()) return null;
        try {
            return Long.parseLong(v.trim());
        } catch (NumberFormatException e) {
            return null;
        }
    }

    private static HttpServletRequest currentRequest() {
        var attrs = RequestContextHolder.getRequestAttributes();
        if (attrs instanceof ServletRequestAttributes s) {
            return s.getRequest();
        }
        return null;
    }
}
