#!/usr/bin/env python3
"""Diamond Desk — first-five MLB research.

Stdlib only (urllib, json, http.server). Double-click or freeze with PyInstaller
into a single executable. Needs internet for the MLB Stats API.

  python diamond_desk.py
  pyinstaller --onefile --noconsole --name DiamondDesk diamond_desk.py
"""

from __future__ import annotations

import json
import math
import os
import sys
import threading
import webbrowser
from concurrent.futures import ThreadPoolExecutor, as_completed
from datetime import datetime, timedelta, timezone
from zoneinfo import ZoneInfo
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from typing import Any, Callable
from urllib.error import HTTPError, URLError
from urllib.parse import parse_qs, urlencode, urlparse
from urllib.request import Request, urlopen

MLB = "https://statsapi.mlb.com/api/v1"
SEASON = 2026
F5_IP = 5
HOME_F5_RUNS = 0.08
UA = "DiamondDesk/1.0"
DISCLAIMER = (
    "First-five research desk. Fair decimal odds are 1 / model probability. "
    "F5 moneylines treat a tie after five as a push. The book column is a "
    "synthetic 4.8% overround, not a live sportsbook. Not betting advice."
)

PARK = {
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
}

def park_factor(venue: str) -> float:
    if venue in PARK:
        return PARK[venue]
    for key, val in PARK.items():
        if key in venue:
            return val
    return 1.0

# ---------------------------------------------------------------------------
# Odds
# ---------------------------------------------------------------------------


def clamp(n: float, lo: float, hi: float) -> float:
    return min(hi, max(lo, n))


def decimal_odds(p: float) -> float:
    return 1.0 / min(0.97, max(0.03, p))


def format_decimal(odds: float) -> str:
    return f"{odds:.2f}"


def format_pct(p: float) -> str:
    return f"{p * 100:.1f}%"


def market_decimal(p: float, salt: str) -> float:
    h = sum(ord(c) for c in salt)
    lean = ((h % 7) - 3) * 0.008
    implied = min(0.94, max(0.08, p * 1.048 + lean))
    return 1.0 / implied


def edge_pct(model_p: float, market_odds: float) -> float:
    return model_p - (1.0 / market_odds)


def payout_on_stake(odds: float, stake: float = 1.0) -> float:
    return odds * stake


# ---------------------------------------------------------------------------
# Model
# ---------------------------------------------------------------------------


def blend(obs: float, prior: float, n: float, n0: float) -> float:
    if not math.isfinite(obs) or n <= 0:
        return prior
    w = n / (n + n0)
    return w * obs + (1 - w) * prior


def league_avg(teams: list[dict]) -> dict:
    if not teams:
        return {"ops": 0.72, "rpg": 4.4, "era": 4.15, "k9": 8.6, "hr": 1.15, "whip": 1.28, "avg": 0.245}
    n = len(teams)
    return {
        "ops": sum(t["ops"] for t in teams) / n,
        "rpg": sum(t["runsPerGame"] for t in teams) / n,
        "era": sum(t["era"] for t in teams) / n,
        "k9": sum(t["kPerNine"] for t in teams) / n,
        "hr": sum(t["hrPerGame"] for t in teams) / n,
        "whip": sum(t["whip"] for t in teams) / n,
        "avg": sum(t["avg"] for t in teams) / n,
    }


def poisson_pmf(lam: float, k_max: int = 14) -> list[float]:
    l = clamp(lam, 0.05, 8)
    p = [0.0] * (k_max + 1)
    p[0] = math.exp(-l)
    for k in range(1, k_max + 1):
        p[k] = (p[k - 1] * l) / k
    return p


def poisson_cdf_over(lam: float, line: float) -> float:
    k = math.floor(line)
    pmf = poisson_pmf(lam, max(14, k + 4))
    s = sum(pmf[i] for i in range(0, k + 1) if i < len(pmf))
    return clamp(1 - s, 0.08, 0.92)


def f5_score_state(home_lam: float, away_lam: float) -> dict:
    ph = poisson_pmf(home_lam)
    pa = poisson_pmf(away_lam)
    home = away = tie = 0.0
    for i, pi in enumerate(ph):
        for j, pj in enumerate(pa):
            p = pi * pj
            if i > j:
                home += p
            elif i < j:
                away += p
            else:
                tie += p
    mass = home + away + tie or 1.0
    return {"home": home / mass, "away": away / mass, "tie": tie / mass}


def lineup_ops(offense: dict, hand: str) -> dict:
    l7 = blend(offense.get("l7Ops") or offense["ops"], offense["ops"], offense.get("l7Pa") or 0, 140)
    raw_vs = offense["vsLOps"] if hand == "L" else offense["vsROps"] if hand == "R" else offense["ops"]
    vs_pa = offense.get("vsLPa") if hand == "L" else offense.get("vsRPa") if hand == "R" else 0
    vs = blend(raw_vs or offense["ops"], offense["ops"], vs_pa or 0, 250)
    return {"form": 0.4 * offense["ops"] + 0.35 * l7 + 0.25 * vs, "l7": l7, "vs": vs, "vsHand": hand}


def tagged(name: str, abbr: str) -> str:
    return f"{name} ({abbr})"


def player_hr_prob(hr: float, pa: float, games: float, park: float, opp_hr9: float) -> float:
    rate = blend((hr / pa) if pa > 0 else 0.032, 0.032, pa, 140)
    pa_per_g = pa / games if games > 0 else 3.9
    exp_pa = clamp(pa_per_g * (F5_IP / 9), 1.4, 2.8)
    adj = rate * park * clamp(1 + (opp_hr9 - 1.15) * 0.12, 0.75, 1.4)
    return clamp(1 - (1 - adj) ** exp_pa, 0.02, 0.48)


def player_hit_projection(avg: float, pa: float, games: float, park: float, opp_whip: float) -> dict:
    pa_per_g = pa / games if games > 0 else 3.9
    exp_pa = clamp(pa_per_g * (F5_IP / 9), 1.4, 2.8)
    hit_rate = blend(avg or 0.245, 0.245, pa, 80)
    whip_rel = clamp((opp_whip or 1.28) / 1.28, 0.84, 1.22)
    lam = clamp(exp_pa * hit_rate * park * whip_rel, 0.28, 2.2)
    line = 1.5 if lam >= 1.12 else 0.5
    over = poisson_cdf_over(lam, line)
    if line == 0.5:
        return {"lambda": lam, "line": line, "side": "over", "probability": over}
    side = "over" if over >= 0.5 else "under"
    return {"lambda": lam, "line": line, "side": side, "probability": over if side == "over" else 1 - over}


def hits_over_probability(avg: float, pa: float, games: float, park: float, opp_whip: float, line: float) -> dict:
    proj = player_hit_projection(avg, pa, games, park, opp_whip)
    return {"lambda": proj["lambda"], "probability": poisson_cdf_over(proj["lambda"], line)}


def consec_streak(games: list[dict], pred: Callable[[dict], bool]) -> int:
    n = 0
    for g in reversed(games):
        if not pred(g):
            break
        n += 1
    return n


def streak_markets(games: list[dict]) -> list[dict]:
    if not games:
        return []
    last_hits = [g["hits"] for g in games[-5:]]
    last_hrs = [g["homeRuns"] for g in games[-5:]]
    hit = consec_streak(games, lambda g: g["hits"] >= 1)
    multi = consec_streak(games, lambda g: g["hits"] >= 2)
    hr = consec_streak(games, lambda g: g["homeRuns"] >= 1)
    out: list[dict] = []
    if hit >= 4:
        out.append({"kind": "player_hits", "line": 0.5, "streak": hit, "lastFive": last_hits})
    if multi >= 3:
        out.append({"kind": "player_hits", "line": 1.5, "streak": multi, "lastFive": last_hits})
    if hr >= 2:
        out.append({"kind": "player_hr", "line": 0.5, "streak": hr, "lastFive": last_hrs})
    return out


def fallback_pitcher(team: dict, name: str | None) -> dict:
    return {
        "id": team["id"],
        "name": name or f"{team['abbr']} staff",
        "era": team["era"],
        "whip": team["whip"],
        "kPerNine": team["kPerNine"],
        "hrPerNine": team["hrPerGame"],
        "ip": 0,
        "wins": 0,
        "losses": 0,
        "hand": "S",
        "recentEra": team["era"],
        "recentWhip": team["whip"],
        "recentK9": team["kPerNine"],
        "recentIp": 0,
        "recentStarts": 0,
    }


def snapshot_pitcher(sp: dict, named: bool, team_abbr: str) -> dict | None:
    if not named:
        return None
    return {
        "name": sp["name"],
        "teamAbbr": team_abbr,
        "hand": sp["hand"],
        "era": sp["era"],
        "recentEra": sp["recentEra"] if sp["recentStarts"] > 0 else sp["era"],
        "whip": sp["whip"],
        "kPerNine": sp["kPerNine"],
        "hrPerNine": sp["hrPerNine"],
        "recentStarts": sp["recentStarts"],
    }


def snapshot_lineup(offense: dict, hand: str) -> dict:
    ops = lineup_ops(offense, hand)
    return {
        "ops": offense["ops"],
        "avg": offense["avg"],
        "l7Ops": ops["l7"],
        "vsSpOps": ops["vs"],
        "vsHand": hand,
        "hrRate": offense["hrRate"],
        "hitsPerGame": offense["hitsPerGame"],
        "hrPerGame": offense["hrPerGame"],
    }


def f5_runs_against(offense: dict, sp: dict, park: float, avg: dict) -> float:
    era = blend(sp["recentEra"], sp["era"] or avg["era"], sp["recentIp"], 24)
    whip = blend(sp["recentWhip"], sp["whip"] or avg["whip"], sp["recentIp"], 24)
    form = lineup_ops(offense, sp["hand"])["form"]
    ra9 = clamp(era, 1.6, 7.4) * 1.06
    base = (ra9 / 9) * F5_IP
    ops_rel = clamp(form / avg["ops"], 0.78, 1.28)
    whip_exp = clamp(1.12 + (era - 4.05) * 0.13, 0.9, 1.7)
    whip_rel = clamp(whip / whip_exp, 0.84, 1.22)
    l7_rpg = offense["l7Rpg"] if offense["l7Pa"] > 80 and offense["l7Rpg"] > 1 else offense["runsPerGame"]
    form_rpg = blend(l7_rpg, offense["runsPerGame"], offense["l7Pa"], 160)
    rpg_rel = clamp(form_rpg / max(avg["rpg"], 3.6), 0.8, 1.25)
    return clamp(base * ops_rel * park * (0.72 + 0.28 * whip_rel) * (0.85 + 0.15 * rpg_rel), 0.7, 4.6)


