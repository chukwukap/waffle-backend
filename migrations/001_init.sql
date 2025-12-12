-- Waffles Backend Database Schema
-- PostgreSQL 14+

-- Drop existing tables (for clean migration)
DROP TABLE IF EXISTS merkle_proofs CASCADE;
DROP TABLE IF EXISTS audit_logs CASCADE;
DROP TABLE IF EXISTS notification_tokens CASCADE;  
DROP TABLE IF EXISTS chat CASCADE;
DROP TABLE IF EXISTS answers CASCADE;
DROP TABLE IF EXISTS game_players CASCADE;
DROP TABLE IF EXISTS tickets CASCADE;
DROP TABLE IF EXISTS questions CASCADE;
DROP TABLE IF EXISTS games CASCADE;
DROP TABLE IF EXISTS referral_rewards CASCADE;
DROP TABLE IF EXISTS users CASCADE;

-- Drop existing types
DROP TYPE IF EXISTS user_role CASCADE;
DROP TYPE IF EXISTS user_status CASCADE;
DROP TYPE IF EXISTS game_status CASCADE;
DROP TYPE IF EXISTS difficulty CASCADE;
DROP TYPE IF EXISTS ticket_status CASCADE;

-- ==========================================
-- ENUMS
-- ==========================================

CREATE TYPE user_role AS ENUM ('USER', 'ADMIN');
CREATE TYPE user_status AS ENUM ('NONE', 'WAITLIST', 'APPROVED', 'BANNED');
CREATE TYPE game_status AS ENUM ('SCHEDULED', 'LIVE', 'ENDED', 'SETTLED', 'CANCELLED');
CREATE TYPE difficulty AS ENUM ('EASY', 'MEDIUM', 'HARD');
CREATE TYPE ticket_status AS ENUM ('PENDING', 'PAID', 'FAILED', 'REFUNDED', 'REDEEMED');

-- ==========================================
-- TABLES
-- ==========================================

-- Users Table
CREATE TABLE users (
  id SERIAL PRIMARY KEY,
  fid INTEGER UNIQUE NOT NULL,
  username TEXT,
  pfp_url TEXT,
  wallet TEXT UNIQUE,
  
  -- Admin
  role user_role DEFAULT 'USER' NOT NULL,
  password TEXT,
  
  -- Viral Loop
  invite_code TEXT UNIQUE NOT NULL,
  invite_quota INTEGER DEFAULT 3 NOT NULL,
  status user_status DEFAULT 'NONE' NOT NULL,
  completed_tasks TEXT[] DEFAULT '{}' NOT NULL,
  waitlist_points INTEGER DEFAULT 0 NOT NULL,
  
  -- Referral Tree
  invited_by_id INTEGER REFERENCES users(id),
  
  -- Timestamps
  created_at TIMESTAMPTZ DEFAULT NOW() NOT NULL,
  updated_at TIMESTAMPTZ DEFAULT NOW() NOT NULL
);

CREATE INDEX idx_users_fid ON users(fid);
CREATE INDEX idx_users_wallet ON users(wallet);
CREATE INDEX idx_users_invite_code ON users(invite_code);
CREATE INDEX idx_users_invited_by ON users(invited_by_id);

-- Games Table
CREATE TABLE games (
  id SERIAL PRIMARY KEY,
  title TEXT NOT NULL,
  description TEXT,
  cover_url TEXT NOT NULL,
  starts_at TIMESTAMPTZ NOT NULL,
  ends_at TIMESTAMPTZ,
  status game_status DEFAULT 'SCHEDULED' NOT NULL,
  
  -- Configuration
  entry_fee NUMERIC(10,2) DEFAULT 50 NOT NULL,
  prize_pool INTEGER DEFAULT 0 NOT NULL,
  round_duration_sec INTEGER DEFAULT 15 NOT NULL,
  max_players INTEGER DEFAULT 200 NOT NULL,
  
  -- Settlement (Merkle Tree)
  merkle_root TEXT,
  merkle_tree JSONB,
  
  -- Timestamps
  created_at TIMESTAMPTZ DEFAULT NOW() NOT NULL,
  updated_at TIMESTAMPTZ DEFAULT NOW() NOT NULL
);

CREATE INDEX idx_games_status_starts ON games(status, starts_at);

-- Questions Table
CREATE TABLE questions (
  id SERIAL PRIMARY KEY,
  game_id INTEGER REFERENCES games(id) ON DELETE CASCADE NOT NULL,
  text TEXT NOT NULL,
  options JSONB NOT NULL,
  correct_answer INTEGER NOT NULL,
  difficulty difficulty DEFAULT 'MEDIUM' NOT NULL,
  points INTEGER DEFAULT 100 NOT NULL,
  sequence_order INTEGER NOT NULL,
  
  created_at TIMESTAMPTZ DEFAULT NOW() NOT NULL
);

CREATE INDEX idx_questions_game ON questions(game_id);

