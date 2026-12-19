export type TabId = "overview" | "market" | "bakery" | "social" | "analytics";
export type ChartMetric = "cps" | "cookies" | "votes" | "bonus_cost";
export type ChartScale = "log" | "lin";
export type ThemeMode = "light" | "dark";
export type BuyAmount = 1 | 10 | 100 | 0;

export interface ControlState {
  buy?: boolean;
  turbo?: boolean;
  rebirth?: boolean;
  auto_rebirth?: boolean;
  equalize_top5?: boolean;
}

export interface EventEffect {
  type: string;
  target?: string | null;
  mult: number;
  label?: string;
}

export interface GameEvent {
  active?: boolean;
  title?: string;
  name?: string;
  ends_in?: number | null;
  next_in?: number | null;
  effects?: EventEffect[];
}

export interface EventHistoryEntry {
  ts: number;
  title: string;
  ends_in: number;
  effects: EventEffect[];
  unknown_types?: string[];
}

export interface ShopItem {
  owned?: number;
  cost?: number;
  costs?: Record<string, number>;
  max?: { count?: number; cost?: number };
  name?: string;
  icon?: string;
  description?: string;
  cps?: number;
  click_bonus?: number;
  market_mult?: number;
  event_price_mult?: number;
  event_cps_mult?: number;
  affordable?: boolean;
}

export interface TechItem {
  key: string;
  name: string;
  icon?: string;
  description?: string;
  cost?: number;
  tier?: number;
}

export interface TreeNode {
  key: string;
  name: string;
  icon?: string;
  description?: string;
  branch?: string;
  parent?: string | null;
  parent_name?: string | null;
  level: number;
  max: number;
  cost?: number;
  locked?: boolean;
}

export interface FraudFlagDetail {
  key: string;
  label?: string;
  count: number;
  points: number;
}

export interface PlanTarget {
  kind: string;
  key: string;
  name: string;
  icon?: string;
  owned?: number;
  first_time?: boolean;
  cost: number;
  cookies_needed: number;
  progress_pct: number;
  eta_sec: number;
  payback_sec: number;
  roi_per_hour: number;
  delta_eff_cps: number;
  delta_cps: number;
  above_reserve?: boolean;
  saving?: boolean;
  reason?: string;
}

export interface PlanCandidate {
  kind: string;
  key: string;
  name: string;
  owned: number;
  cost: number;
  delta_eff_cps: number;
  delta_cps: number;
  payback_sec: number;
  roi_per_hour: number;
  eta_sec: number;
  affordable?: boolean;
  above_reserve?: boolean;
  is_target?: boolean;
  market_mult?: number;
  event_price_mult?: number;
  event_cps_mult?: number;
}

export interface PlanCalc {
  base_cps: number;
  click_rate: number;
  click_cps: number;
  milk_ev_cps: number;
  milk_cycle_sec: number;
  milk_uptime_pct: number;
  golden_ev_cps: number;
  golden_max_ev_cps: number;
  golden_interval: number;
  golden_rmult: number;
  golden_combo_mult?: number;
  golden_freq_mult?: number;
  event_active?: boolean;
  event_ends_in?: number;
  glob_mult: number;
  mouse_pct: number;
  tf_mult: number;
  reserve_mult: number;
  lookahead_verdict: string;
  best_aff?: { name: string; payback_sec: number; roi_per_hour: number } | null;
  best_tgt?: { name: string; eta_sec: number; payback_sec: number; roi_per_hour: number } | null;
}

export interface PlanData {
  action?: string;
  target?: PlanTarget | null;
  eff_income_sec?: number;
  base_cps?: number;
  golden_reserve_base?: number;
  golden_spendable_base?: number;
  max_payback_sec?: number | null;
  calc?: PlanCalc | null;
  candidates?: PlanCandidate[];
  remaining_sec?: number;
  endgame_mode?: boolean;
}

export interface RebirthStatus {
  state?: string;
  can_rebirth_now?: boolean;
  will_rebirth_now?: boolean;
  manual_requested?: boolean;
  auto_enabled?: boolean;
  auto_ok?: boolean;
  reason?: string;
  blocking_reasons?: string[];
  cost?: number;
  bank?: number;
  progress_pct?: number;
  eta_sec?: number | null;
  eta_at_ts?: number | null;
  est_total_run_sec?: number | null;
  eta_source?: string;
  history_count?: number;
  eta_sim_sec?: number | null;
  eta_linear_sec?: number | null;
  sim_buys?: number;
  expected_gain?: number;
  next_multiplier?: number | null;
  run_age_sec?: number;
  max_auto_run_sec?: number;
  run_age_ok?: boolean;
  remain_ok?: boolean;
}

export interface DecisionEntry {
  ts: number;
  type: string;
  key: string;
  summary: string;
}

export interface VoteStatus {
  can_vote?: boolean;
  reason?: string;
  vote_balance?: number;
  max_votes?: number;
  bonus_balance?: number;
  next_vote_at?: string | null;
  seconds_until_next?: number;
}

export interface VoteRaceInfo {
  enabled: boolean;
  n: number;
  equalize_top_n: number;
  equalize_enabled: boolean;
}

