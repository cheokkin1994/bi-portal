-- Glossary terms (metrics): must belong to a business group and a domain; sub-module is optional.
CREATE SCHEMA IF NOT EXISTS public;
SET search_path TO public;

CREATE TABLE glossary_terms (
    id BIGSERIAL PRIMARY KEY,
    business_group_id BIGINT NOT NULL REFERENCES business_groups (id) ON DELETE CASCADE,
    domain_id BIGINT NOT NULL REFERENCES business_group_domains (id) ON DELETE RESTRICT,
    sub_module_id BIGINT NULL REFERENCES business_group_sub_modules (id) ON DELETE SET NULL,
    name VARCHAR(200) NOT NULL,
    english_name VARCHAR(200) NOT NULL,
    description TEXT,
    formula TEXT,
    sql_info TEXT,
    owner VARCHAR(100) NOT NULL,
    status VARCHAR(40) NOT NULL,
    approval_status VARCHAR(40) NOT NULL DEFAULT 'none',
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_glossary_terms_group ON glossary_terms (business_group_id);
CREATE INDEX idx_glossary_terms_domain ON glossary_terms (domain_id);
CREATE INDEX idx_glossary_terms_sub_module ON glossary_terms (sub_module_id);
CREATE INDEX idx_glossary_terms_created_at ON glossary_terms (created_at DESC);
CREATE INDEX idx_glossary_terms_updated_at ON glossary_terms (updated_at DESC);
CREATE INDEX idx_glossary_terms_owner ON glossary_terms (owner);
CREATE INDEX idx_glossary_terms_status ON glossary_terms (status);

CREATE OR REPLACE FUNCTION glossary_terms_scope_check()
RETURNS TRIGGER AS
$$
BEGIN
    IF NOT EXISTS (SELECT 1
                   FROM business_group_domains d
                   WHERE d.id = NEW.domain_id
                     AND d.business_group_id = NEW.business_group_id) THEN
        RAISE EXCEPTION 'glossary_terms.domain_id must belong to glossary_terms.business_group_id';
    END IF;
    IF NEW.sub_module_id IS NOT NULL
        AND NOT EXISTS (SELECT 1
                        FROM business_group_sub_modules s
                        WHERE s.id = NEW.sub_module_id
                          AND s.domain_id = NEW.domain_id) THEN
        RAISE EXCEPTION 'glossary_terms.sub_module_id must belong to glossary_terms.domain_id';
    END IF;
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trg_glossary_terms_scope
    BEFORE INSERT OR UPDATE
    ON glossary_terms
    FOR EACH ROW
    EXECUTE FUNCTION glossary_terms_scope_check();

-- Sample metrics linked to seeded registry (V1/V2).
INSERT INTO glossary_terms (business_group_id, domain_id, sub_module_id, name, english_name, owner, status, approval_status)
SELECT g.id, d.id, s.id, '營收', 'Revenue', 'alice', 'active', 'approved'
FROM business_groups g
         JOIN business_group_domains d ON d.business_group_id = g.id AND d.code = 'FIN'
         JOIN business_group_sub_modules s ON s.domain_id = d.id AND s.code = 'GL'
WHERE g.code = 'default';

INSERT INTO glossary_terms (business_group_id, domain_id, sub_module_id, name, english_name, owner, status, approval_status)
SELECT g.id, d.id, s.id, '淨利', 'Net Profit', 'alice', 'active', 'approved'
FROM business_groups g
         JOIN business_group_domains d ON d.business_group_id = g.id AND d.code = 'FIN'
         JOIN business_group_sub_modules s ON s.domain_id = d.id AND s.code = 'AR'
WHERE g.code = 'default';

INSERT INTO glossary_terms (business_group_id, domain_id, sub_module_id, name, english_name, owner, status, approval_status)
SELECT g.id, d.id, s.id, '客戶流失率', 'Churn Rate', 'bob', 'active', 'approved'
FROM business_groups g
         JOIN business_group_domains d ON d.business_group_id = g.id AND d.code = 'RISK'
         JOIN business_group_sub_modules s ON s.domain_id = d.id AND s.code = 'CRD'
WHERE g.code = 'default';

INSERT INTO glossary_terms (business_group_id, domain_id, sub_module_id, name, english_name, owner, status, approval_status)
SELECT g.id, d.id, NULL, '欺詐風險分數', 'Fraud Risk Score', 'david', 'draft', 'none'
FROM business_groups g
         JOIN business_group_domains d ON d.business_group_id = g.id AND d.code = 'RISK'
WHERE g.code = 'default';

INSERT INTO glossary_terms (business_group_id, domain_id, sub_module_id, name, english_name, owner, status, approval_status)
SELECT g.id, d.id, NULL, '訂單轉化率', 'Order Conversion Rate', 'carol', 'active', 'pending'
FROM business_groups g
         JOIN business_group_domains d ON d.business_group_id = g.id AND d.code = 'RET'
WHERE g.code = 'retail';

INSERT INTO glossary_terms (business_group_id, domain_id, sub_module_id, name, english_name, owner, status, approval_status)
SELECT g.id, d.id, NULL, '平均客單價', 'Average Order Value', 'bob', 'active', 'approved'
FROM business_groups g
         JOIN business_group_domains d ON d.business_group_id = g.id AND d.code = 'RET'
WHERE g.code = 'retail';
