INSERT INTO glossary_terms (name, english_name, domain, owner, status, approval_status, updated_at) VALUES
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
