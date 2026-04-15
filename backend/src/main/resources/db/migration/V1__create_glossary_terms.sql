CREATE TABLE glossary_terms (
    id BIGSERIAL PRIMARY KEY,
    name VARCHAR(200) NOT NULL,
    english_name VARCHAR(200) NOT NULL,
    domain VARCHAR(100) NOT NULL,
    owner VARCHAR(100) NOT NULL,
    status VARCHAR(40) NOT NULL,
    approval_status VARCHAR(40) NOT NULL DEFAULT 'none',
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_glossary_terms_updated_at ON glossary_terms(updated_at DESC);
CREATE INDEX idx_glossary_terms_domain ON glossary_terms(domain);
CREATE INDEX idx_glossary_terms_owner ON glossary_terms(owner);
CREATE INDEX idx_glossary_terms_status ON glossary_terms(status);
