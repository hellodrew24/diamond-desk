import { decimalOdds, edgePct, marketDecimal } from "./odds";
import type {
  GameProjection,
  LineupSnapshot,
  PitcherSnapshot,
  PropPick,
} from "./types";

export type TeamSeason = {
  id: number;
  name: string;
  abbr: string;
  wins: number;
  losses: number;
  winPct: number;
  avg: number;
  ops: number;
  slg: number;
  obp: number;
  runsPerGame: number;
  era: number;
  whip: number;
  hrPerGame: number;
  hitsPerGame: number;
  hrRate: number;
  kPerNine: number;
  kRate: number;
  l7Ops: number;
  l7Rpg: number;
  l7Pa: number;
  vsLOps: number;
  vsROps: number;
  vsLPa: number;
  vsRPa: number;
};

export type PitcherSeason = {
  id: number;
  name: string;
  era: number;
  whip: number;
  kPerNine: number;
  hrPerNine: number;
  ip: number;
  wins: number;
  losses: number;
  hand: "L" | "R" | "S";
  recentEra: number;
  recentWhip: number;
  recentK9: number;
  recentIp: number;
  recentStarts: number;
};

export type HitterSeason = {
  id: number;
  teamId: number;
  name: string;
  avg: number;
  ops: number;
  hits: number;
  homeRuns: number;
  pa: number;
  games: number;
};

export type RawGame = {
  gamePk: number;
  gameDate: string;
  status: string;
  venue: string;
  homeId: number;
  awayId: number;
  homeName: string;
  awayName: string;
  homeAbbr: string;
  awayAbbr: string;
  homeSpId: number | null;
  awaySpId: number | null;
  homeSpName: string | null;
  awaySpName: string | null;
};

const PARK: Record<string, number> = {
  "Coors Field": 1.18,
  "Great American Ball Park": 1.1,
  "Yankee Stadium": 1.08,
  "Fenway Park": 1.07,
  "Angel Stadium": 0.97,
  "Sutter Health Park": 1.04,
  "Dodger Stadium": 0.98,
  "Oracle Park": 0.9,
  "T-Mobile Park": 0.92,
  "Petco Park": 0.93,
  "loanDepot park": 0.94,
  "Comerica Park": 0.95,
  "Citi Field": 0.97,
};

function parkFactor(venue: string): number {
  if (PARK[venue] != null) return PARK[venue];
  const key = Object.keys(PARK).find((k) => venue.includes(k));
  return key ? PARK[key] : 1;
}

const F5_IP = 5;
const BP_IP = 4;
const HOME_F5_RUNS = 0.08;
const HOME_FG_RUNS = 0.12;
const EXTRAS_HOME = 0.53;

function clamp(n: number, lo: number, hi: number) {
  return Math.min(hi, Math.max(lo, n));
}

function blend(obs: number, prior: number, n: number, n0: number) {
  if (!Number.isFinite(obs) || n <= 0) return prior;
  const w = n / (n + n0);
  return w * obs + (1 - w) * prior;
}

function leagueAvg(teams: TeamSeason[]) {
  if (!teams.length) {
    return { ops: 0.72, rpg: 4.4, era: 4.15, k9: 8.6, hr: 1.15, whip: 1.28, avg: 0.245 };
  }
  const n = teams.length;
  return {
    ops: teams.reduce((s, t) => s + t.ops, 0) / n,
    rpg: teams.reduce((s, t) => s + t.runsPerGame, 0) / n,
    era: teams.reduce((s, t) => s + t.era, 0) / n,
    k9: teams.reduce((s, t) => s + t.kPerNine, 0) / n,
    hr: teams.reduce((s, t) => s + t.hrPerGame, 0) / n,
    whip: teams.reduce((s, t) => s + t.whip, 0) / n,
    avg: teams.reduce((s, t) => s + t.avg, 0) / n,
  };
}

function poissonPmf(lambda: number, kMax = 16): number[] {
  const l = clamp(lambda, 0.05, 14);
  const p = new Array<number>(kMax + 1);
  p[0] = Math.exp(-l);
  for (let k = 1; k <= kMax; k++) p[k] = (p[k - 1] * l) / k;
  return p;
}

