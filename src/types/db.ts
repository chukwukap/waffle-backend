// Database Types - matching PostgreSQL schema

export type UserRole = "USER" | "ADMIN";
export type UserStatus = "NONE" | "WAITLIST" | "APPROVED" | "BANNED";
export type GameStatus =
  | "SCHEDULED"
  | "LIVE"
  | "ENDED"
  | "SETTLED"
  | "CANCELLED";
export type Difficulty = "EASY" | "MEDIUM" | "HARD";
export type TicketStatus =
  | "PENDING"
  | "PAID"
  | "FAILED"
  | "REFUNDED"
  | "REDEEMED";

export interface User {
  id: number;
  fid: number;
  username: string | null;
  pfp_url: string | null;
  wallet: string | null;
  role: UserRole;
  password: string | null;
  invite_code: string;
  invite_quota: number;
  status: UserStatus;
  completed_tasks: string[];
  waitlist_points: number;
  invited_by_id: number | null;
  created_at: Date;
  updated_at: Date;
}

export interface Game {
  id: number;
  title: string;
  description: string | null;
  cover_url: string;
  starts_at: Date;
  ends_at: Date | null;
  status: GameStatus;
  entry_fee: number;
  prize_pool: number;
  round_duration_sec: number;
  max_players: number;
  merkle_root: string | null;
  merkle_tree: any | null;
  created_at: Date;
  updated_at: Date;
}

export interface Question {
  id: number;
  game_id: number;
  text: string;
  options: any; // JSON
  correct_answer: number;
  difficulty: Difficulty;
  points: number;
  sequence_order: number;
  created_at: Date;
}

export interface Ticket {
  id: number;
  code: string;
  game_id: number;
  user_id: number;
  tier: number;
  paid_amount: number;
  amount_usdc: number;
  tx_hash: string | null;
  status: TicketStatus;
  purchased_at: Date;
  redeemed_at: Date | null;
  updated_at: Date;
}

export interface GamePlayer {
  id: number;
  game_id: number;
  user_id: number;
  claimed_at: Date | null;
  winnings: number | null;
  score: number;
  rank: number | null;
  joined_at: Date;
}

export interface Answer {
  id: number;
  user_id: number;
  question_id: number;
  game_id: number;
  selected_option: number;
  is_correct: boolean;
  time_taken: number;
  points_earned: number;
  created_at: Date;
}

export interface ChatMessage {
  id: number;
  game_id: number;
  user_id: number;
  message: string;
  created_at: Date;
}

export interface MerkleProof {
  id: number;
  game_id: number;
  user_id: number;
  proof: any; // JSON array
  leaf_index: number;
  amount: string;
  created_at: Date;
}

export interface NotificationToken {
  id: number;
  user_id: number;
  token: string;
  device_type: string | null;
  created_at: Date;
}

export interface AuditLog {
  id: number;
  admin_id: number;
  action: string;
  entity_type: string;
  entity_id: number | null;
  details: any | null; // JSON
  created_at: Date;
}

export interface ReferralReward {
  id: number;
  inviter_id: number;
  invitee_id: number;
  points_earned: number;
  reason: string | null;
  created_at: Date;
}
