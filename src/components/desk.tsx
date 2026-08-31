"use client";

import { useQuery } from "@tanstack/react-query";
import {
  BarChart3,
  Check,
  ChevronDown,
  Download,
  Flame,
  Layers,
  Plus,
  RefreshCw,
  Search,
  Target,
  Trash2,
  TrendingUp,
  Users,
  X,
} from "lucide-react";
import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Separator } from "@/components/ui/separator";
import { Skeleton } from "@/components/ui/skeleton";
import { getSlate } from "@/lib/mlb/get-slate";
import { getTeam } from "@/lib/mlb/get-team";
import { addDaysISO, formatFirstPitch, mlbTodayISO } from "@/lib/mlb/dates";
import { playerHitProjection, playerHrProb, tagged } from "@/lib/mlb/model";
import { formatDecimal, formatPct, payoutOnStake, decimalOdds, marketDecimal } from "@/lib/mlb/odds";
import type {
  GameProjection,
  HitterRow,
  PitcherSnapshot,
  PropKind,
  PropPick,
  SlatePayload,
  TrendStreak,
} from "@/lib/mlb/types";
import {
  combineParlay,
  parlaySentence,
  useParlay,
  type ParlayLeg,
} from "@/lib/parlay-store";
import { cn } from "@/lib/utils";

type Tab = "slate" | "trend" | "markets" | "parlay" | "team" | "method";
type TeamFocus = { teamId: number; gamePk: number | null };

function DiamondMark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 32 32" className={className} aria-hidden="true">
      <path
        d="M16 3.5 28.5 16 16 28.5 3.5 16 16 3.5Z"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.6"
      />
      <path
        d="M16 10.5 21.5 16 16 21.5 10.5 16 16 10.5Z"
        fill="currentColor"
        opacity="0.85"
      />
    </svg>
  );
}

function Odds({ value }: { value: number }) {
  return <span className="font-mono tabular-nums">{formatDecimal(value)}</span>;
}

function EdgeBadge({ edge }: { edge: number }) {
  const up = edge >= 0.015;
  const down = edge <= -0.015;
  return (
    <Badge variant={up ? "up" : down ? "down" : "outline"}>
      {up ? "+" : ""}
      {(edge * 100).toFixed(1)} pts
    </Badge>
  );
}

function AddLegButton({
  leg,
  label,
  edge,
}: {
  leg: ParlayLeg;
  label?: string;
  edge?: number;
}) {
  const has = useParlay((s) => s.legs.some((l) => l.id === leg.id));
  const add = useParlay((s) => s.add);
  const remove = useParlay((s) => s.remove);
  const edgeLabel =
    edge != null
      ? `${edge >= 0 ? "+" : ""}${(edge * 100).toFixed(1)} pts`
      : null;
  return (
    <Button
      size="sm"
      variant={has ? "secondary" : "outline"}
      onClick={() => (has ? remove(leg.id) : add(leg))}
      aria-pressed={has}
      className="min-h-11 shrink-0"
    >
      {has ? <X /> : <Plus />}
      {has ? "Remove" : edgeLabel ? `Add ${edgeLabel}` : (label ?? "Add to parlay")}
    </Button>
  );
}

function mlLeg(g: GameProjection): ParlayLeg {
  return {
    id: `f5ml-${g.gamePk}`,
    gamePk: g.gamePk,
    title: `${g.moneyline.team} F5 ML vs ${g.moneyline.opponent}`,
    detail: `${g.moneyline.spreadHint} · ties push`,
    probability: g.moneyline.probability,
    fairOdds: g.moneyline.fairOdds,
    marketOdds: g.moneyline.marketOdds,
  };
}

function fgMlLeg(g: GameProjection): ParlayLeg {
  return {
    id: `fgml-${g.gamePk}`,
    gamePk: g.gamePk,
    title: `${g.fgMoneyline.team} ML vs ${g.fgMoneyline.opponent}`,
    detail: `${g.fgMoneyline.spreadHint} · extras included`,
    probability: g.fgMoneyline.probability,
    fairOdds: g.fgMoneyline.fairOdds,
    marketOdds: g.fgMoneyline.marketOdds,
  };
}

function propLeg(p: PropPick, g: GameProjection): ParlayLeg {
  const matchup = p.matchup || `${g.awayAbbr} @ ${g.homeAbbr}`;
  const hasClub =
    p.label.includes(g.awayAbbr) || p.label.includes(g.homeAbbr) || Boolean(p.teamAbbr && p.label.includes(p.teamAbbr));
  return {
    id: p.id,
    gamePk: g.gamePk,
    title: hasClub ? p.label : `${p.label} · ${matchup}`,
    detail: matchup,
    probability: p.probability,
    fairOdds: p.fairOdds,
    marketOdds: p.marketOdds,
  };
}

function f5Total(g: GameProjection) {
  return g.props.find((p) => p.kind === "f5_total");
}

function fgTotal(g: GameProjection) {
  return g.props.find((p) => p.kind === "fg_total");
}

const PROB_CUT = 0.6;
const TREND_FLOOR = 0.45;

function hotLineup(l: GameProjection["homeLineup"]) {
  return l.l7Ops - l.ops >= 0.025;
}
function coldLineup(l: GameProjection["homeLineup"]) {
  return l.ops - l.l7Ops >= 0.025;
}
function fading(sp: PitcherSnapshot | null) {
  return Boolean(sp && sp.recentStarts > 0 && sp.recentEra - sp.era >= 0.35);
}
function rolling(sp: PitcherSnapshot | null) {
  return Boolean(sp && sp.recentStarts > 0 && sp.era - sp.recentEra >= 0.35);
}

function mlTrend(g: GameProjection): string | null {
  const home = g.moneyline.isHome;
  if (home) {
    if (fading(g.awayPitcher)) return `${g.awayAbbr} starter ERA up`;
    if (rolling(g.homePitcher)) return `${g.homeAbbr} starter rolling`;
    if (hotLineup(g.homeLineup)) return `${g.homeAbbr} L7 OPS up`;
  } else {
    if (fading(g.homePitcher)) return `${g.homeAbbr} starter ERA up`;
    if (rolling(g.awayPitcher)) return `${g.awayAbbr} starter rolling`;
    if (hotLineup(g.awayLineup)) return `${g.awayAbbr} L7 OPS up`;
  }
  return null;
}

function propTrend(p: PropPick, g: GameProjection): string | null {
  const away = p.teamAbbr === g.awayAbbr;
  const home = p.teamAbbr === g.homeAbbr;
  if (p.kind === "f5_total" || p.kind === "fg_total") {
    if (p.side === "over") {
      if (g.parkFactor >= 1.04) return `Hitter park (${g.parkFactor.toFixed(2)})`;
      if (fading(g.homePitcher) && fading(g.awayPitcher)) return "Both starters getting hit";
      if (hotLineup(g.awayLineup) && hotLineup(g.homeLineup)) return "Both lineups hot L7";
    }
    if (p.side === "under") {
      if (g.parkFactor <= 0.96) return `Pitcher park (${g.parkFactor.toFixed(2)})`;
      if (rolling(g.homePitcher) && rolling(g.awayPitcher)) return "Both starters rolling";
      if (coldLineup(g.awayLineup) && coldLineup(g.homeLineup)) return "Both lineups cold L7";
    }
  }
  if (p.kind === "f5_team_runs") {
    if (p.side === "over") {
      if (away && hotLineup(g.awayLineup)) return `${g.awayAbbr} L7 OPS ${g.awayLineup.l7Ops.toFixed(3)}`;
      if (home && hotLineup(g.homeLineup)) return `${g.homeAbbr} L7 OPS ${g.homeLineup.l7Ops.toFixed(3)}`;
      if (away && fading(g.homePitcher)) return `${g.homeAbbr} starter ERA up`;
      if (home && fading(g.awayPitcher)) return `${g.awayAbbr} starter ERA up`;
    }
    if (p.side === "under") {
      if (away && coldLineup(g.awayLineup)) return `${g.awayAbbr} L7 OPS down`;
      if (home && coldLineup(g.homeLineup)) return `${g.homeAbbr} L7 OPS down`;
      if (away && rolling(g.homePitcher)) return `${g.homeAbbr} starter rolling`;
      if (home && rolling(g.awayPitcher)) return `${g.awayAbbr} starter rolling`;
    }
  }
  if (p.kind === "pitcher_ks") {
    if (p.side === "over") {
      if (away && rolling(g.awayPitcher)) return `${g.awayAbbr} starter rolling`;
      if (home && rolling(g.homePitcher)) return `${g.homeAbbr} starter rolling`;
    }
    if (p.side === "under") {
      if (away && fading(g.awayPitcher)) return `${g.awayAbbr} starter ERA up`;
      if (home && fading(g.homePitcher)) return `${g.homeAbbr} starter ERA up`;
    }
  }
  if (p.kind === "player_hits" && p.side === "over") {
    if (away && hotLineup(g.awayLineup)) return `${g.awayAbbr} L7 OPS up`;
    if (home && hotLineup(g.homeLineup)) return `${g.homeAbbr} L7 OPS up`;
  }
  if (p.kind === "player_hr" || p.kind === "f5_team_hr" || p.kind === "f5_hrs") {
    if (p.side === "over") {
      if (g.parkFactor >= 1.04) return `Hitter park (${g.parkFactor.toFixed(2)})`;
      if (away && hotLineup(g.awayLineup)) return `${g.awayAbbr} L7 OPS up`;
      if (home && hotLineup(g.homeLineup)) return `${g.homeAbbr} L7 OPS up`;
    }
  }
  return null;
}