function poissonCdfOver(lambda: number, line: number) {
  const k = Math.floor(line);
  const pmf = poissonPmf(lambda, Math.max(18, k + 4));
  let p = 0;
  for (let i = 0; i <= k; i++) p += pmf[i] ?? 0;
  return clamp(1 - p, 0.08, 0.92);
}

function f5ScoreState(homeLam: number, awayLam: number) {
  const ph = poissonPmf(homeLam);
  const pa = poissonPmf(awayLam);
  let home = 0;
  let away = 0;
  let tie = 0;
  for (let i = 0; i < ph.length; i++) {
    for (let j = 0; j < pa.length; j++) {
      const p = ph[i] * pa[j];
      if (i > j) home += p;
      else if (i < j) away += p;
      else tie += p;
    }
  }
  const mass = home + away + tie || 1;
  return { home: home / mass, away: away / mass, tie: tie / mass };
}

function lineupOps(offense: TeamSeason, hand: PitcherSeason["hand"]) {
  const l7 = blend(offense.l7Ops || offense.ops, offense.ops, offense.l7Pa, 140);
  const rawVs = hand === "L" ? offense.vsLOps : hand === "R" ? offense.vsROps : offense.ops;
  const vsPa = hand === "L" ? offense.vsLPa : hand === "R" ? offense.vsRPa : 0;
  const vs = blend(rawVs || offense.ops, offense.ops, vsPa, 250);
  return {
    form: 0.4 * offense.ops + 0.35 * l7 + 0.25 * vs,
    l7,
    vs,
    vsHand: hand,
  };
}

function fallbackPitcher(team: TeamSeason, name: string | null): PitcherSeason {
  return {
    id: team.id,
    name: name ?? `${team.abbr} staff`,
    era: team.era,
    whip: team.whip,
    kPerNine: team.kPerNine,
    hrPerNine: team.hrPerGame,
    ip: 0,
    wins: 0,
    losses: 0,
    hand: "S",
    recentEra: team.era,
    recentWhip: team.whip,
    recentK9: team.kPerNine,
    recentIp: 0,
    recentStarts: 0,
  };
}

function snapshotPitcher(
  sp: PitcherSeason,
  named: boolean,
  teamAbbr: string,
): PitcherSnapshot | null {
  if (!named) return null;
  return {
    name: sp.name,
    teamAbbr,
    hand: sp.hand,
    era: sp.era,
    recentEra: sp.recentStarts > 0 ? sp.recentEra : sp.era,
    whip: sp.whip,
    kPerNine: sp.kPerNine,
    hrPerNine: sp.hrPerNine,
    recentStarts: sp.recentStarts,
  };
}

function snapshotLineup(offense: TeamSeason, hand: PitcherSeason["hand"]): LineupSnapshot {
  const ops = lineupOps(offense, hand);
  return {
    ops: offense.ops,
    avg: offense.avg,
    l7Ops: ops.l7,
    vsSpOps: ops.vs,
    vsHand: hand,
    hrRate: offense.hrRate,
    hitsPerGame: offense.hitsPerGame,
    hrPerGame: offense.hrPerGame,
    runsPerGame: offense.runsPerGame,
  };
}

function f5RunsAgainst(
  offense: TeamSeason,
  sp: PitcherSeason,
  park: number,
  avg: ReturnType<typeof leagueAvg>,
) {
  const era = blend(sp.recentEra, sp.era || avg.era, sp.recentIp, 24);
  const whip = blend(sp.recentWhip, sp.whip || avg.whip, sp.recentIp, 24);
  const form = lineupOps(offense, sp.hand).form;
  const ra9 = clamp(era, 1.6, 7.4) * 1.06;
  const base = (ra9 / 9) * F5_IP;
  const opsRel = clamp(form / avg.ops, 0.78, 1.28);
  const whipExp = clamp(1.12 + (era - 4.05) * 0.13, 0.9, 1.7);
  const whipRel = clamp(whip / whipExp, 0.84, 1.22);
  const l7Rpg = offense.l7Pa > 80 && offense.l7Rpg > 1 ? offense.l7Rpg : offense.runsPerGame;
  const formRpg = blend(l7Rpg, offense.runsPerGame, offense.l7Pa, 160);
  const rpgRel = clamp(formRpg / Math.max(avg.rpg, 3.6), 0.8, 1.25);
  return clamp(base * opsRel * park * (0.72 + 0.28 * whipRel) * (0.85 + 0.15 * rpgRel), 0.7, 4.6);
}

