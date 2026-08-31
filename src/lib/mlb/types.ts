export type PropKind =
  | "f5_total"
  | "f5_team_runs"
  | "player_hits"
  | "f5_hrs"
  | "f5_team_hr"
  | "pitcher_ks"
  | "player_hr"
  | "fg_total";

export type PropPick = {
  id: string;
  gamePk: number;
  kind: PropKind;
  label: string;
  line: number;
  side: "over" | "under";
  probability: number;
  fairOdds: number;
  marketOdds: number;
  edge: number;
  reason: string;
  matchup: string;
  teamAbbr?: string;
};

export type MoneylinePick = {
  gamePk: number;
  team: string;
  opponent: string;
  isHome: boolean;
  probability: number;
  fairOdds: number;
  marketOdds: number;
  edge: number;
  spreadHint: string;
  reason: string;
};

export type PitcherSnapshot = {
  name: string;
  teamAbbr: string;
  hand: "L" | "R" | "S";
  era: number;
  recentEra: number;
  whip: number;
  kPerNine: number;
  hrPerNine: number;
  recentStarts: number;
};

export type LineupSnapshot = {
  ops: number;
  avg: number;
  l7Ops: number;
  vsSpOps: number;
  vsHand: "L" | "R" | "S";
  hrRate: number;
  hitsPerGame: number;
  hrPerGame: number;
  runsPerGame: number;
};

export type GameProjection = {
  gamePk: number;
  gameDate: string;
  status: string;
  venue: string;
  parkFactor: number;
  homeId: number;
  awayId: number;
  homeTeam: string;
  awayTeam: string;
  homeAbbr: string;
  awayAbbr: string;
  homeSp: string | null;
  awaySp: string | null;
  homePitcher: PitcherSnapshot | null;
  awayPitcher: PitcherSnapshot | null;
  homeLineup: LineupSnapshot;
  awayLineup: LineupSnapshot;
  homeWinProb: number;
  awayWinProb: number;
  f5HomeLeadProb: number;
  f5AwayLeadProb: number;
  f5TieProb: number;
  expectedF5Total: number;
  expectedF5HomeRuns: number;
  expectedF5AwayRuns: number;
  expectedF5Hits: number;
  expectedF5Hrs: number;
  f5TotalLine: number;
  fgHomeWinProb: number;
  fgAwayWinProb: number;
  expectedFgTotal: number;
  expectedFgHomeRuns: number;
  expectedFgAwayRuns: number;
  fgTotalLine: number;
  moneyline: MoneylinePick;
  fgMoneyline: MoneylinePick;
  props: PropPick[];
  factors: { label: string; value: string; lean: "home" | "away" | "neutral" }[];
};

export type TeamSummary = {
  id: number;
  name: string;
  abbr: string;
  wins: number;
  losses: number;
  avg: number;
  ops: number;
  slg: number;
  obp: number;
  era: number;
  whip: number;
  hrRate: number;
  hitsPerGame: number;
  hrPerGame: number;
  runsPerGame: number;
  kPerNine: number;
};

export type TrendStreak = {
  playerId: number;
  name: string;
  teamAbbr: string;
  teamId: number;
  kind: "player_hits" | "player_hr";
  label: string;
  line: number;
  side: "over";
  streak: number;
  lastFive: number[];
  gamePk: number;
  matchup: string;
  pickId: string;
  probability: number;
  fairOdds: number;
  marketOdds: number;
  edge: number;
  reason: string;
};

export type SlatePayload = {
  date: string;
  fetchedAt: string;
  games: GameProjection[];
  teams: TeamSummary[];
  trends: TrendStreak[];
  disclaimer: string;
};

export type HitterRow = {
  id: number;
  name: string;
  avg: number;
  ops: number;
  obp: number;
  slg: number;
  hits: number;
  homeRuns: number;
  pa: number;
  games: number;
  hrRate: number;
  hitsPerGame: number;
};

export type PitcherRow = {
  id: number;
  name: string;
  era: number;
  whip: number;
  kPerNine: number;
  hrPerNine: number;
  ip: number;
  wins: number;
  losses: number;
  gamesStarted: number;
};

export type TeamPayload = {
  team: TeamSummary;
  hitters: HitterRow[];
  pitchers: PitcherRow[];
};
