-- =========================================================
-- SkillSwap — PostgreSQL Data Definition Language (DDL)
-- =========================================================
-- Run with: psql -U <user> -d skillswap -f database/schema.sql

-- ---------- Extensions ----------
CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- ---------- Enumerated Types ----------
DO $$ BEGIN
  CREATE TYPE user_role AS ENUM ('student', 'admin');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TYPE skill_type AS ENUM ('offered', 'wanted');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TYPE booking_status AS ENUM ('pending', 'confirmed', 'completed', 'cancelled', 'declined');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TYPE transaction_type AS ENUM ('signup_bonus', 'booking_hold', 'booking_payout', 'booking_refund', 'admin_adjustment');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

-- ---------- Users ----------
CREATE TABLE IF NOT EXISTS users (
  id                SERIAL PRIMARY KEY,
  name              VARCHAR(100) NOT NULL,
  email             VARCHAR(150) NOT NULL UNIQUE,
  password_hash     VARCHAR(255) NOT NULL,
  role              user_role NOT NULL DEFAULT 'student',
  bio               TEXT,
  profile_picture   VARCHAR(255),                 -- relative path or URL, optional
  credits           INTEGER NOT NULL DEFAULT 10 CHECK (credits >= 0),
  is_active         BOOLEAN NOT NULL DEFAULT TRUE,
  created_at        TIMESTAMP NOT NULL DEFAULT NOW(),
  updated_at        TIMESTAMP NOT NULL DEFAULT NOW()
);

-- ---------- Skills (master catalog) ----------
CREATE TABLE IF NOT EXISTS skills (
  id          SERIAL PRIMARY KEY,
  name        VARCHAR(100) NOT NULL UNIQUE,
  category    VARCHAR(80) NOT NULL DEFAULT 'General',
  created_at  TIMESTAMP NOT NULL DEFAULT NOW()
);

-- ---------- User <-> Skill (offered / wanted) ----------
CREATE TABLE IF NOT EXISTS user_skills (
  id                 SERIAL PRIMARY KEY,
  user_id            INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  skill_id           INTEGER NOT NULL REFERENCES skills(id) ON DELETE CASCADE,
  type               skill_type NOT NULL,          -- 'offered' = can teach, 'wanted' = wants to learn
  proficiency_level  VARCHAR(30) DEFAULT 'Intermediate',
  description        VARCHAR(255),
  created_at         TIMESTAMP NOT NULL DEFAULT NOW(),
  UNIQUE (user_id, skill_id, type)
);

-- ---------- Refresh Tokens (beyond-scope: token-based sessions) ----------
CREATE TABLE IF NOT EXISTS refresh_tokens (
  id          SERIAL PRIMARY KEY,
  user_id     INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  token       VARCHAR(500) NOT NULL UNIQUE,
  expires_at  TIMESTAMP NOT NULL,
  created_at  TIMESTAMP NOT NULL DEFAULT NOW()
);

-- ---------- Bookings (learning sessions) ----------
CREATE TABLE IF NOT EXISTS bookings (
  id                SERIAL PRIMARY KEY,
  teacher_id        INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  student_id        INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  skill_id          INTEGER NOT NULL REFERENCES skills(id) ON DELETE RESTRICT,
  scheduled_at      TIMESTAMP NOT NULL,
  duration_minutes  INTEGER NOT NULL DEFAULT 60 CHECK (duration_minutes > 0),
  credits_amount    INTEGER NOT NULL DEFAULT 1 CHECK (credits_amount > 0),
  status            booking_status NOT NULL DEFAULT 'pending',
  notes             VARCHAR(500),
  created_at        TIMESTAMP NOT NULL DEFAULT NOW(),
  updated_at        TIMESTAMP NOT NULL DEFAULT NOW(),
  CHECK (teacher_id <> student_id)
);

-- ---------- Credit Transactions (ledger) ----------
CREATE TABLE IF NOT EXISTS credit_transactions (
  id                  SERIAL PRIMARY KEY,
  user_id             INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  amount              INTEGER NOT NULL,             -- positive = credit in, negative = credit out
  type                transaction_type NOT NULL,
  related_booking_id  INTEGER REFERENCES bookings(id) ON DELETE SET NULL,
  balance_after       INTEGER NOT NULL,
  created_at          TIMESTAMP NOT NULL DEFAULT NOW()
);

-- ---------- Reviews & Ratings ----------
CREATE TABLE IF NOT EXISTS reviews (
  id           SERIAL PRIMARY KEY,
  booking_id   INTEGER NOT NULL UNIQUE REFERENCES bookings(id) ON DELETE CASCADE,
  reviewer_id  INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  reviewee_id  INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  rating       SMALLINT NOT NULL CHECK (rating BETWEEN 1 AND 5),
  comment      VARCHAR(500),
  created_at   TIMESTAMP NOT NULL DEFAULT NOW()
);

-- ---------- Indexes ----------
CREATE INDEX IF NOT EXISTS idx_user_skills_user_id   ON user_skills(user_id);
CREATE INDEX IF NOT EXISTS idx_user_skills_skill_id  ON user_skills(skill_id);
CREATE INDEX IF NOT EXISTS idx_user_skills_type      ON user_skills(type);
CREATE INDEX IF NOT EXISTS idx_bookings_teacher      ON bookings(teacher_id);
CREATE INDEX IF NOT EXISTS idx_bookings_student      ON bookings(student_id);
CREATE INDEX IF NOT EXISTS idx_bookings_status       ON bookings(status);
CREATE INDEX IF NOT EXISTS idx_reviews_reviewee      ON reviews(reviewee_id);
CREATE INDEX IF NOT EXISTS idx_credit_tx_user        ON credit_transactions(user_id);

-- ---------- updated_at auto-touch trigger ----------
CREATE OR REPLACE FUNCTION touch_updated_at() RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trg_users_updated_at ON users;
CREATE TRIGGER trg_users_updated_at BEFORE UPDATE ON users
  FOR EACH ROW EXECUTE FUNCTION touch_updated_at();

DROP TRIGGER IF EXISTS trg_bookings_updated_at ON bookings;
CREATE TRIGGER trg_bookings_updated_at BEFORE UPDATE ON bookings
  FOR EACH ROW EXECUTE FUNCTION touch_updated_at();