function bullpenRunsAgainst(
  offense: TeamSeason,
  defense: TeamSeason,
  park: number,
  avg: ReturnType<typeof leagueAvg>,
) {
  const era = clamp((defense.era || avg.era) * 1.05, 2.6, 6.4);
  const form = lineupOps(offense, "S").form;
  const base = (era / 9) * BP_IP;
  const opsRel = clamp(form / avg.ops, 0.78, 1.28);
  const l7Rpg = offense.l7Pa > 80 && offense.l7Rpg > 1 ? offense.l7Rpg : offense.runsPerGame;
  const formRpg = blend(l7Rpg, offense.runsPerGame, offense.l7Pa, 160);
  const rpgRel = clamp(formRpg / Math.max(avg.rpg, 3.6), 0.8, 1.25);
  return clamp(base * opsRel * park * (0.85 + 0.15 * rpgRel), 0.55, 4.4);
}

function f5HitsAgainst(
  offense: TeamSeason,
  sp: PitcherSeason,
  park: number,
  avg: ReturnType<typeof leagueAvg>,
) {
  const whip = blend(sp.recentWhip, sp.whip || avg.whip, sp.recentIp, 24);
  const avgRel = clamp((offense.avg || avg.avg) / Math.max(avg.avg, 0.22), 0.8, 1.28);
  return clamp(whip * F5_IP * 0.7 * avgRel * park, 2.4, 9);
}

function f5HrsAgainst(
  offense: TeamSeason,
  sp: PitcherSeason,
  park: number,
  avg: ReturnType<typeof leagueAvg>,
) {
  const hr9 = sp.hrPerNine || avg.hr;
  const fromSp = (hr9 / 9) * F5_IP;
  const fromBat = offense.hrPerGame * (F5_IP / 9);
  const rateRel = clamp((offense.hrRate || 0.032) / 0.032, 0.7, 1.55);
  return clamp((0.55 * fromSp + 0.45 * fromBat) * park * rateRel, 0.12, 2.2);
}

function snapHalfLine(expected: number, lo: number, hi: number) {
  const snapped = Math.round(expected * 2) / 2;
  const half = snapped % 1 === 0 ? snapped + (expected >= snapped ? 0.5 : -0.5) : snapped;
  return clamp(half, lo, hi);
}

function kLineFor(lambda: number) {
  if (lambda >= 6.4) return 6.5;
  if (lambda >= 5.2) return 5.5;
  return 4.5;
}

export function tagged(name: string, abbr: string) {
  return `${name} (${abbr})`;
}

/** P(at least one HR) over expected F5 plate appearances. */
export function playerHrProb(
  hr: number,
  pa: number,
  games: number,
  park: number,
  oppHr9: number,
) {
  const rate = blend(pa > 0 ? hr / pa : 0.032, 0.032, pa, 140);
  const paPerG = games > 0 ? pa / games : 3.9;
  const expPa = clamp(paPerG * (F5_IP / 9), 1.4, 2.8);
  const adj = rate * park * clamp(1 + (oppHr9 - 1.15) * 0.12, 0.75, 1.4);
  return clamp(1 - (1 - adj) ** expPa, 0.02, 0.48);
}

