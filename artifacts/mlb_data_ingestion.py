#!/usr/bin/env python3
"""
MLB Data Ingestion Pipeline for Comparative Performance Betting Model
=====================================================================
Pulls schedule, player season stats, probable pitchers, rosters/injuries,
and constructs Statcast-friendly feature tables from the public MLB Stats API.
Optional Baseball Savant CSV support for expected stats (xwOBA, etc.).

Requirements:
    pip install requests pandas python-dateutil

Usage:
    python mlb_data_ingestion.py                  # full refresh
    python mlb_data_ingestion.py --date 2026-08-29
    python mlb_data_ingestion.py --stats-only
    python mlb_data_ingestion.py --schedule-only

Author: Grok (xAI) – designed for the MLB betting model prototype
"""

from __future__ import annotations

import argparse
import json
import logging
import os
import sqlite3
import time
from datetime import datetime, timedelta, timezone

def utcnow_iso() -> str:
    return datetime.now(timezone.utc).isoformat()
from pathlib import Path
from typing import Any, Dict, List, Optional, Tuple

import pandas as pd
import requests
from requests.adapters import HTTPAdapter
from urllib3.util.retry import Retry

# ---------------------------------------------------------------------------
# Configuration
# ---------------------------------------------------------------------------

BASE_URL = "https://statsapi.mlb.com/api/v1"
SAVANT_CSV_BASE = "https://baseballsavant.mlb.com/statcast_search/csv"

DEFAULT_DB = Path("/tmp/mlb_features.db")
DEFAULT_SEASON = 2026
REQUEST_TIMEOUT = 20
MAX_RETRIES = 3
BACKOFF_FACTOR = 0.8
USER_AGENT = "MLB-Betting-Model-Ingestion/1.0 (research; contact: none)"

# Logging
logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s | %(levelname)-8s | %(message)s",
    datefmt="%Y-%m-%d %H:%M:%S",
)
logger = logging.getLogger("mlb_ingest")

# ---------------------------------------------------------------------------
# HTTP Session with retries
# ---------------------------------------------------------------------------

def create_session() -> requests.Session:
    session = requests.Session()
    retry = Retry(
        total=MAX_RETRIES,
        backoff_factor=BACKOFF_FACTOR,
        status_forcelist=[429, 500, 502, 503, 504],
        allowed_methods=["GET"],
    )
    adapter = HTTPAdapter(max_retries=retry)
    session.mount("https://", adapter)
    session.mount("http://", adapter)
    session.headers.update({"User-Agent": USER_AGENT, "Accept": "application/json"})
    return session


SESSION = create_session()


def api_get(endpoint: str, params: Optional[Dict[str, Any]] = None) -> Dict[str, Any]:
    """Safe GET against the MLB Stats API."""
    url = f"{BASE_URL}/{endpoint.lstrip('/')}"
    try:
        resp = SESSION.get(url, params=params or {}, timeout=REQUEST_TIMEOUT)
        resp.raise_for_status()
        return resp.json()
    except requests.RequestException as e:
        logger.error("API request failed: %s  %s", url, e)
        raise


# ---------------------------------------------------------------------------
# Database helpers
# ---------------------------------------------------------------------------

