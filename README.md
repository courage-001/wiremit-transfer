# Wiremit Transfers Service

The first version of Wiremit's transfers service, built for the Graduate Trainee (Engineering) take-home practical.

Customers send money in USD to recipients they have saved. The fee is **3% of the amount, with a minimum of USD 2.00**. The customer pays **amount + fee**. Amounts must be between **USD 10 and USD 1,000**.

**Stack:** Node.js 22, Express 5, PostgreSQL 16, Docker Compose, GitHub Actions.

---

## Where I chose to focus, and why

I focused on **backend and data**: a correct database schema, a well-validated API, and thorough automated tests.

- In a payments service, getting the money rules right matters most. A wrong fee, or a transfer sent to the wrong person, costs real money and trust.
- So the important rules are enforced **twice**: once in the API, which returns clear error messages, and once in the database, which is the last line of defence.

The Docker setup and CI pipeline are complete, so the whole service starts with one command and every push is tested automatically.

---

## Quick start

You need **Docker** (with Docker Compose) and **Git**.

```bash
git clone https://github.com/courage-001/wiremit-transfer.git
cd wiremit-transfer
cp .env.example .env          # then change DB_PASSWORD in .env
docker compose up --build
```

This starts PostgreSQL, loads `db/schema.sql` and `db/seed.sql`, and starts the API on **http://localhost:3000**.

Check that it works:

```bash
curl http://localhost:3000/health
# {"status":"ok"}
```

To stop it, press `Ctrl + C` or run `docker compose down`.
To wipe the database and load the sample data again, run `docker compose down -v`.

---

## API

| Method | Endpoint | What it does |
|---|---|---|
| GET | `/health` | `{"status":"ok"}`, or **503** if the database can't be reached |
| POST | `/transfers` | Creates a PENDING transfer and returns **201**, or **400** for invalid input |
| GET | `/transfers/{id}` | One transfer, or **404** |
| PATCH | `/transfers/{id}/cancel` | Cancels a PENDING transfer, or **409** if it is not PENDING |
| GET | `/customers/{id}/transfers` | A customer's transfers, newest first. Optional `?status=PAID` |

### Examples

```bash
# Create a transfer (fee 3.00, total 103.00)
curl -X POST http://localhost:3000/transfers \
  -H "Content-Type: application/json" \
  -d '{"customerId": 1, "recipientId": 1, "amount": 100}'

# Invalid: amount too small -> 400
curl -X POST http://localhost:3000/transfers \
  -H "Content-Type: application/json" \
  -d '{"customerId": 1, "recipientId": 1, "amount": 5}'

# Invalid: recipient 3 belongs to customer 2 -> 400
curl -X POST http://localhost:3000/transfers \
  -H "Content-Type: application/json" \
  -d '{"customerId": 1, "recipientId": 3, "amount": 50}'

# Get one transfer
curl http://localhost:3000/transfers/1

# Cancel it (run twice: the second time returns 409)
curl -X PATCH http://localhost:3000/transfers/1/cancel

# A customer's transfers, with and without a filter
curl http://localhost:3000/customers/1/transfers
curl "http://localhost:3000/customers/1/transfers?status=PAID"
```

Errors always have the same shape:

```json
{ "error": "Bad Request", "message": "amount must be between 10 and 1000 USD" }
```

### Run the Task 1 SQL queries

```bash
docker compose exec db psql -U wiremit -d wiremit -f /sql/queries.sql
```

---

## Running on Windows without Docker