/** Expected F5 hits and a half-hit line from AVG, park, and opposing WHIP. */
export function playerHitProjection(
  avg: number,
  pa: number,
  games: number,
  park: number,
  oppWhip: number,
) {
  const paPerG = games > 0 ? pa / games : 3.9;
  const expPa = clamp(paPerG * (F5_IP / 9), 1.4, 2.8);
  const hitRate = blend(avg || 0.245, 0.245, pa, 80);
  const whipRel = clamp((oppWhip || 1.28) / 1.28, 0.84, 1.22);
  const lambda = clamp(expPa * hitRate * park * whipRel, 0.28, 2.2);
  const line = lambda >= 1.12 ? 1.5 : 0.5;
  const over = poissonCdfOver(lambda, line);
  if (line === 0.5) {
    return { lambda, line, side: "over" as const, probability: over };
  }
  const side: "over" | "under" = over >= 0.5 ? "over" : "under";
  return {
    lambda,
    line,
    side,
    probability: side === "over" ? over : 1 - over,
  };
}

export function hitsOverProbability(
  avg: number,
  pa: number,
  games: number,
  park: number,
  oppWhip: number,
  line: number,
) {
  const { lambda } = playerHitProjection(avg, pa, games, park, oppWhip);
  return { lambda, probability: poissonCdfOver(lambda, line) };
}

export type HitterLogGame = {
  date: string;
  hits: number;
  homeRuns: number;
};

export function consecStreak(games: HitterLogGame[], pred: (g: HitterLogGame) => boolean): number {
  let n = 0;
  for (let i = games.length - 1; i >= 0; i--) {
    if (!pred(games[i])) break;
    n++;
  }
  return n;
}

export type StreakMarket = {
  kind: "player_hits" | "player_hr";
  line: number;
  streak: number;
  lastFive: number[];
};

/** Consecutive box-score hits / HR that qualify as a live streak pick. */
export function streakMarkets(games: HitterLogGame[]): StreakMarket[] {
  if (!games.length) return [];
  const lastHits = games.slice(-5).map((g) => g.hits);
  const lastHrs = games.slice(-5).map((g) => g.homeRuns);
  const hit = consecStreak(games, (g) => g.hits >= 1);
  const multi = consecStreak(games, (g) => g.hits >= 2);
  const hr = consecStreak(games, (g) => g.homeRuns >= 1);
  const out: StreakMarket[] = [];
  if (hit >= 4) out.push({ kind: "player_hits", line: 0.5, streak: hit, lastFive: lastHits });
  if (multi >= 3) out.push({ kind: "player_hits", line: 1.5, streak: multi, lastFive: lastHits });
  if (hr >= 2) out.push({ kind: "player_hr", line: 0.5, streak: hr, lastFive: lastHrs });
  return out;
}

