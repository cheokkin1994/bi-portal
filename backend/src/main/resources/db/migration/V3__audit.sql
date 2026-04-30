-- Admin / API audit trail (actor optional until auth is wired everywhere).
SET search_path TO public;

CREATE TABLE audit_events (
    id BIGSERIAL PRIMARY KEY,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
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

CREATE INDEX idx_audit_events_created_at ON audit_events (created_at DESC);
CREATE INDEX idx_audit_events_resource ON audit_events (resource_type, resource_id);
CREATE INDEX idx_audit_events_actor_user_id ON audit_events (actor_user_id);

-- Sample audit rows (actor = platform admin from V2 seed).
INSERT INTO audit_events (actor_user_id, actor_label, request_id, ip, action, resource_type, resource_id, summary, details_json)
SELECT u.id,
       'Platform Admin',
       'req-demo-001',
       '127.0.0.1',
       'BG_CREATE',
       'business_group',
       '1',
       'Created business group (seed)',
       '{"code":"default"}'
FROM app_users u
WHERE u.username = 'admin';

INSERT INTO audit_events (actor_user_id, request_id, action, resource_type, resource_id, summary)
SELECT u.id, 'req-demo-002', 'USER_UPDATE', 'app_user', '2', 'Updated display name (demo)'
FROM app_users u
WHERE u.username = 'admin';

INSERT INTO audit_events (actor_user_id, request_id, action, resource_type, summary)
SELECT u.id, 'req-demo-003', 'BG_PROFILE_UPDATE', 'business_group', 'Renamed group description (demo)'
FROM app_users u
WHERE u.username = 'admin';
