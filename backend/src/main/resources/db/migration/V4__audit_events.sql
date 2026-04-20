-- Minimal audit event table for admin operations (who/when/what/where).
-- Actor is nullable until authentication is implemented.

CREATE TABLE audit_events (
    id BIGSERIAL PRIMARY KEY,
    at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    actor_user_id BIGINT NULL REFERENCES app_users (id) ON DELETE SET NULL,
    actor_label VARCHAR(200),
    request_id VARCHAR(64),
    ip VARCHAR(64),
    action VARCHAR(80) NOT NULL,
    resource_type VARCHAR(80) NOT NULL,
    resource_id VARCHAR(80),
    summary TEXT,
    details_json TEXT
);

CREATE INDEX idx_audit_events_at ON audit_events (at DESC);
CREATE INDEX idx_audit_events_resource ON audit_events (resource_type, resource_id);
CREATE INDEX idx_audit_events_actor_user_id ON audit_events (actor_user_id);
