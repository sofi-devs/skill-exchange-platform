# SkillSwap — Peer-to-Peer Skill Exchange Platform

> Trade what you know for what you want to learn.

SkillSwap is a capstone web application for **Web Programming II**. Students list the
skills they can teach (Photoshop, Java, Video Editing, Math, English, …) and the skills
they want to learn. They browse each other's profiles, book learning sessions, pay for
them with **credits** instead of cash, and rate each other afterward.

---

## 1. Tech stack

| Layer          | Technology                                                             |
|----------------|-------------------------------------------------------------------------|
| Runtime        | Node.js                                                                 |
| Backend        | Express.js (MVC architecture)                                          |
| Database       | PostgreSQL (raw SQL via the `pg` driver — schema fully hand-written)    |
| Auth           | JWT access + refresh tokens, bcrypt password hashing                   |
| Uploads        | Multer (optional profile picture)                                      |
| Validation     | express-validator                                                       |
| Security       | Helmet, CORS, express-rate-limit                                       |
| Logging        | Winston (app logs) + Morgan (HTTP request logs)                        |
| Frontend       | Vanilla HTML, CSS and JavaScript (no framework), consuming the REST API |

The frontend is a **separate client that consumes the API** — it does not use EJS. The
whole application is organized using the **MVC pattern**: `models/` (data access),
`controllers/` (business logic), `routes/` (HTTP layer), and the `frontend/` folder acts
as the View/Client layer talking to the API over `fetch`.

---

## 2. Project structure

```
skill-exchange-platform/
├── backend/
│   ├── config/db.js              # PostgreSQL connection pool
│   ├── database/
│   │   ├── schema.sql            # Full DDL (tables, keys, constraints, indexes)
│   │   ├── seed.sql              # Starter skill catalog
│   │   ├── promote_admin.sql     # Helper to grant a user the admin role
│   │   └── init.js               # Runs schema.sql + seed.sql against your DB
│   ├── models/                   # Raw-SQL data access layer (Model)
│   ├── controllers/              # Business logic (Controller)
│   ├── routes/                   # Express routers (HTTP layer)
│   ├── middleware/                # auth, upload, validation, rate limiting, errors
│   ├── utils/                    # JWT helpers, logger
│   ├── uploads/                  # Uploaded profile pictures (served at /uploads)
│   ├── app.js / server.js
│   └── .env.example
└── frontend/
    ├── index.html                # Landing page
    ├── login.html / register.html
    ├── dashboard.html / browse.html / bookings.html / profile.html / admin.html
    ├── css/style.css
    └── js/ (api.js, nav.js)
```

---

## 3. Database schema (DDL)

The full DDL lives at [`backend/database/schema.sql`](backend/database/schema.sql).

### Entity–Relationship overview

```mermaid
erDiagram
    USERS ||--o{ USER_SKILLS : "offers/wants"
    SKILLS ||--o{ USER_SKILLS : "is taught/learned as"
    USERS ||--o{ BOOKINGS : "teaches (teacher_id)"
    USERS ||--o{ BOOKINGS : "learns (student_id)"
    SKILLS ||--o{ BOOKINGS : "booked for"
    BOOKINGS ||--o| REVIEWS : "generates"
    USERS ||--o{ REVIEWS : "writes/receives"
    USERS ||--o{ CREDIT_TRANSACTIONS : "owns"
    BOOKINGS ||--o{ CREDIT_TRANSACTIONS : "settles"
    USERS ||--o{ REFRESH_TOKENS : "holds"

    USERS {
        int id PK
        varchar name
        varchar email UK
        varchar password_hash
        enum role
        text bio
        varchar profile_picture
        int credits
        boolean is_active
    }
    SKILLS {
        int id PK
        varchar name UK
        varchar category
    }
    USER_SKILLS {
        int id PK
        int user_id FK
        int skill_id FK
        enum type "offered | wanted"
        varchar proficiency_level
    }
    BOOKINGS {
        int id PK
        int teacher_id FK
        int student_id FK
        int skill_id FK
        timestamp scheduled_at
        int credits_amount
        enum status
    }
    CREDIT_TRANSACTIONS {
        int id PK
        int user_id FK
        int amount
        enum type
        int related_booking_id FK
        int balance_after
    }
    REVIEWS {
        int id PK
        int booking_id FK, UK
        int reviewer_id FK
        int reviewee_id FK
        smallint rating
        varchar comment
    }
    REFRESH_TOKENS {
        int id PK
        int user_id FK
        varchar token UK
        timestamp expires_at
    }
```

Credits move on an **escrow model**: booking a session immediately holds the credits
from the student's balance (`booking_hold`); confirming and completing the session pays
them out to the teacher (`booking_payout`); declining or cancelling refunds the student
(`booking_refund`). Every movement is written to `credit_transactions`, so a user's
balance can always be reconstructed and audited from the ledger.

---

## 4. Setup & run instructions

### Prerequisites
- Node.js 18+
- PostgreSQL 14+ running locally (or a connection string to a hosted instance)

