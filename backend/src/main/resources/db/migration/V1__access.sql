-- App users, business groups, elevated group roles (owner / analyst only in data; VIEWER rows are not used).
SET search_path TO public;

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
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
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
CREATE INDEX idx_app_users_updated_at ON app_users (updated_at DESC);

CREATE TABLE business_groups (
    id BIGSERIAL PRIMARY KEY,
    code VARCHAR(64) NOT NULL UNIQUE,
    name VARCHAR(200) NOT NULL,
    description TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    owner_user_id BIGINT REFERENCES app_users (id) ON DELETE SET NULL
);

COMMENT ON COLUMN business_groups.owner_user_id IS 'Designated business group owner';

CREATE INDEX idx_business_groups_owner_user_id ON business_groups (owner_user_id);

CREATE TABLE group_memberships (
    id BIGSERIAL PRIMARY KEY,
    user_id BIGINT NOT NULL REFERENCES app_users (id) ON DELETE CASCADE,
    group_id BIGINT NOT NULL REFERENCES business_groups (id) ON DELETE CASCADE,
    role VARCHAR(40) NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE (user_id, group_id)
);

CREATE INDEX idx_group_memberships_group_id ON group_memberships (group_id);
CREATE INDEX idx_group_memberships_user_id ON group_memberships (user_id);

-- Test users and groups (elevated roles only; implicit view for everyone else).
INSERT INTO app_users (username, display_name, global_admin, email)
VALUES ('admin', 'Platform Admin', TRUE, 'admin@example.local'),
       ('alice', 'Alice (Owner)', FALSE, 'alice@example.local'),
       ('bob', 'Bob (Analyst)', FALSE, 'bob@example.local'),
       ('carol', 'Carol', FALSE, 'carol@example.local'),
       ('david', 'David', FALSE, 'david@example.local');

INSERT INTO business_groups (code, name, description)
VALUES ('default', 'Default Business Group', 'Seed group for development'),
       ('retail', 'Retail Banking', 'Second test business group');

UPDATE business_groups g
SET owner_user_id = u.id
FROM app_users u
WHERE g.code = 'default'
  AND u.username = 'alice';

UPDATE business_groups g
SET owner_user_id = u.id
FROM app_users u
WHERE g.code = 'retail'
  AND u.username = 'bob';

INSERT INTO group_memberships (user_id, group_id, role)
SELECT u.id, g.id, v.role
FROM (VALUES ('alice', 'default', 'BUSINESS_GROUP_OWNER'),
             ('bob', 'default', 'BUSINESS_GROUP_ANALYST'),
             ('alice', 'retail', 'BUSINESS_GROUP_OWNER'),
             ('carol', 'retail', 'BUSINESS_GROUP_ANALYST')) AS v(uname, gcode, role)
         JOIN app_users u ON u.username = v.uname
         JOIN business_groups g ON g.code = v.gcode;
