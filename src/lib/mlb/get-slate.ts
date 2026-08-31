import { createServerFn } from "@tanstack/react-start";
import {
  buildSlate,
  hitsOverProbability,
  playerHrProb,
  streakMarkets,
  tagged,
  type HitterLogGame,
  type HitterSeason,
  type PitcherSeason,
  type RawGame,
  type TeamSeason,
} from "./model";
import { decimalOdds, edgePct, marketDecimal } from "./odds";
import type { GameProjection, SlatePayload, TrendStreak } from "./types";

const MLB = "https://statsapi.mlb.com/api/v1";
const SEASON = 2026;

async function mlb<T>(path: string, params: Record<string, string> = {}): Promise<T> {
  const url = new URL(`${MLB}/${path}`);
  for (const [k, v] of Object.entries(params)) url.searchParams.set(k, v);
  const res = await fetch(url.toString(), {
    headers: { Accept: "application/json", "User-Agent": "DiamondDesk/1.0" },
  });
  if (!res.ok) throw new Error(`MLB Stats API ${res.status} on ${path}`);
  return res.json() as Promise<T>;
}

function num(v: unknown, fallback = 0) {
  if (v === undefined || v === null || v === "") return fallback;
  const n = typeof v === "number" ? v : parseFloat(String(v));
  return Number.isFinite(n) ? n : fallback;
}

function parseIp(v: unknown): number {
  const n = num(v, 0);
  const whole = Math.floor(n);
  const thirds = Math.round((n - whole) * 10);
  return whole + thirds / 3;
}