export function projectGame(
  game: RawGame,
  teams: Map<number, TeamSeason>,
  pitchers: Map<number, PitcherSeason>,
  avg: ReturnType<typeof leagueAvg>,
  hittersByTeam: Map<number, HitterSeason[]> = new Map(),
): GameProjection | null {
  const home = teams.get(game.homeId);
  const away = teams.get(game.awayId);
  if (!home || !away) return null;

  const homeNamed = Boolean(game.homeSpName && game.homeSpId);
  const awayNamed = Boolean(game.awaySpName && game.awaySpId);
  const homeSp =
    (game.homeSpId ? pitchers.get(game.homeSpId) : undefined) ??
    fallbackPitcher(home, game.homeSpName);
  const awaySp =
    (game.awaySpId ? pitchers.get(game.awaySpId) : undefined) ??
    fallbackPitcher(away, game.awaySpName);
  const park = parkFactor(game.venue);
  const matchup = `${away.abbr} @ ${home.abbr}`;

  const homeF5 = f5RunsAgainst(home, awaySp, park, avg) + HOME_F5_RUNS;
  const awayF5 = f5RunsAgainst(away, homeSp, park, avg);
  const total = homeF5 + awayF5;
  const homeHits = f5HitsAgainst(home, awaySp, park, avg);
  const awayHits = f5HitsAgainst(away, homeSp, park, avg);
  const combHits = homeHits + awayHits;
  const homeHrs = f5HrsAgainst(home, awaySp, park, avg);
  const awayHrs = f5HrsAgainst(away, homeSp, park, avg);
  const combHrs = homeHrs + awayHrs;

  const state = f5ScoreState(homeF5, awayF5);
  const noTie = Math.max(0.04, 1 - state.tie);
  const homeWin = clamp(state.home / noTie, 0.22, 0.78);
  const awayWin = 1 - homeWin;

  const homeFg = homeF5 + bullpenRunsAgainst(home, away, park, avg) + HOME_FG_RUNS;
  const awayFg = awayF5 + bullpenRunsAgainst(away, home, park, avg);
  const fgTotal = homeFg + awayFg;
  const fgState = f5ScoreState(homeFg, awayFg);
  const fgHomeWin = clamp(fgState.home + fgState.tie * EXTRAS_HOME, 0.22, 0.78);
  const fgAwayWin = 1 - fgHomeWin;

  const pickHome = homeWin >= awayWin;
  const mlTeam = pickHome ? home.name : away.name;
  const mlOpp = pickHome ? away.name : home.name;
  const mlP = pickHome ? homeWin : awayWin;
  const mlFair = decimalOdds(mlP);
  const mlMkt = marketDecimal(mlP, `${game.gamePk}-f5ml`);

  const fgPickHome = fgHomeWin >= fgAwayWin;
  const fgMlTeam = fgPickHome ? home.name : away.name;
  const fgMlOpp = fgPickHome ? away.name : home.name;
  const fgMlP = fgPickHome ? fgHomeWin : fgAwayWin;
  const fgMlFair = decimalOdds(fgMlP);
  const fgMlMkt = marketDecimal(fgMlP, `${game.gamePk}-fgml`);

  const eraGap =
    blend(awaySp.recentEra, awaySp.era, awaySp.recentIp, 24) -
    blend(homeSp.recentEra, homeSp.era, homeSp.recentIp, 24);
  const homeForm = lineupOps(home, awaySp.hand);
  const awayForm = lineupOps(away, homeSp.hand);
  const opsGap = homeForm.form - awayForm.form;

  const factors: GameProjection["factors"] = [
    {
      label: "Starter ERA gap (F5 blend)",
      value: `${eraGap >= 0 ? "+" : ""}${eraGap.toFixed(2)}`,
      lean: eraGap > 0.2 ? "home" : eraGap < -0.2 ? "away" : "neutral",
    },
    {
      label: `${tagged(awaySp.name.split(" ").pop() ?? "Away SP", away.abbr)} last ${Math.max(1, awaySp.recentStarts)} ERA`,
      value: (awaySp.recentStarts > 0 ? awaySp.recentEra : awaySp.era).toFixed(2),
      lean: awaySp.recentEra - awaySp.era > 0.35 ? "home" : awaySp.recentEra - awaySp.era < -0.35 ? "away" : "neutral",
    },
    {
      label: `${tagged(homeSp.name.split(" ").pop() ?? "Home SP", home.abbr)} last ${Math.max(1, homeSp.recentStarts)} ERA`,
      value: (homeSp.recentStarts > 0 ? homeSp.recentEra : homeSp.era).toFixed(2),
      lean: homeSp.recentEra - homeSp.era > 0.35 ? "away" : homeSp.recentEra - homeSp.era < -0.35 ? "home" : "neutral",
    },
    {
      label: "Lineup form OPS (L7 + platoon)",
      value: `${opsGap >= 0 ? "+" : ""}${opsGap.toFixed(3)}`,
      lean: opsGap > 0.02 ? "home" : opsGap < -0.02 ? "away" : "neutral",
    },
    {
      label: "Park factor",
      value: park.toFixed(2),
      lean: park > 1.04 ? "home" : park < 0.96 ? "away" : "neutral",
    },
    {
      label: "Full-game λ (starter + bullpen)",
      value: `${awayFg.toFixed(1)}–${homeFg.toFixed(1)}`,
      lean: homeFg - awayFg > 0.35 ? "home" : awayFg - homeFg > 0.35 ? "away" : "neutral",
    },
  ];

  const line = snapHalfLine(total, 3.5, 7.5);
  const totOver = poissonCdfOver(total, line);
  const totSide = totOver >= 0.5 ? "over" : "under";
  const totP = totSide === "over" ? totOver : 1 - totOver;

  const props: PropPick[] = [];
  const pushProp = (
    kind: PropPick["kind"],
    label: string,
    lineVal: number,
    side: PropPick["side"],
    p: number,
    salt: string,
    reason: string,
    teamAbbr?: string,
  ) => {
    const fair = decimalOdds(p);
    const mkt = marketDecimal(p, salt);
    props.push({
      id: salt,
      gamePk: game.gamePk,
      kind,
      label,
      line: lineVal,
      side,
      probability: p,
      fairOdds: fair,
      marketOdds: mkt,
      edge: edgePct(p, mkt),
      reason,
      matchup,
      teamAbbr,
    });
  };

  pushProp(
    "f5_total",
    `${totSide === "over" ? "Over" : "Under"} ${line} F5 runs · ${matchup}`,
    line,
    totSide,
    totP,
    `${game.gamePk}-f5tot`,
    `Projected ${total.toFixed(1)} runs through five at ${game.venue} (park ${park.toFixed(2)}).`,
  );

  const fgLine = snapHalfLine(fgTotal, 6.5, 11.5);
  const fgTotOver = poissonCdfOver(fgTotal, fgLine);
  const fgTotSide = fgTotOver >= 0.5 ? "over" : "under";
  const fgTotP = fgTotSide === "over" ? fgTotOver : 1 - fgTotOver;
  pushProp(
    "fg_total",
    `${fgTotSide === "over" ? "Over" : "Under"} ${fgLine} runs · ${matchup}`,
    fgLine,
    fgTotSide,
    fgTotP,
    `${game.gamePk}-fgtot`,
    `Projected ${fgTotal.toFixed(1)} nine-inning runs at ${game.venue} (starter F5 + bullpen, park ${park.toFixed(2)}).`,
  );

  const pushTeamF5 = (team: TeamSeason, lam: number, salt: string, vsName: string, vsAbbr: string) => {
    const teamLine = lam >= 2.35 ? 2.5 : 1.5;
    const over = poissonCdfOver(lam, teamLine);
    const side = over >= 0.5 ? "over" : "under";
    pushProp(
      "f5_team_runs",
      `${team.abbr} ${side === "over" ? "Over" : "Under"} ${teamLine} F5 runs vs ${vsAbbr}`,
      teamLine,
      side,
      side === "over" ? over : 1 - over,
      salt,
      `F5 λ ${lam.toFixed(2)} vs ${tagged(vsName, vsAbbr)}.`,
      team.abbr,
    );
  };
  pushTeamF5(away, awayF5, `${game.gamePk}-af5`, homeSp.name, home.abbr);
  pushTeamF5(home, homeF5, `${game.gamePk}-hf5`, awaySp.name, away.abbr);

  const oppWhip = (sp: PitcherSeason) =>
    blend(sp.recentWhip, sp.whip || avg.whip, sp.recentIp, 24);

  const pushPlayerHits = (team: TeamSeason, bats: HitterSeason[], whip: number) => {
    const ranked = [...bats].sort((a, b) => b.hits - a.hits || b.avg - a.avg).slice(0, 3);
    for (const h of ranked) {
      const proj = playerHitProjection(h.avg, h.pa, h.games, park, whip);
      pushProp(
        "player_hits",
        `${tagged(h.name, team.abbr)} ${proj.side === "over" ? "Over" : "Under"} ${proj.line} hits`,
        proj.line,
        proj.side,
        proj.probability,
        `${game.gamePk}-ph-${h.id}`,
        `AVG ${h.avg.toFixed(3)} · F5 λ ${proj.lambda.toFixed(2)} vs tonight's starter at ${game.venue}.`,
        team.abbr,
      );
    }
  };
  pushPlayerHits(away, hittersByTeam.get(away.id) ?? [], oppWhip(homeSp));
  pushPlayerHits(home, hittersByTeam.get(home.id) ?? [], oppWhip(awaySp));

  const hrLine = snapHalfLine(combHrs, 0.5, 2.5);
  const hrOver = poissonCdfOver(combHrs, hrLine);
  const hrSide = hrOver >= 0.5 ? "over" : "under";
  pushProp(
    "f5_hrs",
    `${hrSide === "over" ? "Over" : "Under"} ${hrLine} F5 home runs · ${matchup}`,
    hrLine,
    hrSide,
    hrSide === "over" ? hrOver : 1 - hrOver,
    `${game.gamePk}-hr`,
    `Combined HR λ ${combHrs.toFixed(2)} (HRR ${(away.hrRate * 100).toFixed(1)}% / ${(home.hrRate * 100).toFixed(1)}%).`,
  );

  const pushTeamHr = (team: TeamSeason, lam: number, salt: string, vsAbbr: string) => {
    const p = poissonCdfOver(lam, 0.5);
    pushProp(
      "f5_team_hr",
      `${team.abbr} to hit a F5 home run vs ${vsAbbr}`,
      0.5,
      "over",
      p,
      salt,
      `${team.abbr} HRR ${(team.hrRate * 100).toFixed(1)}% · P(≥1 HR) ${formatPctRaw(p)} vs ${vsAbbr}.`,
      team.abbr,
    );
  };
  pushTeamHr(away, awayHrs, `${game.gamePk}-ahr`, home.abbr);
  pushTeamHr(home, homeHrs, `${game.gamePk}-hhr`, away.abbr);

  const pushPlayerHrs = (team: TeamSeason, bats: HitterSeason[], oppHr9: number) => {
    for (const h of bats.slice(0, 2)) {
      const p = playerHrProb(h.homeRuns, h.pa, h.games, park, oppHr9);
      const hrr = h.pa > 0 ? h.homeRuns / h.pa : 0.032;
      pushProp(
        "player_hr",
        `${tagged(h.name, team.abbr)} to hit a HR`,
        0.5,
        "over",
        p,
        `${game.gamePk}-phr-${h.id}`,
        `HRR ${(hrr * 100).toFixed(1)}% over ${h.pa} PA · P(HR) ${formatPctRaw(p)} at ${game.venue}.`,
        team.abbr,
      );
    }
  };
  pushPlayerHrs(away, hittersByTeam.get(away.id) ?? [], homeSp.hrPerNine);
  pushPlayerHrs(home, hittersByTeam.get(home.id) ?? [], awaySp.hrPerNine);

  const kLam = (sp: PitcherSeason, opp: TeamSeason) =>
    clamp(
      (blend(sp.recentK9, sp.kPerNine || avg.k9, sp.recentIp, 24) / 9) *
        F5_IP *
        (1 + (opp.kRate - 0.22) * 0.9),
      2.8,
      10,
    );

  if (awayNamed) {
    const lam = kLam(awaySp, home);
    const kLine = kLineFor(lam);
    const over = poissonCdfOver(lam, kLine);
    const side = over >= 0.5 ? "over" : "under";
    pushProp(
      "pitcher_ks",
      `${tagged(awaySp.name, away.abbr)} ${side === "over" ? "Over" : "Under"} ${kLine} Ks`,
      kLine,
      side,
      side === "over" ? over : 1 - over,
      `${game.gamePk}-ak`,
      `F5 projection ${lam.toFixed(1)} Ks vs ${home.abbr} (K% ${(home.kRate * 100).toFixed(0)}).`,
      away.abbr,
    );
  }
  if (homeNamed) {
    const lam = kLam(homeSp, away);
    const kLine = kLineFor(lam);
    const over = poissonCdfOver(lam, kLine);
    const side = over >= 0.5 ? "over" : "under";
    pushProp(
      "pitcher_ks",
      `${tagged(homeSp.name, home.abbr)} ${side === "over" ? "Over" : "Under"} ${kLine} Ks`,
      kLine,
      side,
      side === "over" ? over : 1 - over,
      `${game.gamePk}-hk`,
      `F5 projection ${lam.toFixed(1)} Ks vs ${away.abbr} (K% ${(away.kRate * 100).toFixed(0)}).`,
      home.abbr,
    );
  }

  const homeLead = homeF5.toFixed(1);
  const awayLead = awayF5.toFixed(1);

  return {
    gamePk: game.gamePk,
    gameDate: game.gameDate,
    status: game.status,
    venue: game.venue,
    parkFactor: park,
    homeId: home.id,
    awayId: away.id,
    homeTeam: home.name,
    awayTeam: away.name,
    homeAbbr: home.abbr,
    awayAbbr: away.abbr,
    homeSp: game.homeSpName,
    awaySp: game.awaySpName,
    homePitcher: snapshotPitcher(homeSp, homeNamed, home.abbr),
    awayPitcher: snapshotPitcher(awaySp, awayNamed, away.abbr),
    homeLineup: snapshotLineup(home, awaySp.hand),
    awayLineup: snapshotLineup(away, homeSp.hand),
    homeWinProb: homeWin,
    awayWinProb: awayWin,
    f5HomeLeadProb: state.home,
    f5AwayLeadProb: state.away,
    f5TieProb: state.tie,
    expectedF5Total: total,
    expectedF5HomeRuns: homeF5,
    expectedF5AwayRuns: awayF5,
    expectedF5Hits: combHits,
    expectedF5Hrs: combHrs,
    f5TotalLine: line,
    fgHomeWinProb: fgHomeWin,
    fgAwayWinProb: fgAwayWin,
    expectedFgTotal: fgTotal,
    expectedFgHomeRuns: homeFg,
    expectedFgAwayRuns: awayFg,
    fgTotalLine: fgLine,
    moneyline: {
      gamePk: game.gamePk,
      team: mlTeam,
      opponent: mlOpp,
      isHome: pickHome,
      probability: mlP,
      fairOdds: mlFair,
      marketOdds: mlMkt,
      edge: edgePct(mlP, mlMkt),
      spreadHint: `${pickHome ? home.abbr : away.abbr} F5 ML`,
      reason: pickHome
        ? `${home.abbr} projected to lead after five, ${homeLead}–${awayLead}. Ties push (${(state.tie * 100).toFixed(0)}%).`
        : `${away.abbr} projected to lead after five, ${awayLead}–${homeLead}. Ties push (${(state.tie * 100).toFixed(0)}%).`,
    },
    fgMoneyline: {
      gamePk: game.gamePk,
      team: fgMlTeam,
      opponent: fgMlOpp,
      isHome: fgPickHome,
      probability: fgMlP,
      fairOdds: fgMlFair,
      marketOdds: fgMlMkt,
      edge: edgePct(fgMlP, fgMlMkt),
      spreadHint: `${fgPickHome ? home.abbr : away.abbr} ML`,
      reason: fgPickHome
        ? `${home.abbr} to win, ${homeFg.toFixed(1)}–${awayFg.toFixed(1)} through nine. Tied regulation goes extras (home ${Math.round(EXTRAS_HOME * 100)}%).`
        : `${away.abbr} to win, ${awayFg.toFixed(1)}–${homeFg.toFixed(1)} through nine. Tied regulation goes extras (home ${Math.round(EXTRAS_HOME * 100)}%).`,
    },
    props,
    factors,
  };
}

function formatPctRaw(p: number) {
  return `${(p * 100).toFixed(0)}%`;
}

export function buildSlate(
  games: RawGame[],
  teams: TeamSeason[],
  pitchers: PitcherSeason[],
  hitters: HitterSeason[] = [],
): GameProjection[] {
  const teamMap = new Map(teams.map((t) => [t.id, t]));
  const pitMap = new Map(pitchers.map((p) => [p.id, p]));
  const hittersByTeam = new Map<number, HitterSeason[]>();
  for (const h of hitters) {
    const list = hittersByTeam.get(h.teamId) ?? [];
    list.push(h);
    hittersByTeam.set(h.teamId, list);
  }
  for (const list of hittersByTeam.values()) {
    list.sort((a, b) => b.homeRuns - a.homeRuns || b.ops - a.ops);
  }
  const avg = leagueAvg(teams);
  return games
    .map((g) => projectGame(g, teamMap, pitMap, avg, hittersByTeam))
    .filter((g): g is GameProjection => g !== null);
}

export { leagueAvg, PARK, parkFactor };
