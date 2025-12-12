export const CONSTANTS = {
  // Game
  EXTRA_TIME_SECONDS: 3,
  GRACE_PERIOD_MS: 500,

  // Orchestrator
  GAME_CHECK_INTERVAL_MS: 10_000,

  // Pagination
  DEFAULT_PAGE_SIZE: 20,
  MAX_PAGE_SIZE: 100,

  // Cache TTL (seconds)
  CACHE_TTL: {
    USER_SESSION: 86400, // 24 hours
    GAME_STATE: 60, // 1 minute
    QUESTION_WINDOW: 60, // 1 minute
  },
} as const;
