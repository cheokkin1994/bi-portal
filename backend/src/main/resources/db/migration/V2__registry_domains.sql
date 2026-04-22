-- Per business group: business domains and sub-modules (owner-managed registry).
SET search_path TO public;

CREATE TABLE business_group_domains (
    id BIGSERIAL PRIMARY KEY,
    business_group_id BIGINT NOT NULL REFERENCES business_groups (id) ON DELETE CASCADE,
    code VARCHAR(64) NOT NULL,
    name VARCHAR(200) NOT NULL,
    description TEXT,
    proposed_by_user_id BIGINT NULL REFERENCES app_users (id) ON DELETE SET NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT uq_bg_domain_code UNIQUE (business_group_id, code)
);

CREATE INDEX idx_bg_domains_group ON business_group_domains (business_group_id);
CREATE INDEX idx_bg_domains_proposer ON business_group_domains (proposed_by_user_id);

CREATE TABLE business_group_sub_modules (
    id BIGSERIAL PRIMARY KEY,
    domain_id BIGINT NOT NULL REFERENCES business_group_domains (id) ON DELETE CASCADE,
    code VARCHAR(64) NOT NULL,
    name VARCHAR(200) NOT NULL,
    description TEXT,
    proposed_by_user_id BIGINT NULL REFERENCES app_users (id) ON DELETE SET NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT uq_bg_submod_code_per_domain UNIQUE (domain_id, code)
);

CREATE INDEX idx_bg_submods_domain ON business_group_sub_modules (domain_id);
CREATE INDEX idx_bg_submods_proposer ON business_group_sub_modules (proposed_by_user_id);

-- Domains / sub-modules for seeded business groups (see V1).
INSERT INTO business_group_domains (business_group_id, code, name, description, proposed_by_user_id)
SELECT g.id, 'FIN', 'Finance', 'Finance reporting and GL', u.id
FROM business_groups g
         CROSS JOIN app_users u
WHERE g.code = 'default'
  AND u.username = 'alice';

INSERT INTO business_group_domains (business_group_id, code, name, description, proposed_by_user_id)
SELECT g.id, 'RISK', 'Risk', 'Credit and operational risk', u.id
FROM business_groups g
         CROSS JOIN app_users u
WHERE g.code = 'default'
  AND u.username = 'bob';

INSERT INTO business_group_domains (business_group_id, code, name, description, proposed_by_user_id)
SELECT g.id, 'RET', 'Retail Products', 'Retail product lines', u.id
FROM business_groups g
         CROSS JOIN app_users u
WHERE g.code = 'retail'
  AND u.username = 'alice';

INSERT INTO business_group_sub_modules (domain_id, code, name, description, proposed_by_user_id)
SELECT d.id, 'GL', 'General Ledger', 'Core ledger submodule', u.id
FROM business_group_domains d
         JOIN business_groups g ON g.id = d.business_group_id
         CROSS JOIN app_users u
WHERE g.code = 'default'
  AND d.code = 'FIN'
  AND u.username = 'bob';

INSERT INTO business_group_sub_modules (domain_id, code, name, description, proposed_by_user_id)
SELECT d.id, 'AR', 'Accounts Receivable', 'Receivables submodule', u.id
FROM business_group_domains d
         JOIN business_groups g ON g.id = d.business_group_id
         CROSS JOIN app_users u
WHERE g.code = 'default'
  AND d.code = 'FIN'
  AND u.username = 'alice';

INSERT INTO business_group_sub_modules (domain_id, code, name, description, proposed_by_user_id)
SELECT d.id, 'CRD', 'Credit Risk', 'Credit risk models', u.id
FROM business_group_domains d
         JOIN business_groups g ON g.id = d.business_group_id
         CROSS JOIN app_users u
WHERE g.code = 'default'
  AND d.code = 'RISK'
  AND u.username = 'bob';