export interface BotStatus {
  ts?: number;
  state_ts?: number;
  cookies?: number;
  cps?: number;
  base_cps?: number;
  eff_income_sec?: number;
  click_power?: number;
  clicks_left_this_hour?: number;
  clicks_left_this_minute?: number;
  max_clicks_per_minute?: number;
  max_clicks_per_hour?: number;
  click_minute_reset_in?: number | null;
  click_hour_reset_in?: number | null;
  click_count?: number;
  baked_run?: number;
  golden_in?: number | null;
  golden_claimed?: number;
  golden_visible?: number;
  bonus_balance?: number;
  bonus_vote_cost?: number;
  bonus_bought_total?: number;
  vote_balance?: number;
  max_votes?: number;
  votes_cast?: number;
  votes_total?: number | null;
  user_name?: string;
  user_id?: string;
  vote_target?: number;
  disqualified?: boolean;
  stealth?: boolean;
  mode?: string;
  golden_reserve?: number;
  golden_spendable?: number;
  buy_enabled?: boolean;
  turbo_enabled?: boolean;
  fraud_safe_mode?: boolean;
  click_rate_throttled?: boolean;
  rolling_min?: number;
  rolling_hour?: number;
  rolling_caps?: { min: number; hour: number; instant_rate: number; batch_max: number };
  click_rate_eff?: number;
  upgrade_discount?: number;
  vote_discount?: number;
  upgrades?: Record<string, number>;
  tech_owned?: string[];
  tech_owned_details?: TechItem[];
  tech_shop?: TechItem[];
  tree?: TreeNode[];
  milk?: number;
  milk_capacity?: number;
  milk_per_click?: number;
  boost_left?: number;
  boost_mult?: number;
  boost_seconds?: number;
  rebirths?: number;
  rebirth_points?: number;
  rebirth_cost?: number;
  rebirth_normal_cost?: number;
  rebirth_points_mult?: number;
  rebirth_market_mult?: number;
  rebirth_market_free?: number;
  rebirth_points_base?: number;
  rebirth_gain?: number;
  rebirth_multiplier?: number;
  rebirth_next_multiplier?: number;
  rebirth_requested?: boolean;
  auto_rebirth?: boolean;
  event?: GameEvent | null;
  events_history?: EventHistoryEntry[];
  run_started?: number | null;
  finale_active?: boolean;
  finale_in?: number | null;
  finale_mult?: number;
  fraud_score?: number;
  fraud_limit?: number;
  fraud_wipes?: number;
  fraud_wiped_at?: string | null;
  fraud_flags?: Record<string, number>;
  fraud_flags_detail?: FraudFlagDetail[];
  vote_status?: VoteStatus | null;
  vote_race?: VoteRaceInfo | null;
  golden_rewards?: Array<number | [number, number]>;
  plan?: PlanData;
  rebirth_status?: RebirthStatus;
  recent_decisions?: DecisionEntry[];
  shop?: Record<string, ShopItem>;
}

export interface LeaderboardEntry {
  rank: number;
  url: string;
  id: string;
  name: string;
  votes: number;
  thumb?: string | null;
  avatar?: string | null;
}

export interface MarketItem {
  key: string;
  name: string;
  icon: string;
  mult: number;
  change_1h: number;
  min: number;
  max: number;
  bought_1h: number;
  points: number[];
}

export interface MarketData {
  minutes: number;
  half_life_minutes: number;
  rebirth_free: number;
  items: MarketItem[];
}

export interface ChatMessage {
  id: number;
  user_id: number;
  name: string;
  body: string;
  at: string;
}

export interface ProjectCatalogEntry {
  id: number;
  title: string;
  author: string;
  url: string;
  vote_url?: string;
  thumb?: string | null;
}

export interface HistoryPoint {
  ts: number;
  user?: number | null;
  rival?: number | null;
  matyas?: number | null;
  vojtix?: number | null;
  adam?: number | null;
  votes_total?: number | null;
  cookies?: number;
  cps?: number;
  factory?: number;
  bonus_cost?: number;
  bonus_bought?: number;
  projects?: Record<string, number>;
}

export interface RebirthHistoryItem {
  rebirth: number;
  duration_sec: number;
  cost: number;
  mult: number;
  ts: number;
}

export interface DashboardPayload {
  updated_at?: number;
  updated_str?: string;
  deadline_ts?: number;
  status: BotStatus;
  control?: ControlState;
  leaderboards?: {
    projects?: LeaderboardEntry[];
    players?: LeaderboardEntry[];
    ts?: number | null;
  };
  market?: MarketData | null;
  chat_messages?: ChatMessage[];
  all_projects?: ProjectCatalogEntry[];
  vote_status?: VoteStatus | null;
  history?: HistoryPoint[];
  rebirth_history?: RebirthHistoryItem[];
  vojta_gh?: { sha?: string | null };
}

export interface VojtaCommitInfo {
  sha: string;
  shortSha: string;
  message: string;
  dateStr: string;
  url: string;
}

export interface ToastItem {
  id: string;
  title: string;
  message: string;
  kind: "ok" | "warn" | "info";
}
