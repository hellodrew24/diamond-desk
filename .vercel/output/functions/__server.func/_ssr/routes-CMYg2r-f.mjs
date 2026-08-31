import { i as __toESM } from "../_runtime.mjs";
import { n as require_react } from "../_libs/@radix-ui/react-compose-refs+[...].mjs";
import { n as QueryClientProvider, r as require_jsx_runtime, t as useQuery } from "../_libs/react+tanstack__react-query.mjs";
import { t as createServerFn } from "./ssr.mjs";
import { a as formatPct, c as payoutOnStake, f as tagged, i as formatDecimal, l as playerHitProjection, n as decimalOdds, s as marketDecimal, u as playerHrProb } from "./model-B2FeLQzt.mjs";
import { a as Trash2, c as RefreshCw, d as Flame, f as Download, h as ChartColumn, i as TrendingUp, l as Plus, m as Check, n as Users, o as Target, p as ChevronDown, s as Search, t as X, u as Layers } from "../_libs/lucide-react.mjs";
import { a as addDaysISO, i as createSsrRpc, n as Route, o as formatFirstPitch, r as getSlate, s as mlbTodayISO } from "./router-CvDUN6SA.mjs";
import { t as QueryClient } from "../_libs/tanstack__query-core.mjs";
import { n as clsx, t as cva } from "../_libs/class-variance-authority+clsx.mjs";
import { t as twMerge } from "../_libs/tailwind-merge.mjs";
import { t as Slot } from "../_libs/radix-ui__react-slot.mjs";
import { n as create, t as persist } from "../_libs/zustand.mjs";
//#region node_modules/.nitro/vite/services/ssr/assets/routes-CMYg2r-f.js
var import_react = /* @__PURE__ */ __toESM(require_react());
var import_jsx_runtime = require_jsx_runtime();
function cn(...inputs) {
	return twMerge(clsx(inputs));
}
var badgeVariants = cva("inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium tabular-nums", {
	variants: { variant: {
		default: "bg-secondary text-secondary-foreground",
		up: "bg-up/15 text-up",
		down: "bg-down/15 text-down",
		outline: "border border-border text-muted-foreground"
	} },
	defaultVariants: { variant: "default" }
});
function Badge({ className, variant, ...props }) {
	return /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
		className: cn(badgeVariants({
			variant,
			className
		})),
		...props
	});
}
var buttonVariants = cva("inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-md text-sm font-medium transition-[opacity,transform,background-color] duration-[var(--motion-quick)] ease-[var(--ease-out)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:pointer-events-none disabled:opacity-50 active:scale-[0.98] [&_svg]:size-4 [&_svg]:shrink-0", {
	variants: {
		variant: {
			default: "bg-primary text-primary-foreground hover:opacity-90",
			secondary: "bg-secondary text-secondary-foreground hover:bg-muted",
			outline: "border border-border bg-transparent hover:bg-secondary",
			ghost: "hover:bg-secondary",
			destructive: "bg-destructive text-destructive-foreground hover:opacity-90"
		},
		size: {
			default: "h-11 px-4",
			sm: "h-9 px-3 text-xs",
			lg: "h-12 px-5",
			icon: "size-11"
		}
	},
	defaultVariants: {
		variant: "default",
		size: "default"
	}
});
function Button({ className, variant, size, asChild = false, ...props }) {
	return /* @__PURE__ */ (0, import_jsx_runtime.jsx)(asChild ? Slot : "button", {
		className: cn(buttonVariants({
			variant,
			size,
			className
		})),
		...props
	});
}
function Card({ className, ...props }) {
	return /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
		className: cn("rounded-xl border border-border bg-card text-card-foreground", className),
		...props
	});
}
function CardHeader({ className, ...props }) {
	return /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
		className: cn("flex flex-col gap-1 p-5 pb-3", className),
		...props
	});
}
function CardTitle({ className, ...props }) {
	return /* @__PURE__ */ (0, import_jsx_runtime.jsx)("h3", {
		className: cn("font-display text-lg font-medium tracking-tight", className),
		...props
	});
}
function CardDescription({ className, ...props }) {
	return /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
		className: cn("text-sm text-muted-foreground", className),
		...props
	});
}
function CardContent({ className, ...props }) {
	return /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
		className: cn("p-5 pt-0", className),
		...props
	});
}
function Input({ className, ...props }) {
	return /* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", {
		className: cn("flex h-11 w-full rounded-md border border-border bg-background px-3 text-sm text-foreground", "placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring", className),
		...props
	});
}
function Separator({ className, ...props }) {
	return /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
		className: cn("h-px w-full bg-border", className),
		role: "separator",
		...props
	});
}
function Skeleton({ className, ...props }) {
	return /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
		className: cn("animate-pulse rounded-md bg-secondary", className),
		...props
	});
}
var getTeam = createServerFn({ method: "GET" }).validator((input) => {
	if (!input?.teamId || !Number.isFinite(input.teamId)) throw new Error("teamId required");
	return { teamId: Math.trunc(input.teamId) };
}).handler(createSsrRpc("8c8a30394f9f7f4cfd427a74fb0ca2c3a06781f9918cf99f9e3bd55b060a0d97"));
var useParlay = create()(persist((set, get) => ({
	legs: [],
	add: (leg) => set((s) => s.legs.some((l) => l.id === leg.id) ? s : { legs: [...s.legs, leg] }),
	remove: (id) => set((s) => ({ legs: s.legs.filter((l) => l.id !== id) })),
	clear: () => set({ legs: [] }),
	has: (id) => get().legs.some((l) => l.id === id)
}), { name: "diamond-desk-parlay-f5-v5" }));
function combineParlay(legs) {
	if (!legs.length) return {
		probability: 0,
		fairOdds: 0,
		marketOdds: 0
	};
	return {
		probability: legs.reduce((p, l) => p * l.probability, 1),
		fairOdds: legs.reduce((p, l) => p * l.fairOdds, 1),
		marketOdds: legs.reduce((p, l) => p * l.marketOdds, 1)
	};
}
function parlaySentence(legs) {
	if (!legs.length) return "Select first-five legs from the slate to build a parlay.";
	const names = legs.map((l) => l.title);
	if (names.length === 1) return `Bet on ${names[0]}.`;
	if (names.length === 2) return `Bet on ${names[0]} and ${names[1]}.`;
	return `Bet on ${names.slice(0, -1).join(", ")}, and ${names[names.length - 1]}.`;
}
function DiamondMark({ className }) {
	return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("svg", {
		viewBox: "0 0 32 32",
		className,
		"aria-hidden": "true",
		children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("path", {
			d: "M16 3.5 28.5 16 16 28.5 3.5 16 16 3.5Z",
			fill: "none",
			stroke: "currentColor",
			strokeWidth: "1.6"
		}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("path", {
			d: "M16 10.5 21.5 16 16 21.5 10.5 16 16 10.5Z",
			fill: "currentColor",
			opacity: "0.85"
		})]
	});
}
function Odds({ value }) {
	return /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
		className: "font-mono tabular-nums",
		children: formatDecimal(value)
	});
}
function EdgeBadge({ edge }) {
	const up = edge >= .015;
	return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)(Badge, {
		variant: up ? "up" : edge <= -.015 ? "down" : "outline",
		children: [
			up ? "+" : "",
			(edge * 100).toFixed(1),
			" pts"
		]
	});
}
function AddLegButton({ leg, label, edge }) {
	const has = useParlay((s) => s.legs.some((l) => l.id === leg.id));
	const add = useParlay((s) => s.add);
	const remove = useParlay((s) => s.remove);
	const edgeLabel = edge != null ? `${edge >= 0 ? "+" : ""}${(edge * 100).toFixed(1)} pts` : null;
	return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)(Button, {
		size: "sm",
		variant: has ? "secondary" : "outline",
		onClick: () => has ? remove(leg.id) : add(leg),
		"aria-pressed": has,
		className: "min-h-11 shrink-0",
		children: [has ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)(X, {}) : /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Plus, {}), has ? "Remove" : edgeLabel ? `Add ${edgeLabel}` : label ?? "Add to parlay"]
	});
}
function mlLeg(g) {
	return {
		id: `f5ml-${g.gamePk}`,
		gamePk: g.gamePk,
		title: `${g.moneyline.team} F5 ML vs ${g.moneyline.opponent}`,
		detail: `${g.moneyline.spreadHint} · ties push`,
		probability: g.moneyline.probability,
		fairOdds: g.moneyline.fairOdds,
		marketOdds: g.moneyline.marketOdds
	};
}
function fgMlLeg(g) {
	return {
		id: `fgml-${g.gamePk}`,
		gamePk: g.gamePk,
		title: `${g.fgMoneyline.team} ML vs ${g.fgMoneyline.opponent}`,
		detail: `${g.fgMoneyline.spreadHint} · extras included`,
		probability: g.fgMoneyline.probability,
		fairOdds: g.fgMoneyline.fairOdds,
		marketOdds: g.fgMoneyline.marketOdds
	};
}
function propLeg(p, g) {
	const matchup = p.matchup || `${g.awayAbbr} @ ${g.homeAbbr}`;
	const hasClub = p.label.includes(g.awayAbbr) || p.label.includes(g.homeAbbr) || Boolean(p.teamAbbr && p.label.includes(p.teamAbbr));
	return {
		id: p.id,
		gamePk: g.gamePk,
		title: hasClub ? p.label : `${p.label} · ${matchup}`,
		detail: matchup,
		probability: p.probability,
		fairOdds: p.fairOdds,
		marketOdds: p.marketOdds
	};
}
function f5Total(g) {
	return g.props.find((p) => p.kind === "f5_total");
}
function fgTotal(g) {
	return g.props.find((p) => p.kind === "fg_total");
}
var PROB_CUT = .6;
var TREND_FLOOR = .45;
function hotLineup(l) {
	return l.l7Ops - l.ops >= .025;
}
function coldLineup(l) {
	return l.ops - l.l7Ops >= .025;
}
function fading(sp) {
	return Boolean(sp && sp.recentStarts > 0 && sp.recentEra - sp.era >= .35);
}
function rolling(sp) {
	return Boolean(sp && sp.recentStarts > 0 && sp.era - sp.recentEra >= .35);
}
function mlTrend(g) {
	if (g.moneyline.isHome) {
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
function propTrend(p, g) {
	const away = p.teamAbbr === g.awayAbbr;
	const home = p.teamAbbr === g.homeAbbr;
	if (p.kind === "f5_total" || p.kind === "fg_total") {
		if (p.side === "over") {
			if (g.parkFactor >= 1.04) return `Hitter park (${g.parkFactor.toFixed(2)})`;
			if (fading(g.homePitcher) && fading(g.awayPitcher)) return "Both starters getting hit";
			if (hotLineup(g.awayLineup) && hotLineup(g.homeLineup)) return "Both lineups hot L7";
		}
		if (p.side === "under") {
			if (g.parkFactor <= .96) return `Pitcher park (${g.parkFactor.toFixed(2)})`;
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
function bestPicksForGame(g, limit = 6) {
	const rows = [];
	const take = (leg, trend) => {
		if (leg.probability >= PROB_CUT) {
			rows.push({
				leg,
				probability: leg.probability,
				why: trend ?? "Model ≥ 60%"
			});
			return;
		}
		if (trend && leg.probability >= TREND_FLOOR) rows.push({
			leg,
			probability: leg.probability,
			why: trend
		});
	};
	take(mlLeg(g), mlTrend(g));
	take(fgMlLeg(g), mlTrend(g));
	for (const p of g.props) take(propLeg(p, g), propTrend(p, g));
	const seen = /* @__PURE__ */ new Set();
	return rows.filter((r) => {
		if (seen.has(r.leg.id)) return false;
		seen.add(r.leg.id);
		return true;
	}).sort((a, b) => b.probability - a.probability).slice(0, limit);
}
function cardProps(g) {
	const headline = /* @__PURE__ */ new Set([
		`f5ml-${g.gamePk}`,
		`${g.gamePk}-f5tot`,
		`fgml-${g.gamePk}`,
		`${g.gamePk}-fgtot`
	]);
	return bestPicksForGame(g, 8).filter((r) => !headline.has(r.leg.id));
}
function SpLine({ sp, fallback, onTeam }) {
	if (!sp) return /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
		className: "text-muted-foreground",
		children: fallback
	});
	return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", { children: [
		sp.name,
		" ",
		/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
			type: "button",
			onClick: onTeam,
			className: "text-muted-foreground underline decoration-border underline-offset-2 hover:text-foreground hover:decoration-foreground",
			children: [
				"(",
				sp.teamAbbr,
				")"
			]
		}),
		" ",
		/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
			className: "text-muted-foreground",
			children: [
				sp.hand,
				" · ",
				sp.era.toFixed(2),
				" ERA",
				sp.recentStarts > 0 ? ` · L${sp.recentStarts} ${sp.recentEra.toFixed(2)}` : ""
			]
		})
	] });
}
function WinBar({ game, book }) {
	if (book === "fg") {
		const away = game.fgAwayWinProb;
		const home = game.fgHomeWinProb;
		return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
			className: "mb-1.5 flex justify-between text-xs text-muted-foreground",
			children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", { children: [
				game.awayAbbr,
				" ",
				formatPct(away)
			] }), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", { children: [
				game.homeAbbr,
				" ",
				formatPct(home)
			] })]
		}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
			className: "flex h-1.5 overflow-hidden rounded-full bg-border",
			children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
				className: "h-full bg-muted-foreground",
				style: { width: `${away * 100}%` }
			}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
				className: "h-full bg-primary",
				style: { width: `${home * 100}%` }
			})]
		})] });
	}
	const away = game.f5AwayLeadProb;
	const tie = game.f5TieProb;
	const home = game.f5HomeLeadProb;
	return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
		className: "mb-1.5 flex justify-between text-xs text-muted-foreground",
		children: [
			/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", { children: [
				game.awayAbbr,
				" ",
				formatPct(away)
			] }),
			/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
				className: "font-mono tabular-nums",
				children: ["tie ", formatPct(tie)]
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", { children: [
				game.homeAbbr,
				" ",
				formatPct(home)
			] })
		]
	}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
		className: "flex h-1.5 overflow-hidden rounded-full bg-border",
		children: [
			/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
				className: "h-full bg-muted-foreground",
				style: { width: `${away * 100}%` }
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
				className: "h-full bg-border",
				style: { width: `${tie * 100}%` }
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
				className: "h-full bg-primary",
				style: { width: `${home * 100}%` }
			})
		]
	})] });
}
function MarketRow({ kicker, title, detail, probability, fairOdds, marketOdds, edge, leg }) {
	return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
		className: "flex flex-col gap-2 border-t border-border py-3 first:border-t-0 sm:flex-row sm:items-center sm:justify-between sm:gap-3",
		children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
			className: "min-w-0",
			children: [
				/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
					className: "text-xs uppercase tracking-wide text-muted-foreground",
					children: kicker
				}),
				/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
					className: "mt-0.5 text-sm",
					children: title
				}),
				/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("p", {
					className: "mt-0.5 font-mono text-base font-medium tabular-nums",
					children: [
						formatPct(probability),
						" · ",
						/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Odds, { value: fairOdds }),
						" / ",
						/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Odds, { value: marketOdds })
					]
				}),
				detail && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
					className: "mt-0.5 text-xs text-muted-foreground",
					children: detail
				})
			]
		}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)(AddLegButton, {
			leg,
			edge
		})]
	});
}
function TeamAbbr({ abbr, onClick }) {
	return /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
		type: "button",
		onClick,
		className: "underline decoration-border underline-offset-2 hover:text-foreground hover:decoration-foreground",
		title: `Open ${abbr} stats`,
		children: abbr
	});
}
function CompactMarket({ pick }) {
	return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
		className: "flex flex-col gap-2 border-t border-border py-2.5 first:border-t-0 first:pt-0 sm:flex-row sm:items-center sm:justify-between sm:gap-3",
		children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
			className: "min-w-0",
			children: [
				/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
					className: "text-sm leading-snug",
					children: pick.leg.title
				}),
				/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("p", {
					className: "font-mono text-sm font-medium tabular-nums",
					children: [
						formatPct(pick.probability),
						" · ",
						/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Odds, { value: pick.leg.fairOdds })
					]
				}),
				/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
					className: "text-xs text-muted-foreground",
					children: pick.why
				})
			]
		}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)(AddLegButton, { leg: pick.leg })]
	});
}
function CardFold({ label, count, open, onToggle, children }) {
	return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
		className: "border-t border-border",
		children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
			type: "button",
			className: "flex min-h-11 w-full items-center justify-between gap-3 py-2 text-left text-sm text-muted-foreground transition-colors duration-[var(--motion-quick)] hover:text-foreground",
			"aria-expanded": open,
			onClick: onToggle,
			children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: label }), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
				className: "flex items-center gap-2",
				children: [count != null && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
					className: "font-mono tabular-nums",
					children: count
				}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)(ChevronDown, { className: cn("size-4 transition-transform duration-[var(--motion-quick)] ease-[var(--ease-out)]", open && "rotate-180") })]
			})]
		}), open && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
			className: "pb-1",
			children
		})]
	});
}
function CompactLineups({ game, book, onOpenTeam }) {
	const line = (abbr, lineup, teamId) => /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
		type: "button",
		onClick: () => onOpenTeam(teamId, game.gamePk),
		className: "min-h-11 text-left text-xs font-mono tabular-nums text-muted-foreground hover:text-foreground",
		children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
			className: "text-foreground",
			children: abbr
		}), book === "fg" ? `  OPS ${lineup.ops.toFixed(3)} · ${lineup.runsPerGame.toFixed(1)} R/G · ${lineup.hrPerGame.toFixed(1)} HR/G` : `  OPS ${lineup.ops.toFixed(3)} · L7 ${lineup.l7Ops.toFixed(3)} · HRR ${(lineup.hrRate * 100).toFixed(1)}%`]
	});
	return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
		className: "flex flex-col gap-0.5 sm:flex-row sm:gap-6",
		children: [line(game.awayAbbr, game.awayLineup, game.awayId), line(game.homeAbbr, game.homeLineup, game.homeId)]
	});
}
function GameCard({ game, onOpenTeam }) {
	const [book, setBook] = (0, import_react.useState)("f5");
	const [openF5, setOpenF5] = (0, import_react.useState)(false);
	const [openFg, setOpenFg] = (0, import_react.useState)(false);
	const [openProps, setOpenProps] = (0, import_react.useState)(false);
	const [openFactors, setOpenFactors] = (0, import_react.useState)(false);
	const time = formatFirstPitch(game.gameDate);
	const ml = game.moneyline;
	const fgMl = game.fgMoneyline;
	const tot = f5Total(game);
	const fgTot = fgTotal(game);
	const picks = (0, import_react.useMemo)(() => cardProps(game), [game]);
	const headline = book === "f5" ? ml : fgMl;
	const showHeadline = book === "f5" ? !openF5 : !openFg;
	const favPct = headline.probability;
	return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)(Card, { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(CardHeader, { children: /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
		className: "flex flex-wrap items-start justify-between gap-3",
		children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
			className: "min-w-0",
			children: [
				/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("p", {
					className: "text-xs uppercase tracking-wide text-muted-foreground",
					children: [
						time,
						" · ",
						game.venue
					]
				}),
				/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
					className: "mt-1 flex flex-wrap items-baseline gap-x-3 gap-y-1",
					children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)(CardTitle, {
						className: "text-xl sm:text-2xl",
						children: [
							/* @__PURE__ */ (0, import_jsx_runtime.jsx)(TeamAbbr, {
								abbr: game.awayAbbr,
								onClick: () => onOpenTeam(game.awayId, game.gamePk)
							}),
							" ",
							/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
								className: "font-sans text-base font-normal text-muted-foreground",
								children: "at"
							}),
							" ",
							/* @__PURE__ */ (0, import_jsx_runtime.jsx)(TeamAbbr, {
								abbr: game.homeAbbr,
								onClick: () => onOpenTeam(game.homeId, game.gamePk)
							})
						]
					}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
						className: "font-display text-xl font-medium tabular-nums tracking-tight sm:text-2xl",
						children: formatPct(favPct)
					})]
				}),
				/* @__PURE__ */ (0, import_jsx_runtime.jsxs)(CardDescription, {
					className: "mt-1 space-y-0.5 text-xs",
					children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
						className: "block",
						children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(SpLine, {
							sp: game.awayPitcher,
							fallback: game.awaySp ?? "Away SP TBD",
							onTeam: () => onOpenTeam(game.awayId, game.gamePk)
						})
					}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
						className: "block",
						children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(SpLine, {
							sp: game.homePitcher,
							fallback: game.homeSp ?? "Home SP TBD",
							onTeam: () => onOpenTeam(game.homeId, game.gamePk)
						})
					})]
				})
			]
		}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Badge, {
			variant: "outline",
			children: game.status
		})]
	}) }), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)(CardContent, {
		className: "flex flex-col gap-4",
		children: [
			/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
				className: "flex flex-wrap items-center gap-1",
				children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Button, {
					size: "sm",
					variant: book === "f5" ? "default" : "ghost",
					onClick: () => setBook("f5"),
					"aria-pressed": book === "f5",
					className: "min-h-11",
					children: "F5"
				}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Button, {
					size: "sm",
					variant: book === "fg" ? "default" : "ghost",
					onClick: () => setBook("fg"),
					"aria-pressed": book === "fg",
					className: "min-h-11",
					children: "Full game"
				})]
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsx)(WinBar, {
				game,
				book
			}),
			showHeadline && /* @__PURE__ */ (0, import_jsx_runtime.jsx)(MarketRow, {
				kicker: book === "f5" ? "F5 moneyline" : "Full game moneyline",
				title: headline.spreadHint,
				probability: headline.probability,
				fairOdds: headline.fairOdds,
				marketOdds: headline.marketOdds,
				edge: headline.edge,
				leg: book === "f5" ? mlLeg(game) : fgMlLeg(game)
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsx)(CompactLineups, {
				game,
				book,
				onOpenTeam
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { children: [
				/* @__PURE__ */ (0, import_jsx_runtime.jsxs)(CardFold, {
					label: "F5 markets",
					count: 1 + (tot ? 1 : 0),
					open: openF5,
					onToggle: () => setOpenF5((v) => !v),
					children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(MarketRow, {
						kicker: "F5 moneyline",
						title: ml.spreadHint,
						detail: ml.reason,
						probability: ml.probability,
						fairOdds: ml.fairOdds,
						marketOdds: ml.marketOdds,
						edge: ml.edge,
						leg: mlLeg(game)
					}), tot && /* @__PURE__ */ (0, import_jsx_runtime.jsx)(MarketRow, {
						kicker: "F5 over/under",
						title: tot.label,
						detail: `Proj ${game.expectedF5Total.toFixed(1)} (${game.awayAbbr} ${game.expectedF5AwayRuns.toFixed(1)}–${game.homeAbbr} ${game.expectedF5HomeRuns.toFixed(1)})`,
						probability: tot.probability,
						fairOdds: tot.fairOdds,
						marketOdds: tot.marketOdds,
						edge: tot.edge,
						leg: propLeg(tot, game)
					})]
				}),
				/* @__PURE__ */ (0, import_jsx_runtime.jsxs)(CardFold, {
					label: "Full game markets",
					count: 1 + (fgTot ? 1 : 0),
					open: openFg,
					onToggle: () => setOpenFg((v) => !v),
					children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(MarketRow, {
						kicker: "Full game moneyline",
						title: fgMl.spreadHint,
						detail: fgMl.reason,
						probability: fgMl.probability,
						fairOdds: fgMl.fairOdds,
						marketOdds: fgMl.marketOdds,
						edge: fgMl.edge,
						leg: fgMlLeg(game)
					}), fgTot && /* @__PURE__ */ (0, import_jsx_runtime.jsx)(MarketRow, {
						kicker: "Full game over/under",
						title: fgTot.label,
						detail: `Proj ${game.expectedFgTotal.toFixed(1)} (${game.awayAbbr} ${game.expectedFgAwayRuns.toFixed(1)}–${game.homeAbbr} ${game.expectedFgHomeRuns.toFixed(1)})`,
						probability: fgTot.probability,
						fairOdds: fgTot.fairOdds,
						marketOdds: fgTot.marketOdds,
						edge: fgTot.edge,
						leg: propLeg(fgTot, game)
					})]
				}),
				/* @__PURE__ */ (0, import_jsx_runtime.jsx)(CardFold, {
					label: "Best props",
					count: picks.length,
					open: openProps,
					onToggle: () => setOpenProps((v) => !v),
					children: picks.length === 0 ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
						className: "py-2 text-sm text-muted-foreground",
						children: "No 60%+ or trend-aligned props for this matchup."
					}) : picks.map((pick) => /* @__PURE__ */ (0, import_jsx_runtime.jsx)(CompactMarket, { pick }, pick.leg.id))
				}),
				/* @__PURE__ */ (0, import_jsx_runtime.jsx)(CardFold, {
					label: "Model factors",
					open: openFactors,
					onToggle: () => setOpenFactors((v) => !v),
					children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)("ul", {
						className: "space-y-1 pb-2 text-sm",
						children: game.factors.map((f) => /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("li", {
							className: "flex justify-between gap-3",
							children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
								className: "text-muted-foreground",
								children: f.label
							}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
								className: "font-mono tabular-nums",
								children: f.value
							})]
						}, f.label))
					})
				})
			] })
		]
	})] });
}
var KIND_LABEL = {
	f5_total: "F5 runs",
	f5_team_runs: "Team runs",
	player_hits: "Player hits",
	f5_hrs: "F5 HRs",
	f5_team_hr: "Team HR",
	pitcher_ks: "Starter Ks",
	player_hr: "Player HR",
	fg_total: "Game runs"
};
var MARKET_FILTERS = [
	{
		id: "all",
		label: "All"
	},
	{
		id: "ml",
		label: "ML"
	},
	{
		id: "runs",
		label: "Runs"
	},
	{
		id: "hits",
		label: "Hits"
	},
	{
		id: "hr",
		label: "HR"
	},
	{
		id: "ks",
		label: "Ks"
	}
];
function kindGroup(kind) {
	if (kind === "f5_ml" || kind === "fg_ml") return "ml";
	if (kind === "pitcher_ks") return "ks";
	if (kind === "player_hits") return "hits";
	if (kind === "f5_hrs" || kind === "f5_team_hr" || kind === "player_hr") return "hr";
	return "runs";
}
function MarketsBoard({ games }) {
	const [filter, setFilter] = (0, import_react.useState)("all");
	const ranked = (0, import_react.useMemo)(() => {
		const rows = games.flatMap((g) => {
			const matchup = `${g.awayAbbr} @ ${g.homeAbbr}`;
			const mlRows = [{
				id: `f5ml-${g.gamePk}`,
				game: g,
				kind: "f5_ml",
				kindLabel: "F5 ML",
				label: `${g.moneyline.spreadHint} vs ${g.moneyline.opponent}`,
				reason: g.moneyline.reason,
				matchup,
				probability: g.moneyline.probability,
				fairOdds: g.moneyline.fairOdds,
				marketOdds: g.moneyline.marketOdds,
				edge: g.moneyline.edge,
				leg: mlLeg(g)
			}, {
				id: `fgml-${g.gamePk}`,
				game: g,
				kind: "fg_ml",
				kindLabel: "Game ML",
				label: `${g.fgMoneyline.spreadHint} vs ${g.fgMoneyline.opponent}`,
				reason: g.fgMoneyline.reason,
				matchup,
				probability: g.fgMoneyline.probability,
				fairOdds: g.fgMoneyline.fairOdds,
				marketOdds: g.fgMoneyline.marketOdds,
				edge: g.fgMoneyline.edge,
				leg: fgMlLeg(g)
			}];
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
				leg: propLeg(p, g)
			}));
			return [...mlRows, ...propRows];
		});
		return (filter === "all" ? rows : rows.filter((r) => kindGroup(r.kind) === filter)).sort((a, b) => b.edge - a.edge);
	}, [games, filter]);
	return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
		className: "flex flex-col gap-3",
		children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
			className: "flex flex-wrap gap-1",
			children: MARKET_FILTERS.map((f) => /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Button, {
				size: "sm",
				variant: filter === f.id ? "default" : "ghost",
				onClick: () => setFilter(f.id),
				children: f.label
			}, f.id))
		}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
			className: "overflow-x-auto rounded-xl border border-border",
			children: /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("table", {
				className: "w-full min-w-[720px] text-left text-sm",
				children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("thead", {
					className: "bg-secondary text-xs uppercase tracking-wide text-muted-foreground",
					children: /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("tr", { children: [
						/* @__PURE__ */ (0, import_jsx_runtime.jsx)("th", {
							className: "px-4 py-3 font-medium",
							children: "Market"
						}),
						/* @__PURE__ */ (0, import_jsx_runtime.jsx)("th", {
							className: "px-4 py-3 font-medium",
							children: "Type"
						}),
						/* @__PURE__ */ (0, import_jsx_runtime.jsx)("th", {
							className: "px-4 py-3 font-medium",
							children: "Matchup"
						}),
						/* @__PURE__ */ (0, import_jsx_runtime.jsx)("th", {
							className: "px-4 py-3 font-medium",
							children: "Prob"
						}),
						/* @__PURE__ */ (0, import_jsx_runtime.jsx)("th", {
							className: "px-4 py-3 font-medium",
							children: "Fair"
						}),
						/* @__PURE__ */ (0, import_jsx_runtime.jsx)("th", {
							className: "px-4 py-3 font-medium",
							children: "Book"
						}),
						/* @__PURE__ */ (0, import_jsx_runtime.jsx)("th", {
							className: "px-4 py-3 font-medium",
							children: "Edge"
						}),
						/* @__PURE__ */ (0, import_jsx_runtime.jsx)("th", { className: "px-4 py-3 font-medium" })
					] })
				}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("tbody", { children: ranked.map((row) => /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("tr", {
					className: "border-t border-border",
					children: [
						/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("td", {
							className: "px-4 py-3",
							children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
								className: "font-medium",
								children: row.label
							}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
								className: "text-xs text-muted-foreground",
								children: row.reason
							})]
						}),
						/* @__PURE__ */ (0, import_jsx_runtime.jsx)("td", {
							className: "px-4 py-3",
							children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Badge, {
								variant: "outline",
								children: row.kindLabel
							})
						}),
						/* @__PURE__ */ (0, import_jsx_runtime.jsx)("td", {
							className: "px-4 py-3 whitespace-nowrap text-muted-foreground",
							children: row.matchup
						}),
						/* @__PURE__ */ (0, import_jsx_runtime.jsx)("td", {
							className: "px-4 py-3 font-mono tabular-nums",
							children: formatPct(row.probability)
						}),
						/* @__PURE__ */ (0, import_jsx_runtime.jsx)("td", {
							className: "px-4 py-3 font-mono tabular-nums",
							children: formatDecimal(row.fairOdds)
						}),
						/* @__PURE__ */ (0, import_jsx_runtime.jsx)("td", {
							className: "px-4 py-3 font-mono tabular-nums",
							children: formatDecimal(row.marketOdds)
						}),
						/* @__PURE__ */ (0, import_jsx_runtime.jsx)("td", {
							className: "px-4 py-3",
							children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(EdgeBadge, { edge: row.edge })
						}),
						/* @__PURE__ */ (0, import_jsx_runtime.jsx)("td", {
							className: "px-4 py-3",
							children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(AddLegButton, { leg: row.leg })
						})
					]
				}, row.id)) })]
			})
		})]
	});
}
var REVEAL_PX = 88;
var LOCK_PX = 10;
var COMMIT_RATIO = .38;
var FLICK_PX_MS = .55;
function prefersReducedMotion() {
	if (typeof window === "undefined") return false;
	return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}