def f5_hits_against(offense: dict, sp: dict, park: float, avg: dict) -> float:
    whip = blend(sp["recentWhip"], sp["whip"] or avg["whip"], sp["recentIp"], 24)
    avg_rel = clamp((offense["avg"] or avg["avg"]) / max(avg["avg"], 0.22), 0.8, 1.28)
    return clamp(whip * F5_IP * 0.7 * avg_rel * park, 2.4, 9)


def f5_hrs_against(offense: dict, sp: dict, park: float, avg: dict) -> float:
    hr9 = sp["hrPerNine"] or avg["hr"]
    from_sp = (hr9 / 9) * F5_IP
    from_bat = offense["hrPerGame"] * (F5_IP / 9)
    rate_rel = clamp((offense["hrRate"] or 0.032) / 0.032, 0.7, 1.55)
    return clamp((0.55 * from_sp + 0.45 * from_bat) * park * rate_rel, 0.12, 2.2)


def snap_half_line(expected: float, lo: float, hi: float) -> float:
    snapped = round(expected * 2) / 2
    half = snapped + (0.5 if expected >= snapped else -0.5) if snapped % 1 == 0 else snapped
    return clamp(half, lo, hi)


def k_line_for(lam: float) -> float:
    if lam >= 6.4:
        return 6.5
    if lam >= 5.2:
        return 5.5
    return 4.5


def _last_name(name: str, fallback: str) -> str:
    parts = (name or "").split()
    return parts[-1] if parts else fallback


def project_game(game: dict, teams: dict[int, dict], pitchers: dict[int, dict], avg: dict, hitters_by_team: dict[int, list]) -> dict | None:
    home = teams.get(game["homeId"])
    away = teams.get(game["awayId"])
    if not home or not away:
        return None
    home_named = bool(game.get("homeSpName") and game.get("homeSpId"))
    away_named = bool(game.get("awaySpName") and game.get("awaySpId"))
    home_sp = pitchers.get(game["homeSpId"]) if game.get("homeSpId") else None
    away_sp = pitchers.get(game["awaySpId"]) if game.get("awaySpId") else None
    home_sp = home_sp or fallback_pitcher(home, game.get("homeSpName"))
    away_sp = away_sp or fallback_pitcher(away, game.get("awaySpName"))
    park = park_factor(game["venue"])
    matchup = f"{away['abbr']} @ {home['abbr']}"

    home_f5 = f5_runs_against(home, away_sp, park, avg) + HOME_F5_RUNS
    away_f5 = f5_runs_against(away, home_sp, park, avg)
    total = home_f5 + away_f5
    comb_hits = f5_hits_against(home, away_sp, park, avg) + f5_hits_against(away, home_sp, park, avg)
    home_hrs = f5_hrs_against(home, away_sp, park, avg)
    away_hrs = f5_hrs_against(away, home_sp, park, avg)
    comb_hrs = home_hrs + away_hrs

    state = f5_score_state(home_f5, away_f5)
    no_tie = max(0.04, 1 - state["tie"])
    home_win = clamp(state["home"] / no_tie, 0.22, 0.78)
    away_win = 1 - home_win
    pick_home = home_win >= away_win
    ml_p = home_win if pick_home else away_win
    ml_fair = decimal_odds(ml_p)
    ml_mkt = market_decimal(ml_p, f"{game['gamePk']}-f5ml")

    era_gap = blend(away_sp["recentEra"], away_sp["era"], away_sp["recentIp"], 24) - blend(
        home_sp["recentEra"], home_sp["era"], home_sp["recentIp"], 24
    )
    home_form = lineup_ops(home, away_sp["hand"])
    away_form = lineup_ops(away, home_sp["hand"])
    ops_gap = home_form["form"] - away_form["form"]

    def lean_era(delta: float, pos: str, neg: str) -> str:
        if delta > 0.2:
            return pos
        if delta < -0.2:
            return neg
        return "neutral"

    factors = [
        {
            "label": "Starter ERA gap (F5 blend)",
            "value": f"{era_gap:+.2f}",
            "lean": lean_era(era_gap, "home", "away"),
        },
        {
            "label": f"{tagged(_last_name(away_sp['name'], 'Away SP'), away['abbr'])} last {max(1, away_sp['recentStarts'])} ERA",
            "value": f"{(away_sp['recentEra'] if away_sp['recentStarts'] > 0 else away_sp['era']):.2f}",
            "lean": "home" if away_sp["recentEra"] - away_sp["era"] > 0.35 else "away" if away_sp["recentEra"] - away_sp["era"] < -0.35 else "neutral",
        },
        {
            "label": f"{tagged(_last_name(home_sp['name'], 'Home SP'), home['abbr'])} last {max(1, home_sp['recentStarts'])} ERA",
            "value": f"{(home_sp['recentEra'] if home_sp['recentStarts'] > 0 else home_sp['era']):.2f}",
            "lean": "away" if home_sp["recentEra"] - home_sp["era"] > 0.35 else "home" if home_sp["recentEra"] - home_sp["era"] < -0.35 else "neutral",
        },
        {
            "label": "Lineup form OPS (L7 + platoon)",
            "value": f"{ops_gap:+.3f}",
            "lean": "home" if ops_gap > 0.02 else "away" if ops_gap < -0.02 else "neutral",
        },
        {
            "label": "Park factor",
            "value": f"{park:.2f}",
            "lean": "home" if park > 1.04 else "away" if park < 0.96 else "neutral",
        },
    ]

    line = snap_half_line(total, 3.5, 7.5)
    tot_over = poisson_cdf_over(total, line)
    tot_side = "over" if tot_over >= 0.5 else "under"
    tot_p = tot_over if tot_side == "over" else 1 - tot_over
    props: list[dict] = []

    def push_prop(kind: str, label: str, line_val: float, side: str, p: float, salt: str, reason: str, team_abbr: str | None = None) -> None:
        fair = decimal_odds(p)
        mkt = market_decimal(p, salt)
        props.append(
            {
                "id": salt,
                "gamePk": game["gamePk"],
                "kind": kind,
                "label": label,
                "line": line_val,
                "side": side,
                "probability": p,
                "fairOdds": fair,
                "marketOdds": mkt,
                "edge": edge_pct(p, mkt),
                "reason": reason,
                "matchup": matchup,
                "teamAbbr": team_abbr,
            }
        )

    push_prop(
        "f5_total",
        f"{'Over' if tot_side == 'over' else 'Under'} {line} F5 runs · {matchup}",
        line,
        tot_side,
        tot_p,
        f"{game['gamePk']}-f5tot",
        f"Projected {total:.1f} runs through five at {game['venue']} (park {park:.2f}).",
    )

    def push_team_f5(team: dict, lam: float, salt: str, vs_name: str, vs_abbr: str) -> None:
        team_line = 2.5 if lam >= 2.35 else 1.5
        over = poisson_cdf_over(lam, team_line)
        side = "over" if over >= 0.5 else "under"
        push_prop(
            "f5_team_runs",
            f"{team['abbr']} {'Over' if side == 'over' else 'Under'} {team_line} F5 runs vs {vs_abbr}",
            team_line,
            side,
            over if side == "over" else 1 - over,
            salt,
            f"F5 λ {lam:.2f} vs {tagged(vs_name, vs_abbr)}.",
            team["abbr"],
        )

    push_team_f5(away, away_f5, f"{game['gamePk']}-af5", home_sp["name"], home["abbr"])
    push_team_f5(home, home_f5, f"{game['gamePk']}-hf5", away_sp["name"], away["abbr"])

    def opp_whip(sp: dict) -> float:
        return blend(sp["recentWhip"], sp["whip"] or avg["whip"], sp["recentIp"], 24)

    def push_player_hits(team: dict, bats: list[dict], whip: float) -> None:
        ranked = sorted(bats, key=lambda h: (h["hits"], h["avg"]), reverse=True)[:3]
        for h in ranked:
            proj = player_hit_projection(h["avg"], h["pa"], h["games"], park, whip)
            push_prop(
                "player_hits",
                f"{tagged(h['name'], team['abbr'])} {'Over' if proj['side'] == 'over' else 'Under'} {proj['line']} hits",
                proj["line"],
                proj["side"],
                proj["probability"],
                f"{game['gamePk']}-ph-{h['id']}",
                f"AVG {h['avg']:.3f} · F5 λ {proj['lambda']:.2f} vs tonight's starter at {game['venue']}.",
                team["abbr"],
            )

    push_player_hits(away, hitters_by_team.get(away["id"], []), opp_whip(home_sp))
    push_player_hits(home, hitters_by_team.get(home["id"], []), opp_whip(away_sp))

    hr_line = snap_half_line(comb_hrs, 0.5, 2.5)
    hr_over = poisson_cdf_over(comb_hrs, hr_line)
    hr_side = "over" if hr_over >= 0.5 else "under"
    push_prop(
        "f5_hrs",
        f"{'Over' if hr_side == 'over' else 'Under'} {hr_line} F5 home runs · {matchup}",
        hr_line,
        hr_side,
        hr_over if hr_side == "over" else 1 - hr_over,
        f"{game['gamePk']}-hr",
        f"Combined HR λ {comb_hrs:.2f} (HRR {away['hrRate'] * 100:.1f}% / {home['hrRate'] * 100:.1f}%).",
    )

    def push_team_hr(team: dict, lam: float, salt: str, vs_abbr: str) -> None:
        p = poisson_cdf_over(lam, 0.5)
        push_prop(
            "f5_team_hr",
            f"{team['abbr']} to hit a F5 home run vs {vs_abbr}",
            0.5,
            "over",
            p,
            salt,
            f"{team['abbr']} HRR {team['hrRate'] * 100:.1f}% · P(≥1 HR) {round(p * 100)}% vs {vs_abbr}.",
            team["abbr"],
        )

    push_team_hr(away, away_hrs, f"{game['gamePk']}-ahr", home["abbr"])
    push_team_hr(home, home_hrs, f"{game['gamePk']}-hhr", away["abbr"])

    def push_player_hrs(team: dict, bats: list[dict], opp_hr9: float) -> None:
        for h in bats[:2]:
            p = player_hr_prob(h["homeRuns"], h["pa"], h["games"], park, opp_hr9)
            hrr = h["homeRuns"] / h["pa"] if h["pa"] > 0 else 0.032
            push_prop(
                "player_hr",
                f"{tagged(h['name'], team['abbr'])} to hit a HR",
                0.5,
                "over",
                p,
                f"{game['gamePk']}-phr-{h['id']}",
                f"HRR {hrr * 100:.1f}% over {h['pa']:.0f} PA · P(HR) {round(p * 100)}% at {game['venue']}.",
                team["abbr"],
            )

    push_player_hrs(away, hitters_by_team.get(away["id"], []), home_sp["hrPerNine"])
    push_player_hrs(home, hitters_by_team.get(home["id"], []), away_sp["hrPerNine"])

    def k_lam(sp: dict, opp: dict) -> float:
        return clamp(
            (blend(sp["recentK9"], sp["kPerNine"] or avg["k9"], sp["recentIp"], 24) / 9)
            * F5_IP
            * (1 + (opp["kRate"] - 0.22) * 0.9),
            2.8,
            10,
        )

    if away_named:
        lam = k_lam(away_sp, home)
        k_line = k_line_for(lam)
        over = poisson_cdf_over(lam, k_line)
        side = "over" if over >= 0.5 else "under"
        push_prop(
            "pitcher_ks",
            f"{tagged(away_sp['name'], away['abbr'])} {'Over' if side == 'over' else 'Under'} {k_line} Ks",
            k_line,
            side,
            over if side == "over" else 1 - over,
            f"{game['gamePk']}-ak",
            f"F5 projection {lam:.1f} Ks vs {home['abbr']} (K% {home['kRate'] * 100:.0f}).",
            away["abbr"],
        )
    if home_named:
        lam = k_lam(home_sp, away)
        k_line = k_line_for(lam)
        over = poisson_cdf_over(lam, k_line)
        side = "over" if over >= 0.5 else "under"
        push_prop(
            "pitcher_ks",
            f"{tagged(home_sp['name'], home['abbr'])} {'Over' if side == 'over' else 'Under'} {k_line} Ks",
            k_line,
            side,
            over if side == "over" else 1 - over,
            f"{game['gamePk']}-hk",
            f"F5 projection {lam:.1f} Ks vs {away['abbr']} (K% {away['kRate'] * 100:.0f}).",
            home["abbr"],
        )

    ml_team = home["name"] if pick_home else away["name"]
    ml_opp = away["name"] if pick_home else home["name"]
    home_lead = f"{home_f5:.1f}"
    away_lead = f"{away_f5:.1f}"
    return {
        "gamePk": game["gamePk"],
        "gameDate": game["gameDate"],
        "status": game["status"],
        "venue": game["venue"],
        "parkFactor": park,
        "homeId": home["id"],
        "awayId": away["id"],
        "homeTeam": home["name"],
        "awayTeam": away["name"],
        "homeAbbr": home["abbr"],
        "awayAbbr": away["abbr"],
        "homeSp": game.get("homeSpName"),
        "awaySp": game.get("awaySpName"),
        "homePitcher": snapshot_pitcher(home_sp, home_named, home["abbr"]),
        "awayPitcher": snapshot_pitcher(away_sp, away_named, away["abbr"]),
        "homeLineup": snapshot_lineup(home, away_sp["hand"]),
        "awayLineup": snapshot_lineup(away, home_sp["hand"]),
        "homeWinProb": home_win,
        "awayWinProb": away_win,
        "f5HomeLeadProb": state["home"],
        "f5AwayLeadProb": state["away"],
        "f5TieProb": state["tie"],
        "expectedF5Total": total,
        "expectedF5HomeRuns": home_f5,
        "expectedF5AwayRuns": away_f5,
        "expectedF5Hits": comb_hits,
        "expectedF5Hrs": comb_hrs,
        "f5TotalLine": line,
        "moneyline": {
            "gamePk": game["gamePk"],
            "team": ml_team,
            "opponent": ml_opp,
            "isHome": pick_home,
            "probability": ml_p,
            "fairOdds": ml_fair,
            "marketOdds": ml_mkt,
            "edge": edge_pct(ml_p, ml_mkt),
            "spreadHint": f"{home['abbr'] if pick_home else away['abbr']} F5 ML",
            "reason": (
                f"{home['abbr']} projected to lead after five, {home_lead}–{away_lead}. Ties push ({state['tie'] * 100:.0f}%)."
                if pick_home
                else f"{away['abbr']} projected to lead after five, {away_lead}–{home_lead}. Ties push ({state['tie'] * 100:.0f}%)."
            ),
        },
        "props": props,
        "factors": factors,
    }


