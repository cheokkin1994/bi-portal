-- Rename domain -> business_domain and add term detail columns.
-- Keep V1/V2 intact so Flyway can apply migrations in order.

ALTER TABLE glossary_terms
    RENAME COLUMN domain TO business_domain;

-- Update index name; keep the indexed column.
DROP INDEX IF EXISTS idx_glossary_terms_domain;
CREATE INDEX idx_glossary_terms_business_domain ON glossary_terms(business_domain);

ALTER TABLE glossary_terms
    ADD COLUMN IF NOT EXISTS sub_module VARCHAR(120),
    ADD COLUMN IF NOT EXISTS description TEXT,
    ADD COLUMN IF NOT EXISTS formula TEXT,
    ADD COLUMN IF NOT EXISTS sql_info TEXT;