function addDays(iso: string, delta: number) {
  const d = new Date(`${iso}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + delta);
  return d.toISOString().slice(0, 10);
}

function handCode(v: unknown): PitcherSeason["hand"] {
  const c = typeof v === "string" ? v : (v as { code?: string } | undefined)?.code;
  if (c === "L") return "L";
  if (c === "R") return "R";
  return "S";
}

type TeamInfo = { id: number; name: string; abbr: string };

type StatSplit = {
  team?: { id?: number; name?: string };
  date?: string;
  stat?: Record<string, unknown>;
};

type TeamStatsResponse = {
  stats?: { splits?: StatSplit[] }[];
};

type PlayerStatResponse = {
  stats?: {
    splits?: {
      player?: { id?: number; fullName?: string };
      team?: { id?: number };
      stat?: Record<string, unknown>;
    }[];
  }[];
};

function parseHitters(res: PlayerStatResponse): HitterSeason[] {
  return (res.stats?.[0]?.splits ?? [])
    .map((s) => {
      const st = s.stat ?? {};
      const pA = num(st.plateAppearances, 0);
      const g = Math.max(1, num(st.gamesPlayed, 1));
      return {
        id: s.player?.id ?? 0,
        teamId: s.team?.id ?? 0,
        name: s.player?.fullName ?? "Hitter",
        avg: num(st.avg, 0),
        ops: num(st.ops, 0),
        hits: num(st.hits, 0),
        homeRuns: num(st.homeRuns, 0),
        pa: pA,
        games: g,
      } satisfies HitterSeason;
    })
    .filter((h) => h.id > 0 && h.teamId > 0 && h.pa >= 60);
}

function splitMap(res: TeamStatsResponse) {
  const map = new Map<number, Record<string, unknown>>();
  for (const s of res.stats?.[0]?.splits ?? []) {
    if (s.team?.id) map.set(s.team.id, s.stat ?? {});
  }
  return map;
}

function recentFromLog(
  splits: { date?: string; stat?: Record<string, unknown> }[],
  asOf: string,
) {
  const cutoff = addDays(asOf, -28);
  const starts = splits
    .filter((s) => num(s.stat?.gamesStarted) >= 1)
    .filter((s) => Boolean(s.date && s.date >= cutoff && s.date < asOf))
    .slice(-5);
  let outs = 0;
  let er = 0;
  let h = 0;
  let bb = 0;
  let k = 0;
  for (const s of starts) {
    const st = s.stat ?? {};
    outs += num(st.outs, parseIp(st.inningsPitched) * 3);
    er += num(st.earnedRuns);
    h += num(st.hits);
    bb += num(st.baseOnBalls);
    k += num(st.strikeOuts);
  }
  const ip = outs / 3;
  if (ip < 6 || starts.length < 2) {
    return { era: Number.NaN, whip: Number.NaN, k9: Number.NaN, ip, n: starts.length };
  }
  return {
    era: (er / ip) * 9,
    whip: (h + bb) / ip,
    k9: (k / ip) * 9,
    ip,
    n: starts.length,
  };
}

async function loadPitchers(ids: number[], asOf: string): Promise<PitcherSeason[]> {
  if (!ids.length) return [];
  try {
    const people = await mlb<{
      people?: {
        id: number;
        fullName?: string;
        pitchHand?: { code?: string };
        stats?: {
          type?: { displayName?: string };
          splits?: { date?: string; stat?: Record<string, unknown> }[];
        }[];
      }[];
    }>("people", {
      personIds: ids.join(","),
      hydrate: `stats(group=[pitching],type=[season,gameLog],season=${SEASON})`,
    });

    return (people.people ?? []).map((p) => {
      const season = p.stats?.find((s) => s.type?.displayName === "season")?.splits?.[0]?.stat ?? {};
      const log = p.stats?.find((s) => s.type?.displayName === "gameLog")?.splits ?? [];
      const recent = recentFromLog(log, asOf);
      const ip = parseIp(season.inningsPitched);
      const era = num(season.era, 4.2);
      const whip = num(season.whip, 1.3);
      const k9 =
        ip > 0 ? (num(season.strikeOuts) / ip) * 9 : num(season.strikeoutsPer9Inn, 8.5);
      return {
        id: p.id,
        name: p.fullName ?? String(p.id),
        era,
        whip,
        kPerNine: k9,
        hrPerNine: num(season.homeRunsPer9, ip > 0 ? (num(season.homeRuns) / ip) * 9 : 1.15),
        ip,
        wins: num(season.wins, 0),
        losses: num(season.losses, 0),
        hand: handCode(p.pitchHand),
        recentEra: Number.isFinite(recent.era) ? recent.era : era,
        recentWhip: Number.isFinite(recent.whip) ? recent.whip : whip,
        recentK9: Number.isFinite(recent.k9) ? recent.k9 : k9,
        recentIp: Number.isFinite(recent.era) ? recent.ip : 0,
        recentStarts: Number.isFinite(recent.era) ? recent.n : 0,
      } satisfies PitcherSeason;
    });
  } catch {
    return [];
  }
}

async function loadHitterLogs(ids: number[], asOf: string): Promise<Map<number, HitterLogGame[]>> {
  const out = new Map<number, HitterLogGame[]>();
  if (!ids.length) return out;
  const size = 25;
  const chunks: number[][] = [];
  for (let i = 0; i < ids.length; i += size) chunks.push(ids.slice(i, i + size));
  const results = await Promise.all(
    chunks.map(async (chunk) => {
      try {
        return await mlb<{
          people?: {
            id: number;
            stats?: {
              type?: { displayName?: string };
              splits?: { date?: string; stat?: Record<string, unknown> }[];
            }[];
          }[];
        }>("people", {
          personIds: chunk.join(","),
          hydrate: `stats(group=[hitting],type=[gameLog],season=${SEASON})`,
        });
      } catch {
        return { people: [] };
      }
    }),
  );
  for (const res of results) {
    for (const p of res.people ?? []) {
      const log = p.stats?.find((s) => s.type?.displayName === "gameLog")?.splits ?? [];
      const games = log
        .map((s) => ({
          date: s.date ?? "",
          hits: num(s.stat?.hits),
          homeRuns: num(s.stat?.homeRuns),
          ab: num(s.stat?.atBats),
          pa: num(s.stat?.plateAppearances),
        }))
        .filter((g) => g.date && g.date < asOf && (g.ab > 0 || g.pa > 0))
        .sort((a, b) => a.date.localeCompare(b.date))
        .map(({ date, hits, homeRuns }) => ({ date, hits, homeRuns }));
      if (games.length) out.set(p.id, games);
    }
  }
  return out;
}

function trendPickId(game: GameProjection, playerId: number, kind: TrendStreak["kind"], line: number) {
  if (kind === "player_hr") return `${game.gamePk}-phr-${playerId}`;
  const slateId = `${game.gamePk}-ph-${playerId}`;
  const slate = game.props.find((p) => p.id === slateId);
  if (slate && slate.line === line) return slateId;
  return `${game.gamePk}-ph-${playerId}-${line}`;
}

function buildTrends(
  hitters: HitterSeason[],
  logs: Map<number, HitterLogGame[]>,
  games: GameProjection[],
): TrendStreak[] {
  const byTeam = new Map<number, GameProjection>();
  for (const g of games) {
    byTeam.set(g.homeId, g);
    byTeam.set(g.awayId, g);
  }
  const trends: TrendStreak[] = [];
  for (const h of hitters) {
    const log = logs.get(h.id);
    if (!log?.length) continue;
    const markets = streakMarkets(log);
    if (!markets.length) continue;
    const game = byTeam.get(h.teamId);
    if (!game) continue;
    const isHome = game.homeId === h.teamId;
    const teamAbbr = isHome ? game.homeAbbr : game.awayAbbr;
    const opp = isHome ? game.awayPitcher : game.homePitcher;
    const matchup = `${game.awayAbbr} @ ${game.homeAbbr}`;
    for (const m of markets) {
      const priced =
        m.kind === "player_hr"
          ? {
              lambda: 0,
              probability: playerHrProb(
                h.homeRuns,
                h.pa,
                h.games,
                game.parkFactor,
                opp?.hrPerNine ?? 1.15,
              ),
            }
          : hitsOverProbability(
              h.avg,
              h.pa,
              h.games,
              game.parkFactor,
              opp?.whip ?? 1.28,
              m.line,
            );
      const p = priced.probability;
      const pickId = trendPickId(game, h.id, m.kind, m.line);
      const last = m.lastFive.join(" · ");
      const label =
        m.kind === "player_hr"
          ? `${tagged(h.name, teamAbbr)} to hit a HR`
          : `${tagged(h.name, teamAbbr)} Over ${m.line} hits`;
      const streakKind =
        m.kind === "player_hr"
          ? "with a home run"
          : m.line === 1.5
            ? "with 2+ hits"
            : "with a hit";
      const fair = decimalOdds(p);
      const market = marketDecimal(p, pickId);
      trends.push({
        playerId: h.id,
        name: h.name,
        teamAbbr,
        teamId: h.teamId,
        kind: m.kind,
        label,
        line: m.line,
        side: "over",
        streak: m.streak,
        lastFive: m.lastFive,
        gamePk: game.gamePk,
        matchup,
        pickId,
        probability: p,
        fairOdds: fair,
        marketOdds: market,
        edge: edgePct(p, market),
        reason: `${m.streak} games in a row ${streakKind}. Last five: ${last}.`,
      });
    }
  }
  const ranked = trends.sort(
    (a, b) =>
      b.streak - a.streak ||
      (a.kind === b.kind ? 0 : a.kind === "player_hr" ? -1 : 1) ||
      b.probability - a.probability,
  );
  const hits = ranked.filter((t) => t.kind === "player_hits").slice(0, 28);
  const hrs = ranked.filter((t) => t.kind === "player_hr").slice(0, 12);
  return [...hits, ...hrs].sort(
    (a, b) => b.streak - a.streak || (a.kind === "player_hr" ? -1 : 1) || b.probability - a.probability,
  );
}

export const getSlate = createServerFn({ method: "GET" })
  .validator((input: { date: string }) => {
    if (!input?.date || !/^\d{4}-\d{2}-\d{2}$/.test(input.date)) {
      throw new Error("date must be YYYY-MM-DD");
    }
    return input;
  })
  .handler(async ({ data }): Promise<SlatePayload> => {
    const { date } = data;
    const l7Start = addDays(date, -8);
    const l7End = addDays(date, -1);

    const [schedule, standings, hitting, pitching, teamList, hittingL7, hitVsL, hitVsR, hittingHrLeaders, hittingHitLeaders] =
      await Promise.all([
        mlb<{
          dates?: {
            games: {
              gamePk: number;
              gameDate: string;
              status?: { detailedState?: string };
              venue?: { name?: string };
              teams?: {
                home?: {
                  team?: { id?: number; name?: string };
                  probablePitcher?: { id?: number; fullName?: string };
                };
                away?: {
                  team?: { id?: number; name?: string };
                  probablePitcher?: { id?: number; fullName?: string };
                };
              };
            }[];
          }[];
        }>("schedule", {
          sportId: "1",
          date,
          hydrate: "probablePitcher,team,venue",
        }),
        mlb<{
          records?: {
            teamRecords?: {
              team?: { id?: number };
              wins?: number;
              losses?: number;
              winningPercentage?: string;
            }[];
          }[];
        }>("standings", { leagueId: "103,104", season: String(SEASON) }),
        mlb<TeamStatsResponse>("teams/stats", {
          sportIds: "1",
          season: String(SEASON),
          group: "hitting",
          stats: "season",
        }),
        mlb<TeamStatsResponse>("teams/stats", {
          sportIds: "1",
          season: String(SEASON),
          group: "pitching",
          stats: "season",
        }),
        mlb<{
          teams?: { id: number; name: string; abbreviation?: string }[];
        }>("teams", { sportId: "1", season: String(SEASON) }),
        mlb<TeamStatsResponse>("teams/stats", {
          sportIds: "1",
          season: String(SEASON),
          group: "hitting",
          stats: "byDateRange",
          startDate: l7Start,
          endDate: l7End,
        }),
        mlb<TeamStatsResponse>("teams/stats", {
          sportIds: "1",
          season: String(SEASON),
          group: "hitting",
          stats: "statSplits",
          sitCodes: "vl",
        }),
        mlb<TeamStatsResponse>("teams/stats", {
          sportIds: "1",
          season: String(SEASON),
          group: "hitting",
          stats: "statSplits",
          sitCodes: "vr",
        }),
        mlb<PlayerStatResponse>("stats", {
          stats: "season",
          group: "hitting",
          season: String(SEASON),
          sportId: "1",
          sortStat: "homeRuns",
          order: "desc",
          limit: "200",
        }),
        mlb<PlayerStatResponse>("stats", {
          stats: "season",
          group: "hitting",
          season: String(SEASON),
          sportId: "1",
          sortStat: "hits",
          order: "desc",
          limit: "200",
        }),
      ]);

    const info = new Map<number, TeamInfo>();
    for (const t of teamList.teams ?? []) {
      info.set(t.id, { id: t.id, name: t.name, abbr: t.abbreviation ?? "MLB" });
    }

    const games: RawGame[] = [];
    for (const block of schedule.dates ?? []) {
      for (const g of block.games ?? []) {
        const home = g.teams?.home;
        const away = g.teams?.away;
        if (!home?.team?.id || !away?.team?.id) continue;
        const hi = info.get(home.team.id);
        const ai = info.get(away.team.id);
        games.push({
          gamePk: g.gamePk,
          gameDate: g.gameDate,
          status: g.status?.detailedState ?? "Scheduled",
          venue: g.venue?.name ?? "Unknown park",
          homeId: home.team.id,
          awayId: away.team.id,
          homeName: hi?.name ?? home.team.name ?? "Home",
          awayName: ai?.name ?? away.team.name ?? "Away",
          homeAbbr: hi?.abbr ?? "HOME",
          awayAbbr: ai?.abbr ?? "AWAY",
          homeSpId: home.probablePitcher?.id ?? null,
          awaySpId: away.probablePitcher?.id ?? null,
          homeSpName: home.probablePitcher?.fullName ?? null,
          awaySpName: away.probablePitcher?.fullName ?? null,
        });
      }
    }

    const records = new Map<number, { wins: number; losses: number; winPct: number }>();
    for (const rec of standings.records ?? []) {
      for (const t of rec.teamRecords ?? []) {
        if (!t.team?.id) continue;
        records.set(t.team.id, {
          wins: t.wins ?? 0,
          losses: t.losses ?? 0,
          winPct: num(t.winningPercentage, 0.5),
        });
      }
    }

    const hitMap = splitMap(hitting);
    const pitTeam = splitMap(pitching);
    const l7Map = splitMap(hittingL7);
    const vsLMap = splitMap(hitVsL);
    const vsRMap = splitMap(hitVsR);

    const teams: TeamSeason[] = [];
    for (const [id, meta] of info) {
      const h = hitMap.get(id) ?? {};
      const p = pitTeam.get(id) ?? {};
      const l7 = l7Map.get(id) ?? {};
      const vl = vsLMap.get(id) ?? {};
      const vr = vsRMap.get(id) ?? {};
      const rec = records.get(id);
      const gp = Math.max(1, num(h.gamesPlayed, rec ? rec.wins + rec.losses : 1));
      const seasonOps = num(h.ops, 0.72);
      const l7Gp = Math.max(1, num(l7.gamesPlayed, 1));
      const pa = Math.max(1, num(h.plateAppearances, 1));
      teams.push({
        id,
        name: meta.name,
        abbr: meta.abbr,
        wins: rec?.wins ?? 0,
        losses: rec?.losses ?? 0,
        winPct: rec?.winPct ?? 0.5,
        avg: num(h.avg, 0.245),
        ops: seasonOps,
        slg: num(h.slg, 0.4),
        obp: num(h.obp, 0.315),
        runsPerGame: num(h.runs, 0) / gp,
        era: num(p.era, 4.2),
        whip: num(p.whip, 1.3),
        hrPerGame: num(h.homeRuns, 0) / gp,
        hitsPerGame: num(h.hits, 0) / gp,
        hrRate: num(h.homeRuns, 0) / pa,
        kPerNine:
          num(p.inningsPitched) > 0
            ? (num(p.strikeOuts) / parseIp(p.inningsPitched)) * 9
            : num(p.strikeoutsPer9Inn, 8.5),
        kRate: num(h.strikeOuts, 0) / pa,
        l7Ops: num(l7.ops, seasonOps),
        l7Rpg: num(l7.runs, 0) / l7Gp,
        l7Pa: num(l7.plateAppearances, 0),
        vsLOps: num(vl.ops, seasonOps),
        vsROps: num(vr.ops, seasonOps),
        vsLPa: num(vl.plateAppearances, 0),
        vsRPa: num(vr.plateAppearances, 0),
      });
    }

    const spIds = [
      ...new Set(
        games
          .flatMap((g) => [g.homeSpId, g.awaySpId])
          .filter((id): id is number => typeof id === "number"),
      ),
    ];
    const hitterMap = new Map<number, HitterSeason>();
    for (const h of [...parseHitters(hittingHrLeaders), ...parseHitters(hittingHitLeaders)]) {
      if (!hitterMap.has(h.id)) hitterMap.set(h.id, h);
    }
    const hitters = [...hitterMap.values()];

    const slateTeamIds = new Set(games.flatMap((g) => [g.homeId, g.awayId]));
    const slateHitters = hitters.filter((h) => slateTeamIds.has(h.teamId));
    const [pitchers, logs] = await Promise.all([
      loadPitchers(spIds, date),
      loadHitterLogs(slateHitters.map((h) => h.id), date),
    ]);
    const slateGames = buildSlate(games, teams, pitchers, hitters);
    const onSlate = new Set(slateGames.flatMap((g) => [g.homeId, g.awayId]));
    const trends = buildTrends(slateHitters, logs, slateGames);

    return {
      date,
      fetchedAt: new Date().toISOString(),
      games: slateGames,
      teams: teams
        .filter((t) => onSlate.has(t.id))
        .map((t) => ({
          id: t.id,
          name: t.name,
          abbr: t.abbr,
          wins: t.wins,
          losses: t.losses,
          avg: t.avg,
          ops: t.ops,
          slg: t.slg,
          obp: t.obp,
          era: t.era,
          whip: t.whip,
          hrRate: t.hrRate,
          hitsPerGame: t.hitsPerGame,
          hrPerGame: t.hrPerGame,
          runsPerGame: t.runsPerGame,
          kPerNine: t.kPerNine,
        }))
        .sort((a, b) => a.abbr.localeCompare(b.abbr)),
      trends,
      disclaimer:
        "F5 and full-game research desk. Fair decimal odds are 1 / model probability. F5 moneylines treat a tie after five as a push; game moneylines include extras. The book column is a synthetic 4.8% overround, not a live sportsbook. Not betting advice.",
    };
  });