def build_slate(games: list[dict], teams: list[dict], pitchers: list[dict], hitters: list[dict] | None = None) -> list[dict]:
    team_map = {t["id"]: t for t in teams}
    pit_map = {p["id"]: p for p in pitchers}
    hitters_by_team: dict[int, list] = {}
    for h in hitters or []:
        hitters_by_team.setdefault(h["teamId"], []).append(h)
    for lst in hitters_by_team.values():
        lst.sort(key=lambda h: (h["homeRuns"], h.get("ops", 0)), reverse=True)
    avg = league_avg(teams)
    out = []
    for g in games:
        proj = project_game(g, team_map, pit_map, avg, hitters_by_team)
        if proj:
            out.append(proj)
    return out


# ---------------------------------------------------------------------------
# MLB Stats API
# ---------------------------------------------------------------------------


def _num(v: Any, fallback: float = 0.0) -> float:
    if v is None or v == "":
        return fallback
    try:
        n = float(v)
        return n if math.isfinite(n) else fallback
    except (TypeError, ValueError):
        return fallback


def _parse_ip(v: Any) -> float:
    n = _num(v, 0)
    whole = math.floor(n)
    thirds = round((n - whole) * 10)
    return whole + thirds / 3


def _add_days(iso: str, delta: int) -> str:
    d = datetime.fromisoformat(iso + "T12:00:00+00:00")
    return (d + timedelta(days=delta)).date().isoformat()


def _hand_code(v: Any) -> str:
    if isinstance(v, str):
        c = v
    elif isinstance(v, dict):
        c = v.get("code") or ""
    else:
        c = ""
    return c if c in ("L", "R") else "S"


def mlb(path: str, params: dict[str, str] | None = None) -> Any:
    q = urlencode(params or {})
    url = f"{MLB}/{path}" + (f"?{q}" if q else "")
    req = Request(url, headers={"Accept": "application/json", "User-Agent": UA})
    try:
        with urlopen(req, timeout=40) as res:
            return json.loads(res.read().decode("utf-8"))
    except HTTPError as e:
        raise RuntimeError(f"MLB Stats API {e.code} on {path}") from e
    except URLError as e:
        raise RuntimeError(f"MLB Stats API unreachable: {e.reason}") from e


def _split_map(res: dict) -> dict[int, dict]:
    out: dict[int, dict] = {}
    for block in res.get("stats") or []:
        for s in block.get("splits") or []:
            tid = (s.get("team") or {}).get("id")
            if tid:
                out[int(tid)] = s.get("stat") or {}
    return out


def _parse_hitters(res: dict) -> list[dict]:
    rows = []
    splits = ((res.get("stats") or [{}])[0]).get("splits") or []
    for s in splits:
        st = s.get("stat") or {}
        p_a = _num(st.get("plateAppearances"))
        g = max(1, _num(st.get("gamesPlayed"), 1))
        pid = (s.get("player") or {}).get("id") or 0
        tid = (s.get("team") or {}).get("id") or 0
        if pid and tid and p_a >= 60:
            rows.append(
                {
                    "id": int(pid),
                    "teamId": int(tid),
                    "name": (s.get("player") or {}).get("fullName") or "Hitter",
                    "avg": _num(st.get("avg")),
                    "ops": _num(st.get("ops")),
                    "hits": _num(st.get("hits")),
                    "homeRuns": _num(st.get("homeRuns")),
                    "pa": p_a,
                    "games": g,
                }
            )
    return rows


def _recent_from_log(splits: list[dict], as_of: str) -> dict:
    cutoff = _add_days(as_of, -28)
    starts = [
        s
        for s in splits
        if _num((s.get("stat") or {}).get("gamesStarted")) >= 1
        and s.get("date")
        and cutoff <= s["date"] < as_of
    ][-5:]
    outs = er = h = bb = k = 0.0
    for s in starts:
        st = s.get("stat") or {}
        outs += _num(st.get("outs"), _parse_ip(st.get("inningsPitched")) * 3)
        er += _num(st.get("earnedRuns"))
        h += _num(st.get("hits"))
        bb += _num(st.get("baseOnBalls"))
        k += _num(st.get("strikeOuts"))
    ip = outs / 3
    if ip < 6 or len(starts) < 2:
        return {"era": float("nan"), "whip": float("nan"), "k9": float("nan"), "ip": ip, "n": len(starts)}
    return {"era": (er / ip) * 9, "whip": (h + bb) / ip, "k9": (k / ip) * 9, "ip": ip, "n": len(starts)}


def load_pitchers(ids: list[int], as_of: str) -> list[dict]:
    if not ids:
        return []
    try:
        people = mlb(
            "people",
            {
                "personIds": ",".join(str(i) for i in ids),
                "hydrate": f"stats(group=[pitching],type=[season,gameLog],season={SEASON})",
            },
        )
    except RuntimeError:
        return []
    out = []
    for p in people.get("people") or []:
        stats = p.get("stats") or []
        season = {}
        log: list[dict] = []
        for block in stats:
            name = ((block.get("type") or {}).get("displayName") or "")
            if name == "season":
                season = ((block.get("splits") or [{}])[0]).get("stat") or {}
            elif name == "gameLog":
                log = block.get("splits") or []
        recent = _recent_from_log(log, as_of)
        ip = _parse_ip(season.get("inningsPitched"))
        era = _num(season.get("era"), 4.2)
        whip = _num(season.get("whip"), 1.3)
        k9 = (_num(season.get("strikeOuts")) / ip) * 9 if ip > 0 else _num(season.get("strikeoutsPer9Inn"), 8.5)
        finite = math.isfinite(recent["era"])
        out.append(
            {
                "id": p["id"],
                "name": p.get("fullName") or str(p["id"]),
                "era": era,
                "whip": whip,
                "kPerNine": k9,
                "hrPerNine": _num(season.get("homeRunsPer9"), (_num(season.get("homeRuns")) / ip) * 9 if ip > 0 else 1.15),
                "ip": ip,
                "wins": _num(season.get("wins")),
                "losses": _num(season.get("losses")),
                "hand": _hand_code(p.get("pitchHand")),
                "recentEra": recent["era"] if finite else era,
                "recentWhip": recent["whip"] if finite else whip,
                "recentK9": recent["k9"] if finite else k9,
                "recentIp": recent["ip"] if finite else 0,
                "recentStarts": recent["n"] if finite else 0,
            }
        )
    return out


def load_hitter_logs(ids: list[int], as_of: str) -> dict[int, list[dict]]:
    out: dict[int, list[dict]] = {}
    if not ids:
        return out
    chunks = [ids[i : i + 25] for i in range(0, len(ids), 25)]

    def fetch_chunk(chunk: list[int]) -> dict:
        try:
            return mlb(
                "people",
                {
                    "personIds": ",".join(str(i) for i in chunk),
                    "hydrate": f"stats(group=[hitting],type=[gameLog],season={SEASON})",
                },
            )
        except RuntimeError:
            return {"people": []}

    with ThreadPoolExecutor(max_workers=6) as ex:
        futs = [ex.submit(fetch_chunk, c) for c in chunks]
        results = [f.result() for f in futs]
    for res in results:
        for p in res.get("people") or []:
            log = []
            for block in p.get("stats") or []:
                if ((block.get("type") or {}).get("displayName") or "") == "gameLog":
                    log = block.get("splits") or []
            games = []
            for s in log:
                st = s.get("stat") or {}
                date = s.get("date") or ""
                ab = _num(st.get("atBats"))
                pa = _num(st.get("plateAppearances"))
                if date and date < as_of and (ab > 0 or pa > 0):
                    games.append({"date": date, "hits": _num(st.get("hits")), "homeRuns": _num(st.get("homeRuns"))})
            games.sort(key=lambda g: g["date"])
            if games:
                out[int(p["id"])] = games
    return out