SCHEMA = """
CREATE TABLE IF NOT EXISTS meta (
    key   TEXT PRIMARY KEY,
    value TEXT
);

CREATE TABLE IF NOT EXISTS schedule (
    game_pk          INTEGER PRIMARY KEY,
    game_date        TEXT NOT NULL,
    game_datetime    TEXT,
    status           TEXT,
    home_team_id     INTEGER,
    home_team_name   TEXT,
    home_score       INTEGER,
    away_team_id     INTEGER,
    away_team_name   TEXT,
    away_score       INTEGER,
    venue_id         INTEGER,
    venue_name       TEXT,
    home_probable_id INTEGER,
    home_probable    TEXT,
    away_probable_id INTEGER,
    away_probable    TEXT,
    series_desc      TEXT,
    game_type        TEXT,
    updated_at       TEXT DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS teams (
    team_id     INTEGER PRIMARY KEY,
    name        TEXT,
    abbreviation TEXT,
    team_name   TEXT,
    location    TEXT,
    league_id   INTEGER,
    division_id INTEGER,
    venue_id    INTEGER,
    updated_at  TEXT DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS players (
    player_id   INTEGER PRIMARY KEY,
    full_name   TEXT,
    first_name  TEXT,
    last_name   TEXT,
    primary_pos TEXT,
    bat_side    TEXT,
    pitch_hand  TEXT,
    birth_date  TEXT,
    updated_at  TEXT DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS player_season_hitting (
    player_id   INTEGER,
    season      INTEGER,
    team_id     INTEGER,
    games       INTEGER,
    pa          INTEGER,
    ab          INTEGER,
    runs        INTEGER,
    hits        INTEGER,
    doubles     INTEGER,
    triples     INTEGER,
    hr          INTEGER,
    rbi         INTEGER,
    sb          INTEGER,
    cs          INTEGER,
    bb          INTEGER,
    so          INTEGER,
    hbp         INTEGER,
    avg         REAL,
    obp         REAL,
    slg         REAL,
    ops         REAL,
    babip       REAL,
    updated_at  TEXT DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (player_id, season, team_id)
);

CREATE TABLE IF NOT EXISTS player_season_pitching (
    player_id   INTEGER,
    season      INTEGER,
    team_id     INTEGER,
    games       INTEGER,
    gs          INTEGER,
    ip          REAL,
    wins        INTEGER,
    losses      INTEGER,
    saves       INTEGER,
    era         REAL,
    whip        REAL,
    so          INTEGER,
    bb          INTEGER,
    hr          INTEGER,
    hits        INTEGER,
    updated_at  TEXT DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (player_id, season, team_id)
);

CREATE TABLE IF NOT EXISTS rosters (
    team_id     INTEGER,
    player_id   INTEGER,
    season      INTEGER,
    status_code TEXT,
    status_desc TEXT,
    position    TEXT,
    jersey      TEXT,
    updated_at  TEXT DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (team_id, player_id, season)
);

CREATE INDEX IF NOT EXISTS idx_schedule_date ON schedule(game_date);
CREATE INDEX IF NOT EXISTS idx_hitting_season ON player_season_hitting(season);
CREATE INDEX IF NOT EXISTS idx_pitching_season ON player_season_pitching(season);
"""


def init_db(db_path: Path) -> sqlite3.Connection:
    conn = sqlite3.connect(db_path)
    conn.executescript(SCHEMA)
    conn.execute(
        "INSERT OR REPLACE INTO meta (key, value) VALUES (?, ?)",
        ("schema_version", "1.0"),
    )
    conn.commit()
    return conn


def upsert_many(conn: sqlite3.Connection, table: str, rows: List[Dict], pk_cols: List[str]):
    """Generic upsert using INSERT OR REPLACE."""
    if not rows:
        return
    cols = list(rows[0].keys())
    placeholders = ", ".join("?" * len(cols))
    col_names = ", ".join(cols)
    sql = f"INSERT OR REPLACE INTO {table} ({col_names}) VALUES ({placeholders})"
    values = [tuple(r.get(c) for c in cols) for r in rows]
    conn.executemany(sql, values)
    conn.commit()
    logger.info("Upserted %d rows into %s", len(rows), table)


# ---------------------------------------------------------------------------
# Data fetchers
# ---------------------------------------------------------------------------

def fetch_teams(conn: sqlite3.Connection, season: int = DEFAULT_SEASON) -> None:
    logger.info("Fetching teams...")
    data = api_get("teams", {"sportId": 1, "season": season})
    rows = []
    for t in data.get("teams", []):
        rows.append({
            "team_id": t["id"],
            "name": t.get("name"),
            "abbreviation": t.get("abbreviation"),
            "team_name": t.get("teamName"),
            "location": t.get("locationName"),
            "league_id": t.get("league", {}).get("id"),
            "division_id": t.get("division", {}).get("id"),
            "venue_id": t.get("venue", {}).get("id"),
            "updated_at": utcnow_iso(),
        })
    upsert_many(conn, "teams", rows, ["team_id"])


def fetch_schedule(
    conn: sqlite3.Connection,
    start_date: str,
    end_date: Optional[str] = None,
    hydrate: str = "probablePitcher,team,venue",
) -> None:
    """Fetch schedule for a date or date range."""
    end_date = end_date or start_date
    logger.info("Fetching schedule %s → %s", start_date, end_date)
    data = api_get(
        "schedule",
        {
            "sportId": 1,
            "startDate": start_date,
            "endDate": end_date,
            "hydrate": hydrate,
        },
    )
    rows = []
    for date_block in data.get("dates", []):
        for g in date_block.get("games", []):
            home = g.get("teams", {}).get("home", {})
            away = g.get("teams", {}).get("away", {})
            home_prob = home.get("probablePitcher") or {}
            away_prob = away.get("probablePitcher") or {}
            rows.append({
                "game_pk": g["gamePk"],
                "game_date": g.get("officialDate") or date_block.get("date"),
                "game_datetime": g.get("gameDate"),
                "status": g.get("status", {}).get("detailedState"),
                "home_team_id": home.get("team", {}).get("id"),
                "home_team_name": home.get("team", {}).get("name"),
                "home_score": home.get("score"),
                "away_team_id": away.get("team", {}).get("id"),
                "away_team_name": away.get("team", {}).get("name"),
                "away_score": away.get("score"),
                "venue_id": g.get("venue", {}).get("id"),
                "venue_name": g.get("venue", {}).get("name"),
                "home_probable_id": home_prob.get("id"),
                "home_probable": home_prob.get("fullName"),
                "away_probable_id": away_prob.get("id"),
                "away_probable": away_prob.get("fullName"),
                "series_desc": g.get("seriesDescription"),
                "game_type": g.get("gameType"),
                "updated_at": utcnow_iso(),
            })
    upsert_many(conn, "schedule", rows, ["game_pk"])


