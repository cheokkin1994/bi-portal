package com.galaxy.biportal.audit;

import jakarta.servlet.http.HttpServletRequest;
import java.util.LinkedHashMap;
import java.util.Map;
import java.util.UUID;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.web.context.request.RequestContextHolder;
import org.springframework.web.context.request.ServletRequestAttributes;

@Service
public class AuditService {

    private final JdbcTemplate jdbcTemplate;

    public AuditService(JdbcTemplate jdbcTemplate) {
        this.jdbcTemplate = jdbcTemplate;
    }

    public void record(String action, String resourceType, Object resourceId, String summary) {
        record(action, resourceType, resourceId, summary, null);
    }

    public void record(String action, String resourceType, Object resourceId, String summary, Map<String, Object> details) {
        HttpServletRequest req = currentRequest();
        Long actorUserId = parseLongHeader(req, "X-Actor-UserId");
        String actorLabel = header(req, "X-Actor");
        String requestId = header(req, "X-Request-Id");
        if (requestId == null || requestId.isBlank()) {
            requestId = UUID.randomUUID().toString();
        }
        String ip = req != null ? req.getRemoteAddr() : null;

        String detailsJson = details != null ? toJson(details) : null;
        jdbcTemplate.update(
                """
                INSERT INTO audit_events
                  (actor_user_id, actor_label, request_id, ip, action, resource_type, resource_id, summary, details_json)
                VALUES
                  (?, ?, ?, ?, ?, ?, ?, ?, ?)
                """,
                actorUserId,
                actorLabel,
                requestId,
                ip,
                action,
                resourceType,
                resourceId == null ? null : String.valueOf(resourceId),
                summary,
                detailsJson);
    }

    private static HttpServletRequest currentRequest() {
        var attrs = RequestContextHolder.getRequestAttributes();
        if (attrs instanceof ServletRequestAttributes s) {
            return s.getRequest();
        }
        return null;
    }

    private static String header(HttpServletRequest req, String name) {
        if (req == null) return null;
        String v = req.getHeader(name);
        return v == null || v.isBlank() ? null : v;
    }

    private static Long parseLongHeader(HttpServletRequest req, String name) {
        String v = header(req, name);
        if (v == null) return null;
        try {
            return Long.parseLong(v.trim());
        } catch (NumberFormatException e) {
            return null;
        }
    }

    /** Minimal JSON encoder to avoid extra deps (values are stringified). */
    private static String toJson(Map<String, Object> details) {
        Map<String, Object> safe = new LinkedHashMap<>(details);
        StringBuilder sb = new StringBuilder();
        sb.append('{');
        boolean first = true;
        for (var e : safe.entrySet()) {
            if (!first) sb.append(',');
            first = false;
            sb.append('"').append(escape(e.getKey())).append('"').append(':');
            Object v = e.getValue();
            if (v == null) {
                sb.append("null");
            } else if (v instanceof Number || v instanceof Boolean) {
                sb.append(v);
            } else {
                sb.append('"').append(escape(String.valueOf(v))).append('"');
            }
        }
        sb.append('}');
        return sb.toString();
    }

    private static String escape(String s) {
        return s.replace("\\", "\\\\").replace("\"", "\\\"").replace("\n", "\\n").replace("\r", "\\r");
    }
}