def _trend_pick_id(game: dict, player_id: int, kind: str, line: float) -> str:
    if kind == "player_hr":
        return f"{game['gamePk']}-phr-{player_id}"
    slate_id = f"{game['gamePk']}-ph-{player_id}"
    slate = next((p for p in game["props"] if p["id"] == slate_id), None)
    if slate and slate["line"] == line:
        return slate_id
    return f"{game['gamePk']}-ph-{player_id}-{line}"


def build_trends(hitters: list[dict], logs: dict[int, list[dict]], games: list[dict]) -> list[dict]:
    by_team: dict[int, dict] = {}
    for g in games:
        by_team[g["homeId"]] = g
        by_team[g["awayId"]] = g
    trends: list[dict] = []
    for h in hitters:
        log = logs.get(h["id"])
        if not log:
            continue
        markets = streak_markets(log)
        if not markets:
            continue
        game = by_team.get(h["teamId"])
        if not game:
            continue
        is_home = game["homeId"] == h["teamId"]
        team_abbr = game["homeAbbr"] if is_home else game["awayAbbr"]
        opp = game["awayPitcher"] if is_home else game["homePitcher"]
        matchup = f"{game['awayAbbr']} @ {game['homeAbbr']}"
        for m in markets:
            if m["kind"] == "player_hr":
                p = player_hr_prob(h["homeRuns"], h["pa"], h["games"], game["parkFactor"], (opp or {}).get("hrPerNine", 1.15))
            else:
                p = hits_over_probability(
                    h["avg"], h["pa"], h["games"], game["parkFactor"], (opp or {}).get("whip", 1.28), m["line"]
                )["probability"]
            pick_id = _trend_pick_id(game, h["id"], m["kind"], m["line"])
            last = " · ".join(str(int(x) if float(x).is_integer() else x) for x in m["lastFive"])
            label = (
                f"{tagged(h['name'], team_abbr)} to hit a HR"
                if m["kind"] == "player_hr"
                else f"{tagged(h['name'], team_abbr)} Over {m['line']} hits"
            )
            streak_kind = "with a home run" if m["kind"] == "player_hr" else ("with 2+ hits" if m["line"] == 1.5 else "with a hit")
            fair = decimal_odds(p)
            market = market_decimal(p, pick_id)
            trends.append(
                {
                    "playerId": h["id"],
                    "name": h["name"],
                    "teamAbbr": team_abbr,
                    "teamId": h["teamId"],
                    "kind": m["kind"],
                    "label": label,
                    "line": m["line"],
                    "side": "over",
                    "streak": m["streak"],
                    "lastFive": m["lastFive"],
                    "gamePk": game["gamePk"],
                    "matchup": matchup,
                    "pickId": pick_id,
                    "probability": p,
                    "fairOdds": fair,
                    "marketOdds": market,
                    "edge": edge_pct(p, market),
                    "reason": f"{m['streak']} games in a row {streak_kind}. Last five: {last}.",
                }
            )
    ranked = sorted(trends, key=lambda t: (-t["streak"], 0 if t["kind"] == "player_hr" else 1, -t["probability"]))
    hits = [t for t in ranked if t["kind"] == "player_hits"][:28]
    hrs = [t for t in ranked if t["kind"] == "player_hr"][:12]
    return sorted(hits + hrs, key=lambda t: (-t["streak"], 0 if t["kind"] == "player_hr" else 1, -t["probability"]))


def fetch_slate(date: str) -> dict:
    l7_start = _add_days(date, -8)
    l7_end = _add_days(date, -1)
    calls = {
        "schedule": ("schedule", {"sportId": "1", "date": date, "hydrate": "probablePitcher,team,venue"}),
        "standings": ("standings", {"leagueId": "103,104", "season": str(SEASON)}),
        "hitting": ("teams/stats", {"sportIds": "1", "season": str(SEASON), "group": "hitting", "stats": "season"}),
        "pitching": ("teams/stats", {"sportIds": "1", "season": str(SEASON), "group": "pitching", "stats": "season"}),
        "teamList": ("teams", {"sportId": "1", "season": str(SEASON)}),
        "hittingL7": (
            "teams/stats",
            {"sportIds": "1", "season": str(SEASON), "group": "hitting", "stats": "byDateRange", "startDate": l7_start, "endDate": l7_end},
        ),
        "hitVsL": ("teams/stats", {"sportIds": "1", "season": str(SEASON), "group": "hitting", "stats": "statSplits", "sitCodes": "vl"}),
        "hitVsR": ("teams/stats", {"sportIds": "1", "season": str(SEASON), "group": "hitting", "stats": "statSplits", "sitCodes": "vr"}),
        "hrLeaders": (
            "stats",
            {"stats": "season", "group": "hitting", "season": str(SEASON), "sportId": "1", "sortStat": "homeRuns", "order": "desc", "limit": "200"},
        ),
        "hitLeaders": (
            "stats",
            {"stats": "season", "group": "hitting", "season": str(SEASON), "sportId": "1", "sortStat": "hits", "order": "desc", "limit": "200"},
        ),
    }
    got: dict[str, Any] = {}
    with ThreadPoolExecutor(max_workers=10) as ex:
        futs = {ex.submit(mlb, path, params): key for key, (path, params) in calls.items()}
        for fut in as_completed(futs):
            got[futs[fut]] = fut.result()

    info = {t["id"]: {"id": t["id"], "name": t["name"], "abbr": t.get("abbreviation") or "MLB"} for t in got["teamList"].get("teams") or []}
    games = []
    for block in got["schedule"].get("dates") or []:
        for g in block.get("games") or []:
            home = (g.get("teams") or {}).get("home") or {}
            away = (g.get("teams") or {}).get("away") or {}
            if not (home.get("team") or {}).get("id") or not (away.get("team") or {}).get("id"):
                continue
            hid, aid = home["team"]["id"], away["team"]["id"]
            hi, ai = info.get(hid, {}), info.get(aid, {})
            hp, ap = home.get("probablePitcher") or {}, away.get("probablePitcher") or {}
            games.append(
                {
                    "gamePk": g["gamePk"],
                    "gameDate": g.get("gameDate") or "",
                    "status": (g.get("status") or {}).get("detailedState") or "Scheduled",
                    "venue": (g.get("venue") or {}).get("name") or "Unknown park",
                    "homeId": hid,
                    "awayId": aid,
                    "homeName": hi.get("name") or home["team"].get("name") or "Home",
                    "awayName": ai.get("name") or away["team"].get("name") or "Away",
                    "homeAbbr": hi.get("abbr") or "HOME",
                    "awayAbbr": ai.get("abbr") or "AWAY",
                    "homeSpId": hp.get("id"),
                    "awaySpId": ap.get("id"),
                    "homeSpName": hp.get("fullName"),
                    "awaySpName": ap.get("fullName"),
                }
            )

    records: dict[int, dict] = {}
    for rec in got["standings"].get("records") or []:
        for t in rec.get("teamRecords") or []:
            tid = (t.get("team") or {}).get("id")
            if tid:
                records[int(tid)] = {"wins": t.get("wins") or 0, "losses": t.get("losses") or 0, "winPct": _num(t.get("winningPercentage"), 0.5)}

    hit_map = _split_map(got["hitting"])
    pit_map = _split_map(got["pitching"])
    l7_map = _split_map(got["hittingL7"])
    vl_map = _split_map(got["hitVsL"])
    vr_map = _split_map(got["hitVsR"])

    teams = []
    for tid, meta in info.items():
        h = hit_map.get(tid, {})
        p = pit_map.get(tid, {})
        l7 = l7_map.get(tid, {})
        vl = vl_map.get(tid, {})
        vr = vr_map.get(tid, {})
        rec = records.get(tid)
        gp = max(1, _num(h.get("gamesPlayed"), (rec["wins"] + rec["losses"]) if rec else 1))
        season_ops = _num(h.get("ops"), 0.72)
        l7_gp = max(1, _num(l7.get("gamesPlayed"), 1))
        pa = max(1, _num(h.get("plateAppearances"), 1))
        teams.append(
            {
                "id": tid,
                "name": meta["name"],
                "abbr": meta["abbr"],
                "wins": rec["wins"] if rec else 0,
                "losses": rec["losses"] if rec else 0,
                "winPct": rec["winPct"] if rec else 0.5,
                "avg": _num(h.get("avg"), 0.245),
                "ops": season_ops,
                "slg": _num(h.get("slg"), 0.4),
                "obp": _num(h.get("obp"), 0.315),
                "runsPerGame": _num(h.get("runs")) / gp,
                "era": _num(p.get("era"), 4.2),
                "whip": _num(p.get("whip"), 1.3),
                "hrPerGame": _num(h.get("homeRuns")) / gp,
                "hitsPerGame": _num(h.get("hits")) / gp,
                "hrRate": _num(h.get("homeRuns")) / pa,
                "kPerNine": (_num(p.get("strikeOuts")) / _parse_ip(p.get("inningsPitched"))) * 9
                if _num(p.get("inningsPitched")) > 0
                else _num(p.get("strikeoutsPer9Inn"), 8.5),
                "kRate": _num(h.get("strikeOuts")) / pa,
                "l7Ops": _num(l7.get("ops"), season_ops),
                "l7Rpg": _num(l7.get("runs")) / l7_gp,
                "l7Pa": _num(l7.get("plateAppearances")),
                "vsLOps": _num(vl.get("ops"), season_ops),
                "vsROps": _num(vr.get("ops"), season_ops),
                "vsLPa": _num(vl.get("plateAppearances")),
                "vsRPa": _num(vr.get("plateAppearances")),
            }
        )

    sp_ids = list({i for g in games for i in (g.get("homeSpId"), g.get("awaySpId")) if isinstance(i, int)})
    hitter_map: dict[int, dict] = {}
    for h in _parse_hitters(got["hrLeaders"]) + _parse_hitters(got["hitLeaders"]):
        hitter_map.setdefault(h["id"], h)
    hitters = list(hitter_map.values())
    slate_team_ids = {g["homeId"] for g in games} | {g["awayId"] for g in games}
    slate_hitters = [h for h in hitters if h["teamId"] in slate_team_ids]
    with ThreadPoolExecutor(max_workers=2) as ex:
        pf = ex.submit(load_pitchers, sp_ids, date)
        lf = ex.submit(load_hitter_logs, [h["id"] for h in slate_hitters], date)
        pitchers, logs = pf.result(), lf.result()
    slate_games = build_slate(games, teams, pitchers, hitters)
    on_slate = {gid for g in slate_games for gid in (g["homeId"], g["awayId"])}
    trends = build_trends(slate_hitters, logs, slate_games)
    team_rows = sorted(
        [
            {
                "id": t["id"],
                "name": t["name"],
                "abbr": t["abbr"],
                "wins": t["wins"],
                "losses": t["losses"],
                "avg": t["avg"],
                "ops": t["ops"],
                "slg": t["slg"],
                "obp": t["obp"],
                "era": t["era"],
                "whip": t["whip"],
                "hrRate": t["hrRate"],
                "hitsPerGame": t["hitsPerGame"],
                "hrPerGame": t["hrPerGame"],
                "runsPerGame": t["runsPerGame"],
                "kPerNine": t["kPerNine"],
            }
            for t in teams
            if t["id"] in on_slate
        ],
        key=lambda t: t["abbr"],
    )
    return {
        "date": date,
        "fetchedAt": datetime.now(timezone.utc).isoformat(),
        "games": slate_games,
        "teams": team_rows,
        "trends": trends,
        "disclaimer": DISCLAIMER,
    }


