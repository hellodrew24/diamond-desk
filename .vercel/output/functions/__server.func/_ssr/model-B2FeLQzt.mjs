//#region node_modules/.nitro/vite/services/ssr/assets/model-B2FeLQzt.js
/** Fair decimal odds from a probability. */
function decimalOdds(p) {
	return 1 / Math.min(.97, Math.max(.03, p));
}
function formatDecimal(odds) {
	return odds.toFixed(2);
}
/** Payout on a $1 stake at decimal odds (includes stake). */
function payoutOnStake(odds, stake = 1) {
	return odds * stake;
}
function formatPct(p) {
	return `${(p * 100).toFixed(1)}%`;
}
/**
* Synthetic "book" decimal odds: apply a 4.8% overround and a
* deterministic 1–3% lean so the desk can show edge vs a market.
* Not live sportsbook prices.
*/
function marketDecimal(p, salt) {
	const lean = ([...salt].reduce((a, c) => a + c.charCodeAt(0), 0) % 7 - 3) * .008;
	return 1 / Math.min(.94, Math.max(.08, p * 1.048 + lean));
}
function edgePct(modelP, marketOdds) {
	return modelP - 1 / marketOdds;
}
var PARK = {
	"Coors Field": 1.18,
	"Great American Ball Park": 1.1,
	"Yankee Stadium": 1.08,
	"Fenway Park": 1.07,
	"Angel Stadium": .97,
	"Sutter Health Park": 1.04,
	"Dodger Stadium": .98,
	"Oracle Park": .9,
	"T-Mobile Park": .92,
	"Petco Park": .93,
	"loanDepot park": .94,
	"Comerica Park": .95,
	"Citi Field": .97
};
function parkFactor(venue) {
	if (PARK[venue] != null) return PARK[venue];
	const key = Object.keys(PARK).find((k) => venue.includes(k));
	return key ? PARK[key] : 1;
}
var F5_IP = 5;
var BP_IP = 4;
var HOME_F5_RUNS = .08;
var HOME_FG_RUNS = .12;
var EXTRAS_HOME = .53;
function clamp(n, lo, hi) {
	return Math.min(hi, Math.max(lo, n));
}
function blend(obs, prior, n, n0) {
	if (!Number.isFinite(obs) || n <= 0) return prior;
	const w = n / (n + n0);
	return w * obs + (1 - w) * prior;
}
function leagueAvg(teams) {
	if (!teams.length) return {
		ops: .72,
		rpg: 4.4,
		era: 4.15,
		k9: 8.6,
		hr: 1.15,
		whip: 1.28,
		avg: .245
	};
	const n = teams.length;
	return {
		ops: teams.reduce((s, t) => s + t.ops, 0) / n,
		rpg: teams.reduce((s, t) => s + t.runsPerGame, 0) / n,
		era: teams.reduce((s, t) => s + t.era, 0) / n,
		k9: teams.reduce((s, t) => s + t.kPerNine, 0) / n,
		hr: teams.reduce((s, t) => s + t.hrPerGame, 0) / n,
		whip: teams.reduce((s, t) => s + t.whip, 0) / n,
		avg: teams.reduce((s, t) => s + t.avg, 0) / n
	};
}
function poissonPmf(lambda, kMax = 16) {
	const l = clamp(lambda, .05, 14);
	const p = new Array(kMax + 1);
	p[0] = Math.exp(-l);
	for (let k = 1; k <= kMax; k++) p[k] = p[k - 1] * l / k;
	return p;
}
function poissonCdfOver(lambda, line) {
	const k = Math.floor(line);
	const pmf = poissonPmf(lambda, Math.max(18, k + 4));
	let p = 0;
	for (let i = 0; i <= k; i++) p += pmf[i] ?? 0;
	return clamp(1 - p, .08, .92);
}
function f5ScoreState(homeLam, awayLam) {
	const ph = poissonPmf(homeLam);
	const pa = poissonPmf(awayLam);
	let home = 0;
	let away = 0;
	let tie = 0;
	for (let i = 0; i < ph.length; i++) for (let j = 0; j < pa.length; j++) {
		const p = ph[i] * pa[j];
		if (i > j) home += p;
		else if (i < j) away += p;
		else tie += p;
	}
	const mass = home + away + tie || 1;
	return {
		home: home / mass,
		away: away / mass,
		tie: tie / mass
	};
}
function lineupOps(offense, hand) {
	const l7 = blend(offense.l7Ops || offense.ops, offense.ops, offense.l7Pa, 140);
	const rawVs = hand === "L" ? offense.vsLOps : hand === "R" ? offense.vsROps : offense.ops;
	const vsPa = hand === "L" ? offense.vsLPa : hand === "R" ? offense.vsRPa : 0;
	const vs = blend(rawVs || offense.ops, offense.ops, vsPa, 250);
	return {
		form: .4 * offense.ops + .35 * l7 + .25 * vs,
		l7,
		vs,
		vsHand: hand
	};
}
function fallbackPitcher(team, name) {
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
		recentStarts: 0
	};
}
function snapshotPitcher(sp, named, teamAbbr) {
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
		recentStarts: sp.recentStarts
	};
}
function snapshotLineup(offense, hand) {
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
		runsPerGame: offense.runsPerGame
	};
}
function f5RunsAgainst(offense, sp, park, avg) {
	const era = blend(sp.recentEra, sp.era || avg.era, sp.recentIp, 24);
	const whip = blend(sp.recentWhip, sp.whip || avg.whip, sp.recentIp, 24);
	const form = lineupOps(offense, sp.hand).form;
	const base = clamp(era, 1.6, 7.4) * 1.06 / 9 * F5_IP;
	const opsRel = clamp(form / avg.ops, .78, 1.28);
	const whipRel = clamp(whip / clamp(1.12 + (era - 4.05) * .13, .9, 1.7), .84, 1.22);
	const rpgRel = clamp(blend(offense.l7Pa > 80 && offense.l7Rpg > 1 ? offense.l7Rpg : offense.runsPerGame, offense.runsPerGame, offense.l7Pa, 160) / Math.max(avg.rpg, 3.6), .8, 1.25);
	return clamp(base * opsRel * park * (.72 + .28 * whipRel) * (.85 + .15 * rpgRel), .7, 4.6);
}
function bullpenRunsAgainst(offense, defense, park, avg) {
	const era = clamp((defense.era || avg.era) * 1.05, 2.6, 6.4);
	const form = lineupOps(offense, "S").form;
	const base = era / 9 * BP_IP;
	const opsRel = clamp(form / avg.ops, .78, 1.28);
	const rpgRel = clamp(blend(offense.l7Pa > 80 && offense.l7Rpg > 1 ? offense.l7Rpg : offense.runsPerGame, offense.runsPerGame, offense.l7Pa, 160) / Math.max(avg.rpg, 3.6), .8, 1.25);
	return clamp(base * opsRel * park * (.85 + .15 * rpgRel), .55, 4.4);
}
function f5HitsAgainst(offense, sp, park, avg) {
	const whip = blend(sp.recentWhip, sp.whip || avg.whip, sp.recentIp, 24);
	const avgRel = clamp((offense.avg || avg.avg) / Math.max(avg.avg, .22), .8, 1.28);
	return clamp(whip * F5_IP * .7 * avgRel * park, 2.4, 9);
}
function f5HrsAgainst(offense, sp, park, avg) {
	const fromSp = (sp.hrPerNine || avg.hr) / 9 * F5_IP;
	const fromBat = offense.hrPerGame * (F5_IP / 9);
	const rateRel = clamp((offense.hrRate || .032) / .032, .7, 1.55);
	return clamp((.55 * fromSp + .45 * fromBat) * park * rateRel, .12, 2.2);
}
function snapHalfLine(expected, lo, hi) {
	const snapped = Math.round(expected * 2) / 2;
	return clamp(snapped % 1 === 0 ? snapped + (expected >= snapped ? .5 : -.5) : snapped, lo, hi);
}
function kLineFor(lambda) {
	if (lambda >= 6.4) return 6.5;
	if (lambda >= 5.2) return 5.5;
	return 4.5;
}
function tagged(name, abbr) {
	return `${name} (${abbr})`;
}
/** P(at least one HR) over expected F5 plate appearances. */
function playerHrProb(hr, pa, games, park, oppHr9) {
	const rate = blend(pa > 0 ? hr / pa : .032, .032, pa, 140);
	const expPa = clamp((games > 0 ? pa / games : 3.9) * (F5_IP / 9), 1.4, 2.8);
	return clamp(1 - (1 - rate * park * clamp(1 + (oppHr9 - 1.15) * .12, .75, 1.4)) ** expPa, .02, .48);
}
/** Expected F5 hits and a half-hit line from AVG, park, and opposing WHIP. */
function playerHitProjection(avg, pa, games, park, oppWhip) {
	const expPa = clamp((games > 0 ? pa / games : 3.9) * (F5_IP / 9), 1.4, 2.8);
	const hitRate = blend(avg || .245, .245, pa, 80);
	const whipRel = clamp((oppWhip || 1.28) / 1.28, .84, 1.22);
	const lambda = clamp(expPa * hitRate * park * whipRel, .28, 2.2);
	const line = lambda >= 1.12 ? 1.5 : .5;
	const over = poissonCdfOver(lambda, line);
	if (line === .5) return {
		lambda,
		line,
		side: "over",
		probability: over
	};
	const side = over >= .5 ? "over" : "under";
	return {
		lambda,
		line,
		side,
		probability: side === "over" ? over : 1 - over
	};
}
function hitsOverProbability(avg, pa, games, park, oppWhip, line) {
	const { lambda } = playerHitProjection(avg, pa, games, park, oppWhip);
	return {
		lambda,
		probability: poissonCdfOver(lambda, line)
	};
}
function consecStreak(games, pred) {
	let n = 0;
	for (let i = games.length - 1; i >= 0; i--) {
		if (!pred(games[i])) break;
		n++;
	}
	return n;
}
/** Consecutive box-score hits / HR that qualify as a live streak pick. */
function streakMarkets(games) {
	if (!games.length) return [];
	const lastHits = games.slice(-5).map((g) => g.hits);
	const lastHrs = games.slice(-5).map((g) => g.homeRuns);
	const hit = consecStreak(games, (g) => g.hits >= 1);
	const multi = consecStreak(games, (g) => g.hits >= 2);
	const hr = consecStreak(games, (g) => g.homeRuns >= 1);
	const out = [];
	if (hit >= 4) out.push({
		kind: "player_hits",
		line: .5,
		streak: hit,
		lastFive: lastHits
	});
	if (multi >= 3) out.push({
		kind: "player_hits",
		line: 1.5,
		streak: multi,
		lastFive: lastHits
	});
	if (hr >= 2) out.push({
		kind: "player_hr",
		line: .5,
		streak: hr,
		lastFive: lastHrs
	});
	return out;
}
function projectGame(game, teams, pitchers, avg, hittersByTeam = /* @__PURE__ */ new Map()) {
	const home = teams.get(game.homeId);
	const away = teams.get(game.awayId);
	if (!home || !away) return null;
	const homeNamed = Boolean(game.homeSpName && game.homeSpId);
	const awayNamed = Boolean(game.awaySpName && game.awaySpId);
	const homeSp = (game.homeSpId ? pitchers.get(game.homeSpId) : void 0) ?? fallbackPitcher(home, game.homeSpName);
	const awaySp = (game.awaySpId ? pitchers.get(game.awaySpId) : void 0) ?? fallbackPitcher(away, game.awaySpName);
	const park = parkFactor(game.venue);
	const matchup = `${away.abbr} @ ${home.abbr}`;
	const homeF5 = f5RunsAgainst(home, awaySp, park, avg) + HOME_F5_RUNS;
	const awayF5 = f5RunsAgainst(away, homeSp, park, avg);
	const total = homeF5 + awayF5;
	const combHits = f5HitsAgainst(home, awaySp, park, avg) + f5HitsAgainst(away, homeSp, park, avg);
	const homeHrs = f5HrsAgainst(home, awaySp, park, avg);
	const awayHrs = f5HrsAgainst(away, homeSp, park, avg);
	const combHrs = homeHrs + awayHrs;
	const state = f5ScoreState(homeF5, awayF5);
	const noTie = Math.max(.04, 1 - state.tie);
	const homeWin = clamp(state.home / noTie, .22, .78);
	const awayWin = 1 - homeWin;
	const homeFg = homeF5 + bullpenRunsAgainst(home, away, park, avg) + HOME_FG_RUNS;
	const awayFg = awayF5 + bullpenRunsAgainst(away, home, park, avg);
	const fgTotal = homeFg + awayFg;
	const fgState = f5ScoreState(homeFg, awayFg);
	const fgHomeWin = clamp(fgState.home + fgState.tie * EXTRAS_HOME, .22, .78);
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
	const eraGap = blend(awaySp.recentEra, awaySp.era, awaySp.recentIp, 24) - blend(homeSp.recentEra, homeSp.era, homeSp.recentIp, 24);
	const homeForm = lineupOps(home, awaySp.hand);
	const awayForm = lineupOps(away, homeSp.hand);
	const opsGap = homeForm.form - awayForm.form;
	const factors = [
		{
			label: "Starter ERA gap (F5 blend)",
			value: `${eraGap >= 0 ? "+" : ""}${eraGap.toFixed(2)}`,
			lean: eraGap > .2 ? "home" : eraGap < -.2 ? "away" : "neutral"
		},
		{
			label: `${tagged(awaySp.name.split(" ").pop() ?? "Away SP", away.abbr)} last ${Math.max(1, awaySp.recentStarts)} ERA`,
			value: (awaySp.recentStarts > 0 ? awaySp.recentEra : awaySp.era).toFixed(2),
			lean: awaySp.recentEra - awaySp.era > .35 ? "home" : awaySp.recentEra - awaySp.era < -.35 ? "away" : "neutral"
		},
		{
			label: `${tagged(homeSp.name.split(" ").pop() ?? "Home SP", home.abbr)} last ${Math.max(1, homeSp.recentStarts)} ERA`,
			value: (homeSp.recentStarts > 0 ? homeSp.recentEra : homeSp.era).toFixed(2),
			lean: homeSp.recentEra - homeSp.era > .35 ? "away" : homeSp.recentEra - homeSp.era < -.35 ? "home" : "neutral"
		},
		{
			label: "Lineup form OPS (L7 + platoon)",
			value: `${opsGap >= 0 ? "+" : ""}${opsGap.toFixed(3)}`,
			lean: opsGap > .02 ? "home" : opsGap < -.02 ? "away" : "neutral"
		},
		{
			label: "Park factor",
			value: park.toFixed(2),
			lean: park > 1.04 ? "home" : park < .96 ? "away" : "neutral"
		},
		{
			label: "Full-game λ (starter + bullpen)",
			value: `${awayFg.toFixed(1)}–${homeFg.toFixed(1)}`,
			lean: homeFg - awayFg > .35 ? "home" : awayFg - homeFg > .35 ? "away" : "neutral"
		}
	];
	const line = snapHalfLine(total, 3.5, 7.5);
	const totOver = poissonCdfOver(total, line);
	const totSide = totOver >= .5 ? "over" : "under";
	const totP = totSide === "over" ? totOver : 1 - totOver;
	const props = [];
	const pushProp = (kind, label, lineVal, side, p, salt, reason, teamAbbr) => {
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
			teamAbbr
		});
	};
	pushProp("f5_total", `${totSide === "over" ? "Over" : "Under"} ${line} F5 runs · ${matchup}`, line, totSide, totP, `${game.gamePk}-f5tot`, `Projected ${total.toFixed(1)} runs through five at ${game.venue} (park ${park.toFixed(2)}).`);
	const fgLine = snapHalfLine(fgTotal, 6.5, 11.5);
	const fgTotOver = poissonCdfOver(fgTotal, fgLine);
	const fgTotSide = fgTotOver >= .5 ? "over" : "under";
	const fgTotP = fgTotSide === "over" ? fgTotOver : 1 - fgTotOver;
	pushProp("fg_total", `${fgTotSide === "over" ? "Over" : "Under"} ${fgLine} runs · ${matchup}`, fgLine, fgTotSide, fgTotP, `${game.gamePk}-fgtot`, `Projected ${fgTotal.toFixed(1)} nine-inning runs at ${game.venue} (starter F5 + bullpen, park ${park.toFixed(2)}).`);
	const pushTeamF5 = (team, lam, salt, vsName, vsAbbr) => {
		const teamLine = lam >= 2.35 ? 2.5 : 1.5;
		const over = poissonCdfOver(lam, teamLine);
		const side = over >= .5 ? "over" : "under";
		pushProp("f5_team_runs", `${team.abbr} ${side === "over" ? "Over" : "Under"} ${teamLine} F5 runs vs ${vsAbbr}`, teamLine, side, side === "over" ? over : 1 - over, salt, `F5 λ ${lam.toFixed(2)} vs ${tagged(vsName, vsAbbr)}.`, team.abbr);
	};
	pushTeamF5(away, awayF5, `${game.gamePk}-af5`, homeSp.name, home.abbr);
	pushTeamF5(home, homeF5, `${game.gamePk}-hf5`, awaySp.name, away.abbr);
	const oppWhip = (sp) => blend(sp.recentWhip, sp.whip || avg.whip, sp.recentIp, 24);
	const pushPlayerHits = (team, bats, whip) => {
		const ranked = [...bats].sort((a, b) => b.hits - a.hits || b.avg - a.avg).slice(0, 3);
		for (const h of ranked) {
			const proj = playerHitProjection(h.avg, h.pa, h.games, park, whip);
			pushProp("player_hits", `${tagged(h.name, team.abbr)} ${proj.side === "over" ? "Over" : "Under"} ${proj.line} hits`, proj.line, proj.side, proj.probability, `${game.gamePk}-ph-${h.id}`, `AVG ${h.avg.toFixed(3)} · F5 λ ${proj.lambda.toFixed(2)} vs tonight's starter at ${game.venue}.`, team.abbr);
		}
	};
	pushPlayerHits(away, hittersByTeam.get(away.id) ?? [], oppWhip(homeSp));
	pushPlayerHits(home, hittersByTeam.get(home.id) ?? [], oppWhip(awaySp));
	const hrLine = snapHalfLine(combHrs, .5, 2.5);
	const hrOver = poissonCdfOver(combHrs, hrLine);
	const hrSide = hrOver >= .5 ? "over" : "under";
	pushProp("f5_hrs", `${hrSide === "over" ? "Over" : "Under"} ${hrLine} F5 home runs · ${matchup}`, hrLine, hrSide, hrSide === "over" ? hrOver : 1 - hrOver, `${game.gamePk}-hr`, `Combined HR λ ${combHrs.toFixed(2)} (HRR ${(away.hrRate * 100).toFixed(1)}% / ${(home.hrRate * 100).toFixed(1)}%).`);
	const pushTeamHr = (team, lam, salt, vsAbbr) => {
		const p = poissonCdfOver(lam, .5);
		pushProp("f5_team_hr", `${team.abbr} to hit a F5 home run vs ${vsAbbr}`, .5, "over", p, salt, `${team.abbr} HRR ${(team.hrRate * 100).toFixed(1)}% · P(≥1 HR) ${formatPctRaw(p)} vs ${vsAbbr}.`, team.abbr);
	};
	pushTeamHr(away, awayHrs, `${game.gamePk}-ahr`, home.abbr);
	pushTeamHr(home, homeHrs, `${game.gamePk}-hhr`, away.abbr);
	const pushPlayerHrs = (team, bats, oppHr9) => {
		for (const h of bats.slice(0, 2)) {
			const p = playerHrProb(h.homeRuns, h.pa, h.games, park, oppHr9);
			const hrr = h.pa > 0 ? h.homeRuns / h.pa : .032;
			pushProp("player_hr", `${tagged(h.name, team.abbr)} to hit a HR`, .5, "over", p, `${game.gamePk}-phr-${h.id}`, `HRR ${(hrr * 100).toFixed(1)}% over ${h.pa} PA · P(HR) ${formatPctRaw(p)} at ${game.venue}.`, team.abbr);
		}
	};
	pushPlayerHrs(away, hittersByTeam.get(away.id) ?? [], homeSp.hrPerNine);
	pushPlayerHrs(home, hittersByTeam.get(home.id) ?? [], awaySp.hrPerNine);
	const kLam = (sp, opp) => clamp(blend(sp.recentK9, sp.kPerNine || avg.k9, sp.recentIp, 24) / 9 * F5_IP * (1 + (opp.kRate - .22) * .9), 2.8, 10);
	if (awayNamed) {
		const lam = kLam(awaySp, home);
		const kLine = kLineFor(lam);
		const over = poissonCdfOver(lam, kLine);
		const side = over >= .5 ? "over" : "under";
		pushProp("pitcher_ks", `${tagged(awaySp.name, away.abbr)} ${side === "over" ? "Over" : "Under"} ${kLine} Ks`, kLine, side, side === "over" ? over : 1 - over, `${game.gamePk}-ak`, `F5 projection ${lam.toFixed(1)} Ks vs ${home.abbr} (K% ${(home.kRate * 100).toFixed(0)}).`, away.abbr);
	}
	if (homeNamed) {
		const lam = kLam(homeSp, away);
		const kLine = kLineFor(lam);
		const over = poissonCdfOver(lam, kLine);
		const side = over >= .5 ? "over" : "under";
		pushProp("pitcher_ks", `${tagged(homeSp.name, home.abbr)} ${side === "over" ? "Over" : "Under"} ${kLine} Ks`, kLine, side, side === "over" ? over : 1 - over, `${game.gamePk}-hk`, `F5 projection ${lam.toFixed(1)} Ks vs ${away.abbr} (K% ${(away.kRate * 100).toFixed(0)}).`, home.abbr);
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
			reason: pickHome ? `${home.abbr} projected to lead after five, ${homeLead}–${awayLead}. Ties push (${(state.tie * 100).toFixed(0)}%).` : `${away.abbr} projected to lead after five, ${awayLead}–${homeLead}. Ties push (${(state.tie * 100).toFixed(0)}%).`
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
			reason: fgPickHome ? `${home.abbr} to win, ${homeFg.toFixed(1)}–${awayFg.toFixed(1)} through nine. Tied regulation goes extras (home ${Math.round(EXTRAS_HOME * 100)}%).` : `${away.abbr} to win, ${awayFg.toFixed(1)}–${homeFg.toFixed(1)} through nine. Tied regulation goes extras (home ${Math.round(EXTRAS_HOME * 100)}%).`
		},
		props,
		factors
	};
}
function formatPctRaw(p) {
	return `${(p * 100).toFixed(0)}%`;
}
function buildSlate(games, teams, pitchers, hitters = []) {
	const teamMap = new Map(teams.map((t) => [t.id, t]));
	const pitMap = new Map(pitchers.map((p) => [p.id, p]));
	const hittersByTeam = /* @__PURE__ */ new Map();
	for (const h of hitters) {
		const list = hittersByTeam.get(h.teamId) ?? [];
		list.push(h);
		hittersByTeam.set(h.teamId, list);
	}
	for (const list of hittersByTeam.values()) list.sort((a, b) => b.homeRuns - a.homeRuns || b.ops - a.ops);
	const avg = leagueAvg(teams);
	return games.map((g) => projectGame(g, teamMap, pitMap, avg, hittersByTeam)).filter((g) => g !== null);
}
//#endregion
export { formatPct as a, payoutOnStake as c, streakMarkets as d, tagged as f, formatDecimal as i, playerHitProjection as l, decimalOdds as n, hitsOverProbability as o, edgePct as r, marketDecimal as s, buildSlate as t, playerHrProb as u };