-- Tickets Table
CREATE TABLE tickets (
  id SERIAL PRIMARY KEY,
  code TEXT UNIQUE NOT NULL,
  game_id INTEGER REFERENCES games(id) ON DELETE CASCADE NOT NULL,
  user_id INTEGER REFERENCES users(id) NOT NULL,
  
  -- Payment tracking
  tier INTEGER DEFAULT 1 NOT NULL,
  paid_amount NUMERIC(10,2) NOT NULL,
  amount_usdc NUMERIC(10,2) NOT NULL,
  tx_hash TEXT UNIQUE,
  status ticket_status DEFAULT 'PENDING' NOT NULL,
  
  -- Timestamps
  purchased_at TIMESTAMPTZ DEFAULT NOW() NOT NULL,
  redeemed_at TIMESTAMPTZ,
  updated_at TIMESTAMPTZ DEFAULT NOW() NOT NULL,
  
  UNIQUE(game_id, user_id)
);

CREATE INDEX idx_tickets_game ON tickets(game_id);
CREATE INDEX idx_tickets_user ON tickets(user_id);
CREATE INDEX idx_tickets_tx_hash ON tickets(tx_hash);

-- GamePlayers Table
CREATE TABLE game_players (
  id SERIAL PRIMARY KEY,
  game_id INTEGER REFERENCES games(id) ON DELETE CASCADE NOT NULL,
  user_id INTEGER REFERENCES users(id) NOT NULL,
  
  claimed_at TIMESTAMPTZ,
  winnings NUMERIC(10,2),
  
  -- Leaderboard
  score INTEGER DEFAULT 0 NOT NULL,
  rank INTEGER,
  joined_at TIMESTAMPTZ DEFAULT NOW() NOT NULL,
  
  UNIQUE(game_id, user_id)
);

CREATE INDEX idx_game_players_game_score ON game_players(game_id, score DESC);
CREATE INDEX idx_game_players_user_game ON game_players(user_id, game_id);

-- Answers Table
CREATE TABLE answers (
  id SERIAL PRIMARY KEY,
  user_id INTEGER REFERENCES users(id) NOT NULL,
  question_id INTEGER REFERENCES questions(id) ON DELETE CASCADE NOT NULL,
  game_id INTEGER REFERENCES games(id) ON DELETE CASCADE NOT NULL,
  
  selected_option INTEGER NOT NULL,
  is_correct BOOLEAN NOT NULL,
  time_taken INTEGER NOT NULL,
  points_earned INTEGER DEFAULT 0 NOT NULL,
  
  created_at TIMESTAMPTZ DEFAULT NOW() NOT NULL,
  
  UNIQUE(user_id, question_id)
);

CREATE INDEX idx_answers_user ON answers(user_id);
CREATE INDEX idx_answers_game ON answers(game_id);

-- Chat Table
CREATE TABLE chat (
  id SERIAL PRIMARY KEY,
  game_id INTEGER REFERENCES games(id) ON DELETE CASCADE NOT NULL,
  user_id INTEGER REFERENCES users(id) NOT NULL,
  message TEXT NOT NULL,
  
  created_at TIMESTAMPTZ DEFAULT NOW() NOT NULL
);

CREATE INDEX idx_chat_game_created ON chat(game_id, created_at);

-- Notification Tokens Table
CREATE TABLE notification_tokens (
  id SERIAL PRIMARY KEY,
  user_id INTEGER REFERENCES users(id) NOT NULL,
  token TEXT UNIQUE NOT NULL,
  device_type TEXT,
  
  created_at TIMESTAMPTZ DEFAULT NOW() NOT NULL
);

CREATE INDEX idx_notification_tokens_user ON notification_tokens(user_id);

-- Audit Logs Table
CREATE TABLE audit_logs (
  id SERIAL PRIMARY KEY,
  admin_id INTEGER REFERENCES users(id) NOT NULL,
  action TEXT NOT NULL,
  entity_type TEXT NOT NULL,
  entity_id INTEGER,
  details JSONB,
  
  created_at TIMESTAMPTZ DEFAULT NOW() NOT NULL
);

CREATE INDEX idx_audit_logs_admin_created ON audit_logs(admin_id, created_at);
CREATE INDEX idx_audit_logs_entity ON audit_logs(entity_type, entity_id);

-- Referral Rewards Table
CREATE TABLE referral_rewards (
  id SERIAL PRIMARY KEY,
  inviter_id INTEGER REFERENCES users(id) NOT NULL,
  invitee_id INTEGER REFERENCES users(id) NOT NULL,
  points_earned INTEGER NOT NULL,
  reason TEXT,
  
  created_at TIMESTAMPTZ DEFAULT NOW() NOT NULL
);

CREATE INDEX idx_referral_rewards_inviter ON referral_rewards(inviter_id);

-- Merkle Proofs Table
CREATE TABLE merkle_proofs (
  id SERIAL PRIMARY KEY,
  game_id INTEGER REFERENCES games(id) ON DELETE CASCADE NOT NULL,
  user_id INTEGER REFERENCES users(id) NOT NULL,
  
  -- Merkle proof data
  proof JSONB NOT NULL,
  leaf_index INTEGER NOT NULL,
  amount TEXT NOT NULL,
  
  created_at TIMESTAMPTZ DEFAULT NOW() NOT NULL,
  
  UNIQUE(game_id, user_id)
);

CREATE INDEX idx_merkle_proofs_game ON merkle_proofs(game_id);

-- ==========================================
-- FUNCTIONS & TRIGGERS
-- ==========================================

-- Auto-update updated_at timestamp
CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER update_users_updated_at BEFORE UPDATE ON users
  FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_games_updated_at BEFORE UPDATE ON games
  FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_tickets_updated_at BEFORE UPDATE ON tickets
  FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