def fetch_team(team_id: int) -> dict:
    with ThreadPoolExecutor(max_workers=6) as ex:
        futs = {
            "meta": ex.submit(mlb, "teams", {"teamId": str(team_id), "sportId": "1", "season": str(SEASON)}),
            "standings": ex.submit(mlb, "standings", {"leagueId": "103,104", "season": str(SEASON)}),
            "teamHit": ex.submit(mlb, "teams/stats", {"teamId": str(team_id), "season": str(SEASON), "group": "hitting", "stats": "season", "sportIds": "1"}),
            "teamPit": ex.submit(mlb, "teams/stats", {"teamId": str(team_id), "season": str(SEASON), "group": "pitching", "stats": "season", "sportIds": "1"}),
            "hitting": ex.submit(
                mlb,
                "stats",
                {"stats": "season", "group": "hitting", "season": str(SEASON), "sportId": "1", "teamId": str(team_id), "playerPool": "all", "limit": "40"},
            ),
            "pitching": ex.submit(
                mlb,
                "stats",
                {"stats": "season", "group": "pitching", "season": str(SEASON), "sportId": "1", "teamId": str(team_id), "playerPool": "all", "limit": "40"},
            ),
        }
        got = {k: v.result() for k, v in futs.items()}
    info = (got["meta"].get("teams") or [{}])[0]
    wins = losses = 0
    for rec in got["standings"].get("records") or []:
        for t in rec.get("teamRecords") or []:
            if (t.get("team") or {}).get("id") == team_id:
                wins = t.get("wins") or 0
                losses = t.get("losses") or 0
    h = {}
    for s in ((got["teamHit"].get("stats") or [{}])[0]).get("splits") or []:
        if (s.get("team") or {}).get("id") == team_id:
            h = s.get("stat") or {}
    p = {}
    for s in ((got["teamPit"].get("stats") or [{}])[0]).get("splits") or []:
        if (s.get("team") or {}).get("id") == team_id:
            p = s.get("stat") or {}
    gp = max(1, _num(h.get("gamesPlayed"), wins + losses or 1))
    pa = max(1, _num(h.get("plateAppearances"), 1))
    ip = _parse_ip(p.get("inningsPitched"))
    team = {
        "id": team_id,
        "name": info.get("name") or "Team",
        "abbr": info.get("abbreviation") or "MLB",
        "wins": wins,
        "losses": losses,
        "avg": _num(h.get("avg"), 0.245),
        "ops": _num(h.get("ops"), 0.72),
        "slg": _num(h.get("slg"), 0.4),
        "obp": _num(h.get("obp"), 0.315),
        "era": _num(p.get("era"), 4.2),
        "whip": _num(p.get("whip"), 1.3),
        "hrRate": _num(h.get("homeRuns")) / pa,
        "hitsPerGame": _num(h.get("hits")) / gp,
        "hrPerGame": _num(h.get("homeRuns")) / gp,
        "runsPerGame": _num(h.get("runs")) / gp,
        "kPerNine": (_num(p.get("strikeOuts")) / ip) * 9 if ip > 0 else _num(p.get("strikeoutsPer9Inn"), 8.5),
    }
    hitters = []
    for s in ((got["hitting"].get("stats") or [{}])[0]).get("splits") or []:
        st = s.get("stat") or {}
        p_a = _num(st.get("plateAppearances"))
        g = max(1, _num(st.get("gamesPlayed"), 1))
        if p_a >= 30:
            hitters.append(
                {
                    "id": (s.get("player") or {}).get("id") or 0,
                    "name": (s.get("player") or {}).get("fullName") or "Hitter",
                    "avg": _num(st.get("avg")),
                    "ops": _num(st.get("ops")),
                    "obp": _num(st.get("obp")),
                    "slg": _num(st.get("slg")),
                    "hits": _num(st.get("hits")),
                    "homeRuns": _num(st.get("homeRuns")),
                    "pa": p_a,
                    "games": g,
                    "hrRate": _num(st.get("homeRuns")) / p_a if p_a else 0,
                    "hitsPerGame": _num(st.get("hits")) / g,
                }
            )
    hitters = sorted(hitters, key=lambda r: -r["pa"])[:13]
    pitchers = []
    for s in ((got["pitching"].get("stats") or [{}])[0]).get("splits") or []:
        st = s.get("stat") or {}
        inn = _parse_ip(st.get("inningsPitched"))
        if inn >= 8:
            pitchers.append(
                {
                    "id": (s.get("player") or {}).get("id") or 0,
                    "name": (s.get("player") or {}).get("fullName") or "Pitcher",
                    "era": _num(st.get("era")),
                    "whip": _num(st.get("whip")),
                    "kPerNine": (_num(st.get("strikeOuts")) / inn) * 9 if inn else _num(st.get("strikeoutsPer9Inn")),
                    "hrPerNine": (_num(st.get("homeRuns")) / inn) * 9 if inn else _num(st.get("homeRunsPer9")),
                    "ip": inn,
                    "wins": _num(st.get("wins")),
                    "losses": _num(st.get("losses")),
                    "gamesStarted": _num(st.get("gamesStarted")),
                }
            )
    pitchers = sorted(pitchers, key=lambda r: (-r["gamesStarted"], -r["ip"]))[:12]
    return {"team": team, "hitters": hitters, "pitchers": pitchers}


# ---------------------------------------------------------------------------
# HTTP UI
# ---------------------------------------------------------------------------

_CACHE: dict[str, tuple[float, dict]] = {}
_CACHE_LOCK = threading.Lock()
_CACHE_TTL = 120.0


def _cached_slate(date: str) -> dict:
    now = datetime.now(timezone.utc).timestamp()
    with _CACHE_LOCK:
        hit = _CACHE.get("slate:" + date)
        if hit and now - hit[0] < _CACHE_TTL:
            return hit[1]
    payload = fetch_slate(date)
    with _CACHE_LOCK:
        _CACHE["slate:" + date] = (now, payload)
    return payload


def today_iso() -> str:
    return datetime.now(ZoneInfo("America/New_York")).date().isoformat()


