-- Glossary terms: final table + indexes + seed data.
-- (Formerly split across V1 create / V2 seed / V3 alter.)
-- If your DB already ran the old V1–V3 scripts, either use a fresh DB or repair Flyway history
-- and drop table glossary_terms before re-running migrations.

CREATE SCHEMA IF NOT EXISTS public;
SET search_path TO public;

CREATE TABLE glossary_terms (
    id BIGSERIAL PRIMARY KEY,
    name VARCHAR(200) NOT NULL,
    english_name VARCHAR(200) NOT NULL,
    business_domain VARCHAR(100) NOT NULL,
    sub_module VARCHAR(120),
    description TEXT,
    formula TEXT,
    sql_info TEXT,
    owner VARCHAR(100) NOT NULL,
    status VARCHAR(40) NOT NULL,
    approval_status VARCHAR(40) NOT NULL DEFAULT 'none',
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_glossary_terms_updated_at ON glossary_terms(updated_at DESC);
CREATE INDEX idx_glossary_terms_business_domain ON glossary_terms(business_domain);
CREATE INDEX idx_glossary_terms_owner ON glossary_terms(owner);
CREATE INDEX idx_glossary_terms_status ON glossary_terms(status);

INSERT INTO glossary_terms (name, english_name, business_domain, owner, status, approval_status, updated_at) VALUES
('營收', 'Revenue', 'Finance', 'alice', 'active', 'approved', NOW() - INTERVAL '1 day'),
('淨利', 'Net Profit', 'Finance', 'alice', 'active', 'approved', NOW() - INTERVAL '2 day'),
('客戶流失率', 'Churn Rate', 'Sales', 'bob', 'active', 'approved', NOW() - INTERVAL '3 day'),
('訂單轉化率', 'Order Conversion Rate', 'Sales', 'carol', 'active', 'pending', NOW() - INTERVAL '4 day'),
('欺詐風險分數', 'Fraud Risk Score', 'Risk', 'david', 'draft', 'none', NOW() - INTERVAL '5 day'),
('授信額度使用率', 'Credit Utilization Ratio', 'Risk', 'david', 'active', 'approved', NOW() - INTERVAL '6 day'),
('平均客單價', 'Average Order Value', 'Sales', 'bob', 'active', 'approved', NOW() - INTERVAL '7 day'),
('毛利率', 'Gross Margin', 'Finance', 'alice', 'deprecated', 'approved', NOW() - INTERVAL '8 day'),
('首購天數', 'Days to First Purchase', 'Sales', 'carol', 'draft', 'rejected', NOW() - INTERVAL '9 day'),
('不良貸款率', 'Non-Performing Loan Ratio', 'Risk', 'david', 'active', 'approved', NOW() - INTERVAL '10 day');