type RankedPick = { leg: ParlayLeg; why: string; probability: number };

function bestPicksForGame(g: GameProjection, limit = 6): RankedPick[] {
  const rows: RankedPick[] = [];
  const take = (leg: ParlayLeg, trend: string | null) => {
    if (leg.probability >= PROB_CUT) {
      rows.push({ leg, probability: leg.probability, why: trend ?? "Model ≥ 60%" });
      return;
    }
    if (trend && leg.probability >= TREND_FLOOR) {
      rows.push({ leg, probability: leg.probability, why: trend });
    }
  };
  take(mlLeg(g), mlTrend(g));
  take(fgMlLeg(g), mlTrend(g));
  for (const p of g.props) take(propLeg(p, g), propTrend(p, g));
  const seen = new Set<string>();
  return rows
    .filter((r) => {
      if (seen.has(r.leg.id)) return false;
      seen.add(r.leg.id);
      return true;
    })
    .sort((a, b) => b.probability - a.probability)
    .slice(0, limit);
}

function cardProps(g: GameProjection) {
  const headline = new Set([
    `f5ml-${g.gamePk}`,
    `${g.gamePk}-f5tot`,
    `fgml-${g.gamePk}`,
    `${g.gamePk}-fgtot`,
  ]);
  return bestPicksForGame(g, 8).filter((r) => !headline.has(r.leg.id));
}

function SpLine({
  sp,
  fallback,
  onTeam,
}: {
  sp: PitcherSnapshot | null;
  fallback: string;
  onTeam?: () => void;
}) {
  if (!sp) {
    return <span className="text-muted-foreground">{fallback}</span>;
  }
  return (
    <span>
      {sp.name}{" "}
      <button
        type="button"
        onClick={onTeam}
        className="text-muted-foreground underline decoration-border underline-offset-2 hover:text-foreground hover:decoration-foreground"
      >
        ({sp.teamAbbr})
      </button>{" "}
      <span className="text-muted-foreground">
        {sp.hand} · {sp.era.toFixed(2)} ERA
        {sp.recentStarts > 0 ? ` · L${sp.recentStarts} ${sp.recentEra.toFixed(2)}` : ""}
      </span>
    </span>
  );
}

function WinBar({ game, book }: { game: GameProjection; book: "f5" | "fg" }) {
  if (book === "fg") {
    const away = game.fgAwayWinProb;
    const home = game.fgHomeWinProb;
    return (
      <div>
        <div className="mb-1.5 flex justify-between text-xs text-muted-foreground">
          <span>
            {game.awayAbbr} {formatPct(away)}
          </span>
          <span>
            {game.homeAbbr} {formatPct(home)}
          </span>
        </div>
        <div className="flex h-1.5 overflow-hidden rounded-full bg-border">
          <div className="h-full bg-muted-foreground" style={{ width: `${away * 100}%` }} />
          <div className="h-full bg-primary" style={{ width: `${home * 100}%` }} />
        </div>
      </div>
    );
  }
  const away = game.f5AwayLeadProb;
  const tie = game.f5TieProb;
  const home = game.f5HomeLeadProb;
  return (
    <div>
      <div className="mb-1.5 flex justify-between text-xs text-muted-foreground">
        <span>
          {game.awayAbbr} {formatPct(away)}
        </span>
        <span className="font-mono tabular-nums">tie {formatPct(tie)}</span>
        <span>
          {game.homeAbbr} {formatPct(home)}
        </span>
      </div>
      <div className="flex h-1.5 overflow-hidden rounded-full bg-border">
        <div className="h-full bg-muted-foreground" style={{ width: `${away * 100}%` }} />
        <div className="h-full bg-border" style={{ width: `${tie * 100}%` }} />
        <div className="h-full bg-primary" style={{ width: `${home * 100}%` }} />
      </div>
    </div>
  );
}

function MarketRow({
  kicker,
  title,
  detail,
  probability,
  fairOdds,
  marketOdds,
  edge,
  leg,
}: {
  kicker: string;
  title: string;
  detail?: string;
  probability: number;
  fairOdds: number;
  marketOdds: number;
  edge: number;
  leg: ParlayLeg;
}) {
  return (
    <div className="flex flex-col gap-2 border-t border-border py-3 first:border-t-0 sm:flex-row sm:items-center sm:justify-between sm:gap-3">
      <div className="min-w-0">
        <p className="text-xs uppercase tracking-wide text-muted-foreground">{kicker}</p>
        <p className="mt-0.5 text-sm">{title}</p>
        <p className="mt-0.5 font-mono text-base font-medium tabular-nums">
          {formatPct(probability)} · <Odds value={fairOdds} /> / <Odds value={marketOdds} />
        </p>
        {detail && <p className="mt-0.5 text-xs text-muted-foreground">{detail}</p>}
      </div>
      <AddLegButton leg={leg} edge={edge} />
    </div>
  );
}

function TeamAbbr({
  abbr,
  onClick,
}: {
  abbr: string;
  onClick?: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="underline decoration-border underline-offset-2 hover:text-foreground hover:decoration-foreground"
      title={`Open ${abbr} stats`}
    >
      {abbr}
    </button>
  );
}

function CompactMarket({ pick }: { pick: RankedPick }) {
  return (
    <div className="flex flex-col gap-2 border-t border-border py-2.5 first:border-t-0 first:pt-0 sm:flex-row sm:items-center sm:justify-between sm:gap-3">
      <div className="min-w-0">
        <p className="text-sm leading-snug">{pick.leg.title}</p>
        <p className="font-mono text-sm font-medium tabular-nums">
          {formatPct(pick.probability)} · <Odds value={pick.leg.fairOdds} />
        </p>
        <p className="text-xs text-muted-foreground">{pick.why}</p>
      </div>
      <AddLegButton leg={pick.leg} />
    </div>
  );
}

function CardFold({
  label,
  count,
  open,
  onToggle,
  children,
}: {
  label: string;
  count?: number;
  open: boolean;
  onToggle: () => void;
  children: ReactNode;
}) {
  return (
    <div className="border-t border-border">
      <button
        type="button"
        className="flex min-h-11 w-full items-center justify-between gap-3 py-2 text-left text-sm text-muted-foreground transition-colors duration-[var(--motion-quick)] hover:text-foreground"
        aria-expanded={open}
        onClick={onToggle}
      >
        <span>{label}</span>
        <span className="flex items-center gap-2">
          {count != null && <span className="font-mono tabular-nums">{count}</span>}
          <ChevronDown
            className={cn(
              "size-4 transition-transform duration-[var(--motion-quick)] ease-[var(--ease-out)]",
              open && "rotate-180",
            )}
          />
        </span>
      </button>
      {open && <div className="pb-1">{children}</div>}
    </div>
  );
}

function CompactLineups({
  game,
  book,
  onOpenTeam,
}: {
  game: GameProjection;
  book: "f5" | "fg";
  onOpenTeam: (teamId: number, gamePk: number) => void;
}) {
  const line = (abbr: string, lineup: GameProjection["homeLineup"], teamId: number) => (
    <button
      type="button"
      onClick={() => onOpenTeam(teamId, game.gamePk)}
      className="min-h-11 text-left text-xs font-mono tabular-nums text-muted-foreground hover:text-foreground"
    >
      <span className="text-foreground">{abbr}</span>
      {book === "fg"
        ? `  OPS ${lineup.ops.toFixed(3)} · ${lineup.runsPerGame.toFixed(1)} R/G · ${lineup.hrPerGame.toFixed(1)} HR/G`
        : `  OPS ${lineup.ops.toFixed(3)} · L7 ${lineup.l7Ops.toFixed(3)} · HRR ${(lineup.hrRate * 100).toFixed(1)}%`}
    </button>
  );
  return (
    <div className="flex flex-col gap-0.5 sm:flex-row sm:gap-6">
      {line(game.awayAbbr, game.awayLineup, game.awayId)}
      {line(game.homeAbbr, game.homeLineup, game.homeId)}
    </div>
  );
}

