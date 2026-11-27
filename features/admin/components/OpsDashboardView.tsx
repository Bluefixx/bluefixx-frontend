"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import toast from "react-hot-toast";
import {
  AdminAuditLog,
  AdminDashboardCounts,
  AttentionItem,
  MarketplaceHealthKPI,
  SensitiveAdminAction,
} from "../types";
import {
  MOCK_ATTENTION_ITEMS,
  MOCK_MARKETPLACE_KPIS,
  MOCK_MOST_REQUESTED_TRADES,
  MOCK_MOST_ACTIVE_LOCATIONS,
  MOCK_MOST_ACTIVE_WORKERS,
} from "../mockData";
import { getAdminDashboardApi } from "@/lib/api/admin-dashboard";
import { getAdminAnalyticsOverviewApi, AdminAnalyticsOverview } from "@/lib/api/admin-reports";
import {
  getAdminFinanceOverviewApi,
  BackendFinanceOverviewResponse,
} from "@/lib/api/admin-finance";
import { getAdminCasesStatsApi, BackendAdminCasesStats } from "@/lib/api/admin-cases";
import {
  getAdminVerificationStatsApi,
  AdminVerificationStatsResponse,
} from "@/lib/api/admin-verification";
import { getAdminReviewsStatsApi, BackendAdminReviewStats } from "@/lib/api/admin-reviews";
import { getAdminAuditsApi } from "@/lib/api/admin-audits";
import { getAccountProfileApi } from "@/lib/api/account";
import { AccountProfile } from "@/types/customer";
import { koboToNaira } from "@/lib/utils/currency";

type DashboardRange = "today" | "7d" | "30d" | "90d" | "custom";

/** Window length in days per selectable range ("custom" falls back to 30). */
const RANGE_DAYS: Record<DashboardRange, number> = {
  today: 1,
  "7d": 7,
  "30d": 30,
  "90d": 90,
  custom: 30,
};

interface Period {
  from: Date;
  to: Date;
  prevFrom: Date;
  prevTo: Date;
}

/** Builds the current + previous comparison windows for a selected range. */
function computePeriod(range: DashboardRange): Period {
  const to = new Date();
  const from = new Date(to);
  const days = RANGE_DAYS[range];
  if (range === "today") {
    from.setHours(0, 0, 0, 0);
  } else {
    from.setDate(from.getDate() - days);
  }
  const span = to.getTime() - from.getTime();
  const prevTo = new Date(from);
  const prevFrom = new Date(from.getTime() - span);
  return { from, to, prevFrom, prevTo };
}

function formatDateRange(from: Date, to: Date): string {
  const fmt = (d: Date) => d.toLocaleDateString("en-GB", { day: "numeric", month: "short" });
  return `${fmt(from)} – ${fmt(to)}`;
}

function formatCount(n: number): string {
  return n.toLocaleString("en-NG");
}

/** Compact ₦ formatting (kobo input) to match the dashboard's headline style. */
function formatCompactNaira(kobo: number): string {
  const naira = koboToNaira(kobo);
  if (naira >= 1_000_000) return `₦${(naira / 1_000_000).toFixed(2)}M`;
  if (naira >= 1_000) return `₦${Math.round(naira / 1_000)}k`;
  return `₦${Math.round(naira).toLocaleString("en-NG")}`;
}

/** Period-over-period percentage delta. Omitted when there is no comparison base. */
function computeDelta(
  current: number | undefined,
  previous: number | undefined
): { change?: string; positive?: boolean } {
  if (current === undefined || previous === undefined || previous === 0) return {};
  const pct = ((current - previous) / previous) * 100;
  const positive = pct >= 0;
  return { change: `${positive ? "+" : ""}${pct.toFixed(1)}%`, positive };
}

