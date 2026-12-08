-- =============================================================
-- Sample data (fake people only - no real customer data)
-- =============================================================
-- Dates are relative to now(), so the demo queries always return
-- results no matter which day the database is started.
-- Every fee follows the rule: 3% of amount, minimum USD 2.00.

INSERT INTO customers (full_name, email, phone) VALUES
    ('Tendai Moyo',     'tendai.moyo@example.com',     '+263771000001'),  -- id 1
    ('Rudo Chikwanha',  'rudo.chikwanha@example.com',  '+263772000002'),  -- id 2
    ('Farai Ndlovu',    'farai.ndlovu@example.com',    '+263773000003'),  -- id 3
    ('Nyasha Mutasa',   'nyasha.mutasa@example.com',   '+263774000004');  -- id 4: never sends

INSERT INTO recipients (customer_id, full_name, phone, country) VALUES
    (1, 'Chipo Moyo',      '+263775000011', 'ZW'),  -- id 1
    (1, 'Blessing Moyo',   '+27820000012',  'ZA'),  -- id 2
    (2, 'Tatenda Banda',   '+263776000013', 'ZW'),  -- id 3
    (2, 'Kudzai Phiri',    '+263777000014', 'ZW'),  -- id 4
    (3, 'Tapiwa Ncube',    '+263778000015', 'ZW'),  -- id 5
    (4, 'Rumbi Mutasa',    '+263779000016', 'ZW');  -- id 6

INSERT INTO transfers (customer_id, recipient_id, amount, fee, total, status, created_at) VALUES
    -- PENDING and older than 1 hour (query a should find these 3)
    (1, 1,  100.00,  3.00,  103.00, 'PENDING',   now() - INTERVAL '3 hours'),
    (2, 3,   50.00,  2.00,   52.00, 'PENDING',   now() - INTERVAL '2 days'),
    (3, 5,  250.00,  7.50,  257.50, 'PENDING',   now() - INTERVAL '90 minutes'),
    -- PENDING but recent (query a should NOT find this one)
    (1, 2,   75.00,  2.25,   77.25, 'PENDING',   now() - INTERVAL '10 minutes'),
    -- PAID
    (1, 1,  500.00, 15.00,  515.00, 'PAID',      now() - INTERVAL '5 hours'),
    (2, 4, 1000.00, 30.00, 1030.00, 'PAID',      now() - INTERVAL '6 hours'),
    (3, 5,   66.67,  2.00,   68.67, 'PAID',      now() - INTERVAL '45 days'),  -- last month
    -- FAILED
    (2, 3,   10.00,  2.00,   12.00, 'FAILED',    now() - INTERVAL '4 hours'),
    (1, 2,  200.00,  6.00,  206.00, 'FAILED',    now() - INTERVAL '40 days'),  -- last month
    -- CANCELLED
    (3, 5,  300.00,  9.00,  309.00, 'CANCELLED', now() - INTERVAL '1 day'),
    (2, 4,  150.00,  4.50,  154.50, 'CANCELLED', now() - INTERVAL '50 days');  -- last month
