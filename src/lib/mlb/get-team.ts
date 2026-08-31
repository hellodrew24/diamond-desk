import { createServerFn } from "@tanstack/react-start";
import type { HitterRow, PitcherRow, TeamPayload, TeamSummary } from "./types";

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

type Split = {
  player?: { id?: number; fullName?: string };
  team?: { id?: number; name?: string };
  stat?: Record<string, unknown>;
};

export const getTeam = createServerFn({ method: "GET" })
  .validator((input: { teamId: number }) => {
    if (!input?.teamId || !Number.isFinite(input.teamId)) throw new Error("teamId required");
    return { teamId: Math.trunc(input.teamId) };
  })
  .handler(async ({ data }): Promise<TeamPayload> => {
    const { teamId } = data;
    const [meta, standings, teamHit, teamPit, hitting, pitching] = await Promise.all([
      mlb<{ teams?: { id: number; name: string; abbreviation?: string }[] }>("teams", {
        teamId: String(teamId),
        sportId: "1",
        season: String(SEASON),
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
      mlb<{ stats?: { splits?: Split[] }[] }>("teams/stats", {
        teamId: String(teamId),
        season: String(SEASON),
        group: "hitting",
        stats: "season",
        sportIds: "1",
      }),
      mlb<{ stats?: { splits?: Split[] }[] }>("teams/stats", {
        teamId: String(teamId),
        season: String(SEASON),
        group: "pitching",
        stats: "season",
        sportIds: "1",
      }),
      mlb<{ stats?: { splits?: Split[] }[] }>("stats", {
        stats: "season",
        group: "hitting",
        season: String(SEASON),
        sportId: "1",
        teamId: String(teamId),
        playerPool: "all",
        limit: "40",
      }),
      mlb<{ stats?: { splits?: Split[] }[] }>("stats", {
        stats: "season",
        group: "pitching",
        season: String(SEASON),
        sportId: "1",
        teamId: String(teamId),
        playerPool: "all",
        limit: "40",
      }),
    ]);

    const info = meta.teams?.[0];
    let wins = 0;
    let losses = 0;
    for (const rec of standings.records ?? []) {
      for (const t of rec.teamRecords ?? []) {
        if (t.team?.id === teamId) {
          wins = t.wins ?? 0;
          losses = t.losses ?? 0;
        }
      }
    }

    const h = teamHit.stats?.[0]?.splits?.find((s) => s.team?.id === teamId)?.stat ?? {};
    const p = teamPit.stats?.[0]?.splits?.find((s) => s.team?.id === teamId)?.stat ?? {};
    const gp = Math.max(1, num(h.gamesPlayed, wins + losses || 1));
    const pa = Math.max(1, num(h.plateAppearances, 1));
    const ip = parseIp(p.inningsPitched);

    const team: TeamSummary = {
      id: teamId,
      name: info?.name ?? "Team",
      abbr: info?.abbreviation ?? "MLB",
      wins,
      losses,
      avg: num(h.avg, 0.245),
      ops: num(h.ops, 0.72),
      slg: num(h.slg, 0.4),
      obp: num(h.obp, 0.315),
      era: num(p.era, 4.2),
      whip: num(p.whip, 1.3),
      hrRate: num(h.homeRuns, 0) / pa,
      hitsPerGame: num(h.hits, 0) / gp,
      hrPerGame: num(h.homeRuns, 0) / gp,
      runsPerGame: num(h.runs, 0) / gp,
      kPerNine: ip > 0 ? (num(p.strikeOuts) / ip) * 9 : num(p.strikeoutsPer9Inn, 8.5),
    };

    const hitters: HitterRow[] = (hitting.stats?.[0]?.splits ?? [])
      .map((s) => {
        const st = s.stat ?? {};
        const pA = num(st.plateAppearances, 0);
        const g = Math.max(1, num(st.gamesPlayed, 1));
        return {
          id: s.player?.id ?? 0,
          name: s.player?.fullName ?? "Hitter",
          avg: num(st.avg, 0),
          ops: num(st.ops, 0),
          obp: num(st.obp, 0),
          slg: num(st.slg, 0),
          hits: num(st.hits, 0),
          homeRuns: num(st.homeRuns, 0),
          pa: pA,
          games: g,
          hrRate: pA > 0 ? num(st.homeRuns, 0) / pA : 0,
          hitsPerGame: num(st.hits, 0) / g,
        };
      })
      .filter((r) => r.pa >= 30)
      .sort((a, b) => b.pa - a.pa)
      .slice(0, 13);

    const pitchers: PitcherRow[] = (pitching.stats?.[0]?.splits ?? [])
      .map((s) => {
        const st = s.stat ?? {};
        const inn = parseIp(st.inningsPitched);
        return {
          id: s.player?.id ?? 0,
          name: s.player?.fullName ?? "Pitcher",
          era: num(st.era, 0),
          whip: num(st.whip, 0),
          kPerNine: inn > 0 ? (num(st.strikeOuts) / inn) * 9 : num(st.strikeoutsPer9Inn, 0),
          hrPerNine: inn > 0 ? (num(st.homeRuns) / inn) * 9 : num(st.homeRunsPer9, 0),
          ip: inn,
          wins: num(st.wins, 0),
          losses: num(st.losses, 0),
          gamesStarted: num(st.gamesStarted, 0),
        };
      })
      .filter((r) => r.ip >= 8)
      .sort((a, b) => b.gamesStarted - a.gamesStarted || b.ip - a.ip)
      .slice(0, 12);

    return { team, hitters, pitchers };
  });