def fetch_player_season_stats(
    conn: sqlite3.Connection,
    season: int = DEFAULT_SEASON,
    group: str = "hitting",
    limit: int = 500,
) -> None:
    """Fetch qualified + non-qualified season stats."""
    logger.info("Fetching %s season stats for %s...", group, season)
    # First qualified
    data = api_get(
        "stats",
        {
            "stats": "season",
            "group": group,
            "season": season,
            "playerPool": "all",
            "limit": limit,
            "sportId": 1,
        },
    )
    rows = []
    player_rows = []
    for split in data.get("stats", [{}])[0].get("splits", []):
        player = split.get("player", {})
        team = split.get("team", {})
        stat = split.get("stat", {})
        pid = player.get("id")
        if not pid:
            continue

        player_rows.append({
            "player_id": pid,
            "full_name": player.get("fullName"),
            "first_name": player.get("firstName"),
            "last_name": player.get("lastName"),
            "primary_pos": split.get("position", {}).get("abbreviation"),
            "bat_side": None,  # filled later if needed
            "pitch_hand": None,
            "birth_date": None,
            "updated_at": utcnow_iso(),
        })

        if group == "hitting":
            rows.append({
                "player_id": pid,
                "season": season,
                "team_id": team.get("id"),
                "games": stat.get("gamesPlayed"),
                "pa": stat.get("plateAppearances"),
                "ab": stat.get("atBats"),
                "runs": stat.get("runs"),
                "hits": stat.get("hits"),
                "doubles": stat.get("doubles"),
                "triples": stat.get("triples"),
                "hr": stat.get("homeRuns"),
                "rbi": stat.get("rbi"),
                "sb": stat.get("stolenBases"),
                "cs": stat.get("caughtStealing"),
                "bb": stat.get("baseOnBalls"),
                "so": stat.get("strikeOuts"),
                "hbp": stat.get("hitByPitch"),
                "avg": _safe_float(stat.get("avg")),
                "obp": _safe_float(stat.get("obp")),
                "slg": _safe_float(stat.get("slg")),
                "ops": _safe_float(stat.get("ops")),
                "babip": _safe_float(stat.get("babip")),
                "updated_at": utcnow_iso(),
            })
        else:  # pitching
            rows.append({
                "player_id": pid,
                "season": season,
                "team_id": team.get("id"),
                "games": stat.get("gamesPlayed"),
                "gs": stat.get("gamesStarted"),
                "ip": _safe_float(stat.get("inningsPitched")),
                "wins": stat.get("wins"),
                "losses": stat.get("losses"),
                "saves": stat.get("saves"),
                "era": _safe_float(stat.get("era")),
                "whip": _safe_float(stat.get("whip")),
                "so": stat.get("strikeOuts"),
                "bb": stat.get("baseOnBalls"),
                "hr": stat.get("homeRuns"),
                "hits": stat.get("hits"),
                "updated_at": utcnow_iso(),
            })

    table = "player_season_hitting" if group == "hitting" else "player_season_pitching"
    upsert_many(conn, "players", player_rows, ["player_id"])
    upsert_many(conn, table, rows, ["player_id", "season", "team_id"])


def fetch_rosters(conn: sqlite3.Connection, season: int = DEFAULT_SEASON) -> None:
    """Fetch active rosters for all teams (captures injury / status info)."""
    logger.info("Fetching rosters for season %s...", season)
    # Get all team IDs first
    teams = pd.read_sql("SELECT team_id FROM teams", conn)
    if teams.empty:
        fetch_teams(conn, season)
        teams = pd.read_sql("SELECT team_id FROM teams", conn)

    all_rows = []
    for tid in teams["team_id"]:
        try:
            data = api_get(
                f"teams/{tid}/roster",
                {"rosterType": "active", "season": season},
            )
            for entry in data.get("roster", []):
                person = entry.get("person", {})
                status = entry.get("status", {})
                pos = entry.get("position", {})
                all_rows.append({
                    "team_id": tid,
                    "player_id": person.get("id"),
                    "season": season,
                    "status_code": status.get("code"),
                    "status_desc": status.get("description"),
                    "position": pos.get("abbreviation"),
                    "jersey": entry.get("jerseyNumber"),
                    "updated_at": utcnow_iso(),
                })
            time.sleep(0.15)  # be polite
        except Exception as e:
            logger.warning("Roster fetch failed for team %s: %s", tid, e)
    upsert_many(conn, "rosters", all_rows, ["team_id", "player_id", "season"])


