-- Business groups, local users, per-group roles (see docs/role-permission-matrix.md).
-- Platform-wide Admin: app_users.global_admin = true.
-- Per-group: BUSINESS_GROUP_OWNER | BUSINESS_GROUP_ANALYST | VIEWER
-- app_users includes IdP / email columns in this file (single migration for this slice).

CREATE TABLE business_groups (
    id BIGSERIAL PRIMARY KEY,
    code VARCHAR(64) NOT NULL UNIQUE,
    name VARCHAR(200) NOT NULL,
    description TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE app_users (
    id BIGSERIAL PRIMARY KEY,
    username VARCHAR(120) NOT NULL UNIQUE,
    display_name VARCHAR(200) NOT NULL,
    global_admin BOOLEAN NOT NULL DEFAULT FALSE,
    email VARCHAR(320),
    identity_provider VARCHAR(64) DEFAULT 'LOCAL',
    external_subject VARCHAR(255),
    external_tenant_id VARCHAR(64),
    idp_issuer VARCHAR(512),
    external_updated_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

COMMENT ON COLUMN app_users.email IS 'UPN or primary email from IdP; optional for LOCAL users';
COMMENT ON COLUMN app_users.identity_provider IS 'LOCAL | ENTRA_ID | AD_FS | SAML | …';
COMMENT ON COLUMN app_users.external_subject IS 'Stable id from IdP (e.g. Entra oid, SAML persistent NameID)';
COMMENT ON COLUMN app_users.external_tenant_id IS 'Directory / tenant id (e.g. Entra tenant GUID)';
COMMENT ON COLUMN app_users.idp_issuer IS 'OIDC iss URL or SAML Entity ID for validation context';
COMMENT ON COLUMN app_users.external_updated_at IS 'Last directory/profile sync instant if implemented';

CREATE UNIQUE INDEX uq_app_users_idp_subject
    ON app_users (identity_provider, external_subject)
    WHERE external_subject IS NOT NULL
      AND identity_provider IS NOT NULL;

CREATE INDEX idx_app_users_email_lower ON app_users (lower(email));

ALTER TABLE business_groups
    ADD COLUMN created_by_user_id BIGINT REFERENCES app_users (id) ON DELETE SET NULL,
    ADD COLUMN owner_user_id BIGINT REFERENCES app_users (id) ON DELETE SET NULL;

COMMENT ON COLUMN business_groups.created_by_user_id IS 'App user who created this group (audit)';
COMMENT ON COLUMN business_groups.owner_user_id IS 'Designated business group owner (align with BUSINESS_GROUP_OWNER in memberships)';

CREATE TABLE group_memberships (
    id BIGSERIAL PRIMARY KEY,
    user_id BIGINT NOT NULL REFERENCES app_users (id) ON DELETE CASCADE,
    group_id BIGINT NOT NULL REFERENCES business_groups (id) ON DELETE CASCADE,
    role VARCHAR(40) NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE (user_id, group_id)
);

CREATE INDEX idx_group_memberships_group_id ON group_memberships (group_id);
CREATE INDEX idx_group_memberships_user_id ON group_memberships (user_id);
CREATE INDEX idx_business_groups_owner_user_id ON business_groups (owner_user_id);

INSERT INTO business_groups (code, name, description)
VALUES ('default', 'Default Business Group', 'Seed group for development');

INSERT INTO app_users (username, display_name, global_admin)
VALUES ('admin', 'Platform Admin', TRUE),
       ('alice', 'Alice (Owner)', FALSE),
       ('bob', 'Bob (Analyst)', FALSE),
       ('carol', 'Carol (Viewer)', FALSE);

INSERT INTO group_memberships (user_id, group_id, role)
SELECT u.id, g.id, v.role
FROM (VALUES ('alice', 'BUSINESS_GROUP_OWNER'),
             ('bob', 'BUSINESS_GROUP_ANALYST'),
             ('carol', 'VIEWER')) AS v(uname, role)
         JOIN app_users u ON u.username = v.uname
         JOIN business_groups g ON g.code = 'default';

UPDATE business_groups g
SET owner_user_id = u.id
FROM app_users u
WHERE g.code = 'default'
  AND u.username = 'alice';

UPDATE business_groups g
SET created_by_user_id = u.id
FROM app_users u
WHERE g.code = 'default'
  AND u.username = 'admin';
