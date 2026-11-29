"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { AttentionItem, MarketplaceHealthKPI, SensitiveAdminAction } from "../types";
import {
  getAdminDashboardOverviewApi,
  BackendDashboardOverviewResponse,
  DashboardRange,
} from "@/lib/api/admin-dashboard";
import { getAccountProfileApi } from "@/lib/api/account";
import { AccountProfile } from "@/types/customer";
import { koboToNaira } from "@/lib/utils/currency";

const BASE_ATTENTION_ITEMS: AttentionItem[] = [
  {
    id: "att-1",
    count: 0,
    title: "Open disputes",
    description: "Cases pending administrative mediation",
    level: "critical",
    actionText: "View disputes →",
    href: "/ops/disputes",
  },
  {
    id: "att-2",
    count: 0,
    title: "Failed withdrawals",
    description: "Payout exceptions requiring review or retry",
    level: "critical",
    actionText: "View payouts →",
    href: "/ops/finance?tab=withdrawals",
  },
  {
    id: "att-3",
    count: 0,
    title: "Safety incidents",
    description: "Escalated incidents on active job sites",
    level: "critical",
    actionText: "Action →",
    href: "/ops/safety",
  },
  {
    id: "att-4",
    count: 0,
    title: "Workers pending verification",
    description: "Awaiting ID and artisan certificate sign-off",
    level: "high",
    actionText: "Review queue →",
    href: "/ops/verification",
  },
  {
    id: "att-5",
    count: 0,
    title: "Support tickets",
    description: "Customer or worker tickets requiring response",
    level: "high",
    actionText: "Support queue →",
    href: "/ops/support",
  },
  {
    id: "att-6",
    count: 0,
    title: "Active jobs requiring attention",
    description: "Jobs flagged with delivery or payment exceptions",
    level: "high",
    actionText: "Inspect jobs →",
    href: "/ops/jobs",
  },
  {
    id: "att-7",
    count: 0,
    title: "Reported reviews",
    description: "Reviews flagged for moderation",
    level: "monitor",
    actionText: "Moderate →",
    href: "/ops/reviews",
  },
  {
    id: "att-8",
    count: 0,
    title: "Refunds awaiting approval",
    description: "Pending escrow refund sign-off",
    level: "monitor",
    actionText: "Refund queue →",
    href: "/ops/finance?tab=refunds",
  },
];

/** Window length in days per selectable range ("custom" falls back to 30 days). */
const RANGE_DAYS: Record<DashboardRange, number> = {
  today: 1,
  "7d": 7,
  "30d": 30,
  "90d": 90,
  custom: 30,
};

/** Builds the display window for the selected range. */
function computePeriod(range: DashboardRange): { from: Date; to: Date } {
  const to = new Date();
  const from = new Date(to);
  const days = RANGE_DAYS[range];
  if (range === "today") {
    from.setHours(0, 0, 0, 0);
  } else {
    from.setDate(from.getDate() - days);
  }
  return { from, to };
}

function formatDateRange(from: Date, to: Date): string {
  const fmt = (d: Date) => d.toLocaleDateString("en-GB", { day: "numeric", month: "short" });
  return `${fmt(from)} – ${fmt(to)}`;
}

function formatCount(n: number): string {
  return n.toLocaleString("en-NG");
}