HTML = r"""<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8"/>
<meta name="viewport" content="width=device-width, initial-scale=1"/>
<title>Diamond Desk</title>
<link rel="preconnect" href="https://fonts.googleapis.com"/>
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Fraunces:opsz,wght@9..144,500;9..144,600&family=IBM+Plex+Mono:wght@400;500&family=IBM+Plex+Sans:wght@400;500;600&display=swap"/>
<style>
:root {
  --bg: #0b0c0a; --fg: #eceae3; --card: #141512; --muted: #9a9a90;
  --line: #2a2c26; --pri: #d8ddd4; --pri-fg: #0b0c0a; --sec: #1c1e19;
  --up: #6f9e7a; --down: #c45c4a; --radius: 12px;
}
* { box-sizing: border-box; border-color: var(--line); }
html, body { margin: 0; background: linear-gradient(180deg,#0b0c0a 0%,#10110e 100%); color: var(--fg);
  font-family: "IBM Plex Sans", "Segoe UI", system-ui, sans-serif; min-height: 100%; }
button:not(:disabled), [role="button"] { cursor: pointer; }
.wrap { max-width: 72rem; margin: 0 auto; padding: 1.5rem 1.25rem 4rem; }
header { display: flex; flex-wrap: wrap; justify-content: space-between; gap: 1rem; padding-bottom: 1.25rem; border-bottom: 1px solid var(--line); }
.brand { display: flex; gap: .75rem; align-items: center; }
.brand svg { width: 2rem; height: 2rem; color: var(--pri); }
h1 { font-family: Fraunces, "Times New Roman", serif; font-size: 1.5rem; font-weight: 600; margin: 0; letter-spacing: -0.02em; }
.sub { margin: .25rem 0 0; color: var(--muted); font-size: .875rem; }
.row { display: flex; flex-wrap: wrap; gap: .5rem; align-items: center; }
input[type=date] { background: var(--sec); color: var(--fg); border: 1px solid var(--line); border-radius: 8px; padding: .55rem .75rem; font: inherit; height: 2.75rem; }
.btn { display: inline-flex; align-items: center; justify-content: center; gap: .4rem; height: 2.75rem; padding: 0 1rem;
  border-radius: 8px; border: 1px solid transparent; font: 500 .875rem/1 "IBM Plex Sans", sans-serif; color: var(--fg); background: var(--sec); }
.btn:hover { filter: brightness(1.08); }
.btn.pri { background: var(--pri); color: var(--pri-fg); }
.btn.ghost { background: transparent; }
.btn.outline { background: transparent; border-color: var(--line); }
.btn.sm { height: 2.25rem; padding: 0 .75rem; font-size: .75rem; }
.btn.on { background: var(--pri); color: var(--pri-fg); }
nav { display: flex; gap: .25rem; overflow-x: auto; margin: 1.25rem 0 1.5rem; }
.grid { display: grid; gap: 1rem; }
@media (min-width: 800px) { .grid.two { grid-template-columns: 1fr 1fr; } }
.card { background: var(--card); border: 1px solid var(--line); border-radius: var(--radius); padding: 1rem 1.1rem; }
.card h3 { font-family: Fraunces, serif; font-size: 1.1rem; margin: 0 0 .35rem; }
.muted { color: var(--muted); font-size: .875rem; }
.mono { font-family: "IBM Plex Mono", ui-monospace, monospace; font-variant-numeric: tabular-nums; }
.badge { display: inline-flex; align-items: center; border-radius: 999px; padding: .15rem .6rem; font-size: .75rem; }
.badge.up { background: color-mix(in srgb, var(--up) 18%, transparent); color: var(--up); }
.badge.down { background: color-mix(in srgb, var(--down) 18%, transparent); color: var(--down); }
.badge.out { border: 1px solid var(--line); color: var(--muted); }
.bar { height: 6px; background: var(--sec); border-radius: 99px; overflow: hidden; display: flex; margin: .75rem 0; }
.bar i { display: block; height: 100%; }
.bar .h { background: var(--pri); }
.bar .a { background: color-mix(in srgb, var(--muted) 70%, transparent); }
.ml { display: flex; justify-content: space-between; gap: .75rem; flex-wrap: wrap; }
.club { font-size: .75rem; letter-spacing: .06em; text-transform: uppercase; color: var(--muted); text-decoration: underline; text-underline-offset: 2px; background: none; border: 0; color: var(--muted); padding: 0; font: inherit; }
table { width: 100%; border-collapse: collapse; font-size: .875rem; }
th { text-align: left; font-size: .7rem; text-transform: uppercase; letter-spacing: .06em; color: var(--muted); padding: .7rem .9rem; background: var(--sec); }
td { padding: .7rem .9rem; border-top: 1px solid var(--line); }
.scroll { overflow-x: auto; border: 1px solid var(--line); border-radius: var(--radius); }
.chips { display: flex; flex-wrap: wrap; gap: .4rem; margin-bottom: 1rem; }
.hidden { display: none !important; }
details.factors { margin-top: .75rem; color: var(--muted); font-size: .8rem; }
.ticket { max-width: 40rem; margin: 0 auto; display: flex; flex-direction: column; gap: 1rem; }
.err { color: var(--down); }
footer { margin-top: 2.5rem; font-size: .75rem; color: var(--muted); line-height: 1.5; }
.sp { font-size: .8rem; color: var(--muted); }
</style>
</head>
<body>
<div class="wrap">
  <header>
    <div class="brand">
      <svg viewBox="0 0 32 32" fill="none" aria-hidden="true"><path d="M16 3.5 28.5 16 16 28.5 3.5 16 16 3.5Z" stroke="currentColor" stroke-width="1.6"/><path d="M16 10.5 21.5 16 16 21.5 10.5 16 16 10.5Z" fill="currentColor" opacity=".85"/></svg>
      <div>
        <h1>Diamond Desk</h1>
        <p class="sub">First five innings · starter vs lineup · decimal odds</p>
      </div>
    </div>
    <div class="row">
      <input type="date" id="date" aria-label="Slate date"/>
      <button class="btn" id="refresh" type="button">Refresh</button>
    </div>
  </header>
  <p class="sub" id="lede"></p>
  <nav id="tabs" aria-label="Desk sections"></nav>
  <main id="main"><p class="muted">Loading slate…</p></main>
  <footer id="foot"></footer>
</div>
<script>
const TABS = ["slate","trend","markets","parlay","team","method"];
const LABELS = {slate:"Slate", trend:"Trend", markets:"Markets", parlay:"Parlay", team:"Team", method:"Method"};
const KIND = {f5_total:"F5 runs", f5_team_runs:"Team runs", player_hits:"Player hits", f5_hrs:"F5 HRs", f5_team_hr:"Team HR", pitcher_ks:"Starter Ks", player_hr:"Player HR"};
const PROB_CUT = 0.6, TREND_FLOOR = 0.45;
const STORE = "diamond-desk-parlay-f5-v5";
let state = { tab: "slate", date: "", slate: null, team: null, focus: null, marketFilter: "all", trendFilter: "all", roster: "hitters", openBest: {} };
function pct(p){ return (p*100).toFixed(1)+"%"; }
function dec(x){ return Number(x).toFixed(2); }
function today(){ return new Date().toLocaleDateString("en-CA", { timeZone: "America/New_York" }); }
function addDays(iso,n){ const d=new Date(iso+"T12:00:00Z"); d.setUTCDate(d.getUTCDate()+n); return d.toISOString().slice(0,10); }
function firstPitch(iso){ if(!iso) return ""; return new Intl.DateTimeFormat("en-US",{timeZone:"America/New_York",weekday:"short",hour:"numeric",minute:"2-digit",timeZoneName:"short"}).format(new Date(iso)); }
function loadLegs(){ try { return JSON.parse(localStorage.getItem(STORE)||"[]"); } catch { return []; } }
function saveLegs(legs){ localStorage.setItem(STORE, JSON.stringify(legs)); }
function hasLeg(id){ return loadLegs().some(l => l.id===id); }
function addLeg(leg){ const legs = loadLegs(); if (!legs.some(l=>l.id===leg.id)) { legs.push(leg); saveLegs(legs); } render(); }
function removeLeg(id){ saveLegs(loadLegs().filter(l=>l.id!==id)); render(); }
function combine(legs){
  if (!legs.length) return {probability:0,fairOdds:0,marketOdds:0};
  return { probability: legs.reduce((p,l)=>p*l.probability,1), fairOdds: legs.reduce((p,l)=>p*l.fairOdds,1), marketOdds: legs.reduce((p,l)=>p*l.marketOdds,1) };
}
function hot(l){ return l.l7Ops - l.ops >= 0.025; }
function cold(l){ return l.ops - l.l7Ops >= 0.025; }
function fading(sp){ return !!(sp && sp.recentStarts>0 && sp.recentEra-sp.era>=0.35); }
function rolling(sp){ return !!(sp && sp.recentStarts>0 && sp.era-sp.recentEra>=0.35); }
function mlLeg(g){ return {id:`f5ml-${g.gamePk}`, gamePk:g.gamePk, title:`${g.moneyline.team} F5 ML vs ${g.moneyline.opponent}`, detail:`${g.moneyline.spreadHint} · ties push`, probability:g.moneyline.probability, fairOdds:g.moneyline.fairOdds, marketOdds:g.moneyline.marketOdds}; }
function propLeg(p,g){
  const matchup = p.matchup || `${g.awayAbbr} @ ${g.homeAbbr}`;
  const hasClub = p.label.includes(g.awayAbbr) || p.label.includes(g.homeAbbr) || (p.teamAbbr && p.label.includes(p.teamAbbr));
  return {id:p.id, gamePk:g.gamePk, title: hasClub ? p.label : `${p.label} · ${matchup}`, detail:matchup, probability:p.probability, fairOdds:p.fairOdds, marketOdds:p.marketOdds};
}
function mlTrend(g){
  if (g.moneyline.isHome) {
    if (fading(g.awayPitcher)) return g.awayAbbr+" starter ERA up";
    if (rolling(g.homePitcher)) return g.homeAbbr+" starter rolling";
    if (hot(g.homeLineup)) return g.homeAbbr+" L7 OPS up";
  } else {
    if (fading(g.homePitcher)) return g.homeAbbr+" starter ERA up";
    if (rolling(g.awayPitcher)) return g.awayAbbr+" starter rolling";
    if (hot(g.awayLineup)) return g.awayAbbr+" L7 OPS up";
  }
  return null;
}
function propTrend(p,g){
  const away = p.teamAbbr===g.awayAbbr, home = p.teamAbbr===g.homeAbbr;
  if (p.kind==="f5_total"){
    if (p.side==="over"){ if (g.parkFactor>=1.04) return "Hitter park ("+g.parkFactor.toFixed(2)+")"; if (fading(g.homePitcher)&&fading(g.awayPitcher)) return "Both starters getting hit"; if (hot(g.awayLineup)&&hot(g.homeLineup)) return "Both lineups hot L7"; }
    if (p.side==="under"){ if (g.parkFactor<=0.96) return "Pitcher park ("+g.parkFactor.toFixed(2)+")"; if (rolling(g.homePitcher)&&rolling(g.awayPitcher)) return "Both starters rolling"; if (cold(g.awayLineup)&&cold(g.homeLineup)) return "Both lineups cold L7"; }
  }
  if (p.kind==="f5_team_runs"){
    if (p.side==="over"){ if (away&&hot(g.awayLineup)) return g.awayAbbr+" L7 OPS "+g.awayLineup.l7Ops.toFixed(3); if (home&&hot(g.homeLineup)) return g.homeAbbr+" L7 OPS "+g.homeLineup.l7Ops.toFixed(3); if (away&&fading(g.homePitcher)) return g.homeAbbr+" starter ERA up"; if (home&&fading(g.awayPitcher)) return g.awayAbbr+" starter ERA up"; }
    if (p.side==="under"){ if (away&&cold(g.awayLineup)) return g.awayAbbr+" L7 OPS down"; if (home&&cold(g.homeLineup)) return g.homeAbbr+" L7 OPS down"; if (away&&rolling(g.homePitcher)) return g.homeAbbr+" starter rolling"; if (home&&rolling(g.awayPitcher)) return g.awayAbbr+" starter rolling"; }
  }
  if (p.kind==="pitcher_ks"){
    if (p.side==="over"){ if (away&&rolling(g.awayPitcher)) return g.awayAbbr+" starter rolling"; if (home&&rolling(g.homePitcher)) return g.homeAbbr+" starter rolling"; }
    if (p.side==="under"){ if (away&&fading(g.awayPitcher)) return g.awayAbbr+" starter ERA up"; if (home&&fading(g.homePitcher)) return g.homeAbbr+" starter ERA up"; }
  }
  return null;
}
function bestPicks(g, limit=6){
  const rows=[];
  const take=(leg,trend)=>{ if (leg.probability>=PROB_CUT) rows.push({leg, why: trend||"Model ≥ 60%", probability:leg.probability}); else if (trend && leg.probability>=TREND_FLOOR) rows.push({leg, why:trend, probability:leg.probability}); };
  take(mlLeg(g), mlTrend(g));
  g.props.forEach(p=>take(propLeg(p,g), propTrend(p,g)));
  const seen=new Set();
  return rows.filter(r=>{ if(seen.has(r.leg.id)) return false; seen.add(r.leg.id); return true; }).sort((a,b)=>b.probability-a.probability).slice(0,limit);
}
function addBtn(leg, label){
  const on = hasLeg(leg.id);
  return `<button class="btn sm ${on?"pri":"outline"}" data-leg='${JSON.stringify(leg).replace(/'/g,"&#39;")}' data-act="${on?"rm":"add"}">${on?"Remove":(label||"Add to parlay")}</button>`;
}
function edgeBadge(e){
  const up=e>=0.015, down=e<=-0.015;
  return `<span class="badge ${up?"up":down?"down":"out"}">${up?"+":""}${(e*100).toFixed(1)} pts</span>`;
}
function club(abbr, teamId, gamePk){
  return `<button class="club" data-team="${teamId}" data-game="${gamePk||""}">${abbr}</button>`;
}
function spLine(sp, fallback, abbr, teamId, gamePk){
  if (!sp) return `<div class="sp">${club(abbr,teamId,gamePk)} · ${fallback||"TBD starter"}</div>`;
  return `<div class="sp">${sp.name} ${club("("+sp.teamAbbr+")", teamId, gamePk)} · ${sp.hand}HP · ERA ${sp.era.toFixed(2)} · last ${sp.recentStarts||0} ${sp.recentEra.toFixed(2)}</div>`;
}
function renderTabs(){
  document.getElementById("tabs").innerHTML = TABS.map(t=>`<button class="btn sm ${state.tab===t?"on":"ghost"}" data-tab="${t}">${LABELS[t]}</button>`).join("");
}
async function loadSlate(){
  document.getElementById("main").innerHTML = `<p class="muted">Loading slate…</p>`;
  const r = await fetch("/api/slate?date="+encodeURIComponent(state.date));
  if (!r.ok) throw new Error("Could not load the slate");
  state.slate = await r.json();
  render();
}
async function loadTeam(id){
  const r = await fetch("/api/team?teamId="+id);
  if (!r.ok) throw new Error("team");
  state.team = await r.json();
  render();
}
function f5Total(g){ return g.props.find(p=>p.kind==="f5_total"); }
function gameCard(g){
  const tot = f5Total(g);
  const hw = g.homeWinProb, aw = g.awayWinProb;
  const picks = bestPicks(g,8).filter(r=>r.leg.id!==`f5ml-${g.gamePk}` && r.leg.id!==`${g.gamePk}-f5tot`);
  const open = !!state.openBest[g.gamePk];
  const ml = g.moneyline;
  return `<article class="card">
    <h3>${club(g.awayAbbr,g.awayId,g.gamePk)} at ${club(g.homeAbbr,g.homeId,g.gamePk)}</h3>
    <p class="muted">${firstPitch(g.gameDate)} · ${g.venue} · ${g.status}</p>
    ${spLine(g.awayPitcher, g.awaySp, g.awayAbbr, g.awayId, g.gamePk)}
    ${spLine(g.homePitcher, g.homeSp, g.homeAbbr, g.homeId, g.gamePk)}
    <div class="bar" title="F5 lead probabilities"><i class="a" style="width:${(aw*100).toFixed(1)}%"></i><i class="h" style="width:${(hw*100).toFixed(1)}%"></i></div>
    <div class="ml">
      <div><div class="muted">F5 ML</div><strong>${ml.spreadHint}</strong><div class="mono">${pct(ml.probability)} · fair ${dec(ml.fairOdds)}</div>${addBtn(mlLeg(g))}</div>
      ${tot?`<div><div class="muted">F5 total</div><strong>${tot.side==="over"?"Over":"Under"} ${tot.line}</strong><div class="mono">${pct(tot.probability)} · fair ${dec(tot.fairOdds)}</div>${addBtn(propLeg(tot,g))}</div>`:""}
    </div>
    <div class="row" style="margin-top:.75rem">${club(g.awayAbbr,g.awayId,g.gamePk)} OPS ${g.awayLineup.ops.toFixed(3)} · L7 ${g.awayLineup.l7Ops.toFixed(3)} · HRR ${(g.awayLineup.hrRate*100).toFixed(1)}%
    · ${club(g.homeAbbr,g.homeId,g.gamePk)} OPS ${g.homeLineup.ops.toFixed(3)} · L7 ${g.homeLineup.l7Ops.toFixed(3)} · HRR ${(g.homeLineup.hrRate*100).toFixed(1)}%</div>
    <button class="btn outline" style="width:100%;margin-top:.75rem;justify-content:space-between" data-best="${g.gamePk}">Best props ${picks.length}</button>
    <div class="${open?"":"hidden"}" id="best-${g.gamePk}">${picks.map(p=>`<div style="border-top:1px solid var(--line);padding:.6rem 0;display:flex;justify-content:space-between;gap:.5rem;flex-wrap:wrap"><div><div>${p.leg.title}</div><div class="muted">${pct(p.probability)} · fair ${dec(p.leg.fairOdds)} · ${p.why}</div></div>${addBtn(p.leg)}</div>`).join("")}</div>
    <details class="factors"><summary>Model factors</summary>${g.factors.map(f=>`<div>${f.label}: <span class="mono">${f.value}</span></div>`).join("")}</details>
  </article>`;
}
function renderSlate(){
  const games = state.slate.games||[];
  if (!games.length) return `<p class="muted">No games on this date.</p>`;
  return `<div class="grid two">${games.map(gameCard).join("")}</div>`;
}
function renderTrend(){
  let rows = state.slate.trends||[];
  if (state.trendFilter==="hits") rows = rows.filter(t=>t.kind==="player_hits");
  if (state.trendFilter==="hr") rows = rows.filter(t=>t.kind==="player_hr");
  return `<div>
    <div style="display:flex;justify-content:space-between;flex-wrap:wrap;gap:.75rem">
      <div><p style="font-family:Fraunces,serif;font-size:1.25rem;margin:0">Live streaks</p><p class="muted">Box-score hits and homers in a row, priced vs tonight's starter.</p></div>
      <div class="chips">${["all","hits","hr"].map(f=>`<button class="btn sm ${state.trendFilter===f?"on":"ghost"}" data-tfilter="${f}">${f==="all"?"All":f==="hits"?"Hits":"HR"}</button>`).join("")}</div>
    </div>
    ${rows.length?"":'<p class="muted">No live streaks of 4+ games with a hit, or 2+ with a homer, among tonight\'s clubs.</p>'}
    <div class="grid two" style="margin-top:1rem">${rows.map(t=>{
      const leg={id:t.pickId,gamePk:t.gamePk,title:t.label,detail:`${t.matchup} · ${t.streak} in a row`,probability:t.probability,fairOdds:t.fairOdds,marketOdds:t.marketOdds};
      return `<article class="card"><div style="display:flex;justify-content:space-between;gap:.75rem"><div><h3>${t.name} (${club(t.teamAbbr,t.teamId,t.gamePk)})</h3><p class="muted">${t.kind==="player_hr"?"to hit a HR":"Over "+t.line+" hits"}</p></div><span class="badge up">${t.streak} games in a row</span></div>
        <p class="mono muted">Last 5 · ${t.lastFive.join(" · ")}</p>
        <div style="display:flex;justify-content:space-between;gap:.75rem;flex-wrap:wrap;align-items:center"><p class="muted">${t.matchup} · ${pct(t.probability)} · fair ${dec(t.fairOdds)}</p>${addBtn(leg)}</div></article>`;
    }).join("")}</div>
  </div>`;
}
function kindGroup(k){ if(k==="pitcher_ks") return "ks"; if(k==="player_hits") return "hits"; if(k==="f5_hrs"||k==="f5_team_hr"||k==="player_hr") return "hr"; return "runs"; }
function renderMarkets(){
  const games = state.slate.games||[];
  let rows = games.flatMap(g=>g.props.map(p=>({g,p})));
  if (state.marketFilter!=="all") rows = rows.filter(r=>kindGroup(r.p.kind)===state.marketFilter);
  rows.sort((a,b)=>b.p.edge-a.p.edge);
  return `<div>
    <div class="chips">${[["all","All"],["runs","Runs"],["hits","Hits"],["hr","HR"],["ks","Ks"]].map(([id,l])=>`<button class="btn sm ${state.marketFilter===id?"on":"ghost"}" data-mfilter="${id}">${l}</button>`).join("")}</div>
    <div class="scroll"><table><thead><tr><th>Market</th><th>Type</th><th>Matchup</th><th>Prob</th><th>Fair</th><th>Book</th><th>Edge</th><th></th></tr></thead>
    <tbody>${rows.map(({g,p})=>`<tr><td><div>${p.label}</div><div class="muted">${p.reason}</div></td><td><span class="badge out">${KIND[p.kind]||p.kind}</span></td><td class="muted">${p.matchup||g.awayAbbr+" @ "+g.homeAbbr}</td><td class="mono">${pct(p.probability)}</td><td class="mono">${dec(p.fairOdds)}</td><td class="mono">${dec(p.marketOdds)}</td><td>${edgeBadge(p.edge)}</td><td>${addBtn(propLeg(p,g))}</td></tr>`).join("")}</tbody></table></div>
  </div>`;
}
function renderParlay(){
  const games = state.slate.games||[];
  const legs = loadLegs();
  const c = combine(legs);
  const catalog = games.flatMap(g=>bestPicks(g,6)).filter((r,i,a)=>a.findIndex(x=>x.leg.id===r.leg.id)===i).sort((a,b)=>b.probability-a.probability);
  return `<div class="ticket">
    <article class="card"><h3>Parlay ticket</h3>
      ${legs.length?legs.map(l=>`<div style="display:flex;justify-content:space-between;gap:.5rem;border-top:1px solid var(--line);padding:.6rem 0"><div><div>${l.title}</div><div class="muted">${l.detail} · ${pct(l.probability)}</div></div><button class="btn sm outline" data-rm="${l.id}">Remove</button></div>`).join("")+'<p class="mono">Combined '+pct(c.probability)+' · fair '+dec(c.fairOdds)+' · book '+dec(c.marketOdds)+'</p><p class="muted">Pays '+dec(payout(c.marketOdds))+' on a 1 unit stake.</p><button class="btn outline" data-clear="1">Clear ticket</button>':'<p class="muted">Select first-five legs from the slate to build a parlay.</p>'}
    </article>
    <article class="card"><h3>Best picks</h3><p class="muted">Model ≥ 60%, or a pick that lines up with a live starter / lineup / park trend (floor 45%).</p>
      ${catalog.map(p=>`<label style="display:flex;gap:.6rem;align-items:center;border-top:1px solid var(--line);padding:.55rem 0"><input type="checkbox" data-toggle='${JSON.stringify(p.leg).replace(/'/g,"&#39;")}' ${hasLeg(p.leg.id)?"checked":""}/><span><div>${p.leg.title}</div><div class="muted">${pct(p.probability)} · ${p.why}</div></span></label>`).join("")}
    </article>
  </div>`;
}
function payout(odds){ return Number(odds).toFixed(2); }
function renderTeam(){
  const teams = state.slate.teams||[];
  const games = state.slate.games||[];
  const tid = (state.focus&&state.focus.teamId) || (games[0]&&games[0].awayId) || (teams[0]&&teams[0].id);
  const t = state.team && state.team.team.id===tid ? state.team : null;
  if (tid && (!t || t.team.id!==tid)) loadTeam(tid);
  const game = games.find(g=>g.gamePk===(state.focus&&state.focus.gamePk)) || games.find(g=>g.homeId===tid||g.awayId===tid);
  const isHome = game && game.homeId===tid;
  const opp = game ? (isHome?game.awayPitcher:game.homePitcher) : null;
  return `<div>
    <div class="chips">${teams.map(x=>`<button class="btn sm ${x.id===tid?"on":"outline"}" data-team="${x.id}" data-game="${(games.find(g=>g.homeId===x.id||g.awayId===x.id)||{}).gamePk||""}">${x.abbr}</button>`).join("")}</div>
    ${t?`<article class="card"><h3>${t.team.name} <span class="muted">${t.team.wins}-${t.team.losses}</span></h3>
      <p class="muted">${game?`${game.awayAbbr} @ ${game.homeAbbr} · vs ${opp?opp.name:"TBD starter"}`:"Season lines."}</p>
      <div class="grid" style="grid-template-columns:repeat(auto-fit,minmax(7rem,1fr));gap:.6rem">
        ${[["AVG",t.team.avg.toFixed(3)],["OPS",t.team.ops.toFixed(3)],["HRR",(t.team.hrRate*100).toFixed(1)+"%"],["H/G",t.team.hitsPerGame.toFixed(1)],["HR/G",t.team.hrPerGame.toFixed(2)],["R/G",t.team.runsPerGame.toFixed(2)],["ERA",t.team.era.toFixed(2)],["K/9",t.team.kPerNine.toFixed(1)]].map(([k,v])=>`<div style="border:1px solid var(--line);border-radius:8px;padding:.5rem .7rem"><div class="muted" style="font-size:.7rem;letter-spacing:.06em;text-transform:uppercase">${k}</div><div class="mono" style="font-size:1.1rem">${v}</div></div>`).join("")}
      </div></article>
      <div class="chips" style="margin-top:1rem"><button class="btn sm ${state.roster==="hitters"?"on":"ghost"}" data-roster="hitters">Hitters</button><button class="btn sm ${state.roster==="pitchers"?"on":"ghost"}" data-roster="pitchers">Pitchers</button></div>
      ${state.roster==="hitters"?`<div class="scroll"><table><thead><tr><th>Hitter</th><th>AVG</th><th>H/G</th><th>HRR</th></tr></thead><tbody>${t.hitters.map(h=>`<tr><td>${h.name} (${t.team.abbr})</td><td class="mono">${h.avg.toFixed(3)}</td><td class="mono">${h.hitsPerGame.toFixed(2)}</td><td class="mono">${(h.hrRate*100).toFixed(1)}%</td></tr>`).join("")}</tbody></table></div>`:`<div class="scroll"><table><thead><tr><th>Pitcher</th><th>ERA</th><th>WHIP</th><th>K/9</th><th>IP</th></tr></thead><tbody>${t.pitchers.map(p=>`<tr><td>${p.name} (${t.team.abbr})</td><td class="mono">${p.era.toFixed(2)}</td><td class="mono">${p.whip.toFixed(2)}</td><td class="mono">${p.kPerNine.toFixed(1)}</td><td class="mono">${p.ip.toFixed(1)}</td></tr>`).join("")}</tbody></table></div>`}`:'<p class="muted">Loading team…</p>'}
  </div>`;
}
function renderMethod(){
  return `<article class="card"><h3>How the desk prices the first five</h3>
    <p class="muted">Starters and lineup form, not the bullpen. Extra innings and full-game moneylines lean on relievers. The first five innings are mostly the two named starters against each lineup's current form.</p>
    <p class="muted">Each refresh pulls the MLB Stats API: probable pitchers, season lines, last-28-day starts, last-week OPS, and platoon splits. F5 runs are a five-inning RA9 from the blended starter ERA, scaled by park, lineup OPS, and WHIP. Independent Poisson draws give P(home leads), P(away leads), and P(tie). The F5 moneyline uses P(lead | no tie) because a tied fifth is a push.</p>
    <p class="muted">Player hits are priced from AVG × expected F5 plate appearances. The Trend tab lists Over 0.5 hits after four straight games with a hit, Over 1.5 after three with 2+ hits, and a home-run pick after two straight games with a homer.</p>
    <p class="muted">Fair decimal odds are 1 / model probability. The book column is a synthetic 4.8% overround. Not betting advice. This Python build is meant to be frozen into a single executable with PyInstaller.</p>
  </article>`;
}
function render(){
  renderTabs();
  const s = state.slate;
  if (!s){ document.getElementById("main").innerHTML = `<p class="muted">Loading slate…</p>`; return; }
  const games = s.games||[];
  const topMl = [...games].sort((a,b)=>b.moneyline.edge-a.moneyline.edge)[0];
  const topTot = games.flatMap(g=>g.props.filter(p=>p.kind==="f5_total").map(p=>({g,p}))).sort((a,b)=>b.p.edge-a.p.edge)[0];
  document.getElementById("lede").innerHTML = (topMl?`<span>${topMl.moneyline.spreadHint}</span> · ${pct(topMl.moneyline.probability)} · ${topMl.awayAbbr} @ ${topMl.homeAbbr}`:"")+(topMl&&topTot?" · ":"")+(topTot?topTot.p.label:"");
  const tab = state.tab;
  let html = "";
  if (tab==="slate") html = renderSlate();
  else if (tab==="trend") html = renderTrend();
  else if (tab==="markets") html = renderMarkets();
  else if (tab==="parlay") html = renderParlay();
  else if (tab==="team") html = renderTeam();
  else html = renderMethod();
  document.getElementById("main").innerHTML = html;
  document.getElementById("foot").textContent = (s.disclaimer||"")+" Last pull "+new Date(s.fetchedAt).toLocaleString()+".";
}
document.addEventListener("click", (e)=>{
  const t = e.target.closest("[data-tab],[data-act],[data-best],[data-team],[data-rm],[data-clear],[data-mfilter],[data-tfilter],[data-roster],[data-toggle]");
  if (!t) return;
  if (t.dataset.tab){ state.tab = t.dataset.tab; if (state.tab==="team" && !state.focus && state.slate && state.slate.games[0]) state.focus={teamId:state.slate.games[0].awayId, gamePk:state.slate.games[0].gamePk}; render(); }
  else if (t.dataset.act==="add") addLeg(JSON.parse(t.dataset.leg.replace(/&#39;/g,"'")));
  else if (t.dataset.act==="rm") removeLeg(JSON.parse(t.dataset.leg.replace(/&#39;/g,"'")).id);
  else if (t.dataset.best){ state.openBest[t.dataset.best] = !state.openBest[t.dataset.best]; render(); }
  else if (t.dataset.team){ state.focus={teamId:Number(t.dataset.team), gamePk: t.dataset.game?Number(t.dataset.game):null}; state.tab="team"; state.team=null; render(); }
  else if (t.dataset.rm) removeLeg(t.dataset.rm);
  else if (t.dataset.clear){ saveLegs([]); render(); }
  else if (t.dataset.mfilter){ state.marketFilter=t.dataset.mfilter; render(); }
  else if (t.dataset.tfilter){ state.trendFilter=t.dataset.tfilter; render(); }
  else if (t.dataset.roster){ state.roster=t.dataset.roster; render(); }
  else if (t.dataset.toggle){ const leg=JSON.parse(t.dataset.toggle.replace(/&#39;/g,"'")); if (t.checked) addLeg(leg); else removeLeg(leg.id); }
});
document.getElementById("refresh").onclick = ()=>loadSlate().catch(err=>{ document.getElementById("main").innerHTML = `<p class="err">${err.message}</p>`; });
document.getElementById("date").onchange = (e)=>{ state.date=e.target.value; loadSlate().catch(err=>{ document.getElementById("main").innerHTML = `<p class="err">${err.message}</p>`; }); };
state.date = today();
document.getElementById("date").value = state.date;
loadSlate().catch(err=>{ document.getElementById("main").innerHTML = `<p class="err">${err.message}</p>`; });
</script>
</body>
</html>
"""