function GameCard({
  game,
  onOpenTeam,
}: {
  game: GameProjection;
  onOpenTeam: (teamId: number, gamePk: number) => void;
}) {
  const [book, setBook] = useState<"f5" | "fg">("f5");
  const [openF5, setOpenF5] = useState(false);
  const [openFg, setOpenFg] = useState(false);
  const [openProps, setOpenProps] = useState(false);
  const [openFactors, setOpenFactors] = useState(false);
  const time = formatFirstPitch(game.gameDate);
  const ml = game.moneyline;
  const fgMl = game.fgMoneyline;
  const tot = f5Total(game);
  const fgTot = fgTotal(game);
  const picks = useMemo(() => cardProps(game), [game]);
  const headline = book === "f5" ? ml : fgMl;
  const showHeadline = book === "f5" ? !openF5 : !openFg;
  const favPct = headline.probability;

  return (
    <Card>
      <CardHeader>
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0">
            <p className="text-xs uppercase tracking-wide text-muted-foreground">
              {time} · {game.venue}
            </p>
            <div className="mt-1 flex flex-wrap items-baseline gap-x-3 gap-y-1">
              <CardTitle className="text-xl sm:text-2xl">
                <TeamAbbr abbr={game.awayAbbr} onClick={() => onOpenTeam(game.awayId, game.gamePk)} />{" "}
                <span className="font-sans text-base font-normal text-muted-foreground">at</span>{" "}
                <TeamAbbr abbr={game.homeAbbr} onClick={() => onOpenTeam(game.homeId, game.gamePk)} />
              </CardTitle>
              <p className="font-display text-xl font-medium tabular-nums tracking-tight sm:text-2xl">
                {formatPct(favPct)}
              </p>
            </div>
            <CardDescription className="mt-1 space-y-0.5 text-xs">
              <span className="block">
                <SpLine
                  sp={game.awayPitcher}
                  fallback={game.awaySp ?? "Away SP TBD"}
                  onTeam={() => onOpenTeam(game.awayId, game.gamePk)}
                />
              </span>
              <span className="block">
                <SpLine
                  sp={game.homePitcher}
                  fallback={game.homeSp ?? "Home SP TBD"}
                  onTeam={() => onOpenTeam(game.homeId, game.gamePk)}
                />
              </span>
            </CardDescription>
          </div>
          <Badge variant="outline">{game.status}</Badge>
        </div>
      </CardHeader>
      <CardContent className="flex flex-col gap-4">
        <div className="flex flex-wrap items-center gap-1">
          <Button
            size="sm"
            variant={book === "f5" ? "default" : "ghost"}
            onClick={() => setBook("f5")}
            aria-pressed={book === "f5"}
            className="min-h-11"
          >
            F5
          </Button>
          <Button
            size="sm"
            variant={book === "fg" ? "default" : "ghost"}
            onClick={() => setBook("fg")}
            aria-pressed={book === "fg"}
            className="min-h-11"
          >
            Full game
          </Button>
        </div>
        <WinBar game={game} book={book} />
        {showHeadline && (
          <MarketRow
            kicker={book === "f5" ? "F5 moneyline" : "Full game moneyline"}
            title={headline.spreadHint}
            probability={headline.probability}
            fairOdds={headline.fairOdds}
            marketOdds={headline.marketOdds}
            edge={headline.edge}
            leg={book === "f5" ? mlLeg(game) : fgMlLeg(game)}
          />
        )}
        <CompactLineups game={game} book={book} onOpenTeam={onOpenTeam} />
        <div>
          <CardFold
            label="F5 markets"
            count={1 + (tot ? 1 : 0)}
            open={openF5}
            onToggle={() => setOpenF5((v) => !v)}
          >
            <MarketRow
              kicker="F5 moneyline"
              title={ml.spreadHint}
              detail={ml.reason}
              probability={ml.probability}
              fairOdds={ml.fairOdds}
              marketOdds={ml.marketOdds}
              edge={ml.edge}
              leg={mlLeg(game)}
            />
            {tot && (
              <MarketRow
                kicker="F5 over/under"
                title={tot.label}
                detail={`Proj ${game.expectedF5Total.toFixed(1)} (${game.awayAbbr} ${game.expectedF5AwayRuns.toFixed(1)}–${game.homeAbbr} ${game.expectedF5HomeRuns.toFixed(1)})`}
                probability={tot.probability}
                fairOdds={tot.fairOdds}
                marketOdds={tot.marketOdds}
                edge={tot.edge}
                leg={propLeg(tot, game)}
              />
            )}
          </CardFold>
          <CardFold
            label="Full game markets"
            count={1 + (fgTot ? 1 : 0)}
            open={openFg}
            onToggle={() => setOpenFg((v) => !v)}
          >
            <MarketRow
              kicker="Full game moneyline"
              title={fgMl.spreadHint}
              detail={fgMl.reason}
              probability={fgMl.probability}
              fairOdds={fgMl.fairOdds}
              marketOdds={fgMl.marketOdds}
              edge={fgMl.edge}
              leg={fgMlLeg(game)}
            />
            {fgTot && (
              <MarketRow
                kicker="Full game over/under"
                title={fgTot.label}
                detail={`Proj ${game.expectedFgTotal.toFixed(1)} (${game.awayAbbr} ${game.expectedFgAwayRuns.toFixed(1)}–${game.homeAbbr} ${game.expectedFgHomeRuns.toFixed(1)})`}
                probability={fgTot.probability}
                fairOdds={fgTot.fairOdds}
                marketOdds={fgTot.marketOdds}
                edge={fgTot.edge}
                leg={propLeg(fgTot, game)}
              />
            )}
          </CardFold>
          <CardFold
            label="Best props"
            count={picks.length}
            open={openProps}
            onToggle={() => setOpenProps((v) => !v)}
          >
            {picks.length === 0 ? (
              <p className="py-2 text-sm text-muted-foreground">
                No 60%+ or trend-aligned props for this matchup.
              </p>
            ) : (
              picks.map((pick) => <CompactMarket key={pick.leg.id} pick={pick} />)
            )}
          </CardFold>
          <CardFold label="Model factors" open={openFactors} onToggle={() => setOpenFactors((v) => !v)}>
            <ul className="space-y-1 pb-2 text-sm">
              {game.factors.map((f) => (
                <li key={f.label} className="flex justify-between gap-3">
                  <span className="text-muted-foreground">{f.label}</span>
                  <span className="font-mono tabular-nums">{f.value}</span>
                </li>
              ))}
            </ul>
          </CardFold>
        </div>
      </CardContent>
    </Card>
  );
}

const KIND_LABEL: Record<PropKind, string> = {
  f5_total: "F5 runs",
  f5_team_runs: "Team runs",
  player_hits: "Player hits",
  f5_hrs: "F5 HRs",
  f5_team_hr: "Team HR",
  pitcher_ks: "Starter Ks",
  player_hr: "Player HR",
  fg_total: "Game runs",
};

const MARKET_FILTERS: { id: "all" | "ml" | "runs" | "hits" | "hr" | "ks"; label: string }[] = [
  { id: "all", label: "All" },
  { id: "ml", label: "ML" },
  { id: "runs", label: "Runs" },
  { id: "hits", label: "Hits" },
  { id: "hr", label: "HR" },
  { id: "ks", label: "Ks" },
];

function kindGroup(kind: PropKind | "f5_ml" | "fg_ml"): "ml" | "runs" | "hits" | "hr" | "ks" {
  if (kind === "f5_ml" || kind === "fg_ml") return "ml";
  if (kind === "pitcher_ks") return "ks";
  if (kind === "player_hits") return "hits";
  if (kind === "f5_hrs" || kind === "f5_team_hr" || kind === "player_hr") return "hr";
  return "runs";
}

