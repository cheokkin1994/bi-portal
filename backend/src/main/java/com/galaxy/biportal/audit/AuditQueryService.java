package com.galaxy.biportal.audit;

import com.galaxy.biportal.access.dto.AccessDtos.AuditEventRow;
import java.util.List;
import java.util.Locale;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;

@Service
public class AuditQueryService {

    private final JdbcTemplate jdbcTemplate;

    public AuditQueryService(JdbcTemplate jdbcTemplate) {
        this.jdbcTemplate = jdbcTemplate;
    }

    public List<AuditEventRow> listRecent(int limit, String q) {
        int capped = Math.max(1, Math.min(limit, 1000));
        String query = q == null ? "" : q.trim();
        String qLower = query.toLowerCase(Locale.ROOT);
        boolean hasQ = !qLower.isBlank();
        String like = hasQ ? "%" + qLower + "%" : null;

        return jdbcTemplate.query(
                """
                select
                  id,
                  to_char(created_at at time zone 'UTC', 'YYYY-MM-DD\"T\"HH24:MI:SS\"Z\"') as at_utc,
                  actor_user_id,
                  actor_label,
                  request_id,
                  ip,
                  action,
                  resource_type,
                  resource_id,
                  summary,
                  details_json
                from audit_events
                where (? = '')
                   or (lower(coalesce(actor_label,'')) like ?)
                   or (lower(coalesce(action,'')) like ?)
                   or (lower(coalesce(resource_type,'')) like ?)
                   or (lower(coalesce(resource_id,'')) like ?)
                   or (lower(coalesce(summary,'')) like ?)
                order by created_at desc, id desc
                limit ?
                """,
                (rs, rowNum) -> new AuditEventRow(
                        rs.getLong("id"),
                        rs.getString("at_utc"),
                        (Long) rs.getObject("actor_user_id"),
                        rs.getString("actor_label"),
                        rs.getString("request_id"),
                        rs.getString("ip"),
                        rs.getString("action"),
                        rs.getString("resource_type"),
                        rs.getString("resource_id"),
                        rs.getString("summary"),
                        rs.getString("details_json")),
                qLower,
                like,
                like,
                like,
                like,
                like,
                capped);
    }
}