function formatDateTime(value?: string | null): string {
  if (!value) return "—";
  const date = new Date(value);
  if (isNaN(date.getTime())) return value;
  return date.toLocaleString("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  });
}

/** Compact ₦ formatting (kobo input) to match the dashboard's headline style. */
function formatCompactNaira(kobo: number): string {
  const naira = koboToNaira(kobo);
  if (naira >= 1_000_000) return `₦${(naira / 1_000_000).toFixed(2)}M`;
  if (naira >= 1_000) return `₦${Math.round(naira / 1_000)}k`;
  return `₦${Math.round(naira).toLocaleString("en-NG")}`;
}

/** Formats a kobo value (string|number) as compact ₦, or "—" when absent. */
function compactFromKobo(value?: string | number | null): string {
  if (value === undefined || value === null || value === "") return "—";
  return formatCompactNaira(Number(value) || 0);
}

/** Parses a backend delta string (e.g. "+12.4%") into display text + direction. */
function parseDelta(delta?: string | null): { change?: string; positive?: boolean } {
  if (!delta) return {};
  return { change: delta, positive: !delta.trim().startsWith("-") };
}

/** "WITHDRAWAL_DECISION" -> "Withdrawal decision". */
function humanizeAction(raw?: string | null): string {
  if (!raw) return "Activity";
  let spaced = raw
    .replace(/[_.]+/g, " ")
    .replace(/([a-z0-9])([A-Z])/g, "$1 $2")
    .replace(/\s+/g, " ")
    .trim();
  if (!spaced) return "Activity";
  if (spaced === spaced.toUpperCase()) spaced = spaced.toLowerCase();
  return spaced.charAt(0).toUpperCase() + spaced.slice(1);
}

/** Tailwind classes for the action status pill, tuned to the backend outcome. */
function statusClasses(status: string): string {
  const s = status.toLowerCase();
  if (/(approve|resolve|complet|success|processed)/.test(s)) return "bg-emerald-50 text-emerald-700";
  if (/(reject|suspend|ban|fail|revoke|freeze)/.test(s)) return "bg-red-50 text-red-700";
  return "bg-blue-50 text-blue-700";
}

/** Maps a numeric series into the chart's 800×150 viewBox as a polyline path. */
function buildTrendPath(values: number[], width = 800, height = 150, pad = 15): string {
  if (values.length < 2) return "";
  const max = Math.max(...values);
  const min = Math.min(...values);
  const span = max - min || 1;
  const stepX = width / (values.length - 1);
  return values
    .map((value, index) => {
      const x = index * stepX;
      const y = pad + (1 - (value - min) / span) * (height - pad * 2);
      return `${index === 0 ? "M" : "L"}${x.toFixed(1)},${y.toFixed(1)}`;
    })
    .join(" ");
}

export function OpsDashboardView() {
  const [timeRange, setTimeRange] = useState<DashboardRange>("30d");
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [refreshKey, setRefreshKey] = useState(0);

  // ── Live data state ────────────────────────────────────────────────────────
  const [data, setData] = useState<BackendDashboardOverviewResponse | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [profile, setProfile] = useState<AccountProfile | null>(null);

  // Resolved on the client only to avoid SSR/CSR clock mismatches.
  const [now, setNow] = useState<Date | null>(null);
  useEffect(() => {
    setNow(new Date());
  }, []);

  // Greeting name source — separate from the dashboard overview payload.
  useEffect(() => {
    let active = true;
    getAccountProfileApi()
      .then((p) => {
        if (active) setProfile(p);
      })
      .catch(() => {
        /* greeting falls back to a generic salutation */
      });
    return () => {
      active = false;
    };
  }, []);

  const loadDashboard = useCallback(async () => {
    setIsLoading(true);
    setError(null);
    try {
      const period = computePeriod(timeRange);
      const res = await getAdminDashboardOverviewApi(
        timeRange === "custom"
          ? { range: "custom", from: period.from.toISOString(), to: period.to.toISOString() }
          : { range: timeRange }
      );
      setData(res);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load dashboard metrics.");
    } finally {
      setIsLoading(false);
      setIsRefreshing(false);
    }
  }, [timeRange]);

  useEffect(() => {
    loadDashboard();
  }, [loadDashboard, refreshKey]);

  const handleRefresh = () => {
    setIsRefreshing(true);
    setRefreshKey((n) => n + 1);
  };

  // ── Derived greeting ───────────────────────────────────────────────────────
  const greeting = useMemo(() => {
    if (!now) return "Good day";
    const h = now.getHours();
    if (h < 12) return "Good morning";
    if (h < 17) return "Good afternoon";
    return "Good evening";
  }, [now]);

  const firstName = profile?.fullName?.trim().split(/\s+/)[0];

  const subtitleDate = now
    ? now.toLocaleString("en-GB", {
        weekday: "long",
        day: "numeric",
        month: "long",
        year: "numeric",
        hour: "2-digit",
        minute: "2-digit",
        hour12: false,
      })
    : "";

  const dateRangeLabel = useMemo(() => {
    const from = data?.period?.from;
    const to = data?.period?.to;
    if (from && to) {
      const f = new Date(from);
      const t = new Date(to);
      if (!isNaN(f.getTime()) && !isNaN(t.getTime())) return formatDateRange(f, t);
    }
    const period = computePeriod(timeRange);
    return formatDateRange(period.from, period.to);
  }, [data, timeRange]);

  // ── Attention cards (counts from /admin/dashboard/overview) ───────────────
  const attention = data?.attention;
  const attentionItems: AttentionItem[] = useMemo(() => {
    const overrides: Record<string, number | undefined> = {
      "att-1": attention?.openDisputes,
      "att-2": attention?.failedWithdrawals,
      "att-3": attention?.safetyIncidents,
      "att-4": attention?.workersPendingVerification,
      "att-5": attention?.supportTickets,
      "att-6": attention?.activeJobsRequiringAttention,
      "att-7": attention?.reportedReviews,
      "att-8": attention?.refundsAwaitingApproval,
    };
    return BASE_ATTENTION_ITEMS.map((item) => {
      const live = overrides[item.id];
      const next = typeof live === "number" ? { ...item, count: live } : item;
      if (item.id === "att-8" && attention?.refundsAwaitingApprovalKobo !== undefined) {
        return {
          ...next,
          description: `${compactFromKobo(attention.refundsAwaitingApprovalKobo)} pending escrow release sign-off`,
        };
      }
      return next;
    });
  }, [attention]);

  const totalAttention =
    attention?.totalOpen ?? attentionItems.reduce((sum, item) => sum + item.count, 0);

  // ── Marketplace health (turnover + GMV + KPI chips) ───────────────────────
  const headline = data?.headline;
  const analytics = data?.analyticsChart;

  const turnoverDisplay = compactFromKobo(headline?.platformTurnoverKobo);
  const gmvDisplay = compactFromKobo(headline?.grossTransactionVolumeKobo);
  const escrowDisplay = compactFromKobo(analytics?.totals?.escrowHeldKobo);
  const refundsDisplay = compactFromKobo(analytics?.totals?.refundsKobo);

  const turnoverDelta = parseDelta(headline?.platformTurnoverDelta);
  const gmvDelta = parseDelta(headline?.grossTransactionVolumeDelta);

  const kpis: MarketplaceHealthKPI[] = useMemo(() => {
    const k = data?.kpis;
    if (!k) return [];
    return [
      { label: "Active jobs", value: formatCount(k.activeJobs ?? 0) },
      { label: "Jobs completed", value: formatCount(k.jobsCompleted ?? 0) },
      { label: "Total users", value: formatCount(k.totalUsers ?? 0) },
      { label: "Verified workers", value: formatCount(k.verifiedWorkers ?? 0) },
      { label: "Customers", value: formatCount(k.customers ?? 0) },
      { label: "Talents", value: formatCount(k.talents ?? 0) },
      { label: "Open disputes", value: formatCount(k.openDisputes ?? 0) },
      { label: "Total transactions", value: formatCount(k.totalTransactions ?? 0) },
      { label: "Return customer rate", value: `${(k.returnCustomerRate ?? 0).toFixed(1)}%` },
    ];
  }, [data]);

  // ── Operational analytics series ──────────────────────────────────────────
  const points = analytics?.points ?? [];
  const turnoverPath = buildTrendPath(points.map((p) => Number(p.turnoverKobo) || 0));
  const escrowPath = buildTrendPath(points.map((p) => Number(p.escrowHeldKobo) || 0));
  const refundsPath = buildTrendPath(points.map((p) => Number(p.refundsKobo) || 0));

  // ── Breakdown lists ───────────────────────────────────────────────────────
  const requestedTrades = data?.mostRequestedTrades ?? [];
  const activeLocations = data?.mostActiveLocations ?? [];
  const activeWorkers = data?.mostActiveWorkers ?? [];

  // ── Recent sensitive admin actions ────────────────────────────────────────
  const sensitiveRows: SensitiveAdminAction[] = useMemo(() => {
    return (data?.recentSensitiveActions ?? []).map((a) => ({
      id: a.id,
      timestamp: formatDateTime(a.timestamp),
      adminName: a.adminName || "System",
      action: a.objectType ? `${humanizeAction(a.action)} · ${a.objectType}` : humanizeAction(a.action),
      reference: a.reference || "—",
      status: a.status || "Info",
    }));
  }, [data]);

  return (
    <div className="space-y-7 animate-in fade-in duration-150 pb-12">
      {/* Dashboard Top Greeting & Date Controls (Screenshot 4) */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <h1 className="font-heading font-extrabold text-2xl sm:text-3xl text-[#0F1115] tracking-tight">
            {greeting}
            {firstName ? `, ${firstName}` : ""}
          </h1>
          <p className="text-xs sm:text-sm text-neutral-500 mt-1">
            Here&apos;s what needs your attention today{subtitleDate ? ` — ${subtitleDate} WAT` : ""}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {/* Time Filter Pills */}
          <div className="flex items-center bg-neutral-100 p-1 rounded-xl text-xs font-semibold">
            {(["today", "7d", "30d", "90d", "custom"] as const).map((r) => (
              <button
                key={r}
                type="button"
                onClick={() => setTimeRange(r)}
                className={`px-3 py-1.5 rounded-lg transition-colors cursor-pointer capitalize ${
                  timeRange === r
                    ? "bg-white text-[#001B40] shadow-xs font-bold"
                    : "text-neutral-500 hover:text-neutral-900"
                }`}
              >
                {r === "7d" ? "7 days" : r === "30d" ? "30 days" : r === "90d" ? "90 days" : r}
              </button>
            ))}
          </div>

          {/* Date Picker Pill */}
          <div className="px-3.5 py-1.5 rounded-xl border border-neutral-200 text-xs font-medium text-neutral-700 bg-white flex items-center gap-2">
            <svg className="w-3.5 h-3.5 text-neutral-400" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <rect width="18" height="18" x="3" y="4" rx="2" ry="2" />
              <line x1="16" x2="16" y1="2" y2="6" />
              <line x1="8" x2="8" y1="2" y2="6" />
              <line x1="3" x2="21" y1="10" y2="10" />
            </svg>
            <span>{dateRangeLabel}</span>
          </div>

          {/* Refresh Button */}
          <button
            type="button"
            onClick={handleRefresh}
            disabled={isRefreshing}
            className="p-2 rounded-xl border border-neutral-200 text-neutral-700 hover:bg-neutral-50 transition-colors cursor-pointer"
            title="Refresh metrics"
          >
            <svg
              className={`w-4 h-4 ${isRefreshing ? "animate-spin text-blue-600" : ""}`}
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
            >
              <path d="M21 12a9 9 0 0 0-9-9 9.75 9.75 0 0 0-6.74 2.74L3 8" />
              <path d="M3 3v5h5" />
              <path d="M3 12a9 9 0 0 0 9 9 9.75 9.75 0 0 0 6.74-2.74L21 16" />
              <path d="M16 21h5v-5" />
            </svg>
          </button>
        </div>
      </div>

      {error && !isLoading && (
        <div className="p-3 bg-red-50 border border-red-200 text-red-700 rounded-xl text-xs font-semibold flex items-center justify-between gap-3">
          <span>{error}</span>
          <button
            type="button"
            onClick={handleRefresh}
            className="px-3 py-1.5 rounded-lg border border-red-200 bg-white font-bold text-red-700 hover:bg-red-50 cursor-pointer shrink-0"
          >
            Retry
          </button>
        </div>
      )}

      {isLoading && !data && (
        <div className="py-16 text-center text-sm text-neutral-400">Loading operations metrics…</div>
      )}

      {data && (
        <>
          {/* SECTION 1: Needs Your Attention (Screenshot 4 - 8 Priority Alert Cards) */}
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <h2 className="font-heading font-bold text-base sm:text-lg text-[#0F1115]">
                  Needs your attention
                </h2>
                <span className="text-xs text-neutral-400">
                  {formatCount(totalAttention)} open items requiring operational SLA response
                </span>
              </div>
              <span className="text-xs font-bold text-blue-600 hover:underline cursor-pointer">
                View all priority items →
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
              {attentionItems.map((item) => (
                <div
                  key={item.id}
                  className="bg-white rounded-3xl p-5 border border-neutral-200/90 shadow-2xs hover:border-neutral-300 transition-all flex flex-col justify-between gap-3"
                >
                  <div>
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-heading font-black text-2xl text-[#0F1115]">
                        {item.count}
                      </span>
                      <span
                        className={`inline-flex items-center whitespace-nowrap shrink-0 px-2 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider ${
                          item.level === "critical"
                            ? "bg-red-50 text-red-700 border border-red-200"
                            : item.level === "high"
                            ? "bg-amber-50 text-amber-700 border border-amber-200"
                            : "bg-blue-50 text-blue-700 border border-blue-200"
                        }`}
                      >
                        {item.level === "critical" && "⚠ Critical"}
                        {item.level === "high" && "High"}
                        {item.level === "monitor" && "Monitor"}
                      </span>
                    </div>

                    <h3 className="font-heading font-bold text-xs sm:text-sm text-[#0F1115] mt-2 line-clamp-1">
                      {item.title}
                    </h3>
                    <p className="text-[11px] text-neutral-500 mt-1 line-clamp-2 leading-relaxed">
                      {item.description}
                    </p>
                  </div>

                  <Link
                    href={item.href}
                    className="text-xs font-bold text-[#001B40] hover:text-[#074292] hover:underline pt-1 inline-block"
                  >
                    {item.actionText}
                  </Link>
                </div>
              ))}
            </div>
          </div>

          {/* SECTION 2: Marketplace Health (Screenshot 4) */}
          <div className="bg-white rounded-3xl p-6 sm:p-7 border border-neutral-200/90 shadow-2xs space-y-6">
            <div className="flex items-center justify-between">
              <h2 className="font-heading font-bold text-lg text-[#0F1115]">
                Marketplace health
              </h2>
              <span className="text-xs text-neutral-400">
                Selected period vs previous period
              </span>
            </div>

            {/* Big Turnover Metrics */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pb-4 border-b border-neutral-100">
              <div className="p-4 rounded-2xl bg-neutral-50/80 border border-neutral-100 flex items-center justify-between">
                <div>
                  <span className="text-xs text-neutral-400 font-semibold uppercase tracking-wider block">
                    Platform turnover
                  </span>
                  <span className="font-heading font-extrabold text-2xl sm:text-3xl text-[#001B40] mt-1 block">
                    {turnoverDisplay}
                  </span>
                  <span className="text-[11px] text-neutral-500">Commission revenue earned</span>
                </div>
                {turnoverDelta.change && (
                  <span
                    className={`px-2.5 py-1 font-bold text-xs rounded-full border ${
                      turnoverDelta.positive
                        ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                        : "bg-red-50 text-red-600 border-red-200"
                    }`}
                  >
                    {turnoverDelta.change}
                  </span>
                )}
              </div>

              <div className="p-4 rounded-2xl bg-neutral-50/80 border border-neutral-100 flex items-center justify-between">
                <div>
                  <span className="text-xs text-neutral-400 font-semibold uppercase tracking-wider block">
                    Gross transaction volume
                  </span>
                  <span className="font-heading font-extrabold text-2xl sm:text-3xl text-[#001B40] mt-1 block">
                    {gmvDisplay}
                  </span>
                  <span className="text-[11px] text-neutral-500">Total job &amp; training payments</span>
                </div>
                {gmvDelta.change && (
                  <span
                    className={`px-2.5 py-1 font-bold text-xs rounded-full border ${
                      gmvDelta.positive
                        ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                        : "bg-red-50 text-red-600 border-red-200"
                    }`}
                  >
                    {gmvDelta.change}
                  </span>
                )}
              </div>
            </div>

            {/* 9 Metrics Chips Grid */}
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3.5">
              {kpis.map((kpi) => (
                <div key={kpi.label} className="p-3.5 rounded-2xl border border-neutral-100 bg-neutral-50/40">
                  <span className="text-[11px] text-neutral-400 font-medium block truncate">
                    {kpi.label}
                  </span>
                  <div className="flex items-baseline justify-between mt-1.5">
                    <span className="font-heading font-bold text-lg text-[#0F1115]">
                      {kpi.value}
                    </span>
                    {kpi.change && (
                      <span
                        className={`text-[10px] font-bold ${
                          kpi.positive ? "text-emerald-700" : "text-red-600"
                        }`}
                      >
                        {kpi.change}
                      </span>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* SECTION 3: Operational Analytics (Charts representation) */}
          <div className="bg-white rounded-3xl p-6 sm:p-7 border border-neutral-200/90 shadow-2xs space-y-5">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="font-heading font-bold text-lg text-[#0F1115]">
                  Operational analytics
                </h2>
                <p className="text-xs text-neutral-400 mt-0.5">
                  Revenue and refund pressure trends over the selected time period
                </p>
              </div>
              <div className="flex items-center gap-4 text-xs font-semibold">
                <span className="flex items-center gap-1.5 text-neutral-700">
                  <span className="w-2.5 h-2.5 rounded-full bg-[#001B40]" />
                  Platform turnover ({turnoverDisplay})
                </span>
                <span className="flex items-center gap-1.5 text-neutral-700">
                  <span className="w-2.5 h-2.5 rounded-full bg-blue-500" />
                  Escrow held ({escrowDisplay})
                </span>
                <span className="flex items-center gap-1.5 text-neutral-700">
                  <span className="w-2.5 h-2.5 rounded-full bg-red-500" />
                  Refunds ({refundsDisplay})
                </span>
              </div>
            </div>

            {/* SVG Sparkline Curve Chart */}
            <div className="w-full h-48 relative border-b border-neutral-100 pt-6">
              <svg className="w-full h-full overflow-visible" preserveAspectRatio="none" viewBox="0 0 800 150">
                {/* Grid lines */}
                <line x1="0" y1="30" x2="800" y2="30" stroke="#f1f5f9" strokeDasharray="4 4" />
                <line x1="0" y1="75" x2="800" y2="75" stroke="#f1f5f9" strokeDasharray="4 4" />
                <line x1="0" y1="120" x2="800" y2="120" stroke="#f1f5f9" strokeDasharray="4 4" />

                {/* Turnover line */}
                {turnoverPath && (
                  <path d={turnoverPath} fill="none" stroke="#001B40" strokeWidth="2.5" />
                )}
                {/* Escrow line */}
                {escrowPath && (
                  <path d={escrowPath} fill="none" stroke="#3B82F6" strokeWidth="2" />
                )}
                {/* Refund line */}
                {refundsPath && (
                  <path d={refundsPath} fill="none" stroke="#EF4444" strokeWidth="1.5" />
                )}
              </svg>
            </div>
          </div>

          {/* SECTION 4: 3-Column Breakdown (Trades, Locations, Workers) */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
            {/* Most Requested Trades */}
            <div className="bg-white rounded-3xl p-6 border border-neutral-200/90 shadow-2xs space-y-4">
              <div className="flex items-center justify-between">
                <h3 className="font-heading font-bold text-sm text-[#0F1115]">
                  Most requested trades
                </h3>
                <span className="text-[11px] text-neutral-400">Total volume</span>
              </div>
              <div className="space-y-3">
                {requestedTrades.length === 0 && (
                  <p className="text-[11px] text-neutral-400">No trade data for this period.</p>
                )}
                {requestedTrades.map((t) => (
                  <div key={t.trade} className="space-y-1">
                    <div className="flex items-center justify-between text-xs font-semibold">
                      <span className="text-neutral-800">{t.trade}</span>
                      <span className="text-neutral-500 font-mono">{t.count.toLocaleString()}</span>
                    </div>
                    <div className="w-full h-1.5 bg-neutral-100 rounded-full overflow-hidden">
                      <div
                        className="h-full bg-[#001B40] rounded-full"
                        style={{ width: `${t.percent}%` }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Most Active Locations */}
            <div className="bg-white rounded-3xl p-6 border border-neutral-200/90 shadow-2xs space-y-4">
              <div className="flex items-center justify-between">
                <h3 className="font-heading font-bold text-sm text-[#0F1115]">
                  Most active locations
                </h3>
                <span className="text-[11px] text-neutral-400">Geo density</span>
              </div>
              <div className="space-y-3">
                {activeLocations.length === 0 && (
                  <p className="text-[11px] text-neutral-400">No location data for this period.</p>
                )}
                {activeLocations.map((l) => (
                  <div key={l.location} className="space-y-1">
                    <div className="flex items-center justify-between text-xs font-semibold">
                      <span className="text-neutral-800">{l.location}</span>
                      <span className="text-neutral-500 font-mono">{l.count.toLocaleString()}</span>
                    </div>
                    <div className="w-full h-1.5 bg-neutral-100 rounded-full overflow-hidden">
                      <div
                        className="h-full bg-blue-600 rounded-full"
                        style={{ width: `${l.percent}%` }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Most Active Workers */}
            <div className="bg-white rounded-3xl p-6 border border-neutral-200/90 shadow-2xs space-y-4">
              <div className="flex items-center justify-between">
                <h3 className="font-heading font-bold text-sm text-[#0F1115]">
                  Most active workers
                </h3>
                <Link href="/ops/users?tab=workers" className="text-[11px] font-bold text-blue-600 hover:underline">
                  All workers →
                </Link>
              </div>
              <div className="space-y-3">
                {activeWorkers.length === 0 && (
                  <p className="text-[11px] text-neutral-400">No worker data for this period.</p>
                )}
                {activeWorkers.map((w) => (
                  <div key={w.id} className="flex items-center justify-between text-xs pb-2 border-b border-neutral-100 last:border-none">
                    <div>
                      <p className="font-bold text-[#0F1115]">{w.name}</p>
                      <p className="text-[10px] text-neutral-400">
                        {[w.trade, w.area, typeof w.rating === "number" ? `${w.rating}★` : undefined]
                          .filter(Boolean)
                          .join(" · ")}
                      </p>
                    </div>
                    <span className="font-bold font-mono text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded-md">
                      {w.completedJobs ?? 0} jobs
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* SECTION 5: Recent Sensitive Admin Actions (Screenshot 4) */}
          <div className="bg-white rounded-3xl p-6 border border-neutral-200/90 shadow-2xs space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="font-heading font-bold text-sm sm:text-base text-[#0F1115]">
                  Recent sensitive admin actions
                </h3>
                <p className="text-xs text-neutral-400 mt-0.5">
                  Live audit trail of operations overrides and financial approvals
                </p>
              </div>
              <Link href="/ops/activity-logs" className="text-xs font-bold text-blue-600 hover:underline">
                Full audit log →
              </Link>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-neutral-50/70 border-b border-neutral-100 text-neutral-400 text-[10px] uppercase font-bold tracking-wider">
                  <tr>
                    <th className="py-2.5 px-3">Timestamp</th>
                    <th className="py-2.5 px-3">Admin</th>
                    <th className="py-2.5 px-3">Action Description</th>
                    <th className="py-2.5 px-3">Reference</th>
                    <th className="py-2.5 px-3 text-right">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-neutral-100">
                  {sensitiveRows.length === 0 && (
                    <tr>
                      <td colSpan={5} className="py-6 text-center text-neutral-400">
                        No recent admin activity.
                      </td>
                    </tr>
                  )}
                  {sensitiveRows.map((item) => (
                    <tr key={item.id} className="hover:bg-neutral-50/60">
                      <td className="py-3 px-3 text-neutral-500 whitespace-nowrap">{item.timestamp}</td>
                      <td className="py-3 px-3 font-semibold text-[#001B40]">{item.adminName}</td>
                      <td className="py-3 px-3 font-medium text-neutral-800">{item.action}</td>
                      <td className="py-3 px-3 font-mono text-neutral-500">{item.reference}</td>
                      <td className="py-3 px-3 text-right whitespace-nowrap">
                        <span
                          className={`inline-flex items-center whitespace-nowrap shrink-0 px-2.5 py-0.5 rounded-full text-[10px] font-bold ${statusClasses(
                            item.status
                          )}`}
                        >
                          {item.status}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