function MarketsBoard({ games }: { games: GameProjection[] }) {
  const [filter, setFilter] = useState<(typeof MARKET_FILTERS)[number]["id"]>("all");
  const ranked = useMemo(() => {
    const rows = games.flatMap((g) => {
      const matchup = `${g.awayAbbr} @ ${g.homeAbbr}`;
      const mlRows = [
        {
          id: `f5ml-${g.gamePk}`,
          game: g,
          kind: "f5_ml" as const,
          kindLabel: "F5 ML",
          label: `${g.moneyline.spreadHint} vs ${g.moneyline.opponent}`,
          reason: g.moneyline.reason,
          matchup,
          probability: g.moneyline.probability,
          fairOdds: g.moneyline.fairOdds,
          marketOdds: g.moneyline.marketOdds,
          edge: g.moneyline.edge,
          leg: mlLeg(g),
        },
        {
          id: `fgml-${g.gamePk}`,
          game: g,
          kind: "fg_ml" as const,
          kindLabel: "Game ML",
          label: `${g.fgMoneyline.spreadHint} vs ${g.fgMoneyline.opponent}`,
          reason: g.fgMoneyline.reason,
          matchup,
          probability: g.fgMoneyline.probability,
          fairOdds: g.fgMoneyline.fairOdds,
          marketOdds: g.fgMoneyline.marketOdds,
          edge: g.fgMoneyline.edge,
          leg: fgMlLeg(g),
        },
      ];
      const propRows = g.props.map((p) => ({
        id: p.id,
        game: g,
        kind: p.kind,
        kindLabel: KIND_LABEL[p.kind],
        label: p.label,
        reason: p.reason,
        matchup: p.matchup || matchup,
        probability: p.probability,
        fairOdds: p.fairOdds,
        marketOdds: p.marketOdds,
        edge: p.edge,
        leg: propLeg(p, g),
      }));
      return [...mlRows, ...propRows];
    });
    const filtered = filter === "all" ? rows : rows.filter((r) => kindGroup(r.kind) === filter);
    return filtered.sort((a, b) => b.edge - a.edge);
  }, [games, filter]);

  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap gap-1">
        {MARKET_FILTERS.map((f) => (
          <Button
            key={f.id}
            size="sm"
            variant={filter === f.id ? "default" : "ghost"}
            onClick={() => setFilter(f.id)}
          >
            {f.label}
          </Button>
        ))}
      </div>
      <div className="overflow-x-auto rounded-xl border border-border">
        <table className="w-full min-w-[720px] text-left text-sm">
          <thead className="bg-secondary text-xs uppercase tracking-wide text-muted-foreground">
            <tr>
              <th className="px-4 py-3 font-medium">Market</th>
              <th className="px-4 py-3 font-medium">Type</th>
              <th className="px-4 py-3 font-medium">Matchup</th>
              <th className="px-4 py-3 font-medium">Prob</th>
              <th className="px-4 py-3 font-medium">Fair</th>
              <th className="px-4 py-3 font-medium">Book</th>
              <th className="px-4 py-3 font-medium">Edge</th>
              <th className="px-4 py-3 font-medium" />
            </tr>
          </thead>
          <tbody>
            {ranked.map((row) => (
              <tr key={row.id} className="border-t border-border">
                <td className="px-4 py-3">
                  <div className="font-medium">{row.label}</div>
                  <div className="text-xs text-muted-foreground">{row.reason}</div>
                </td>
                <td className="px-4 py-3">
                  <Badge variant="outline">{row.kindLabel}</Badge>
                </td>
                <td className="px-4 py-3 whitespace-nowrap text-muted-foreground">{row.matchup}</td>
                <td className="px-4 py-3 font-mono tabular-nums">{formatPct(row.probability)}</td>
                <td className="px-4 py-3 font-mono tabular-nums">{formatDecimal(row.fairOdds)}</td>
                <td className="px-4 py-3 font-mono tabular-nums">{formatDecimal(row.marketOdds)}</td>
                <td className="px-4 py-3">
                  <EdgeBadge edge={row.edge} />
                </td>
                <td className="px-4 py-3">
                  <AddLegButton leg={row.leg} />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

const REVEAL_PX = 88;
const LOCK_PX = 10;
const COMMIT_RATIO = 0.38;
const FLICK_PX_MS = 0.55;

function prefersReducedMotion() {
  if (typeof window === "undefined") return false;
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

function SwipeRemoveRow({
  label,
  onRemove,
  children,
}: {
  label: string;
  onRemove: () => void;
  children: ReactNode;
}) {
  const panelRef = useRef<HTMLDivElement>(null);
  const onRemoveRef = useRef(onRemove);
  onRemoveRef.current = onRemove;
  const openRef = useRef(false);
  const leavingRef = useRef(false);
  const dragDx = useRef(0);
  const timeoutRef = useRef<number | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [open, setOpen] = useState(false);
  const [exiting, setExiting] = useState(false);

  const setPanelX = (x: number) => {
    dragDx.current = x;
    const node = panelRef.current;
    if (node) {
      node.style.transform = x ? `translate3d(${x}px,0,0)` : "translate3d(0,0,0)";
    }
  };

  const commitRemove = () => {
    if (leavingRef.current) return;
    leavingRef.current = true;
    openRef.current = false;
    setOpen(false);
    setIsDragging(false);
    if (prefersReducedMotion()) {
      onRemoveRef.current();
      return;
    }
    setExiting(true);
    const node = panelRef.current;
    if (node) node.style.transform = "translate3d(100%,0,0)";
    timeoutRef.current = window.setTimeout(() => onRemoveRef.current(), 250);
  };

  useEffect(() => {
    openRef.current = open;
    if (!isDragging && !leavingRef.current) {
      setPanelX(open ? REVEAL_PX : 0);
    }
  }, [open, isDragging]);

  useEffect(() => {
    return () => {
      if (timeoutRef.current != null) window.clearTimeout(timeoutRef.current);
    };
  }, []);

  useEffect(() => {
    const el = panelRef.current;
    if (!el) return;

    let startX = 0;
    let startY = 0;
    let lastX = 0;
    let lastT = 0;
    let vel = 0;
    let base = 0;
    let dragging = false;
    let axis: "undecided" | "x" | "y" = "undecided";
    let mode: "none" | "pointer" | "touch" = "none";
    let pointerId: number | null = null;

    const ignored = (target: EventTarget | null) =>
      target instanceof Element && Boolean(target.closest("[data-swipe-ignore]"));

    const begin = (e: Event, x: number, y: number, source: "pointer" | "touch") => {
      if (leavingRef.current) return;
      if (ignored(e.target)) return;
      if (mode === "touch" && source === "pointer") return;
      if (source === "touch") mode = "touch";
      else if (mode === "none") mode = "pointer";
      dragging = true;
      axis = "undecided";
      startX = x;
      startY = y;
      lastX = x;
      lastT = performance.now();
      vel = 0;
      base = openRef.current ? REVEAL_PX : 0;
      setPanelX(base);
      setIsDragging(true);
    };

    const move = (x: number, y: number, prevent?: () => void) => {
      if (!dragging || leavingRef.current) return;
      const mx = x - startX;
      const my = y - startY;
      const now = performance.now();
      const dt = Math.max(1, now - lastT);
      vel = (x - lastX) / dt;
      lastX = x;
      lastT = now;

      if (axis === "undecided") {
        if (Math.abs(mx) < LOCK_PX && Math.abs(my) < LOCK_PX) return;
        axis = Math.abs(mx) > Math.abs(my) * 1.15 ? "x" : "y";
        if (axis === "y") {
          dragging = false;
          mode = "none";
          pointerId = null;
          setIsDragging(false);
          setPanelX(openRef.current ? REVEAL_PX : 0);
          return;
        }
      }
      if (axis !== "x") return;
      prevent?.();
      const width = el.getBoundingClientRect().width;
      setPanelX(Math.min(width, Math.max(0, base + mx)));
    };

    const blockGhostClick = () => {
      const block = (ev: Event) => {
        ev.preventDefault();
        ev.stopPropagation();
      };
      document.addEventListener("click", block, true);
      window.setTimeout(() => document.removeEventListener("click", block, true), 400);
    };

    const settle = () => {
      if (!dragging) return;
      dragging = false;
      setIsDragging(false);
      const width = el.getBoundingClientRect().width;
      const x = dragDx.current;
      const idle = performance.now() - lastT;
      const liveVel = idle > 80 ? 0 : vel;
      const flicked = liveVel > FLICK_PX_MS;
      const flickedBack = liveVel < -FLICK_PX_MS * 0.8;
      if (axis === "undecided") {
        if (openRef.current) {
          openRef.current = false;
          setOpen(false);
          setPanelX(0);
        }
        axis = "undecided";
        mode = "none";
        pointerId = null;
        return;
      }
      if (axis === "x" && (x > width * COMMIT_RATIO || (flicked && x > 64))) {
        blockGhostClick();
        commitRemove();
      } else if (axis === "x" && !flickedBack && x >= REVEAL_PX * 0.55) {
        openRef.current = true;
        setOpen(true);
        setPanelX(REVEAL_PX);
      } else {
        openRef.current = false;
        setOpen(false);
        setPanelX(0);
      }
      axis = "undecided";
      mode = "none";
      pointerId = null;
    };

    const onPointerDown = (e: PointerEvent) => {
      if (e.button !== 0) return;
      pointerId = e.pointerId;
      begin(e, e.clientX, e.clientY, "pointer");
      if (mode === "pointer" && e.pointerType === "mouse") {
        try {
          el.setPointerCapture(e.pointerId);
        } catch {
          /* capture unsupported */
        }
      }
    };
    const onPointerMove = (e: PointerEvent) => {
      if (mode !== "pointer") return;
      if (pointerId != null && e.pointerId !== pointerId) return;
      move(e.clientX, e.clientY);
    };
    const onPointerUp = (e: PointerEvent) => {
      if (mode !== "pointer") return;
      if (pointerId != null && e.pointerId !== pointerId) return;
      settle();
    };
    const onPointerCancel = () => {
      if (mode !== "pointer") return;
      settle();
    };

    const onTouchStart = (e: TouchEvent) => {
      if (e.touches.length !== 1) {
        if (dragging) settle();
        return;
      }
      const t = e.touches[0];
      begin(e, t.clientX, t.clientY, "touch");
    };
    const onTouchMove = (e: TouchEvent) => {
      if (e.touches.length !== 1) return;
      if (mode !== "touch") {
        if (dragging) mode = "touch";
        else return;
      }
      const t = e.touches[0];
      move(t.clientX, t.clientY, () => {
        if (e.cancelable) e.preventDefault();
      });
    };
    const onTouchEnd = (e: TouchEvent) => {
      if (mode !== "touch") return;
      if (axis === "x" && e.cancelable) e.preventDefault();
      settle();
    };

    el.addEventListener("pointerdown", onPointerDown);
    el.addEventListener("pointermove", onPointerMove);
    el.addEventListener("pointerup", onPointerUp);
    el.addEventListener("pointercancel", onPointerCancel);
    el.addEventListener("touchstart", onTouchStart, { passive: true });
    el.addEventListener("touchmove", onTouchMove, { passive: false });
    el.addEventListener("touchend", onTouchEnd);
    el.addEventListener("touchcancel", onTouchEnd);

    return () => {
      el.removeEventListener("pointerdown", onPointerDown);
      el.removeEventListener("pointermove", onPointerMove);
      el.removeEventListener("pointerup", onPointerUp);
      el.removeEventListener("pointercancel", onPointerCancel);
      el.removeEventListener("touchstart", onTouchStart);
      el.removeEventListener("touchmove", onTouchMove);
      el.removeEventListener("touchend", onTouchEnd);
      el.removeEventListener("touchcancel", onTouchEnd);
    };
  }, []);

  return (
    <div className="parlay-leg rounded-lg border border-border">
      <button
        type="button"
        className="parlay-leg-rail"
        data-swipe-ignore
        tabIndex={open ? 0 : -1}
        aria-hidden={!open}
        aria-label={`Remove ${label}`}
        onClick={commitRemove}
      >
        Remove
      </button>
      <div
        ref={panelRef}
        className={cn("parlay-leg-panel", isDragging && "is-dragging", exiting && "is-leaving")}
      >
        <div className="p-3">{children}</div>
      </div>
    </div>
  );
}

type SearchGroupId = "games" | "players" | "markets";

type SearchHit = {
  id: string;
  group: SearchGroupId;
  title: string;
  context: string;
  haystack: string;
  probability: number;
  featured: number;
  leg: ParlayLeg;
};

const PLAYER_KINDS = new Set<PropKind>(["player_hits", "player_hr", "pitcher_ks"]);
const SEARCH_PREVIEW = 4;

function normalizeQuery(s: string) {
  return s.toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
}

function isSubseq(needle: string, hay: string) {
  let i = 0;
  for (const c of hay) {
    if (c === needle[i]) i += 1;
    if (i === needle.length) return true;
  }
  return false;
}

function scoreMatch(query: string, haystack: string): number {
  const q = normalizeQuery(query);
  const h = normalizeQuery(haystack);
  if (!q) return 0;
  if (h.includes(q)) return 90 - Math.min(20, h.indexOf(q));
  const tokens = q.split(" ").filter(Boolean);
  if (tokens.length === 0) return 0;
  let s = 0;
  const words = h.split(" ");
  for (const t of tokens) {
    if (words.includes(t)) s += 40;
    else if (words.some((w) => w.startsWith(t))) s += 25;
    else if (h.includes(t)) s += 12;
    else if (t.length >= 3 && words.some((w) => isSubseq(t, w))) s += 8;
    else return 0;
  }
  return s / tokens.length;
}

function playerNameFromProp(p: PropPick): string {
  const taggedName = p.label.match(/^(.+?)\s+\(([A-Z]{2,3})\)/);
  if (taggedName) return taggedName[1];
  const cut = p.label.search(/\s+(Over|Under|to hit)\b/i);
  return cut > 0 ? p.label.slice(0, cut).trim() : p.label;
}

function buildSearchIndex(games: GameProjection[]): SearchHit[] {
  const hits: SearchHit[] = [];
  const playerBest = new Map<string, SearchHit>();

  games.forEach((g, gi) => {
    const matchup = `${g.awayAbbr} @ ${g.homeAbbr}`;
    const names = `${g.awayTeam} ${g.homeTeam} ${g.awayAbbr} ${g.homeAbbr}`;
    const roster = g.props
      .filter((p) => PLAYER_KINDS.has(p.kind))
      .map((p) => playerNameFromProp(p))
      .join(" ");
    const ml = mlLeg(g);
    hits.push({
      id: `game-${g.gamePk}`,
      group: "games",
      title: matchup,
      context: `${g.moneyline.team} F5 ML · ${formatPct(g.moneyline.probability)}`,
      haystack: `${names} ${g.awaySp ?? ""} ${g.homeSp ?? ""} ${g.venue} ${ml.title} ${roster}`,
      probability: g.moneyline.probability,
      featured: Math.abs(g.moneyline.edge) * 100 - gi * 0.01,
      leg: ml,
    });

    const pushMarket = (leg: ParlayLeg, extra: string) => {
      hits.push({
        id: leg.id,
        group: "markets",
        title: leg.title,
        context: `${matchup} · ${formatPct(leg.probability)}`,
        haystack: `${leg.title} ${names} ${extra}`,
        probability: leg.probability,
        featured: leg.probability,
        leg,
      });
    };
    pushMarket(ml, "f5 moneyline ml");
    pushMarket(fgMlLeg(g), "full game moneyline ml");

    for (const p of g.props) {
      const leg = propLeg(p, g);
      hits.push({
        id: p.id,
        group: "markets",
        title: p.label,
        context: `${p.matchup || matchup} · ${formatPct(p.probability)}`,
        haystack: `${p.label} ${p.matchup} ${p.kind} ${p.teamAbbr ?? ""} ${names}`,
        probability: p.probability,
        featured: p.probability,
        leg,
      });
      if (!PLAYER_KINDS.has(p.kind)) continue;
      const name = playerNameFromProp(p);
      const key = `${name}|${p.teamAbbr ?? ""}|${g.gamePk}`;
      const existing = playerBest.get(key);
      if (existing && p.probability <= existing.probability) continue;
      const rest = p.label.replace(name, "").replace(/^\s+\([A-Z]{2,3}\)\s*/, "").trim();
      playerBest.set(key, {
        id: `player-${key}`,
        group: "players",
        title: tagged(name, p.teamAbbr ?? g.homeAbbr),
        context: `${rest || p.label} · ${p.matchup || matchup}`,
        haystack: `${name} ${p.teamAbbr ?? ""} ${p.label} ${p.matchup} ${p.kind} ${names}`,
        probability: p.probability,
        featured: p.probability,
        leg,
      });
    }
  });

  hits.push(...playerBest.values());
  return hits;
}

function SearchRow({ hit }: { hit: SearchHit }) {
  return (
    <div className="flex min-h-11 items-center gap-3 border-t border-border py-2 first:border-t-0">
      <div className="min-w-0 flex-1">
        <p className="truncate text-sm font-medium">{hit.title}</p>
        <p className="truncate text-xs text-muted-foreground">{hit.context}</p>
      </div>
      <AddLegButton leg={hit.leg} label="Add" />
    </div>
  );
}

function SearchFold({
  label,
  count,
  open,
  onToggle,
  hits,
  expanded,
  onExpand,
}: {
  label: string;
  count: number;
  open: boolean;
  onToggle: () => void;
  hits: SearchHit[];
  expanded: boolean;
  onExpand: () => void;
}) {
  const shown = expanded ? hits.slice(0, 24) : hits.slice(0, SEARCH_PREVIEW);
  const hidden = hits.length - shown.length;
  return (
    <div className="border-t border-border">
      <button
        type="button"
        className="flex min-h-11 w-full items-center justify-between gap-3 px-5 py-2 text-left text-sm text-muted-foreground transition-colors duration-[var(--motion-quick)] hover:text-foreground"
        aria-expanded={open}
        onClick={onToggle}
      >
        <span>{label}</span>
        <span className="flex items-center gap-2">
          <span className="font-mono tabular-nums">{count}</span>
          <ChevronDown
            className={cn(
              "size-4 transition-transform duration-[var(--motion-quick)] ease-[var(--ease-out)]",
              open && "rotate-180",
            )}
          />
        </span>
      </button>
      {open && (
        <div className="px-5 pb-2">
          {hits.length === 0 ? (
            <p className="py-2 text-sm text-muted-foreground">No matches.</p>
          ) : (
            <>
              {shown.map((hit) => (
                <SearchRow key={hit.id} hit={hit} />
              ))}
              {hidden > 0 && (
                <button
                  type="button"
                  className="min-h-11 text-sm text-muted-foreground hover:text-foreground"
                  onClick={onExpand}
                >
                  Show {hidden} more
                </button>
              )}
            </>
          )}
        </div>
      )}
    </div>
  );
}

function ParlaySearch({ games }: { games: GameProjection[] }) {
  const [q, setQ] = useState("");
  const [open, setOpen] = useState<Record<SearchGroupId, boolean>>({
    games: true,
    players: true,
    markets: true,
  });
  const [more, setMore] = useState<Record<SearchGroupId, boolean>>({
    games: false,
    players: false,
    markets: false,
  });
  const index = useMemo(() => buildSearchIndex(games), [games]);

  useEffect(() => {
    setMore({ games: false, players: false, markets: false });
  }, [q]);

  const grouped = useMemo(() => {
    const typed = q.trim().length > 0;
    const by: Record<SearchGroupId, SearchHit[]> = { games: [], players: [], markets: [] };
    for (const hit of index) {
      if (typed) {
        const s = scoreMatch(q, hit.haystack);
        if (s <= 0) continue;
        by[hit.group].push({ ...hit, featured: s });
      } else {
        by[hit.group].push(hit);
      }
    }
    const sortHits = (rows: SearchHit[]) =>
      rows.sort((a, b) =>
        typed ? b.featured - a.featured || b.probability - a.probability : b.featured - a.featured,
      );
    sortHits(by.games);
    sortHits(by.players);
    sortHits(by.markets);
    if (!typed) {
      by.games = by.games.slice(0, 8);
      by.players = by.players.slice(0, 8);
      by.markets = by.markets.slice(0, 8);
    }
    return by;
  }, [index, q]);

  const toggle = (id: SearchGroupId) => setOpen((s) => ({ ...s, [id]: !s[id] }));

  return (
    <Card>
      <CardHeader>
        <CardTitle>Search</CardTitle>
        <CardDescription>
          {q.trim() ? "Matching this slate" : "Featured games and trending props"}
        </CardDescription>
        <div className="pt-2">
          <div className="relative">
            <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder="Search games, players, or markets."
              aria-label="Search games, players, or markets"
              className="pl-9"
            />
          </div>
        </div>
      </CardHeader>
      <CardContent className="max-h-[70vh] overflow-y-auto p-0 pb-2">
        <SearchFold
          label="Games"
          count={grouped.games.length}
          open={open.games}
          onToggle={() => toggle("games")}
          hits={grouped.games}
          expanded={more.games}
          onExpand={() => setMore((s) => ({ ...s, games: true }))}
        />
        <SearchFold
          label="Players"
          count={grouped.players.length}
          open={open.players}
          onToggle={() => toggle("players")}
          hits={grouped.players}
          expanded={more.players}
          onExpand={() => setMore((s) => ({ ...s, players: true }))}
        />
        <SearchFold
          label="Markets"
          count={grouped.markets.length}
          open={open.markets}
          onToggle={() => toggle("markets")}
          hits={grouped.markets}
          expanded={more.markets}
          onExpand={() => setMore((s) => ({ ...s, markets: true }))}
        />
      </CardContent>
    </Card>
  );
}

function ParlayBoard({ games }: { games: GameProjection[] }) {
  const legs = useParlay((s) => s.legs);
  const remove = useParlay((s) => s.remove);
  const clear = useParlay((s) => s.clear);
  const combined = combineParlay(legs);
  const [stake, setStake] = useState(10);

  return (
    <div className="mx-auto grid w-full max-w-6xl items-start gap-5 lg:grid-cols-5">
      <Card className="lg:col-span-3">
        <CardHeader>
          <div className="flex items-start justify-between gap-2">
            <div>
              <CardTitle>Parlay ticket</CardTitle>
              <CardDescription>{legs.length} legs · independent model</CardDescription>
            </div>
            {legs.length > 0 && (
              <Button size="sm" variant="ghost" onClick={clear}>
                <Trash2 />
                Clear
              </Button>
            )}
          </div>
        </CardHeader>
        <CardContent className="flex flex-col gap-4">
          <p className="text-sm leading-relaxed">{parlaySentence(legs)}</p>
          {legs.length === 0 ? (
            <p className="text-sm text-muted-foreground">No legs yet. Search a game, player, or market to add one.</p>
          ) : (
            <div className="flex flex-col gap-2">
              {legs.map((l) => (
                <SwipeRemoveRow key={l.id} label={l.title} onRemove={() => remove(l.id)}>
                  <div className="text-sm font-medium">{l.title}</div>
                  <div className="text-xs text-muted-foreground">{l.detail}</div>
                  <div className="mt-1 flex flex-wrap gap-3 font-mono text-xs tabular-nums text-muted-foreground">
                    <span>{formatDecimal(l.fairOdds)}</span>
                    <span>{formatPct(l.probability)}</span>
                    <span>${payoutOnStake(l.fairOdds, 1).toFixed(2)}</span>
                  </div>
                </SwipeRemoveRow>
              ))}
              <p className="text-xs text-muted-foreground">
                Swipe right to remove. A short swipe reveals the rail; a flick deletes.
              </p>
            </div>
          )}
          {legs.length > 0 && (
            <>
              <Separator />
              <div className="grid grid-cols-2 gap-3 text-sm">
                <div>
                  <p className="text-xs text-muted-foreground">Combined probability</p>
                  <p className="font-display text-2xl tabular-nums">
                    {formatPct(combined.probability)}
                  </p>
                </div>
                <div>
                  <p className="text-xs text-muted-foreground">Combined decimal odds</p>
                  <p className="font-display text-2xl tabular-nums">
                    {formatDecimal(combined.fairOdds)}
                  </p>
                </div>
              </div>
              <label className="text-sm">
                Stake
                <Input
                  type="number"
                  min={1}
                  value={stake}
                  onChange={(e) => setStake(Number(e.target.value) || 0)}
                  className="mt-1"
                />
              </label>
              <p className="text-sm">
                Fair payout{" "}
                <span className="font-mono tabular-nums">
                  ${payoutOnStake(combined.fairOdds, stake).toFixed(2)}
                </span>
                {" · "}
                synthetic book{" "}
                <span className="font-mono tabular-nums">
                  ${payoutOnStake(combined.marketOdds, stake).toFixed(2)}
                </span>
              </p>
            </>
          )}
        </CardContent>
      </Card>

      <div className="lg:col-span-2">
        <ParlaySearch games={games} />
      </div>
    </div>
  );
}

function TeamPicker({
  teams,
  teamId,
  games,
  onFocus,
}: {
  teams: SlatePayload["teams"];
  teamId: number | null;
  games: GameProjection[];
  onFocus: (next: TeamFocus) => void;
}) {
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState("");
  const rootRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const current = teams.find((t) => t.id === teamId);
  const filtered = useMemo(() => {
    const s = q.trim().toLowerCase();
    if (!s) return teams;
    return teams.filter(
      (t) => t.abbr.toLowerCase().includes(s) || t.name.toLowerCase().includes(s),
    );
  }, [teams, q]);

  useEffect(() => {
    if (!open) return;
    const onDoc = (e: MouseEvent) => {
      if (rootRef.current && !rootRef.current.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    document.addEventListener("mousedown", onDoc);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDoc);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  useEffect(() => {
    if (open) {
      setQ("");
      inputRef.current?.focus();
    }
  }, [open]);

  const pick = (id: number) => {
    const g = games.find((x) => x.homeId === id || x.awayId === id);
    onFocus({ teamId: id, gamePk: g?.gamePk ?? null });
    setOpen(false);
  };

  return (
    <div ref={rootRef} className="relative max-w-md">
      <Button
        type="button"
        variant="outline"
        className="w-full justify-between"
        aria-expanded={open}
        aria-haspopup="listbox"
        onClick={() => setOpen((v) => !v)}
      >
        <span className="truncate">
          {current ? (
            <>
              <span className="font-medium">{current.abbr}</span>
              <span className="text-muted-foreground"> · {current.name}</span>
            </>
          ) : (
            "Select a team"
          )}
        </span>
        <ChevronDown
          className={cn(
            "size-4 shrink-0 text-muted-foreground transition-transform duration-[var(--motion-quick)] ease-[var(--ease-out)]",
            open && "rotate-180",
          )}
        />
      </Button>
      {open && (
        <div className="absolute z-20 mt-1 w-full rounded-lg border border-border bg-card p-2 shadow-md">
          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              ref={inputRef}
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder="Search clubs"
              aria-label="Search clubs"
              className="pl-9"
            />
          </div>
          <ul role="listbox" className="mt-1 max-h-72 overflow-y-auto">
            {filtered.length === 0 ? (
              <li className="px-3 py-2 text-sm text-muted-foreground">No clubs match.</li>
            ) : (
              filtered.map((t) => {
                const on = t.id === teamId;
                return (
                  <li key={t.id} role="option" aria-selected={on}>
                    <button
                      type="button"
                      className={cn(
                        "flex min-h-11 w-full items-center justify-between gap-3 rounded-md px-3 text-left text-sm hover:bg-secondary",
                        on && "bg-secondary",
                      )}
                      onClick={() => pick(t.id)}
                    >
                      <span>
                        <span className="font-medium">{t.abbr}</span>
                        <span className="text-muted-foreground"> · {t.name}</span>
                      </span>
                      {on && <Check className="size-4 shrink-0" />}
                    </button>
                  </li>
                );
              })
            )}
          </ul>
        </div>
      )}
    </div>
  );
}

function StatGroup({
  title,
  stats,
}: {
  title: string;
  stats: { label: string; value: string }[];
}) {
  return (
    <div>
      <p className="text-xs uppercase tracking-wide text-muted-foreground">{title}</p>
      <div className="mt-2 grid grid-cols-2 gap-x-6 gap-y-3 sm:grid-cols-4">
        {stats.map((s) => (
          <div key={s.label}>
            <p className="text-xs text-muted-foreground">{s.label}</p>
            <p className="font-mono text-lg tabular-nums">{s.value}</p>
          </div>
        ))}
      </div>
    </div>
  );
}

function TeamBoard({
  games,
  teams,
  focus,
  onFocus,
}: {
  games: GameProjection[];
  teams: SlatePayload["teams"];
  focus: TeamFocus | null;
  onFocus: (next: TeamFocus) => void;
}) {
  const [roster, setRoster] = useState<"hitters" | "pitchers">("hitters");
  const teamId = focus?.teamId ?? games[0]?.awayId ?? teams[0]?.id ?? null;
  const query = useQuery({
    queryKey: ["team", teamId],
    queryFn: () => getTeam({ data: { teamId: teamId! } }),
    enabled: teamId != null,
  });

  const game =
    (focus?.gamePk ? games.find((g) => g.gamePk === focus.gamePk) : undefined) ??
    games.find((g) => g.homeId === teamId || g.awayId === teamId);
  const isHome = game?.homeId === teamId;
  const oppPitcher = game ? (isHome ? game.awayPitcher : game.homePitcher) : null;
  const park = game?.parkFactor ?? 1;
  const teamAbbr = query.data?.team.abbr ?? teams.find((t) => t.id === teamId)?.abbr ?? "";

  return (
    <div className="flex flex-col gap-5">
      <TeamPicker teams={teams} teamId={teamId} games={games} onFocus={onFocus} />

      {query.isPending && <Skeleton className="h-64" />}
      {query.isError && (
        <p className="text-sm text-muted-foreground">Could not load team stats.</p>
      )}
      {query.data && (
        <>
          <Card>
            <CardHeader>
              <CardTitle>
                {query.data.team.name}{" "}
                <span className="font-sans text-base font-normal text-muted-foreground">
                  {query.data.team.wins}-{query.data.team.losses}
                </span>
              </CardTitle>
              <CardDescription>
                {game
                  ? `${game.awayAbbr} @ ${game.homeAbbr} · vs ${
                      oppPitcher
                        ? tagged(oppPitcher.name, oppPitcher.teamAbbr)
                        : "TBD starter"
                    }`
                  : "Season lines. Pick a club from a game card to price vs tonight's starter."}
              </CardDescription>
            </CardHeader>
            <CardContent className="flex flex-col gap-5">
              <StatGroup
                title="Batting"
                stats={[
                  { label: "AVG", value: query.data.team.avg.toFixed(3) },
                  { label: "OPS", value: query.data.team.ops.toFixed(3) },
                  { label: "HRR", value: `${(query.data.team.hrRate * 100).toFixed(1)}%` },
                  { label: "H/G", value: query.data.team.hitsPerGame.toFixed(1) },
                ]}
              />
              <StatGroup
                title="Pitching"
                stats={[
                  { label: "HR/G", value: query.data.team.hrPerGame.toFixed(2) },
                  { label: "R/G", value: query.data.team.runsPerGame.toFixed(2) },
                  { label: "ERA", value: query.data.team.era.toFixed(2) },
                  { label: "K/9", value: query.data.team.kPerNine.toFixed(1) },
                ]}
              />
            </CardContent>
          </Card>

          <div className="overflow-hidden rounded-xl border border-border">
            <div className="flex gap-1 border-b border-border px-2 py-1">
              <Button
                size="sm"
                variant={roster === "hitters" ? "default" : "ghost"}
                onClick={() => setRoster("hitters")}
                className="min-h-11"
              >
                Hitters
              </Button>
              <Button
                size="sm"
                variant={roster === "pitchers" ? "default" : "ghost"}
                onClick={() => setRoster("pitchers")}
                className="min-h-11"
              >
                Pitchers
              </Button>
            </div>

            {roster === "hitters" && (
              <div className="overflow-x-auto">
                <table className="w-full min-w-[720px] text-left text-sm">
                <thead className="bg-secondary text-xs uppercase tracking-wide text-muted-foreground">
                  <tr>
                    <th className="px-4 py-3 font-medium">Hitter</th>
                    <th className="px-4 py-3 font-medium">AVG</th>
                    <th className="px-4 py-3 font-medium">H/G</th>
                    <th className="px-4 py-3 font-medium">Hits</th>
                    <th className="px-4 py-3 font-medium">HRR</th>
                    <th className="px-4 py-3 font-medium">P(HR)</th>
                    <th className="px-4 py-3 font-medium" />
                  </tr>
                </thead>
                <tbody>
                  {query.data.hitters.map((h) => {
                    const pHr = playerHrProb(
                      h.homeRuns,
                      h.pa,
                      h.games,
                      park,
                      oppPitcher?.hrPerNine ?? 1.15,
                    );
                    const hitProj = playerHitProjection(
                      h.avg,
                      h.pa,
                      h.games,
                      park,
                      oppPitcher?.whip ?? 1.28,
                    );
                    const hrLeg = game ? hitterHrLeg(h, teamAbbr, game, pHr) : null;
                    const hitsLeg = game ? hitterHitsLeg(h, teamAbbr, game, hitProj) : null;
                    return (
                      <tr key={h.id} className="border-t border-border">
                        <td className="px-4 py-3 font-medium">
                          {tagged(h.name, teamAbbr)}
                        </td>
                        <td className="px-4 py-3 font-mono tabular-nums">{h.avg.toFixed(3)}</td>
                        <td className="px-4 py-3 font-mono tabular-nums">{h.hitsPerGame.toFixed(2)}</td>
                        <td className="px-4 py-3">
                            <p className="font-mono tabular-nums">
                              {hitProj.side === "over" ? "O" : "U"} {hitProj.line}
                            </p>
                            <p className="font-mono text-xs tabular-nums text-muted-foreground">
                              {formatPct(hitProj.probability)}
                            </p>
                          </td>
                        <td className="px-4 py-3 font-mono tabular-nums">
                          {(h.hrRate * 100).toFixed(1)}%
                        </td>
                        <td className="px-4 py-3 font-mono tabular-nums">{formatPct(pHr)}</td>
                        <td className="px-4 py-3">
                          <div className="flex flex-wrap gap-1">
                            {hitsLeg && <AddLegButton leg={hitsLeg} label="Hits" />}
                            {hrLeg && <AddLegButton leg={hrLeg} label="HR" />}
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}

            {roster === "pitchers" && (
              <div className="overflow-x-auto">
                <table className="w-full min-w-[640px] text-left text-sm">
                <thead className="bg-secondary text-xs uppercase tracking-wide text-muted-foreground">
                  <tr>
                    <th className="px-4 py-3 font-medium">Pitcher</th>
                    <th className="px-4 py-3 font-medium">ERA</th>
                    <th className="px-4 py-3 font-medium">WHIP</th>
                    <th className="px-4 py-3 font-medium">K/9</th>
                    <th className="px-4 py-3 font-medium">HR/9</th>
                    <th className="px-4 py-3 font-medium">IP</th>
                    <th className="px-4 py-3 font-medium">W-L</th>
                  </tr>
                </thead>
                <tbody>
                  {query.data.pitchers.map((p) => (
                    <tr key={p.id} className="border-t border-border">
                      <td className="px-4 py-3 font-medium">{tagged(p.name, teamAbbr)}</td>
                      <td className="px-4 py-3 font-mono tabular-nums">{p.era.toFixed(2)}</td>
                      <td className="px-4 py-3 font-mono tabular-nums">{p.whip.toFixed(2)}</td>
                      <td className="px-4 py-3 font-mono tabular-nums">{p.kPerNine.toFixed(1)}</td>
                      <td className="px-4 py-3 font-mono tabular-nums">{p.hrPerNine.toFixed(2)}</td>
                      <td className="px-4 py-3 font-mono tabular-nums">{p.ip.toFixed(1)}</td>
                      <td className="px-4 py-3 font-mono tabular-nums">
                        {p.wins}-{p.losses}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            )}
          </div>
        </>
      )}
    </div>
  );
}

function hitterHrLeg(h: HitterRow, teamAbbr: string, game: GameProjection, p: number) {
  const id = `${game.gamePk}-phr-${h.id}`;
  return {
    id,
    gamePk: game.gamePk,
    title: `${tagged(h.name, teamAbbr)} to hit a HR`,
    detail: `${game.awayAbbr} @ ${game.homeAbbr}`,
    probability: p,
    fairOdds: decimalOdds(p),
    marketOdds: marketDecimal(p, id),
  };
}

function hitterHitsLeg(
  h: HitterRow,
  teamAbbr: string,
  game: GameProjection,
  proj: ReturnType<typeof playerHitProjection>,
) {
  const id = `${game.gamePk}-ph-${h.id}`;
  return {
    id,
    gamePk: game.gamePk,
    title: `${tagged(h.name, teamAbbr)} ${proj.side === "over" ? "Over" : "Under"} ${proj.line} hits`,
    detail: `${game.awayAbbr} @ ${game.homeAbbr}`,
    probability: proj.probability,
    fairOdds: decimalOdds(proj.probability),
    marketOdds: marketDecimal(proj.probability, id),
  };
}

function trendLeg(t: TrendStreak): ParlayLeg {
  return {
    id: t.pickId,
    gamePk: t.gamePk,
    title: t.label,
    detail: `${t.matchup} · ${t.streak} in a row`,
    probability: t.probability,
    fairOdds: t.fairOdds,
    marketOdds: t.marketOdds,
  };
}

function TrendBoard({
  trends,
  onOpenTeam,
}: {
  trends: TrendStreak[];
  onOpenTeam: (teamId: number, gamePk: number) => void;
}) {
  const [filter, setFilter] = useState<"all" | "hits" | "hr">("all");
  const rows = useMemo(() => {
    if (filter === "hits") return trends.filter((t) => t.kind === "player_hits");
    if (filter === "hr") return trends.filter((t) => t.kind === "player_hr");
    return trends;
  }, [trends, filter]);

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="font-display text-xl tracking-tight">Live streaks</p>
          <p className="mt-1 text-sm text-muted-foreground">
            Box-score hits and homers in a row, priced vs tonight's starter.
          </p>
        </div>
        <div className="flex flex-wrap gap-1">
          {(
            [
              { id: "all", label: "All" },
              { id: "hits", label: "Hits" },
              { id: "hr", label: "HR" },
            ] as const
          ).map((f) => (
            <Button
              key={f.id}
              size="sm"
              variant={filter === f.id ? "default" : "ghost"}
              onClick={() => setFilter(f.id)}
            >
              {f.label}
            </Button>
          ))}
        </div>
      </div>

      {rows.length === 0 && (
        <p className="text-sm text-muted-foreground">
          No live streaks of 4+ games with a hit, or 2+ with a homer, among tonight's clubs.
        </p>
      )}

      <div className="grid gap-3 md:grid-cols-2">
        {rows.map((t) => (
          <Card key={t.pickId}>
            <CardHeader className="pb-3">
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <CardTitle className="text-base leading-snug">
                    {t.name} (<TeamAbbr abbr={t.teamAbbr} onClick={() => onOpenTeam(t.teamId, t.gamePk)} />)
                  </CardTitle>
                  <CardDescription className="mt-1">
                    {t.kind === "player_hr" ? "to hit a HR" : `Over ${t.line} hits`}
                  </CardDescription>
                </div>
                <Badge variant="up" className="shrink-0">
                  {t.streak} {t.streak === 1 ? "game" : "games"} in a row
                </Badge>
              </div>
            </CardHeader>
            <CardContent className="flex flex-col gap-3">
              <p
                className="font-mono text-sm tabular-nums text-muted-foreground"
                title={t.reason}
              >
                Last 5 · {t.lastFive.join(" · ")}
              </p>
              <div className="flex flex-wrap items-center justify-between gap-3">
                <p className="text-sm text-muted-foreground">
                  {t.matchup} · {formatPct(t.probability)} · fair{" "}
                  <Odds value={t.fairOdds} />
                </p>
                <AddLegButton leg={trendLeg(t)} />
              </div>
            </CardContent>
          </Card>
        ))}
      </div>
    </div>
  );
}

function MethodCopy() {
  return (
    <Card>
      <CardHeader>
        <CardTitle>How the desk prices F5 and the full game</CardTitle>
        <CardDescription>Starters through five, bullpen for the rest, extras on the game ML.</CardDescription>
      </CardHeader>
      <CardContent className="space-y-4 text-sm leading-relaxed text-muted-foreground">
        <p>
          The first five innings are mostly the two named starters against each lineup's current form.
          That is the F5 book: moneyline (ties push) and F5 totals. The full-game book adds four
          innings of bullpen at a slightly inflated staff ERA, then prices a nine-inning total and a
          game moneyline. A tied regulation game is given to the home club at 53% in extras.
        </p>
        <p>
          Each refresh pulls the MLB Stats API: today's probable pitchers, season lines, recent
          starts from the last 28 days (ERA / WHIP / K/9, IP-shrunk toward season), last-week team
          OPS and runs, and platoon OPS versus that starter's hand. Missing starters or thin
          samples shrink to league averages so a cold slate still prices.
        </p>
        <p>
          F5 runs are a five-inning RA9 from the blended starter ERA, scaled by park, lineup OPS,
          recent scoring, and a WHIP residual. Independent Poisson draws give P(home leads), P(away
          leads), and P(tie). The F5 moneyline uses P(lead | no tie) because a tied fifth is a push.
          Full-game runs add the bullpen remainder the same way. Combined home runs use Poisson
          around a half-run line. Player hits are priced from AVG × expected F5 plate appearances,
          scaled by park and the opposing starter's WHIP, then snapped to 0.5 or 1.5. HRR is home
          runs per plate appearance. Player HR probability is 1 − (1 − HRR′)^PA, with HRR shrunk
          toward league and scaled by park and the opposing starter's HR/9. Click a club on the
          slate to open team and player stats.
        </p>
        <p>
          The Trend tab walks each regular's hitting game log newest-first. Over 0.5 hits lists after
          four straight games with a hit, Over 1.5 after three with 2+ hits, and a home-run pick
          after two straight games with a homer. Those lines are then priced against tonight's
          starter the same way as the rest of the desk. Slate dates follow the MLB calendar in US
          Eastern time, so a 7:10 PM first pitch in Los Angeles sits on that same night (10:10 PM
          ET), not the next UTC morning.
        </p>
        <p>
          Fair decimal odds are 1 / model probability. The “book” column is a synthetic 4.8%
          overround with a deterministic lean — live sportsbook feeds are not connected. Combining
          an F5 ML and F5 total from the same game overstates independence. All figures are for
          research, not wagers.
        </p>
        <p>
          A standalone Python build of this desk is available from the header. It uses only the
          Python standard library, opens in a local window, and includes a spec file so it can be
          frozen into a single executable. Same F5 model and disclaimer; the live desk here also
          prices the full game.
        </p>
      </CardContent>
    </Card>
  );
}

export function Desk({ initialSlate }: { initialSlate?: SlatePayload }) {
  const [date, setDate] = useState(initialSlate?.date ?? mlbTodayISO());
  const [tab, setTab] = useState<Tab>("slate");
  const [focus, setFocus] = useState<TeamFocus | null>(null);
  const query = useQuery({
    queryKey: ["slate", date],
    queryFn: () => getSlate({ data: { date } }),
    initialData: initialSlate && date === initialSlate.date ? initialSlate : undefined,
  });

  const games = query.data?.games ?? [];
  const teams = query.data?.teams ?? [];

  const openTeam = (teamId: number, gamePk: number) => {
    setFocus({ teamId, gamePk });
    setTab("team");
  };

  const tabs: { id: Tab; label: string; icon: typeof Layers }[] = [
    { id: "slate", label: "Slate", icon: BarChart3 },
    { id: "trend", label: "Trend", icon: Flame },
    { id: "markets", label: "Markets", icon: Target },
    { id: "parlay", label: "Parlay", icon: Layers },
    { id: "team", label: "Team", icon: Users },
    { id: "method", label: "Method", icon: TrendingUp },
  ];

  return (
    <div className="mx-auto flex min-h-screen max-w-6xl flex-col px-4 pb-16 pt-6 sm:px-6">
      <header className="flex flex-col gap-4 border-b border-border pb-5">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <DiamondMark className="size-8 text-primary" />
            <div>
              <p className="font-display text-2xl leading-none tracking-tight">Diamond Desk</p>
              <p className="mt-1 text-sm text-muted-foreground">F5 and full game · decimal odds</p>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Button
              size="sm"
              variant={date === mlbTodayISO() ? "default" : "outline"}
              onClick={() => setDate(mlbTodayISO())}
            >
              Today
            </Button>
            <Button
              size="sm"
              variant={date === addDaysISO(mlbTodayISO(), 1) ? "default" : "outline"}
              onClick={() => setDate(addDaysISO(mlbTodayISO(), 1))}
            >
              Tomorrow
            </Button>
            <Input
              type="date"
              value={date}
              onChange={(e) => setDate(e.target.value)}
              aria-label="Slate date"
              className="w-[11.5rem]"
              suppressHydrationWarning
            />
            <Button
              variant="secondary"
              onClick={() => query.refetch()}
              disabled={query.isFetching}
            >
              <RefreshCw className={query.isFetching ? "animate-spin" : undefined} />
              Refresh
            </Button>
            <Button asChild variant="outline">
              <a href="/diamond-desk-python.zip" download="diamond-desk-python.zip">
                <Download />
                Python app
              </a>
            </Button>
          </div>
        </div>
      </header>

      <nav className="mt-5 flex gap-1 overflow-x-auto pb-1" aria-label="Desk sections">
        {tabs.map((t) => {
          const Icon = t.icon;
          const on = tab === t.id;
          return (
            <Button
              key={t.id}
              variant={on ? "default" : "ghost"}
              size="sm"
              onClick={() => {
                if (t.id === "team" && !focus && games[0]) {
                  setFocus({ teamId: games[0].awayId, gamePk: games[0].gamePk });
                }
                setTab(t.id);
              }}
              className="shrink-0"
            >
              <Icon />
              {t.label}
            </Button>
          );
        })}
      </nav>

      <main className="mt-6 flex-1">
        {(query.isPending || query.isLoading) && !query.data && (
          <div className="grid gap-4 md:grid-cols-2">
            <Skeleton className="h-64" />
            <Skeleton className="h-64" />
          </div>
        )}
        {query.isError && (
          <Card>
            <CardHeader>
              <CardTitle>Could not load the slate</CardTitle>
              <CardDescription>
                {(query.error as Error).message || "The MLB Stats API did not respond."}
              </CardDescription>
            </CardHeader>
            <CardContent>
              <Button onClick={() => query.refetch()}>Try again</Button>
            </CardContent>
          </Card>
        )}
        {query.data && games.length === 0 && (
          <p className="text-muted-foreground">No games on this date.</p>
        )}
        {query.data && games.length > 0 && tab === "slate" && (
          <div className="grid gap-4 md:grid-cols-2">
            {games.map((g) => (
              <GameCard key={g.gamePk} game={g} onOpenTeam={openTeam} />
            ))}
          </div>
        )}
        {query.data && tab === "trend" && (
          <TrendBoard trends={query.data.trends ?? []} onOpenTeam={openTeam} />
        )}
        {query.data && games.length > 0 && tab === "markets" && <MarketsBoard games={games} />}
        {query.data && games.length > 0 && tab === "parlay" && <ParlayBoard games={games} />}
        {query.data && tab === "team" && (
          <TeamBoard games={games} teams={teams} focus={focus} onFocus={setFocus} />
        )}
        {tab === "method" && <MethodCopy />}
      </main>

      {query.data && (
        <p className="mt-10 text-xs leading-relaxed text-muted-foreground">
          {query.data.disclaimer} Last pull {new Date(query.data.fetchedAt).toLocaleString()}.
        </p>
      )}
    </div>
  );
}