I have limited internet bandwidth, so I also ran and tested the service on Windows **without Docker**. I used Node.js on my laptop and a free hosted PostgreSQL database ([Neon](https://neon.tech)).

1. **Create a PostgreSQL database.** In its SQL editor, run `db/schema.sql`, then `db/seed.sql`.
2. **Copy `.env.example` to `.env`** and fill in your database settings. Hosted databases like Neon need an encrypted connection, so add `PGSSLMODE=require`:
   ```
   DB_HOST=ep-xxxx.aws.neon.tech
   DB_PORT=5432
   DB_USER=your_user
   DB_PASSWORD=your_password
   DB_NAME=neondb
   PGSSLMODE=require
   PORT=3000
   ```
3. **Install and start** in Command Prompt. Node.js 20.6 or newer is needed for `--env-file`:
   ```
   npm install
   node --env-file=.env src/server.js
   ```
4. **Run the Task 1 queries** by pasting `db/queries.sql` into the database's SQL editor.

### Command Prompt examples

Command Prompt doesn't support the `\` line breaks or single quotes used in the Linux examples above. Use these one-line versions instead, with `\"` inside the JSON:

```
curl http://localhost:3000/health

curl -X POST http://localhost:3000/transfers -H "Content-Type: application/json" -d "{\"customerId\":1,\"recipientId\":1,\"amount\":100}"

curl -X POST http://localhost:3000/transfers -H "Content-Type: application/json" -d "{\"customerId\":1,\"recipientId\":1,\"amount\":5}"

curl -X POST http://localhost:3000/transfers -H "Content-Type: application/json" -d "{\"customerId\":1,\"recipientId\":3,\"amount\":50}"

curl http://localhost:3000/transfers/1

curl -X PATCH http://localhost:3000/transfers/1/cancel

curl http://localhost:3000/customers/1/transfers

curl "http://localhost:3000/customers/1/transfers?status=PAID"
```

Replace `1` in the transfer examples with the `id` returned when you create a transfer.

### Tests on Windows

```
node --env-file=.env --test
```

> ⚠️ This resets the database to the sample data.

---

## Running the tests

There are two test files:

- `tests/fee.test.js`: unit tests for the fee calculation, including every case in the brief. These need no database.
- `tests/api.test.js`: 20 tests that call the real API endpoints against a real PostgreSQL database, including invalid input.

```bash
docker compose up -d db       # start only the database
npm install
DB_HOST=localhost DB_USER=wiremit DB_PASSWORD=<your password> DB_NAME=wiremit npm test
```

> ⚠️ The API tests **reset the database** to the sample data before they run. Don't run them against data you want to keep.

**CI:** `.github/workflows/ci.yml` runs on every push. It:

1. runs all tests against a PostgreSQL service, then
2. runs `docker compose up`, calls `/health`, creates a transfer, and runs the SQL queries.

This proves that the Docker setup works, not just the code.

---

## Project layout

```
db/
  schema.sql       tables, keys, constraints, indexes
  seed.sql         sample data (fake people only)
  queries.sql      the three reporting queries
src/
  fee.js           fee calculation (Task 2)
  validation.js    input checks
  app.js           the API endpoints
  db.js            database connection, settings from env vars
  server.js        starts the server
tests/
  fee.test.js
  api.test.js
Dockerfile
docker-compose.yml
.env.example
.github/workflows/ci.yml
```

---

## Design decisions

- **Money is never a float.** The database uses `NUMERIC(10,2)`, and the fee is calculated in whole cents. Floats give errors like `0.1 + 0.2 = 0.30000000000000004`.
- **The database protects itself.** CHECK constraints enforce the amount range, the minimum fee, `total = amount + fee`, and the four allowed statuses. A two-column foreign key `(recipient_id, customer_id)` makes it impossible to save a transfer to another customer's recipient, even if the API had a bug.
- **Cancelling is race-safe.** A single `UPDATE ... WHERE id = $1 AND status = 'PENDING'` means two simultaneous cancel requests can't both succeed, and a PAID transfer can never be cancelled.
- **No SQL injection.** Every query uses `$1, $2` placeholders.
- **Sample dates are relative to `now()`,** so the "older than 1 hour" and "this month" queries always show results.
- **The app is given its database** (`createApp(db)`), which makes it easy to test.

### The fee bugs I fixed

The original function had four problems:

1. `0.3` means 30%. The fee is 3%, so it should be `0.03`.
2. `fee == 2` only compares the values. It never set the minimum fee.
3. `round(fee)` rounded to whole dollars. Money needs cents.
4. It used float maths. The new version works in integer cents.

---

## Assumptions

- **A customer or recipient that doesn't exist** in `POST /transfers` returns **400**, because the brief groups it with invalid input.
- **A customer that doesn't exist** in `GET /customers/{id}/transfers` returns **404**. A customer with no transfers returns an empty list `[]`.
- **Query (b)**, the totals per customer for this month, leaves out **FAILED and CANCELLED** transfers, because no money moved and no fee was earned. "This month" is the current calendar month in the database's time zone.
- **`amount`** must be a JSON number with at most 2 decimal places. A string like `"100"` is rejected.
- **The `?status=` filter** accepts any letter case (`paid` or `PAID`).
- **There is no authentication.** The brief doesn't ask for it, but a real service would need it (see below).

---

## What I would do next

- **Authentication.** A customer should only see and create their own transfers.
- **Idempotency keys** on `POST /transfers`, so a retried request can't send money twice.
- **A `package-lock.json` with `npm ci`** for fully repeatable installs.
- **Migrations** (for example with node-pg-migrate) instead of one `schema.sql`.
- **Pagination** on `GET /customers/{id}/transfers`.
- **Structured logging and request IDs.**
- **A simple web page or Flutter screen** that creates and lists transfers through this API.

---

## Notes

- **Development environment:** I have limited internet bandwidth, so I committed the code through the GitHub website. GitHub Actions installs the packages, runs the tests and builds the Docker images on every push. Locally, I ran and tested the service on Windows with Node.js and a hosted PostgreSQL database (see "Running on Windows without Docker").
- **AI use:** I used an AI assistant while building this, which the brief allows. I have reviewed every line and can explain it.