class DeskHandler(BaseHTTPRequestHandler):
    server_version = "DiamondDesk/1.0"

    def log_message(self, fmt: str, *args: Any) -> None:
        sys.stderr.write("[%s] %s\n" % (self.log_date_time_string(), fmt % args))

    def _send(self, code: int, ctype: str, body: bytes) -> None:
        self.send_response(code)
        self.send_header("Content-Type", ctype)
        self.send_header("Content-Length", str(len(body)))
        self.send_header("Cache-Control", "no-store")
        self.end_headers()
        self.wfile.write(body)

    def _json(self, code: int, payload: Any) -> None:
        self._send(code, "application/json; charset=utf-8", json.dumps(payload).encode("utf-8"))

    def do_GET(self) -> None:  # noqa: N802
        parsed = urlparse(self.path)
        path = parsed.path
        qs = parse_qs(parsed.query)
        try:
            if path in ("/", "/index.html"):
                self._send(200, "text/html; charset=utf-8", HTML.encode("utf-8"))
                return
            if path == "/api/slate":
                date = (qs.get("date") or [today_iso()])[0]
                if len(date) != 10:
                    self._json(400, {"error": "date must be YYYY-MM-DD"})
                    return
                self._json(200, _cached_slate(date))
                return
            if path == "/api/team":
                raw = (qs.get("teamId") or [""])[0]
                try:
                    team_id = int(raw)
                except ValueError:
                    self._json(400, {"error": "teamId required"})
                    return
                self._json(200, fetch_team(team_id))
                return
            self._json(404, {"error": "not found"})
        except Exception as exc:  # noqa: BLE001
            self._json(500, {"error": str(exc)})