function SwipeRemoveRow({ label, onRemove, children }) {
	const panelRef = (0, import_react.useRef)(null);
	const onRemoveRef = (0, import_react.useRef)(onRemove);
	onRemoveRef.current = onRemove;
	const openRef = (0, import_react.useRef)(false);
	const leavingRef = (0, import_react.useRef)(false);
	const dragDx = (0, import_react.useRef)(0);
	const timeoutRef = (0, import_react.useRef)(null);
	const [isDragging, setIsDragging] = (0, import_react.useState)(false);
	const [open, setOpen] = (0, import_react.useState)(false);
	const [exiting, setExiting] = (0, import_react.useState)(false);
	const setPanelX = (x) => {
		dragDx.current = x;
		const node = panelRef.current;
		if (node) node.style.transform = x ? `translate3d(${x}px,0,0)` : "translate3d(0,0,0)";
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
	(0, import_react.useEffect)(() => {
		openRef.current = open;
		if (!isDragging && !leavingRef.current) setPanelX(open ? REVEAL_PX : 0);
	}, [open, isDragging]);
	(0, import_react.useEffect)(() => {
		return () => {
			if (timeoutRef.current != null) window.clearTimeout(timeoutRef.current);
		};
	}, []);
	(0, import_react.useEffect)(() => {
		const el = panelRef.current;
		if (!el) return;
		let startX = 0;
		let startY = 0;
		let lastX = 0;
		let lastT = 0;
		let vel = 0;
		let base = 0;
		let dragging = false;
		let axis = "undecided";
		let mode = "none";
		let pointerId = null;
		const ignored = (target) => target instanceof Element && Boolean(target.closest("[data-swipe-ignore]"));
		const begin = (e, x, y, source) => {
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
		const move = (x, y, prevent) => {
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
			const block = (ev) => {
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
			const liveVel = performance.now() - lastT > 80 ? 0 : vel;
			const flicked = liveVel > FLICK_PX_MS;
			const flickedBack = liveVel < -.55 * .8;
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
			if (axis === "x" && (x > width * COMMIT_RATIO || flicked && x > 64)) {
				blockGhostClick();
				commitRemove();
			} else if (axis === "x" && !flickedBack && x >= REVEAL_PX * .55) {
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
		const onPointerDown = (e) => {
			if (e.button !== 0) return;
			pointerId = e.pointerId;
			begin(e, e.clientX, e.clientY, "pointer");
			if (mode === "pointer" && e.pointerType === "mouse") try {
				el.setPointerCapture(e.pointerId);
			} catch {}
		};
		const onPointerMove = (e) => {
			if (mode !== "pointer") return;
			if (pointerId != null && e.pointerId !== pointerId) return;
			move(e.clientX, e.clientY);
		};
		const onPointerUp = (e) => {
			if (mode !== "pointer") return;
			if (pointerId != null && e.pointerId !== pointerId) return;
			settle();
		};
		const onPointerCancel = () => {
			if (mode !== "pointer") return;
			settle();
		};
		const onTouchStart = (e) => {
			if (e.touches.length !== 1) {
				if (dragging) settle();
				return;
			}
			const t = e.touches[0];
			begin(e, t.clientX, t.clientY, "touch");
		};
		const onTouchMove = (e) => {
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
		const onTouchEnd = (e) => {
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
	return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
		className: "parlay-leg rounded-lg border border-border",
		children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
			type: "button",
			className: "parlay-leg-rail",
			"data-swipe-ignore": true,
			tabIndex: open ? 0 : -1,
			"aria-hidden": !open,
			"aria-label": `Remove ${label}`,
			onClick: commitRemove,
			children: "Remove"
		}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
			ref: panelRef,
			className: cn("parlay-leg-panel", isDragging && "is-dragging", exiting && "is-leaving"),
			children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
				className: "p-3",
				children
			})
		})]
	});
}
var PLAYER_KINDS = /* @__PURE__ */ new Set([
	"player_hits",
	"player_hr",
	"pitcher_ks"
]);
var SEARCH_PREVIEW = 4;
function normalizeQuery(s) {
	return s.toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
}
function isSubseq(needle, hay) {
	let i = 0;
	for (const c of hay) {
		if (c === needle[i]) i += 1;
		if (i === needle.length) return true;
	}
	return false;
}
function scoreMatch(query, haystack) {
	const q = normalizeQuery(query);
	const h = normalizeQuery(haystack);
	if (!q) return 0;
	if (h.includes(q)) return 90 - Math.min(20, h.indexOf(q));
	const tokens = q.split(" ").filter(Boolean);
	if (tokens.length === 0) return 0;
	let s = 0;
	const words = h.split(" ");
	for (const t of tokens) if (words.includes(t)) s += 40;
	else if (words.some((w) => w.startsWith(t))) s += 25;
	else if (h.includes(t)) s += 12;
	else if (t.length >= 3 && words.some((w) => isSubseq(t, w))) s += 8;
	else return 0;
	return s / tokens.length;
}
function playerNameFromProp(p) {
	const taggedName = p.label.match(/^(.+?)\s+\(([A-Z]{2,3})\)/);
	if (taggedName) return taggedName[1];
	const cut = p.label.search(/\s+(Over|Under|to hit)\b/i);
	return cut > 0 ? p.label.slice(0, cut).trim() : p.label;
}
function buildSearchIndex(games) {
	const hits = [];
	const playerBest = /* @__PURE__ */ new Map();
	games.forEach((g, gi) => {
		const matchup = `${g.awayAbbr} @ ${g.homeAbbr}`;
		const names = `${g.awayTeam} ${g.homeTeam} ${g.awayAbbr} ${g.homeAbbr}`;
		const roster = g.props.filter((p) => PLAYER_KINDS.has(p.kind)).map((p) => playerNameFromProp(p)).join(" ");
		const ml = mlLeg(g);
		hits.push({
			id: `game-${g.gamePk}`,
			group: "games",
			title: matchup,
			context: `${g.moneyline.team} F5 ML · ${formatPct(g.moneyline.probability)}`,
			haystack: `${names} ${g.awaySp ?? ""} ${g.homeSp ?? ""} ${g.venue} ${ml.title} ${roster}`,
			probability: g.moneyline.probability,
			featured: Math.abs(g.moneyline.edge) * 100 - gi * .01,
			leg: ml
		});
		const pushMarket = (leg, extra) => {
			hits.push({
				id: leg.id,
				group: "markets",
				title: leg.title,
				context: `${matchup} · ${formatPct(leg.probability)}`,
				haystack: `${leg.title} ${names} ${extra}`,
				probability: leg.probability,
				featured: leg.probability,
				leg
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
				leg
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
				leg
			});
		}
	});
	hits.push(...playerBest.values());
	return hits;
}
function SearchRow({ hit }) {
	return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
		className: "flex min-h-11 items-center gap-3 border-t border-border py-2 first:border-t-0",
		children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
			className: "min-w-0 flex-1",
			children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
				className: "truncate text-sm font-medium",
				children: hit.title
			}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
				className: "truncate text-xs text-muted-foreground",
				children: hit.context
			})]
		}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)(AddLegButton, {
			leg: hit.leg,
			label: "Add"
		})]
	});
}
function SearchFold({ label, count, open, onToggle, hits, expanded, onExpand }) {
	const shown = expanded ? hits.slice(0, 24) : hits.slice(0, SEARCH_PREVIEW);
	const hidden = hits.length - shown.length;
	return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
		className: "border-t border-border",
		children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
			type: "button",
			className: "flex min-h-11 w-full items-center justify-between gap-3 px-5 py-2 text-left text-sm text-muted-foreground transition-colors duration-[var(--motion-quick)] hover:text-foreground",
			"aria-expanded": open,
			onClick: onToggle,
			children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: label }), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
				className: "flex items-center gap-2",
				children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
					className: "font-mono tabular-nums",
					children: count
				}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)(ChevronDown, { className: cn("size-4 transition-transform duration-[var(--motion-quick)] ease-[var(--ease-out)]", open && "rotate-180") })]
			})]
		}), open && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
			className: "px-5 pb-2",
			children: hits.length === 0 ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
				className: "py-2 text-sm text-muted-foreground",
				children: "No matches."
			}) : /* @__PURE__ */ (0, import_jsx_runtime.jsxs)(import_jsx_runtime.Fragment, { children: [shown.map((hit) => /* @__PURE__ */ (0, import_jsx_runtime.jsx)(SearchRow, { hit }, hit.id)), hidden > 0 && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
				type: "button",
				className: "min-h-11 text-sm text-muted-foreground hover:text-foreground",
				onClick: onExpand,
				children: [
					"Show ",
					hidden,
					" more"
				]
			})] })
		})]
	});
}
function ParlaySearch({ games }) {
	const [q, setQ] = (0, import_react.useState)("");
	const [open, setOpen] = (0, import_react.useState)({
		games: true,
		players: true,
		markets: true
	});
	const [more, setMore] = (0, import_react.useState)({
		games: false,
		players: false,
		markets: false
	});
	const index = (0, import_react.useMemo)(() => buildSearchIndex(games), [games]);
	(0, import_react.useEffect)(() => {
		setMore({
			games: false,
			players: false,
			markets: false
		});
	}, [q]);
	const grouped = (0, import_react.useMemo)(() => {
		const typed = q.trim().length > 0;
		const by = {
			games: [],
			players: [],
			markets: []
		};
		for (const hit of index) if (typed) {
			const s = scoreMatch(q, hit.haystack);
			if (s <= 0) continue;
			by[hit.group].push({
				...hit,
				featured: s
			});
		} else by[hit.group].push(hit);
		const sortHits = (rows) => rows.sort((a, b) => typed ? b.featured - a.featured || b.probability - a.probability : b.featured - a.featured);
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
	const toggle = (id) => setOpen((s) => ({
		...s,
		[id]: !s[id]
	}));
	return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)(Card, { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)(CardHeader, { children: [
		/* @__PURE__ */ (0, import_jsx_runtime.jsx)(CardTitle, { children: "Search" }),
		/* @__PURE__ */ (0, import_jsx_runtime.jsx)(CardDescription, { children: q.trim() ? "Matching this slate" : "Featured games and trending props" }),
		/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
			className: "pt-2",
			children: /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
				className: "relative",
				children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Search, { className: "pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Input, {
					value: q,
					onChange: (e) => setQ(e.target.value),
					placeholder: "Search games, players, or markets.",
					"aria-label": "Search games, players, or markets",
					className: "pl-9"
				})]
			})
		})
	] }), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)(CardContent, {
		className: "max-h-[70vh] overflow-y-auto p-0 pb-2",
		children: [
			/* @__PURE__ */ (0, import_jsx_runtime.jsx)(SearchFold, {
				label: "Games",
				count: grouped.games.length,
				open: open.games,
				onToggle: () => toggle("games"),
				hits: grouped.games,
				expanded: more.games,
				onExpand: () => setMore((s) => ({
					...s,
					games: true
				}))
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsx)(SearchFold, {
				label: "Players",
				count: grouped.players.length,
				open: open.players,
				onToggle: () => toggle("players"),
				hits: grouped.players,
				expanded: more.players,
				onExpand: () => setMore((s) => ({
					...s,
					players: true
				}))
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsx)(SearchFold, {
				label: "Markets",
				count: grouped.markets.length,
				open: open.markets,
				onToggle: () => toggle("markets"),
				hits: grouped.markets,
				expanded: more.markets,
				onExpand: () => setMore((s) => ({
					...s,
					markets: true
				}))
			})
		]
	})] });
}
function ParlayBoard({ games }) {
	const legs = useParlay((s) => s.legs);
	const remove = useParlay((s) => s.remove);
	const clear = useParlay((s) => s.clear);
	const combined = combineParlay(legs);
	const [stake, setStake] = (0, import_react.useState)(10);
	return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
		className: "mx-auto grid w-full max-w-6xl items-start gap-5 lg:grid-cols-5",
		children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)(Card, {
			className: "lg:col-span-3",
			children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(CardHeader, { children: /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
				className: "flex items-start justify-between gap-2",
				children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(CardTitle, { children: "Parlay ticket" }), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)(CardDescription, { children: [legs.length, " legs · independent model"] })] }), legs.length > 0 && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)(Button, {
					size: "sm",
					variant: "ghost",
					onClick: clear,
					children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Trash2, {}), "Clear"]
				})]
			}) }), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)(CardContent, {
				className: "flex flex-col gap-4",
				children: [
					/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
						className: "text-sm leading-relaxed",
						children: parlaySentence(legs)
					}),
					legs.length === 0 ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
						className: "text-sm text-muted-foreground",
						children: "No legs yet. Search a game, player, or market to add one."
					}) : /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
						className: "flex flex-col gap-2",
						children: [legs.map((l) => /* @__PURE__ */ (0, import_jsx_runtime.jsxs)(SwipeRemoveRow, {
							label: l.title,
							onRemove: () => remove(l.id),
							children: [
								/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
									className: "text-sm font-medium",
									children: l.title
								}),
								/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
									className: "text-xs text-muted-foreground",
									children: l.detail
								}),
								/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
									className: "mt-1 flex flex-wrap gap-3 font-mono text-xs tabular-nums text-muted-foreground",
									children: [
										/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: formatDecimal(l.fairOdds) }),
										/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: formatPct(l.probability) }),
										/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", { children: ["$", payoutOnStake(l.fairOdds, 1).toFixed(2)] })
									]
								})
							]
						}, l.id)), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
							className: "text-xs text-muted-foreground",
							children: "Swipe right to remove. A short swipe reveals the rail; a flick deletes."
						})]
					}),
					legs.length > 0 && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)(import_jsx_runtime.Fragment, { children: [
						/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Separator, {}),
						/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
							className: "grid grid-cols-2 gap-3 text-sm",
							children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
								className: "text-xs text-muted-foreground",
								children: "Combined probability"
							}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
								className: "font-display text-2xl tabular-nums",
								children: formatPct(combined.probability)
							})] }), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
								className: "text-xs text-muted-foreground",
								children: "Combined decimal odds"
							}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
								className: "font-display text-2xl tabular-nums",
								children: formatDecimal(combined.fairOdds)
							})] })]
						}),
						/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("label", {
							className: "text-sm",
							children: ["Stake", /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Input, {
								type: "number",
								min: 1,
								value: stake,
								onChange: (e) => setStake(Number(e.target.value) || 0),
								className: "mt-1"
							})]
						}),
						/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("p", {
							className: "text-sm",
							children: [
								"Fair payout",
								" ",
								/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
									className: "font-mono tabular-nums",
									children: ["$", payoutOnStake(combined.fairOdds, stake).toFixed(2)]
								}),
								" · ",
								"synthetic book",
								" ",
								/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
									className: "font-mono tabular-nums",
									children: ["$", payoutOnStake(combined.marketOdds, stake).toFixed(2)]
								})
							]
						})
					] })
				]
			})]
		}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
			className: "lg:col-span-2",
			children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(ParlaySearch, { games })
		})]
	});
}
function TeamPicker({ teams, teamId, games, onFocus }) {
	const [open, setOpen] = (0, import_react.useState)(false);
	const [q, setQ] = (0, import_react.useState)("");
	const rootRef = (0, import_react.useRef)(null);
	const inputRef = (0, import_react.useRef)(null);
	const current = teams.find((t) => t.id === teamId);
	const filtered = (0, import_react.useMemo)(() => {
		const s = q.trim().toLowerCase();
		if (!s) return teams;
		return teams.filter((t) => t.abbr.toLowerCase().includes(s) || t.name.toLowerCase().includes(s));
	}, [teams, q]);
	(0, import_react.useEffect)(() => {
		if (!open) return;
		const onDoc = (e) => {
			if (rootRef.current && !rootRef.current.contains(e.target)) setOpen(false);
		};
		const onKey = (e) => {
			if (e.key === "Escape") setOpen(false);
		};
		document.addEventListener("mousedown", onDoc);
		document.addEventListener("keydown", onKey);
		return () => {
			document.removeEventListener("mousedown", onDoc);
			document.removeEventListener("keydown", onKey);
		};
	}, [open]);
	(0, import_react.useEffect)(() => {
		if (open) {
			setQ("");
			inputRef.current?.focus();
		}
	}, [open]);
	const pick = (id) => {
		onFocus({
			teamId: id,
			gamePk: games.find((x) => x.homeId === id || x.awayId === id)?.gamePk ?? null
		});
		setOpen(false);
	};
	return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
		ref: rootRef,
		className: "relative max-w-md",
		children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)(Button, {
			type: "button",
			variant: "outline",
			className: "w-full justify-between",
			"aria-expanded": open,
			"aria-haspopup": "listbox",
			onClick: () => setOpen((v) => !v),
			children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
				className: "truncate",
				children: current ? /* @__PURE__ */ (0, import_jsx_runtime.jsxs)(import_jsx_runtime.Fragment, { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
					className: "font-medium",
					children: current.abbr
				}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
					className: "text-muted-foreground",
					children: [" · ", current.name]
				})] }) : "Select a team"
			}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)(ChevronDown, { className: cn("size-4 shrink-0 text-muted-foreground transition-transform duration-[var(--motion-quick)] ease-[var(--ease-out)]", open && "rotate-180") })]
		}), open && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
			className: "absolute z-20 mt-1 w-full rounded-lg border border-border bg-card p-2 shadow-md",
			children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
				className: "relative",
				children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Search, { className: "pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Input, {
					ref: inputRef,
					value: q,
					onChange: (e) => setQ(e.target.value),
					placeholder: "Search clubs",
					"aria-label": "Search clubs",
					className: "pl-9"
				})]
			}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("ul", {
				role: "listbox",
				className: "mt-1 max-h-72 overflow-y-auto",
				children: filtered.length === 0 ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)("li", {
					className: "px-3 py-2 text-sm text-muted-foreground",
					children: "No clubs match."
				}) : filtered.map((t) => {
					const on = t.id === teamId;
					return /* @__PURE__ */ (0, import_jsx_runtime.jsx)("li", {
						role: "option",
						"aria-selected": on,
						children: /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
							type: "button",
							className: cn("flex min-h-11 w-full items-center justify-between gap-3 rounded-md px-3 text-left text-sm hover:bg-secondary", on && "bg-secondary"),
							onClick: () => pick(t.id),
							children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
								className: "font-medium",
								children: t.abbr
							}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
								className: "text-muted-foreground",
								children: [" · ", t.name]
							})] }), on && /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Check, { className: "size-4 shrink-0" })]
						})
					}, t.id);
				})
			})]
		})]
	});
}
function StatGroup({ title, stats }) {
	return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
		className: "text-xs uppercase tracking-wide text-muted-foreground",
		children: title
	}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
		className: "mt-2 grid grid-cols-2 gap-x-6 gap-y-3 sm:grid-cols-4",
		children: stats.map((s) => /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
			className: "text-xs text-muted-foreground",
			children: s.label
		}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
			className: "font-mono text-lg tabular-nums",
			children: s.value
		})] }, s.label))
	})] });
}
function TeamBoard({ games, teams, focus, onFocus }) {
	const [roster, setRoster] = (0, import_react.useState)("hitters");
	const teamId = focus?.teamId ?? games[0]?.awayId ?? teams[0]?.id ?? null;
	const query = useQuery({
		queryKey: ["team", teamId],
		queryFn: () => getTeam({ data: { teamId } }),
		enabled: teamId != null
	});
	const game = (focus?.gamePk ? games.find((g) => g.gamePk === focus.gamePk) : void 0) ?? games.find((g) => g.homeId === teamId || g.awayId === teamId);
	const isHome = game?.homeId === teamId;
	const oppPitcher = game ? isHome ? game.awayPitcher : game.homePitcher : null;
	const park = game?.parkFactor ?? 1;
	const teamAbbr = query.data?.team.abbr ?? teams.find((t) => t.id === teamId)?.abbr ?? "";
	return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
		className: "flex flex-col gap-5",
		children: [
			/* @__PURE__ */ (0, import_jsx_runtime.jsx)(TeamPicker, {
				teams,
				teamId,
				games,
				onFocus
			}),
			query.isPending && /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Skeleton, { className: "h-64" }),
			query.isError && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
				className: "text-sm text-muted-foreground",
				children: "Could not load team stats."
			}),
			query.data && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)(import_jsx_runtime.Fragment, { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)(Card, { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)(CardHeader, { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)(CardTitle, { children: [
				query.data.team.name,
				" ",
				/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
					className: "font-sans text-base font-normal text-muted-foreground",
					children: [
						query.data.team.wins,
						"-",
						query.data.team.losses
					]
				})
			] }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)(CardDescription, { children: game ? `${game.awayAbbr} @ ${game.homeAbbr} · vs ${oppPitcher ? tagged(oppPitcher.name, oppPitcher.teamAbbr) : "TBD starter"}` : "Season lines. Pick a club from a game card to price vs tonight's starter." })] }), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)(CardContent, {
				className: "flex flex-col gap-5",
				children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(StatGroup, {
					title: "Batting",
					stats: [
						{
							label: "AVG",
							value: query.data.team.avg.toFixed(3)
						},
						{
							label: "OPS",
							value: query.data.team.ops.toFixed(3)
						},
						{
							label: "HRR",
							value: `${(query.data.team.hrRate * 100).toFixed(1)}%`
						},
						{
							label: "H/G",
							value: query.data.team.hitsPerGame.toFixed(1)
						}
					]
				}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)(StatGroup, {
					title: "Pitching",
					stats: [
						{
							label: "HR/G",
							value: query.data.team.hrPerGame.toFixed(2)
						},
						{
							label: "R/G",
							value: query.data.team.runsPerGame.toFixed(2)
						},
						{
							label: "ERA",
							value: query.data.team.era.toFixed(2)
						},
						{
							label: "K/9",
							value: query.data.team.kPerNine.toFixed(1)
						}
					]
				})]
			})] }), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
				className: "overflow-hidden rounded-xl border border-border",
				children: [
					/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
						className: "flex gap-1 border-b border-border px-2 py-1",
						children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Button, {
							size: "sm",
							variant: roster === "hitters" ? "default" : "ghost",
							onClick: () => setRoster("hitters"),
							className: "min-h-11",
							children: "Hitters"
						}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Button, {
							size: "sm",
							variant: roster === "pitchers" ? "default" : "ghost",
							onClick: () => setRoster("pitchers"),
							className: "min-h-11",
							children: "Pitchers"
						})]
					}),
					roster === "hitters" && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
						className: "overflow-x-auto",
						children: /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("table", {
							className: "w-full min-w-[720px] text-left text-sm",
							children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("thead", {
								className: "bg-secondary text-xs uppercase tracking-wide text-muted-foreground",
								children: /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("tr", { children: [
									/* @__PURE__ */ (0, import_jsx_runtime.jsx)("th", {
										className: "px-4 py-3 font-medium",
										children: "Hitter"
									}),
									/* @__PURE__ */ (0, import_jsx_runtime.jsx)("th", {
										className: "px-4 py-3 font-medium",
										children: "AVG"
									}),
									/* @__PURE__ */ (0, import_jsx_runtime.jsx)("th", {
										className: "px-4 py-3 font-medium",
										children: "H/G"
									}),
									/* @__PURE__ */ (0, import_jsx_runtime.jsx)("th", {
										className: "px-4 py-3 font-medium",
										children: "Hits"
									}),
									/* @__PURE__ */ (0, import_jsx_runtime.jsx)("th", {
										className: "px-4 py-3 font-medium",
										children: "HRR"
									}),
									/* @__PURE__ */ (0, import_jsx_runtime.jsx)("th", {
										className: "px-4 py-3 font-medium",
										children: "P(HR)"
									}),
									/* @__PURE__ */ (0, import_jsx_runtime.jsx)("th", { className: "px-4 py-3 font-medium" })
								] })
							}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("tbody", { children: query.data.hitters.map((h) => {
								const pHr = playerHrProb(h.homeRuns, h.pa, h.games, park, oppPitcher?.hrPerNine ?? 1.15);
								const hitProj = playerHitProjection(h.avg, h.pa, h.games, park, oppPitcher?.whip ?? 1.28);
								const hrLeg = game ? hitterHrLeg(h, teamAbbr, game, pHr) : null;
								const hitsLeg = game ? hitterHitsLeg(h, teamAbbr, game, hitProj) : null;
								return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("tr", {
									className: "border-t border-border",
									children: [
										/* @__PURE__ */ (0, import_jsx_runtime.jsx)("td", {
											className: "px-4 py-3 font-medium",
											children: tagged(h.name, teamAbbr)
										}),
										/* @__PURE__ */ (0, import_jsx_runtime.jsx)("td", {
											className: "px-4 py-3 font-mono tabular-nums",
											children: h.avg.toFixed(3)
										}),
										/* @__PURE__ */ (0, import_jsx_runtime.jsx)("td", {
											className: "px-4 py-3 font-mono tabular-nums",
											children: h.hitsPerGame.toFixed(2)
										}),
										/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("td", {
											className: "px-4 py-3",
											children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("p", {
												className: "font-mono tabular-nums",
												children: [
													hitProj.side === "over" ? "O" : "U",
													" ",
													hitProj.line
												]
											}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
												className: "font-mono text-xs tabular-nums text-muted-foreground",
												children: formatPct(hitProj.probability)
											})]
										}),
										/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("td", {
											className: "px-4 py-3 font-mono tabular-nums",
											children: [(h.hrRate * 100).toFixed(1), "%"]
										}),
										/* @__PURE__ */ (0, import_jsx_runtime.jsx)("td", {
											className: "px-4 py-3 font-mono tabular-nums",
											children: formatPct(pHr)
										}),
										/* @__PURE__ */ (0, import_jsx_runtime.jsx)("td", {
											className: "px-4 py-3",
											children: /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
												className: "flex flex-wrap gap-1",
												children: [hitsLeg && /* @__PURE__ */ (0, import_jsx_runtime.jsx)(AddLegButton, {
													leg: hitsLeg,
													label: "Hits"
												}), hrLeg && /* @__PURE__ */ (0, import_jsx_runtime.jsx)(AddLegButton, {
													leg: hrLeg,
													label: "HR"
												})]
											})
										})
									]
								}, h.id);
							}) })]
						})
					}),
					roster === "pitchers" && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
						className: "overflow-x-auto",
						children: /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("table", {
							className: "w-full min-w-[640px] text-left text-sm",
							children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("thead", {
								className: "bg-secondary text-xs uppercase tracking-wide text-muted-foreground",
								children: /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("tr", { children: [
									/* @__PURE__ */ (0, import_jsx_runtime.jsx)("th", {
										className: "px-4 py-3 font-medium",
										children: "Pitcher"
									}),
									/* @__PURE__ */ (0, import_jsx_runtime.jsx)("th", {
										className: "px-4 py-3 font-medium",
										children: "ERA"
									}),
									/* @__PURE__ */ (0, import_jsx_runtime.jsx)("th", {
										className: "px-4 py-3 font-medium",
										children: "WHIP"
									}),
									/* @__PURE__ */ (0, import_jsx_runtime.jsx)("th", {
										className: "px-4 py-3 font-medium",
										children: "K/9"
									}),
									/* @__PURE__ */ (0, import_jsx_runtime.jsx)("th", {
										className: "px-4 py-3 font-medium",
										children: "HR/9"
									}),
									/* @__PURE__ */ (0, import_jsx_runtime.jsx)("th", {
										className: "px-4 py-3 font-medium",
										children: "IP"
									}),
									/* @__PURE__ */ (0, import_jsx_runtime.jsx)("th", {
										className: "px-4 py-3 font-medium",
										children: "W-L"
									})
								] })
							}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("tbody", { children: query.data.pitchers.map((p) => /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("tr", {
								className: "border-t border-border",
								children: [
									/* @__PURE__ */ (0, import_jsx_runtime.jsx)("td", {
										className: "px-4 py-3 font-medium",
										children: tagged(p.name, teamAbbr)
									}),
									/* @__PURE__ */ (0, import_jsx_runtime.jsx)("td", {
										className: "px-4 py-3 font-mono tabular-nums",
										children: p.era.toFixed(2)
									}),
									/* @__PURE__ */ (0, import_jsx_runtime.jsx)("td", {
										className: "px-4 py-3 font-mono tabular-nums",
										children: p.whip.toFixed(2)
									}),
									/* @__PURE__ */ (0, import_jsx_runtime.jsx)("td", {
										className: "px-4 py-3 font-mono tabular-nums",
										children: p.kPerNine.toFixed(1)
									}),
									/* @__PURE__ */ (0, import_jsx_runtime.jsx)("td", {
										className: "px-4 py-3 font-mono tabular-nums",
										children: p.hrPerNine.toFixed(2)
									}),
									/* @__PURE__ */ (0, import_jsx_runtime.jsx)("td", {
										className: "px-4 py-3 font-mono tabular-nums",
										children: p.ip.toFixed(1)
									}),
									/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("td", {
										className: "px-4 py-3 font-mono tabular-nums",
										children: [
											p.wins,
											"-",
											p.losses
										]
									})
								]
							}, p.id)) })]
						})
					})
				]
			})] })
		]
	});
}
function hitterHrLeg(h, teamAbbr, game, p) {
	const id = `${game.gamePk}-phr-${h.id}`;
	return {
		id,
		gamePk: game.gamePk,
		title: `${tagged(h.name, teamAbbr)} to hit a HR`,
		detail: `${game.awayAbbr} @ ${game.homeAbbr}`,
		probability: p,
		fairOdds: decimalOdds(p),
		marketOdds: marketDecimal(p, id)
	};
}
function hitterHitsLeg(h, teamAbbr, game, proj) {
	const id = `${game.gamePk}-ph-${h.id}`;
	return {
		id,
		gamePk: game.gamePk,
		title: `${tagged(h.name, teamAbbr)} ${proj.side === "over" ? "Over" : "Under"} ${proj.line} hits`,
		detail: `${game.awayAbbr} @ ${game.homeAbbr}`,
		probability: proj.probability,
		fairOdds: decimalOdds(proj.probability),
		marketOdds: marketDecimal(proj.probability, id)
	};
}
function trendLeg(t) {
	return {
		id: t.pickId,
		gamePk: t.gamePk,
		title: t.label,
		detail: `${t.matchup} · ${t.streak} in a row`,
		probability: t.probability,
		fairOdds: t.fairOdds,
		marketOdds: t.marketOdds
	};
}
function TrendBoard({ trends, onOpenTeam }) {
	const [filter, setFilter] = (0, import_react.useState)("all");
	const rows = (0, import_react.useMemo)(() => {
		if (filter === "hits") return trends.filter((t) => t.kind === "player_hits");
		if (filter === "hr") return trends.filter((t) => t.kind === "player_hr");
		return trends;
	}, [trends, filter]);
	return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
		className: "flex flex-col gap-4",
		children: [
			/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
				className: "flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between",
				children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
					className: "font-display text-xl tracking-tight",
					children: "Live streaks"
				}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
					className: "mt-1 text-sm text-muted-foreground",
					children: "Box-score hits and homers in a row, priced vs tonight's starter."
				})] }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
					className: "flex flex-wrap gap-1",
					children: [
						{
							id: "all",
							label: "All"
						},
						{
							id: "hits",
							label: "Hits"
						},
						{
							id: "hr",
							label: "HR"
						}
					].map((f) => /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Button, {
						size: "sm",
						variant: filter === f.id ? "default" : "ghost",
						onClick: () => setFilter(f.id),
						children: f.label
					}, f.id))
				})]
			}),
			rows.length === 0 && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
				className: "text-sm text-muted-foreground",
				children: "No live streaks of 4+ games with a hit, or 2+ with a homer, among tonight's clubs."
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
				className: "grid gap-3 md:grid-cols-2",
				children: rows.map((t) => /* @__PURE__ */ (0, import_jsx_runtime.jsxs)(Card, { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(CardHeader, {
					className: "pb-3",
					children: /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
						className: "flex items-start justify-between gap-3",
						children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
							className: "min-w-0",
							children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)(CardTitle, {
								className: "text-base leading-snug",
								children: [
									t.name,
									" (",
									/* @__PURE__ */ (0, import_jsx_runtime.jsx)(TeamAbbr, {
										abbr: t.teamAbbr,
										onClick: () => onOpenTeam(t.teamId, t.gamePk)
									}),
									")"
								]
							}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)(CardDescription, {
								className: "mt-1",
								children: t.kind === "player_hr" ? "to hit a HR" : `Over ${t.line} hits`
							})]
						}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)(Badge, {
							variant: "up",
							className: "shrink-0",
							children: [
								t.streak,
								" ",
								t.streak === 1 ? "game" : "games",
								" in a row"
							]
						})]
					})
				}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)(CardContent, {
					className: "flex flex-col gap-3",
					children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("p", {
						className: "font-mono text-sm tabular-nums text-muted-foreground",
						title: t.reason,
						children: ["Last 5 · ", t.lastFive.join(" · ")]
					}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
						className: "flex flex-wrap items-center justify-between gap-3",
						children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("p", {
							className: "text-sm text-muted-foreground",
							children: [
								t.matchup,
								" · ",
								formatPct(t.probability),
								" · fair",
								" ",
								/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Odds, { value: t.fairOdds })
							]
						}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)(AddLegButton, { leg: trendLeg(t) })]
					})]
				})] }, t.pickId))
			})
		]
	});
}
function MethodCopy() {
	return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)(Card, { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)(CardHeader, { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(CardTitle, { children: "How the desk prices F5 and the full game" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)(CardDescription, { children: "Starters through five, bullpen for the rest, extras on the game ML." })] }), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)(CardContent, {
		className: "space-y-4 text-sm leading-relaxed text-muted-foreground",
		children: [
			/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", { children: "The first five innings are mostly the two named starters against each lineup's current form. That is the F5 book: moneyline (ties push) and F5 totals. The full-game book adds four innings of bullpen at a slightly inflated staff ERA, then prices a nine-inning total and a game moneyline. A tied regulation game is given to the home club at 53% in extras." }),
			/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", { children: "Each refresh pulls the MLB Stats API: today's probable pitchers, season lines, recent starts from the last 28 days (ERA / WHIP / K/9, IP-shrunk toward season), last-week team OPS and runs, and platoon OPS versus that starter's hand. Missing starters or thin samples shrink to league averages so a cold slate still prices." }),
			/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", { children: "F5 runs are a five-inning RA9 from the blended starter ERA, scaled by park, lineup OPS, recent scoring, and a WHIP residual. Independent Poisson draws give P(home leads), P(away leads), and P(tie). The F5 moneyline uses P(lead | no tie) because a tied fifth is a push. Full-game runs add the bullpen remainder the same way. Combined home runs use Poisson around a half-run line. Player hits are priced from AVG × expected F5 plate appearances, scaled by park and the opposing starter's WHIP, then snapped to 0.5 or 1.5. HRR is home runs per plate appearance. Player HR probability is 1 − (1 − HRR′)^PA, with HRR shrunk toward league and scaled by park and the opposing starter's HR/9. Click a club on the slate to open team and player stats." }),
			/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", { children: "The Trend tab walks each regular's hitting game log newest-first. Over 0.5 hits lists after four straight games with a hit, Over 1.5 after three with 2+ hits, and a home-run pick after two straight games with a homer. Those lines are then priced against tonight's starter the same way as the rest of the desk. Slate dates follow the MLB calendar in US Eastern time, so a 7:10 PM first pitch in Los Angeles sits on that same night (10:10 PM ET), not the next UTC morning." }),
			/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", { children: "Fair decimal odds are 1 / model probability. The “book” column is a synthetic 4.8% overround with a deterministic lean — live sportsbook feeds are not connected. Combining an F5 ML and F5 total from the same game overstates independence. All figures are for research, not wagers." }),
			/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", { children: "A standalone Python build of this desk is available from the header. It uses only the Python standard library, opens in a local window, and includes a spec file so it can be frozen into a single executable. Same F5 model and disclaimer; the live desk here also prices the full game." })
		]
	})] });
}
function Desk({ initialSlate }) {
	const [date, setDate] = (0, import_react.useState)(initialSlate?.date ?? mlbTodayISO());
	const [tab, setTab] = (0, import_react.useState)("slate");
	const [focus, setFocus] = (0, import_react.useState)(null);
	const query = useQuery({
		queryKey: ["slate", date],
		queryFn: () => getSlate({ data: { date } }),
		initialData: initialSlate && date === initialSlate.date ? initialSlate : void 0
	});
	const games = query.data?.games ?? [];
	const teams = query.data?.teams ?? [];
	const openTeam = (teamId, gamePk) => {
		setFocus({
			teamId,
			gamePk
		});
		setTab("team");
	};
	const tabs = [
		{
			id: "slate",
			label: "Slate",
			icon: ChartColumn
		},
		{
			id: "trend",
			label: "Trend",
			icon: Flame
		},
		{
			id: "markets",
			label: "Markets",
			icon: Target
		},
		{
			id: "parlay",
			label: "Parlay",
			icon: Layers
		},
		{
			id: "team",
			label: "Team",
			icon: Users
		},
		{
			id: "method",
			label: "Method",
			icon: TrendingUp
		}
	];
	return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
		className: "mx-auto flex min-h-screen max-w-6xl flex-col px-4 pb-16 pt-6 sm:px-6",
		children: [
			/* @__PURE__ */ (0, import_jsx_runtime.jsx)("header", {
				className: "flex flex-col gap-4 border-b border-border pb-5",
				children: /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
					className: "flex flex-wrap items-center justify-between gap-4",
					children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
						className: "flex items-center gap-3",
						children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(DiamondMark, { className: "size-8 text-primary" }), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
							className: "font-display text-2xl leading-none tracking-tight",
							children: "Diamond Desk"
						}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
							className: "mt-1 text-sm text-muted-foreground",
							children: "F5 and full game · decimal odds"
						})] })]
					}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
						className: "flex flex-wrap items-center gap-2",
						children: [
							/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Button, {
								size: "sm",
								variant: date === mlbTodayISO() ? "default" : "outline",
								onClick: () => setDate(mlbTodayISO()),
								children: "Today"
							}),
							/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Button, {
								size: "sm",
								variant: date === addDaysISO(mlbTodayISO(), 1) ? "default" : "outline",
								onClick: () => setDate(addDaysISO(mlbTodayISO(), 1)),
								children: "Tomorrow"
							}),
							/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Input, {
								type: "date",
								value: date,
								onChange: (e) => setDate(e.target.value),
								"aria-label": "Slate date",
								className: "w-[11.5rem]",
								suppressHydrationWarning: true
							}),
							/* @__PURE__ */ (0, import_jsx_runtime.jsxs)(Button, {
								variant: "secondary",
								onClick: () => query.refetch(),
								disabled: query.isFetching,
								children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(RefreshCw, { className: query.isFetching ? "animate-spin" : void 0 }), "Refresh"]
							}),
							/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Button, {
								asChild: true,
								variant: "outline",
								children: /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("a", {
									href: "/diamond-desk-python.zip",
									download: "diamond-desk-python.zip",
									children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Download, {}), "Python app"]
								})
							})
						]
					})]
				})
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsx)("nav", {
				className: "mt-5 flex gap-1 overflow-x-auto pb-1",
				"aria-label": "Desk sections",
				children: tabs.map((t) => {
					const Icon = t.icon;
					const on = tab === t.id;
					return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)(Button, {
						variant: on ? "default" : "ghost",
						size: "sm",
						onClick: () => {
							if (t.id === "team" && !focus && games[0]) setFocus({
								teamId: games[0].awayId,
								gamePk: games[0].gamePk
							});
							setTab(t.id);
						},
						className: "shrink-0",
						children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Icon, {}), t.label]
					}, t.id);
				})
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("main", {
				className: "mt-6 flex-1",
				children: [
					(query.isPending || query.isLoading) && !query.data && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
						className: "grid gap-4 md:grid-cols-2",
						children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Skeleton, { className: "h-64" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Skeleton, { className: "h-64" })]
					}),
					query.isError && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)(Card, { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)(CardHeader, { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(CardTitle, { children: "Could not load the slate" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)(CardDescription, { children: query.error.message || "The MLB Stats API did not respond." })] }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)(CardContent, { children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Button, {
						onClick: () => query.refetch(),
						children: "Try again"
					}) })] }),
					query.data && games.length === 0 && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
						className: "text-muted-foreground",
						children: "No games on this date."
					}),
					query.data && games.length > 0 && tab === "slate" && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
						className: "grid gap-4 md:grid-cols-2",
						children: games.map((g) => /* @__PURE__ */ (0, import_jsx_runtime.jsx)(GameCard, {
							game: g,
							onOpenTeam: openTeam
						}, g.gamePk))
					}),
					query.data && tab === "trend" && /* @__PURE__ */ (0, import_jsx_runtime.jsx)(TrendBoard, {
						trends: query.data.trends ?? [],
						onOpenTeam: openTeam
					}),
					query.data && games.length > 0 && tab === "markets" && /* @__PURE__ */ (0, import_jsx_runtime.jsx)(MarketsBoard, { games }),
					query.data && games.length > 0 && tab === "parlay" && /* @__PURE__ */ (0, import_jsx_runtime.jsx)(ParlayBoard, { games }),
					query.data && tab === "team" && /* @__PURE__ */ (0, import_jsx_runtime.jsx)(TeamBoard, {
						games,
						teams,
						focus,
						onFocus: setFocus
					}),
					tab === "method" && /* @__PURE__ */ (0, import_jsx_runtime.jsx)(MethodCopy, {})
				]
			}),
			query.data && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("p", {
				className: "mt-10 text-xs leading-relaxed text-muted-foreground",
				children: [
					query.data.disclaimer,
					" Last pull ",
					new Date(query.data.fetchedAt).toLocaleString(),
					"."
				]
			})
		]
	});
}
function Providers({ children }) {
	const [client] = (0, import_react.useState)(() => new QueryClient({ defaultOptions: { queries: {
		staleTime: 3e5,
		retry: 1
	} } }));
	return /* @__PURE__ */ (0, import_jsx_runtime.jsx)(QueryClientProvider, {
		client,
		children
	});
}
function Home() {
	const initialSlate = Route.useLoaderData();
	return /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Providers, { children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Desk, { initialSlate }) });
}
//#endregion
export { Home as component };