/** Heuristic action status — the audit record has no explicit status field. */
function deriveAuditStatus(action: string): SensitiveAdminAction["status"] {
  const a = action.toLowerCase();
  if (/(reject|suspend|ban|revoke|disable|freeze)/.test(a)) return "Suspended";
  if (/(refund|payout|transfer|process)/.test(a)) return "Processed";
  if (/(approve|verify|release|resolve)/.test(a)) return "Approved";
  return "Info";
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
  const [counts, setCounts] = useState<AdminDashboardCounts | null>(null);
  const [overview, setOverview] = useState<AdminAnalyticsOverview | null>(null);
  const [prevOverview, setPrevOverview] = useState<AdminAnalyticsOverview | null>(null);
  const [finance, setFinance] = useState<BackendFinanceOverviewResponse | null>(null);
  const [casesStats, setCasesStats] = useState<BackendAdminCasesStats | null>(null);
  const [verificationStats, setVerificationStats] =
    useState<AdminVerificationStatsResponse | null>(null);
  const [reviewStats, setReviewStats] = useState<BackendAdminReviewStats | null>(null);
  const [audits, setAudits] = useState<AdminAuditLog[]>([]);
  const [profile, setProfile] = useState<AccountProfile | null>(null);

  // Resolved on the client only to avoid SSR/CSR clock mismatches.
  const [now, setNow] = useState<Date | null>(null);
  useEffect(() => {
    setNow(new Date());
  }, []);

  const loadDashboard = useCallback(async () => {
    const { from, to, prevFrom, prevTo } = computePeriod(timeRange);
    const days = RANGE_DAYS[timeRange];

    const results = await Promise.allSettled([
      getAdminDashboardApi(),
      getAdminAnalyticsOverviewApi({ from: from.toISOString(), to: to.toISOString() }),
      getAdminAnalyticsOverviewApi({ from: prevFrom.toISOString(), to: prevTo.toISOString() }),
      getAdminFinanceOverviewApi(days),
      getAdminCasesStatsApi(),
      getAdminVerificationStatsApi(),
      getAdminReviewsStatsApi(),
      getAdminAuditsApi({ limit: 6 }),
      getAccountProfileApi(),
    ] as const);

    const [dashR, ovR, prevR, finR, casesR, verR, revR, audR, profR] = results;

    if (dashR.status === "fulfilled") setCounts(dashR.value);
    if (ovR.status === "fulfilled") setOverview(ovR.value);
    if (prevR.status === "fulfilled") setPrevOverview(prevR.value);
    if (finR.status === "fulfilled") setFinance(finR.value);
    if (casesR.status === "fulfilled") setCasesStats(casesR.value);
    if (verR.status === "fulfilled") setVerificationStats(verR.value);
    if (revR.status === "fulfilled") setReviewStats(revR.value);
    if (audR.status === "fulfilled") setAudits(audR.value.items);
    if (profR.status === "fulfilled") setProfile(profR.value);

    setIsRefreshing(false);
  }, [timeRange]);

  useEffect(() => {
    loadDashboard();
  }, [loadDashboard, refreshKey]);

  const handleRefresh = () => {
    setIsRefreshing(true);
    setRefreshKey((n) => n + 1);
    toast.success("Operations metrics refreshed.");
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

  const period = useMemo(() => computePeriod(timeRange), [timeRange]);
  const dateRangeLabel = formatDateRange(period.from, period.to);

  // ── Attention cards (live counts where documented, static otherwise) ──────
  const attentionItems: AttentionItem[] = useMemo(() => {
    const overrides: Record<string, number | undefined> = {
      "att-1": casesStats?.openDisputes, // Open disputes
      "att-3": casesStats?.openIncidents, // Safety incidents
      "att-4": verificationStats?.pending, // Workers pending verification
      "att-7": reviewStats?.reported, // Reported reviews
    };
    return MOCK_ATTENTION_ITEMS.map((item) => {
      const live = overrides[item.id];
      return typeof live === "number" ? { ...item, count: live } : item;
    });
  }, [casesStats, verificationStats, reviewStats]);

  const totalAttention = useMemo(
    () => attentionItems.reduce((sum, item) => sum + item.count, 0),
    [attentionItems]
  );

  // ── Marketplace health (turnover + GMV + KPI chips) ───────────────────────
  const turnoverDisplay = overview ? formatCompactNaira(overview.platformFeesKobo) : "₦1.84M";
  const gmvDisplay = overview ? formatCompactNaira(overview.grossVolumeKobo) : "₦18.4M";
  const escrowDisplay = finance
    ? formatCompactNaira(Number(finance.pendingEscrowKobo) || 0)
    : "₦4.2M";

  const turnoverDelta = computeDelta(overview?.platformFeesKobo, prevOverview?.platformFeesKobo);
  const gmvDelta = computeDelta(overview?.grossVolumeKobo, prevOverview?.grossVolumeKobo);

  const kpis: MarketplaceHealthKPI[] = useMemo(() => {
    const sources: Record<string, { value: string; change?: string; positive?: boolean }> = {};
    // Total users is an all-time snapshot from GET /admin/dashboard.
    if (counts) {
      sources["Total users"] = { value: formatCount(counts.users) };
    }
    if (overview) {
      sources["Jobs completed"] = {
        value: formatCount(overview.completedBookings),
        ...computeDelta(overview.completedBookings, prevOverview?.completedBookings),
      };
      sources["Total transactions"] = {
        value: formatCount(overview.successfulPayments),
        ...computeDelta(overview.successfulPayments, prevOverview?.successfulPayments),
      };
    }
    if (casesStats?.openDisputes !== undefined) {
      sources["Open disputes"] = { value: formatCount(casesStats.openDisputes) };
    }
    if (verificationStats) {
      sources["Verified workers"] = { value: formatCount(verificationStats.approvedTotal) };
    }
    return MOCK_MARKETPLACE_KPIS.map((kpi) => {
      const live = sources[kpi.label];
      return live ? { ...kpi, ...live } : kpi;
    });
  }, [counts, overview, prevOverview, casesStats, verificationStats]);

  // ── Most requested trades (from finance revenue-by-trade where available) ──
  const requestedTrades = useMemo(() => {
    const revenue = finance?.revenueByTrade;
    if (!revenue || revenue.length === 0) return MOCK_MOST_REQUESTED_TRADES;
    const sorted = [...revenue].sort((a, b) => b.jobCount - a.jobCount).slice(0, 5);
    const max = sorted[0]?.jobCount || 1;
    return sorted.map((r) => ({
      trade: r.trade,
      count: r.jobCount,
      percent: Math.max(4, Math.round((r.jobCount / max) * 100)),
    }));
  }, [finance]);

  // ── Turnover trend line (daily fee series from finance overview) ──────────
  const turnoverPath = useMemo(() => {
    const series = (finance?.trend || []).map((point) => Number(point.feeKobo) || 0);
    // Fall back to the decorative curve when the backend has no daily series.
    return buildTrendPath(series) || "M0,130 C120,120 250,90 400,65 C550,45 680,30 800,18";
  }, [finance]);

  // ── Recent sensitive admin actions (from /admin/audits) ───────────────────
  const sensitiveRows: SensitiveAdminAction[] = useMemo(() => {
    const sensitive = audits.filter((a) => a.isSensitive);
    const source = sensitive.length > 0 ? sensitive : audits;
    return source.slice(0, 5).map((a) => ({
      id: a.id,
      timestamp: a.dateTime,
      adminName: a.adminName,
      action:
        a.objectId && a.objectId !== "—" ? `${a.action}: ${a.objectId}` : a.action,
      reference: a.objectId,
      status: deriveAuditStatus(a.action),
    }));
  }, [audits]);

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
              Refunds (₦57k)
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

            {/* Turnover Line (live daily commission series, decorative fallback) */}
            <path
              d={turnoverPath}
              fill="none"
              stroke="#001B40"
              strokeWidth="2.5"
            />
            {/* Escrow Line */}
            <path
              d="M0,140 C120,135 250,120 400,110 C550,105 680,95 800,85"
              fill="none"
              stroke="#3B82F6"
              strokeWidth="2"
            />
            {/* Refund line (low flat line) */}
            <path
              d="M0,146 C120,146 250,144 400,145 C550,145 680,144 800,143"
              fill="none"
              stroke="#EF4444"
              strokeWidth="1.5"
            />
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
            {MOCK_MOST_ACTIVE_LOCATIONS.map((l) => (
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
            {MOCK_MOST_ACTIVE_WORKERS.map((w) => (
              <div key={w.name} className="flex items-center justify-between text-xs pb-2 border-b border-neutral-100 last:border-none">
                <div>
                  <p className="font-bold text-[#0F1115]">{w.name}</p>
                  <p className="text-[10px] text-neutral-400">{w.role}</p>
                </div>
                <span className="font-bold font-mono text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded-md">
                  {w.count}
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
                      className={`inline-flex items-center whitespace-nowrap shrink-0 px-2.5 py-0.5 rounded-full text-[10px] font-bold ${
                        item.status === "Approved"
                          ? "bg-emerald-50 text-emerald-700"
                          : item.status === "Suspended"
                          ? "bg-red-50 text-red-700"
                          : "bg-blue-50 text-blue-700"
                      }`}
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
    </div>
  );
}
