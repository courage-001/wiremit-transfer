-- =============================================================
-- Wiremit transfers service - database schema (PostgreSQL)
-- =============================================================
-- Run order: schema.sql first, then seed.sql.
-- Dropping in reverse order lets this file be re-run safely.
DROP TABLE IF EXISTS transfers;
DROP TABLE IF EXISTS recipients;
DROP TABLE IF EXISTS customers;

-- -------------------------------------------------------------
-- customers: people who send money
-- -------------------------------------------------------------
CREATE TABLE customers (
    id          SERIAL       PRIMARY KEY,
    full_name   VARCHAR(100) NOT NULL,
    email       VARCHAR(255) NOT NULL UNIQUE,          -- no two customers share an email
    phone       VARCHAR(20),
    created_at  TIMESTAMPTZ  NOT NULL DEFAULT now()
);

-- -------------------------------------------------------------
-- recipients: saved people a customer sends money to.
-- Each recipient belongs to exactly one customer.
-- -------------------------------------------------------------
CREATE TABLE recipients (
    id           SERIAL       PRIMARY KEY,
    customer_id  INTEGER      NOT NULL REFERENCES customers(id) ON DELETE CASCADE,
    full_name    VARCHAR(100) NOT NULL,
    phone        VARCHAR(20),
    country      CHAR(2)      NOT NULL DEFAULT 'ZW',    -- ISO country code
    created_at   TIMESTAMPTZ  NOT NULL DEFAULT now(),

    -- Needed so transfers can reference (id, customer_id) together (see below)
    UNIQUE (id, customer_id)
);

-- -------------------------------------------------------------
-- transfers: money sent from a customer to one of their recipients
-- -------------------------------------------------------------
CREATE TABLE transfers (
    id            SERIAL        PRIMARY KEY,
    customer_id   INTEGER       NOT NULL REFERENCES customers(id),
    recipient_id  INTEGER       NOT NULL,

    -- NUMERIC(10,2) stores exact money values (no floating-point errors)
    amount        NUMERIC(10,2) NOT NULL CHECK (amount BETWEEN 10 AND 1000),
    fee           NUMERIC(10,2) NOT NULL CHECK (fee >= 2),
    total         NUMERIC(10,2) NOT NULL,

    status        VARCHAR(10)   NOT NULL DEFAULT 'PENDING'
                  CHECK (status IN ('PENDING', 'PAID', 'FAILED', 'CANCELLED')),
    created_at    TIMESTAMPTZ   NOT NULL DEFAULT now(),

    -- The customer always pays amount + fee
    CONSTRAINT total_is_amount_plus_fee CHECK (total = amount + fee),

    -- The recipient must belong to the SAME customer who is sending.
    -- The database itself rejects a transfer to someone else's recipient.
    CONSTRAINT recipient_belongs_to_customer
        FOREIGN KEY (recipient_id, customer_id)
        REFERENCES recipients (id, customer_id)
);

-- Indexes for the queries the API runs most often
CREATE INDEX idx_recipients_customer         ON recipients (customer_id);
CREATE INDEX idx_transfers_customer_created  ON transfers (customer_id, created_at DESC);
CREATE INDEX idx_transfers_status_created    ON transfers (status, created_at);