def _self_test() -> int:
    assert abs(decimal_odds(0.5) - 2.0) < 1e-9
    assert abs(market_decimal(0.5, "x") - 1.0 / min(0.94, max(0.08, 0.5 * 1.048 + ((ord("x") % 7) - 3) * 0.008))) < 1e-9
    logs = [{"date": f"2026-08-{d:02d}", "hits": 1, "homeRuns": 0} for d in range(20, 26)]
    mk = streak_markets(logs)
    assert any(m["kind"] == "player_hits" and m["line"] == 0.5 and m["streak"] >= 4 for m in mk)
    proj = player_hit_projection(0.300, 400, 100, 1.0, 1.28)
    assert proj["line"] in (0.5, 1.5) and 0.08 <= proj["probability"] <= 0.92
    hr = player_hr_prob(30, 400, 100, 1.08, 1.3)
    assert 0.02 <= hr <= 0.48
    print("self-test ok")
    return 0


def main(argv: list[str] | None = None) -> int:
    argv = list(sys.argv[1:] if argv is None else argv)
    if "--self-test" in argv:
        return _self_test()
    dump = "--dump" in argv
    no_browser = "--no-browser" in argv
    port = 8765
    date = today_iso()
    i = 0
    while i < len(argv):
        if argv[i] == "--port" and i + 1 < len(argv):
            port = int(argv[i + 1])
            i += 2
            continue
        if argv[i] == "--date" and i + 1 < len(argv):
            date = argv[i + 1]
            i += 2
            continue
        i += 1
    if dump:
        print(json.dumps(fetch_slate(date), indent=2))
        return 0
    httpd = ThreadingHTTPServer(("127.0.0.1", port), DeskHandler)
    url = f"http://127.0.0.1:{port}/"
    print(f"Diamond Desk running at {url}", flush=True)
    if not no_browser:
        threading.Timer(0.4, lambda: webbrowser.open(url)).start()
    try:
        httpd.serve_forever()
    except KeyboardInterrupt:
        print("\nStopped.")
        return 0
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