### 4.1 Clone and install
```bash
git clone <your-repo-url>
cd skill-exchange-platform/backend
npm install
```

### 4.2 Configure environment variables
```bash
cp .env.example .env
# then edit .env with your PostgreSQL credentials and JWT secrets
```

Create the database first:
```bash
createdb skillswap
```

### 4.3 Initialize the database
This applies `schema.sql` (DDL) and `seed.sql` (starter skills catalog):
```bash
npm run db:init
```

### 4.4 Start the API
```bash
npm run dev      # with nodemon, auto-restarts on changes
# or
npm start
```
The API runs on `http://localhost:5000` by default. Check `GET /api/health`.

### 4.5 Run the frontend
The frontend is plain static HTML/CSS/JS — no build step required. From the
`frontend/` folder, serve it with any static server, for example:
```bash
cd ../frontend
npx serve .
# or simply open index.html directly in the browser
```
Make sure `CLIENT_URL` in `backend/.env` matches wherever the frontend is served from
(CORS is configured against it).

### 4.6 Promote a user to admin (optional)
Register normally through the UI, then run:
```bash
psql -U <db_user> -d skillswap -v email="'you@university.edu'" -f backend/database/promote_admin.sql
```
An **Admin** link then appears in the navbar for that account, unlocking `/admin.html`
(list users, activate/deactivate accounts) — this is the role-based authorization layer
in action: `student` vs `admin`.

---

## 5. Core features (per project requirements)

- **Authentication** — register/login with hashed passwords (bcrypt) and JWT sessions.
- **Authorization** — route-level role checks (`student` / `admin`) and ownership checks
  (e.g. you can only edit your own profile or respond to bookings you're part of).
- **JWT** — short-lived access tokens + long-lived refresh tokens stored server-side so
  they can be revoked on logout.
- **Hashing** — no plain-text passwords anywhere; bcrypt with salt rounds.
- **Logging** — Winston writes structured logs to `backend/logs/`, Morgan logs every
  HTTP request through the same pipeline.
- **MVC architecture** — clear `models/` / `controllers/` / `routes/` separation.
- **Relational database** — PostgreSQL with full DDL, foreign keys, enums, checks,
  indexes and triggers (see `schema.sql`).

### Beyond the course material
- Refresh-token rotation for session management.
- Role-based access control (student/admin) with a dedicated admin console.
- Input validation on every mutating endpoint (express-validator).
- Rate limiting (global + stricter on auth endpoints) against brute-force/abuse.
- File uploads (optional profile picture) with type/size validation.
- An atomic, transactional credit-escrow ledger (`BEGIN`/`COMMIT`/`ROLLBACK`) so a
  booking, its credit hold, and its payout can never be left half-applied.
- Security headers via Helmet.

---

## 6. API overview

| Method | Endpoint                          | Description                                |
|--------|------------------------------------|---------------------------------------------|
| POST   | `/api/auth/register`              | Create an account                           |
| POST   | `/api/auth/login`                 | Log in, receive access + refresh tokens     |
| POST   | `/api/auth/refresh`               | Exchange a refresh token for a new access token |
| GET    | `/api/auth/me`                    | Current user                                |
| GET    | `/api/users/me/profile`           | Your profile + skills                       |
| PUT    | `/api/users/me/profile`           | Update name/bio/picture                     |
| POST   | `/api/users/me/skills`            | Add a skill (offered/wanted)                |
| DELETE | `/api/users/me/skills/:id`        | Remove a skill                              |
| GET    | `/api/skills`                     | List skill catalog                          |
| GET    | `/api/skills/search?q=`           | Search teachers/skills                      |
| GET    | `/api/skills/:id/teachers`        | Teachers offering a given skill             |
| POST   | `/api/bookings`                   | Book a session (holds credits)              |
| GET    | `/api/bookings`                   | List your bookings                          |
| PATCH  | `/api/bookings/:id/respond`       | Teacher confirms/declines                   |
| PATCH  | `/api/bookings/:id/complete`      | Mark complete (pays out credits)            |
| PATCH  | `/api/bookings/:id/cancel`        | Cancel (refunds credits)                    |
| GET    | `/api/credits/history`            | Your credit ledger                          |
| POST   | `/api/reviews`                    | Review a completed session                  |
| GET    | `/api/reviews/user/:userId`       | Reviews received by a user                  |
| GET    | `/api/users`                      | (admin) list all users                      |
| PATCH  | `/api/users/:id/status`           | (admin) activate/deactivate a user          |

---

REDACTED

- Credit math and status transitions live entirely in `controllers/bookingController.js`
  and `models/creditModel.js`, wrapped in real PostgreSQL transactions.
- Authorization is layered: `authenticate` (valid JWT) → `authorize('admin')` or
  ownership checks inline in controllers (e.g. only the assigned teacher can confirm a
  booking).
- The DDL uses Postgres `ENUM` types and `CHECK` constraints (e.g. a booking's teacher
  and student can never be the same person) to enforce integrity at the database level,
  not just in application code.