def _safe_float(val: Any) -> Optional[float]:
    if val is None or val == "":
        return None
    try:
        return float(val)
    except (TypeError, ValueError):
        return None


# ---------------------------------------------------------------------------
# Optional: Baseball Savant expected-stats CSV (lightweight)
# ---------------------------------------------------------------------------

def fetch_savant_expected_stats(
    season: int = DEFAULT_SEASON,
    min_pa: int = 50,
    out_path: Optional[Path] = None,
) -> pd.DataFrame:
    """
    Download a Statcast expected-stats CSV for batters.
    Note: Savant CSV endpoints can change; this is a best-effort helper.
    """
    # Construct a reasonable CSV request (may need adjustment if Savant changes)
    params = {
        "all": "true",
        "hfGT": "R|",
        "hfSea": f"{season}|",
        "player_type": "batter",
        "min_pas": str(min_pa),
        "group_by": "name",
        "sort_col": "xwoba",
        "sort_order": "desc",
        "type": "details",
    }
    logger.info("Attempting Savant expected-stats download (may be rate-limited)...")
    try:
        resp = SESSION.get(SAVANT_CSV_BASE, params=params, timeout=60)
        resp.raise_for_status()
        from io import StringIO
        df = pd.read_csv(StringIO(resp.text))
        if out_path:
            df.to_parquet(out_path, index=False)
            logger.info("Saved Savant data → %s (%d rows)", out_path, len(df))
        return df
    except Exception as e:
        logger.warning("Savant CSV fetch failed (common if endpoint changes): %s", e)
        return pd.DataFrame()


# ---------------------------------------------------------------------------
# High-level orchestration
# ---------------------------------------------------------------------------

def full_refresh(
    db_path: Path = DEFAULT_DB,
    season: int = DEFAULT_SEASON,
    lookback_days: int = 7,
    include_savant: bool = False,
) -> None:
    """Run a complete data refresh."""
    logger.info("=== MLB Data Ingestion – Full Refresh ===")
    conn = init_db(db_path)

    # 1. Teams
    fetch_teams(conn, season)

    # 2. Schedule (today ± lookback)
    today = datetime.now(timezone.utc).date()
    start = (today - timedelta(days=lookback_days)).isoformat()
    end = (today + timedelta(days=3)).isoformat()  # a few days ahead
    fetch_schedule(conn, start, end)

    # 3. Season stats
    fetch_player_season_stats(conn, season, group="hitting")
    time.sleep(0.5)
    fetch_player_season_stats(conn, season, group="pitching")

    # 4. Rosters / injury status
    fetch_rosters(conn, season)

    # 5. Optional Savant
    if include_savant:
        savant_path = db_path.parent / f"savant_expected_{season}.parquet"
        fetch_savant_expected_stats(season, out_path=savant_path)

    # Meta
    conn.execute(
        "INSERT OR REPLACE INTO meta (key, value) VALUES (?, ?)",
        ("last_full_refresh", utcnow_iso()),
    )
    conn.commit()
    conn.close()
    logger.info("Full refresh complete → %s", db_path)


def schedule_only(db_path: Path, date: str) -> None:
    conn = init_db(db_path)
    fetch_schedule(conn, date)
    conn.close()


def stats_only(db_path: Path, season: int) -> None:
    conn = init_db(db_path)
    fetch_teams(conn, season)
    fetch_player_season_stats(conn, season, "hitting")
    fetch_player_season_stats(conn, season, "pitching")
    conn.close()


# ---------------------------------------------------------------------------
# CLI
# ---------------------------------------------------------------------------

def main():
    parser = argparse.ArgumentParser(description="MLB data ingestion for betting model")
    parser.add_argument("--db", type=Path, default=DEFAULT_DB, help="SQLite database path")
    parser.add_argument("--season", type=int, default=DEFAULT_SEASON)
    parser.add_argument("--date", type=str, help="Specific date YYYY-MM-DD for schedule")
    parser.add_argument("--lookback", type=int, default=7, help="Days of schedule history")
    parser.add_argument("--schedule-only", action="store_true")
    parser.add_argument("--stats-only", action="store_true")
    parser.add_argument("--savant", action="store_true", help="Also attempt Savant CSV")
    args = parser.parse_args()

    if args.schedule_only:
        date = args.date or datetime.now(timezone.utc).date().isoformat()
        schedule_only(args.db, date)
    elif args.stats_only:
        stats_only(args.db, args.season)
    else:
        full_refresh(
            db_path=args.db,
            season=args.season,
            lookback_days=args.lookback,
            include_savant=args.savant,
        )


if __name__ == "__main__":
    main()
