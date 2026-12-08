-- =============================================================
-- Task 1 queries
-- =============================================================

-- (a) PENDING transfers older than 1 hour, with customer and
--     recipient names. Oldest first, because those need attention first.
SELECT
    t.id,
    c.full_name                          AS customer_name,
    r.full_name                          AS recipient_name,
    t.amount,
    t.fee,
    t.total,
    t.created_at,
    date_trunc('minute', now() - t.created_at) AS pending_for
FROM transfers t
JOIN customers  c ON c.id = t.customer_id
JOIN recipients r ON r.id = t.recipient_id
WHERE t.status = 'PENDING'
  AND t.created_at < now() - INTERVAL '1 hour'
ORDER BY t.created_at ASC;


-- (b) Total amount and total fees per customer for THIS month,
--     highest first.
--     Assumption: FAILED and CANCELLED transfers are left out,
--     because no money moved and no fee was earned on them.
SELECT
    c.id                AS customer_id,
    c.full_name         AS customer_name,
    COUNT(t.id)         AS transfer_count,
    SUM(t.amount)       AS total_amount,
    SUM(t.fee)          AS total_fees
FROM customers c
JOIN transfers t ON t.customer_id = c.id
WHERE t.status IN ('PENDING', 'PAID')
  AND t.created_at >= date_trunc('month', now())
  AND t.created_at <  date_trunc('month', now()) + INTERVAL '1 month'
GROUP BY c.id, c.full_name
ORDER BY total_amount DESC;


-- (c) Customers who have never sent a transfer.
--     NOT EXISTS stops looking as soon as it finds one transfer.
SELECT
    c.id,
    c.full_name,
    c.email
FROM customers c
WHERE NOT EXISTS (
    SELECT 1 FROM transfers t WHERE t.customer_id = c.id
)
ORDER BY c.full_name;
