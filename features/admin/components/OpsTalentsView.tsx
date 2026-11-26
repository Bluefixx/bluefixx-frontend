"use client";

import React, { useState, useEffect, useCallback, useMemo } from "react";
import Link from "next/link";
import { useSearchParams, useRouter } from "next/navigation";
import { formatNaira } from "@/lib/utils/currency";
import {
  AdminTalentApplication,
  AdminActiveTalent,
  AdminMasterArtisan,
  AdminApprenticeshipProgramme,
  AdminApprenticeshipPayment,
  AdminApprenticeshipPaymentSummary,
} from "../types";
import {
  getAdminTrainingApplicationsApi,
  getAdminActiveTalentsApi,
  getAdminMasterArtisansApi,
  getAdminTrainingProgramsApi,
  getAdminTrainingPaymentsApi,
  mapBackendApplicationToAdminTalentApplication,
  mapBackendActiveTalentToAdminActiveTalent,
  mapBackendMasterArtisanToAdminMasterArtisan,
  mapBackendProgramToAdminApprenticeshipProgramme,
  mapBackendPaymentToAdminApprenticeshipPayment,
  BackendTrainingApplicationStatus,
  BackendTrainingProgramStatus,
  BackendTrainingPaymentStatus,
} from "@/lib/api/admin-talent";
import { getAdminTradesApi } from "@/lib/api/admin-categories";
import { OpsDropdown, OpsDropdownOption } from "./OpsDropdown";
import { OpsTalentApplicationDrawer } from "./OpsTalentApplicationDrawer";
import { OpsProgrammeManageDrawer } from "./OpsProgrammeManageDrawer";
import { usePagedList } from "../hooks/usePagedList";

type TalentTab = "applications" | "active" | "masters" | "programmes" | "payments";

const PAGE_SIZE = 20;

// ============================================================================
// Shared presentational helpers
// ============================================================================

function formatStatusLabel(raw: string): string {
  return raw
    .toLowerCase()
    .split("_")
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(" ");
}

function badgeClass(kind: "green" | "blue" | "red" | "amber" | "neutral"): string {
  switch (kind) {
    case "green":
      return "bg-emerald-100 text-emerald-800";
    case "blue":
      return "bg-blue-100 text-blue-800";
    case "red":
      return "bg-red-100 text-red-800";
    case "amber":
      return "bg-amber-100 text-amber-800";
    default:
      return "bg-neutral-200 text-neutral-700";
  }
}

function applicationStatusKind(status: string): "green" | "blue" | "red" | "amber" | "neutral" {
  switch (status) {
    case "VERIFIED":
      return "green";
    case "SHORTLISTED":
      return "blue";
    case "REJECTED":
      return "red";
    case "NEEDS_INFO":
      return "amber";
    default:
      return "amber";
  }
}

function programStatusKind(status: string): "green" | "blue" | "red" | "amber" | "neutral" {
  switch (status) {
    case "PUBLISHED":
      return "green";
    case "PAUSED":
      return "amber";
    case "CLOSED":
      return "red";
    default:
      return "neutral";
  }
}

function paymentStatusKind(status: string): "green" | "blue" | "red" | "amber" | "neutral" {
  switch (status) {
    case "PAID":
      return "green";
    case "IN_ESCROW":
      return "blue";
    case "OVERDUE":
      return "red";
    case "REFUNDED":
      return "neutral";
    default:
      return "amber";
  }
}

interface TalentFilterBarProps {
  searchQuery: string;
  onSearchChange: (value: string) => void;
  tradeOptions?: OpsDropdownOption[];
  tradeFilter?: string;
  onTradeChange?: (value: string) => void;
  statusOptions?: OpsDropdownOption[];
  statusFilter?: string;
  onStatusChange?: (value: string) => void;
  onReset: () => void;
  hasActiveFilters: boolean;
}

function TalentFilterBar({
  searchQuery,
  onSearchChange,
  tradeOptions,
  tradeFilter,
  onTradeChange,
  statusOptions,
  statusFilter,
  onStatusChange,
  onReset,
  hasActiveFilters,
}: TalentFilterBarProps) {
  return (
    <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5">
      <div className="relative flex-1 max-w-sm">
        <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-neutral-400 text-xs">🔍</span>
        <input
          type="text"
          value={searchQuery}
          onChange={(e) => onSearchChange(e.target.value)}
          placeholder="Search name or programme"
          className="w-full pl-9 pr-3 py-2 rounded-xl border border-neutral-200 bg-white text-xs text-neutral-800 placeholder-neutral-400 focus:outline-none focus:border-[#001B40]"
        />
      </div>
      {tradeOptions && onTradeChange && (
        <OpsDropdown options={tradeOptions} value={tradeFilter || "ALL"} onChange={onTradeChange} />
      )}
      {statusOptions && onStatusChange && (
        <OpsDropdown
          options={statusOptions}
          value={statusFilter || "ALL"}
          onChange={onStatusChange}
        />
      )}
      {hasActiveFilters && (
        <button
          type="button"
          onClick={onReset}
          className="text-xs text-red-600 hover:underline px-2 font-semibold cursor-pointer"
        >
          Reset
        </button>
      )}
    </div>
  );
}

function TableStateRow({
  colSpan,
  isLoading,
  error,
  isEmpty,
  emptyLabel,
}: {
  colSpan: number;
  isLoading: boolean;
  error: string | null;
  isEmpty: boolean;
  emptyLabel: string;
}) {
  if (isLoading) {
    return (
      <tr>
        <td colSpan={colSpan} className="py-10 text-center text-neutral-400 text-xs">
          Loading…
        </td>
      </tr>
    );
  }
  if (error) {
    return (
      <tr>
        <td colSpan={colSpan} className="py-10 text-center text-red-600 text-xs">
          {error}
        </td>
      </tr>
    );
  }
  if (isEmpty) {
    return (
      <tr>
        <td colSpan={colSpan} className="py-10 text-center text-neutral-400 text-xs">
          {emptyLabel}
        </td>
      </tr>
    );
  }
  return null;
}

function PaginationFooter({
  page,
  hasPrev,
  hasNext,
  isLoading,
  shownCount,
  totalCount,
  onPrev,
  onNext,
}: {
  page: number;
  hasPrev: boolean;
  hasNext: boolean;
  isLoading: boolean;
  shownCount: number;
  totalCount: number;
  onPrev: () => void;
  onNext: () => void;
}) {
  return (
    <div className="flex items-center justify-between px-4 py-3 border-t border-neutral-200 text-xs text-neutral-500">
      <span>
        Showing <strong className="text-neutral-800">{shownCount}</strong> of{" "}
        <strong className="text-neutral-800">{totalCount}</strong>
      </span>
      <div className="flex items-center gap-1.5">
        <button
          type="button"
          disabled={!hasPrev || isLoading}
          onClick={onPrev}
          className="px-2.5 py-1 rounded-lg border border-neutral-200 text-neutral-600 hover:bg-neutral-100 text-xs font-semibold disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
        >
          &lt; Prev
        </button>
        <span className="px-2 py-1 text-xs font-semibold text-neutral-700">Page {page}</span>
        <button
          type="button"
          disabled={!hasNext || isLoading}
          onClick={onNext}
          className="px-2.5 py-1 rounded-lg border border-neutral-200 text-neutral-600 hover:bg-neutral-100 text-xs font-semibold disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
        >
          Next &gt;
        </button>
      </div>
    </div>
  );
}

// ============================================================================
// Main view
// ============================================================================

export function OpsTalentsView() {
  const searchParams = useSearchParams();
  const router = useRouter();

  // Tab State
  const initialTab = (searchParams.get("tab") as TalentTab) || "applications";
  const [activeTab, setActiveTab] = useState<TalentTab>(initialTab);

  useEffect(() => {
    const tabParam = searchParams.get("tab") as TalentTab;
    if (tabParam && tabParam !== activeTab && (tabParam as string) !== "certifications") {
      setActiveTab(tabParam);
    }
  }, [searchParams, activeTab]);

  const handleTabChange = (tab: TalentTab) => {
    setActiveTab(tab);
    router.push(`/ops/talents?tab=${tab}`);
  };

  // Filters & search
  const [searchQuery, setSearchQuery] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [tradeFilter, setTradeFilter] = useState("ALL");
  const [appStatusFilter, setAppStatusFilter] = useState("ALL");
  const [programStatusFilter, setProgramStatusFilter] = useState("ALL");
  const [paymentStatusFilter, setPaymentStatusFilter] = useState("ALL");

  // Trade filter options (dynamic)
  const [tradeOptions, setTradeOptions] = useState<OpsDropdownOption[]>([
    { label: "Trade", value: "ALL" },
  ]);

  // Drawers
  const [selectedApplication, setSelectedApplication] = useState<AdminTalentApplication | null>(null);
  const [isAppDrawerOpen, setIsAppDrawerOpen] = useState(false);
  const [selectedProgramme, setSelectedProgramme] = useState<AdminApprenticeshipProgramme | null>(null);
  const [isProgrammeDrawerOpen, setIsProgrammeDrawerOpen] = useState(false);

  // Payments summary
  const [paymentSummary, setPaymentSummary] = useState<AdminApprenticeshipPaymentSummary | null>(null);

  // Applications count badge (unfiltered)
  const [applicationCount, setApplicationCount] = useState(0);
  const [countRefresh, setCountRefresh] = useState(0);

  // Debounce search
  useEffect(() => {
    const timer = setTimeout(() => setDebouncedSearch(searchQuery), 300);
    return () => clearTimeout(timer);
  }, [searchQuery]);

  // Load trade options once
  useEffect(() => {
    let active = true;
    getAdminTradesApi({ limit: 100 })
      .then((res) => {
        if (!active) return;
        const opts = (res.items || []).map((t) => ({ label: t.name, value: t.id }));
        setTradeOptions([{ label: "All trades", value: "ALL" }, ...opts]);
      })
      .catch(() => {
        // Silently handled; filter remains with default option
      });
    return () => {
      active = false;
    };
  }, []);

  // Load unfiltered applications count for the badge
  useEffect(() => {
    let active = true;
    getAdminTrainingApplicationsApi({ limit: 1 })
      .then((res) => {
        if (active) setApplicationCount(res.totalCount);
      })
      .catch(() => {
        // Silently handled
      });
    return () => {
      active = false;
    };
  }, [countRefresh]);

  const tradeParam = tradeFilter !== "ALL" ? tradeFilter : undefined;

  // ── Per-tab fetchers ───────────────────────────────────────────
  const fetchApplications = useCallback(
    (cursor?: string) =>
      getAdminTrainingApplicationsApi({
        q: debouncedSearch || undefined,
        tradeId: tradeParam,
        status:
          appStatusFilter !== "ALL"
            ? (appStatusFilter as BackendTrainingApplicationStatus)
            : undefined,
        limit: PAGE_SIZE,
        cursor,
      }).then((res) => ({
        items: res.items.map(mapBackendApplicationToAdminTalentApplication),
        totalCount: res.totalCount,
        nextCursor: res.nextCursor,
      })),
    [debouncedSearch, tradeParam, appStatusFilter]
  );

  const fetchActiveTalents = useCallback(
    (cursor?: string) =>
      getAdminActiveTalentsApi({
        q: debouncedSearch || undefined,
        tradeId: tradeParam,
        limit: PAGE_SIZE,
        cursor,
      }).then((res) => ({
        items: res.items.map(mapBackendActiveTalentToAdminActiveTalent),
        totalCount: res.totalCount,
        nextCursor: res.nextCursor,
      })),
    [debouncedSearch, tradeParam]
  );

  const fetchMasterArtisans = useCallback(
    (cursor?: string) =>
      getAdminMasterArtisansApi({
        q: debouncedSearch || undefined,
        tradeId: tradeParam,
        limit: PAGE_SIZE,
        cursor,
      }).then((res) => ({
        items: res.items.map(mapBackendMasterArtisanToAdminMasterArtisan),
        totalCount: res.totalCount,
        nextCursor: res.nextCursor,
      })),
    [debouncedSearch, tradeParam]
  );

  const fetchProgrammes = useCallback(
    (cursor?: string) =>
      getAdminTrainingProgramsApi({
        q: debouncedSearch || undefined,
        tradeId: tradeParam,
        status:
          programStatusFilter !== "ALL"
            ? (programStatusFilter as BackendTrainingProgramStatus)
            : undefined,
        limit: PAGE_SIZE,
        cursor,
      }).then((res) => ({
        items: res.items.map(mapBackendProgramToAdminApprenticeshipProgramme),
        totalCount: res.totalCount,
        nextCursor: res.nextCursor,
      })),
    [debouncedSearch, tradeParam, programStatusFilter]
  );

  const fetchPayments = useCallback(
    (cursor?: string) =>
      getAdminTrainingPaymentsApi({
        q: debouncedSearch || undefined,
        status:
          paymentStatusFilter !== "ALL"
            ? (paymentStatusFilter as BackendTrainingPaymentStatus)
            : undefined,
        limit: PAGE_SIZE,
        cursor,
      }).then((res) => {
        if (res.summary) setPaymentSummary(res.summary);
        return {
          items: res.items.map(mapBackendPaymentToAdminApprenticeshipPayment),
          totalCount: res.totalCount,
          nextCursor: res.nextCursor,
        };
      }),
    [debouncedSearch, paymentStatusFilter]
  );

  const applications = usePagedList<AdminTalentApplication>({
    enabled: activeTab === "applications",
    fetchPage: fetchApplications,
  });
  const activeTalents = usePagedList<AdminActiveTalent>({
    enabled: activeTab === "active",
    fetchPage: fetchActiveTalents,
  });
  const masterArtisans = usePagedList<AdminMasterArtisan>({
    enabled: activeTab === "masters",
    fetchPage: fetchMasterArtisans,
  });
  const programmes = usePagedList<AdminApprenticeshipProgramme>({
    enabled: activeTab === "programmes",
    fetchPage: fetchProgrammes,
  });
  const payments = usePagedList<AdminApprenticeshipPayment>({
    enabled: activeTab === "payments",
    fetchPage: fetchPayments,
  });

  // ── Dropdown options ───────────────────────────────────────────
  const applicationStatusOptions: OpsDropdownOption[] = useMemo(
    () => [
      { label: "Status", value: "ALL" },
      { label: "Pending", value: "PENDING" },
      { label: "Reviewing", value: "REVIEWING" },
      { label: "Shortlisted", value: "SHORTLISTED" },
      { label: "Verified", value: "VERIFIED" },
      { label: "Rejected", value: "REJECTED" },
      { label: "Needs info", value: "NEEDS_INFO" },
    ],
    []
  );

  const programStatusOptions: OpsDropdownOption[] = useMemo(
    () => [
      { label: "Status", value: "ALL" },
      { label: "Draft", value: "DRAFT" },
      { label: "Published", value: "PUBLISHED" },
      { label: "Paused", value: "PAUSED" },
      { label: "Closed", value: "CLOSED" },
    ],
    []
  );

  const paymentStatusOptions: OpsDropdownOption[] = useMemo(
    () => [
      { label: "Status", value: "ALL" },
      { label: "Pending", value: "PENDING" },
      { label: "Paid", value: "PAID" },
      { label: "In escrow", value: "IN_ESCROW" },
      { label: "Overdue", value: "OVERDUE" },
      { label: "Refunded", value: "REFUNDED" },
    ],
    []
  );

  const resetFilters = () => {
    setSearchQuery("");
    setTradeFilter("ALL");
    setAppStatusFilter("ALL");
    setProgramStatusFilter("ALL");
    setPaymentStatusFilter("ALL");
  };

  const handleReviewComplete = () => {
    applications.refetch();
    setCountRefresh((n) => n + 1);
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div>
        <div className="text-xs font-semibold text-neutral-400 mb-1">Talents &amp; apprenticeship</div>
        <h1 className="text-2xl font-extrabold text-[#001B40] tracking-tight">
          Talents and apprenticeship
        </h1>
        <p className="text-xs text-neutral-500 mt-0.5">
          The supply pipeline: applications, programmes, master artisans and apprenticeship payments.
        </p>
      </div>

      {/* Subtabs Navigation Bar */}
      <div className="border-b border-neutral-200">
        <nav className="flex items-center gap-1 sm:gap-4 overflow-x-auto scrollbar-none text-xs">
          <button
            type="button"
            onClick={() => handleTabChange("applications")}
            className={`pb-3 px-1 border-b-2 font-bold flex items-center gap-2 whitespace-nowrap cursor-pointer transition-colors ${
              activeTab === "applications"
                ? "border-[#001B40] text-[#001B40]"
                : "border-transparent text-neutral-500 hover:text-neutral-800"
            }`}
          >
            <span>Applications</span>
            {applicationCount > 0 && (
              <span className="whitespace-nowrap shrink-0 inline-flex items-center px-1.5 py-0.2 bg-blue-100 text-blue-700 rounded-full text-[10px]">
                {applicationCount}
              </span>
            )}
          </button>

          <button
            type="button"
            onClick={() => handleTabChange("active")}
            className={`pb-3 px-1 border-b-2 font-bold whitespace-nowrap cursor-pointer transition-colors ${
              activeTab === "active"
                ? "border-[#001B40] text-[#001B40]"
                : "border-transparent text-neutral-500 hover:text-neutral-800"
            }`}
          >
            Active talents
          </button>

          <button
            type="button"
            onClick={() => handleTabChange("masters")}
            className={`pb-3 px-1 border-b-2 font-bold whitespace-nowrap cursor-pointer transition-colors ${
              activeTab === "masters"
                ? "border-[#001B40] text-[#001B40]"
                : "border-transparent text-neutral-500 hover:text-neutral-800"
            }`}
          >
            Master artisans
          </button>

          <button
            type="button"
            onClick={() => handleTabChange("programmes")}
            className={`pb-3 px-1 border-b-2 font-bold whitespace-nowrap cursor-pointer transition-colors ${
              activeTab === "programmes"
                ? "border-[#001B40] text-[#001B40]"
                : "border-transparent text-neutral-500 hover:text-neutral-800"
            }`}
          >
            Programmes
          </button>

          <button
            type="button"
            onClick={() => handleTabChange("payments")}
            className={`pb-3 px-1 border-b-2 font-bold whitespace-nowrap cursor-pointer transition-colors ${
              activeTab === "payments"
                ? "border-[#001B40] text-[#001B40]"
                : "border-transparent text-neutral-500 hover:text-neutral-800"
            }`}
          >
            Apprenticeship payments
          </button>
        </nav>
      </div>

      {/* ============================================================== */}
      {/* TAB 1: APPLICATIONS */}
      {/* ============================================================== */}
      {activeTab === "applications" && (
        <div className="space-y-4">
          <TalentFilterBar
            searchQuery={searchQuery}
            onSearchChange={setSearchQuery}
            tradeOptions={tradeOptions}
            tradeFilter={tradeFilter}
            onTradeChange={setTradeFilter}
            statusOptions={applicationStatusOptions}
            statusFilter={appStatusFilter}
            onStatusChange={setAppStatusFilter}
            onReset={resetFilters}
            hasActiveFilters={
              Boolean(searchQuery) || tradeFilter !== "ALL" || appStatusFilter !== "ALL"
            }
          />

          <div className="bg-white rounded-2xl border border-neutral-200 shadow-xs overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="border-b border-neutral-200 bg-neutral-50/50 text-[11px] font-bold text-neutral-400 uppercase tracking-wider">
                    <th className="py-3 px-4">Talent</th>
                    <th className="py-3 px-4">Trade</th>
                    <th className="py-3 px-4">Programme</th>
                    <th className="py-3 px-4">Location</th>
                    <th className="py-3 px-4">Applied</th>
                    <th className="py-3 px-4">Status</th>
                    <th className="py-3 px-4 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-neutral-100">
                  {applications.items.map((app) => (
                    <tr key={app.id} className="hover:bg-neutral-50/60 transition-colors">
                      <td className="py-3.5 px-4 whitespace-nowrap">
                        <Link
                          href={`/ops/users/${app.talentId}`}
                          className="font-bold text-[#001B40] hover:underline block"
                        >
                          {app.talentName}
                        </Link>
                        <span className="text-[11px] text-neutral-400 font-mono font-normal block mt-0.5">
                          {app.reference || app.talentId}
                        </span>
                      </td>
                      <td className="py-3.5 px-4 text-neutral-700 whitespace-nowrap">{app.trade}</td>
                      <td className="py-3.5 px-4 font-medium text-neutral-900">{app.programme}</td>
                      <td className="py-3.5 px-4 text-neutral-500 whitespace-nowrap">
                        {app.location || "—"}
                      </td>
                      <td className="py-3.5 px-4 text-neutral-500 whitespace-nowrap">
                        {app.appliedDate}
                      </td>
                      <td className="py-3.5 px-4 whitespace-nowrap">
                        <span
                          className={`whitespace-nowrap shrink-0 inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-bold ${badgeClass(
                            applicationStatusKind(app.status)
                          )}`}
                        >
                          ● {formatStatusLabel(app.status)}
                        </span>
                      </td>
                      <td className="py-3.5 px-4 text-right whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() => {
                            setSelectedApplication(app);
                            setIsAppDrawerOpen(true);
                          }}
                          className="px-3 py-1 rounded-lg border border-neutral-300 text-neutral-700 text-xs font-semibold hover:bg-neutral-100 cursor-pointer"
                        >
                          View application
                        </button>
                      </td>
                    </tr>
                  ))}
                  {applications.items.length === 0 && (
                    <TableStateRow
                      colSpan={7}
                      isLoading={applications.isLoading}
                      error={applications.error}
                      isEmpty
                      emptyLabel="No applications found."
                    />
                  )}
                </tbody>
              </table>
            </div>
            <PaginationFooter
              page={applications.page}
              hasPrev={applications.hasPrev}
              hasNext={applications.hasNext}
              isLoading={applications.isLoading}
              shownCount={applications.items.length}
              totalCount={applications.totalCount}
              onPrev={applications.goPrev}
              onNext={applications.goNext}
            />
          </div>
        </div>
      )}

      {/* ============================================================== */}
      {/* TAB 2: ACTIVE TALENTS (CARDS GRID) */}
      {/* ============================================================== */}
      {activeTab === "active" && (
        <div className="space-y-4">
          <TalentFilterBar
            searchQuery={searchQuery}
            onSearchChange={setSearchQuery}
            tradeOptions={tradeOptions}
            tradeFilter={tradeFilter}
            onTradeChange={setTradeFilter}
            onReset={resetFilters}
            hasActiveFilters={Boolean(searchQuery) || tradeFilter !== "ALL"}
          />

          {activeTalents.isLoading ? (
            <div className="py-16 text-center text-neutral-400 text-xs">Loading…</div>
          ) : activeTalents.error ? (
            <div className="py-16 text-center text-red-600 text-xs">{activeTalents.error}</div>
          ) : activeTalents.items.length === 0 ? (
            <div className="py-16 text-center text-neutral-400 text-xs">No active talents found.</div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {activeTalents.items.map((talent) => (
                <div
                  key={talent.id}
                  className="bg-white rounded-2xl border border-neutral-200 p-5 shadow-xs flex flex-col justify-between space-y-4 hover:border-neutral-300 transition-colors"
                >
                  <div>
                    <div className="flex items-start justify-between">
                      <div className="flex items-center gap-3">
                        <div className="w-10 h-10 rounded-full bg-[#001B40] text-white flex items-center justify-center font-bold text-sm shadow-xs">
                          {talent.talentName.charAt(0)}
                        </div>
                        <div>
                          <h3 className="font-bold text-[#001B40] text-sm">{talent.talentName}</h3>
                          <p className="text-[11px] text-neutral-500">
                            {talent.trade} · {talent.location}
                          </p>
                        </div>
                      </div>
                      <span
                        className={`whitespace-nowrap shrink-0 inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-bold ${
                          talent.status === "Active" ? badgeClass("green") : badgeClass("amber")
                        }`}
                      >
                        ● {talent.status}
                      </span>
                    </div>

                    <div className="mt-4 p-3 rounded-xl bg-neutral-50 border border-neutral-100 space-y-2">
                      <div className="flex justify-between text-xs">
                        <span className="text-neutral-500">Programme:</span>
                        <span className="font-semibold text-neutral-900 text-right">
                          {talent.programme}
                        </span>
                      </div>
                      <div className="flex justify-between text-xs">
                        <span className="text-neutral-500">Master Artisan:</span>
                        <span className="font-bold text-[#074292]">{talent.masterArtisanName}</span>
                      </div>
                      {typeof talent.attendancePercent === "number" && talent.attendancePercent > 0 && (
                        <div className="flex justify-between text-xs">
                          <span className="text-neutral-500">Attendance:</span>
                          <span className="font-semibold text-neutral-900">
                            {talent.attendancePercent}%
                          </span>
                        </div>
                      )}
                      <div className="pt-1.5 border-t border-neutral-200/60">
                        <div className="flex justify-between text-[11px] mb-1">
                          <span className="text-neutral-500">Training Progress:</span>
                          <span className="font-bold text-neutral-800">
                            {talent.totalMonths > 0
                              ? `Month ${talent.currentMonth} of ${talent.totalMonths} (${talent.progressPercent}%)`
                              : `${talent.progressPercent}%`}
                          </span>
                        </div>
                        <div className="w-full h-1.5 bg-neutral-200 rounded-full overflow-hidden">
                          <div
                            className="h-full bg-[#001B40] rounded-full transition-all"
                            style={{ width: `${Math.min(talent.progressPercent, 100)}%` }}
                          />
                        </div>
                      </div>
                    </div>
                  </div>

                  <Link
                    href={`/ops/users/${talent.talentId}`}
                    className="w-full py-2 px-3 text-center rounded-xl border border-neutral-300 text-xs font-bold text-neutral-700 hover:bg-neutral-100 transition-colors"
                  >
                    Open talent profile
                  </Link>
                </div>
              ))}
            </div>
          )}

          <PaginationCard
            page={activeTalents.page}
            hasPrev={activeTalents.hasPrev}
            hasNext={activeTalents.hasNext}
            isLoading={activeTalents.isLoading}
            shownCount={activeTalents.items.length}
            totalCount={activeTalents.totalCount}
            onPrev={activeTalents.goPrev}
            onNext={activeTalents.goNext}
          />
        </div>
      )}

      {/* ============================================================== */}
      {/* TAB 3: MASTER ARTISANS (CARDS GRID) */}
      {/* ============================================================== */}
      {activeTab === "masters" && (
        <div className="space-y-4">
          <TalentFilterBar
            searchQuery={searchQuery}
            onSearchChange={setSearchQuery}
            tradeOptions={tradeOptions}
            tradeFilter={tradeFilter}
            onTradeChange={setTradeFilter}
            onReset={resetFilters}
            hasActiveFilters={Boolean(searchQuery) || tradeFilter !== "ALL"}
          />

          {masterArtisans.isLoading ? (
            <div className="py-16 text-center text-neutral-400 text-xs">Loading…</div>
          ) : masterArtisans.error ? (
            <div className="py-16 text-center text-red-600 text-xs">{masterArtisans.error}</div>
          ) : masterArtisans.items.length === 0 ? (
            <div className="py-16 text-center text-neutral-400 text-xs">No master artisans found.</div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {masterArtisans.items.map((master) => (
                <div
                  key={master.id}
                  className="bg-white rounded-2xl border border-neutral-200 p-5 shadow-xs flex flex-col justify-between space-y-4 hover:border-neutral-300 transition-colors"
                >
                  <div>
                    <div className="flex items-start justify-between">
                      <div className="flex items-center gap-3">
                        <div className="w-10 h-10 rounded-full bg-[#074292] text-white flex items-center justify-center font-bold text-sm shadow-xs">
                          {master.name.charAt(0)}
                        </div>
                        <div>
                          <h3 className="font-bold text-[#001B40] text-sm">{master.name}</h3>
                          <p className="text-[11px] text-neutral-500">
                            {master.trade} · {master.location}
                          </p>
                        </div>
                      </div>
                      <span
                        className={`whitespace-nowrap shrink-0 inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-bold ${
                          master.status === "Active" ? badgeClass("green") : badgeClass("amber")
                        }`}
                      >
                        ● {master.status}
                      </span>
                    </div>

                    <div className="mt-4 grid grid-cols-3 gap-2 p-3 rounded-xl bg-neutral-50 border border-neutral-100 text-center">
                      <div>
                        <span className="block text-xs font-black text-[#001B40]">
                          {master.completedJobsCount}
                        </span>
                        <span className="text-[10px] text-neutral-500">Jobs</span>
                      </div>
                      <div>
                        <span className="block text-xs font-black text-emerald-700">
                          {master.verifiedApprenticesCount}
                        </span>
                        <span className="text-[10px] text-neutral-500">Apprentices</span>
                      </div>
                      <div>
                        <span className="block text-xs font-black text-amber-600">
                          ★ {master.rating}
                        </span>
                        <span className="text-[10px] text-neutral-500">Rating</span>
                      </div>
                    </div>

                    <div className="mt-2 px-1 flex justify-between text-xs text-neutral-500">
                      <span>Training Fees:</span>
                      <span className="font-bold text-neutral-800">
                        {formatNaira(master.totalRevenueKobo, true)}
                      </span>
                    </div>
                  </div>

                  <Link
                    href={`/ops/users/${master.userId}`}
                    className="w-full py-2 px-3 text-center rounded-xl border border-neutral-300 text-xs font-bold text-neutral-700 hover:bg-neutral-100 transition-colors"
                  >
                    Open worker profile
                  </Link>
                </div>
              ))}
            </div>
          )}

          <PaginationCard
            page={masterArtisans.page}
            hasPrev={masterArtisans.hasPrev}
            hasNext={masterArtisans.hasNext}
            isLoading={masterArtisans.isLoading}
            shownCount={masterArtisans.items.length}
            totalCount={masterArtisans.totalCount}
            onPrev={masterArtisans.goPrev}
            onNext={masterArtisans.goNext}
          />
        </div>
      )}

      {/* ============================================================== */}
      {/* TAB 4: PROGRAMMES CATALOG */}
      {/* ============================================================== */}
      {activeTab === "programmes" && (
        <div className="space-y-4">
          <TalentFilterBar
            searchQuery={searchQuery}
            onSearchChange={setSearchQuery}
            tradeOptions={tradeOptions}
            tradeFilter={tradeFilter}
            onTradeChange={setTradeFilter}
            statusOptions={programStatusOptions}
            statusFilter={programStatusFilter}
            onStatusChange={setProgramStatusFilter}
            onReset={resetFilters}
            hasActiveFilters={
              Boolean(searchQuery) || tradeFilter !== "ALL" || programStatusFilter !== "ALL"
            }
          />

          <div className="bg-white rounded-2xl border border-neutral-200 shadow-xs overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="border-b border-neutral-200 bg-neutral-50/50 text-[11px] font-bold text-neutral-400 uppercase tracking-wider">
                    <th className="py-3 px-4">Programme</th>
                    <th className="py-3 px-4">Trade</th>
                    <th className="py-3 px-4">Master artisan</th>
                    <th className="py-3 px-4">Duration</th>
                    <th className="py-3 px-4">Capacity</th>
                    <th className="py-3 px-4">Fee</th>
                    <th className="py-3 px-4">Status</th>
                    <th className="py-3 px-4 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-neutral-100">
                  {programmes.items.map((prg) => (
                    <tr key={prg.id} className="hover:bg-neutral-50/60 transition-colors">
                      <td className="py-3.5 px-4 font-bold text-neutral-900">
                        <div>{prg.title}</div>
                        <div className="text-[11px] text-neutral-400 font-normal">{prg.cohort}</div>
                      </td>
                      <td className="py-3.5 px-4 text-neutral-700 whitespace-nowrap">{prg.trade}</td>
                      <td className="py-3.5 px-4 whitespace-nowrap">
                        {prg.masterArtisanId ? (
                          <Link
                            href={`/ops/users/${prg.masterArtisanId}`}
                            className="font-bold text-[#074292] hover:underline"
                          >
                            {prg.masterArtisanName}
                          </Link>
                        ) : (
                          <span className="font-bold text-neutral-600">{prg.masterArtisanName}</span>
                        )}
                      </td>
                      <td className="py-3.5 px-4 text-neutral-600 whitespace-nowrap">{prg.duration}</td>
                      <td className="py-3.5 px-4 whitespace-nowrap font-medium">
                        {prg.enrolledCount} / {prg.capacity}
                      </td>
                      <td className="py-3.5 px-4 font-bold text-neutral-900 whitespace-nowrap">
                        {formatNaira(prg.feeKobo, true)}
                      </td>
                      <td className="py-3.5 px-4 whitespace-nowrap">
                        <span
                          className={`whitespace-nowrap shrink-0 inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-bold ${badgeClass(
                            programStatusKind(prg.status)
                          )}`}
                        >
                          ● {formatStatusLabel(prg.status)}
                        </span>
                      </td>
                      <td className="py-3.5 px-4 text-right whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() => {
                            setSelectedProgramme(prg);
                            setIsProgrammeDrawerOpen(true);
                          }}
                          className="px-3 py-1 rounded-lg border border-neutral-300 text-neutral-700 text-xs font-semibold hover:bg-neutral-100 cursor-pointer"
                        >
                          Manage
                        </button>
                      </td>
                    </tr>
                  ))}
                  {programmes.items.length === 0 && (
                    <TableStateRow
                      colSpan={8}
                      isLoading={programmes.isLoading}
                      error={programmes.error}
                      isEmpty
                      emptyLabel="No programmes found."
                    />
                  )}
                </tbody>
              </table>
            </div>
            <PaginationFooter
              page={programmes.page}
              hasPrev={programmes.hasPrev}
              hasNext={programmes.hasNext}
              isLoading={programmes.isLoading}
              shownCount={programmes.items.length}
              totalCount={programmes.totalCount}
              onPrev={programmes.goPrev}
              onNext={programmes.goNext}
            />
          </div>
        </div>
      )}

      {/* ============================================================== */}
      {/* TAB 5: APPRENTICESHIP PAYMENTS */}
      {/* ============================================================== */}
      {activeTab === "payments" && (
        <div className="space-y-6">
          {/* KPI Cards */}
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            <div className="p-4 rounded-2xl bg-white border border-neutral-200 shadow-xs">
              <span className="text-[11px] font-semibold text-neutral-400 uppercase">Total fees paid</span>
              <p className="text-xl font-black text-[#001B40] mt-1">
                {paymentSummary ? formatNaira(paymentSummary.totalFeesPaidKobo, true) : "—"}
              </p>
            </div>
            <div className="p-4 rounded-2xl bg-white border border-neutral-200 shadow-xs">
              <span className="text-[11px] font-semibold text-neutral-400 uppercase">In escrow</span>
              <p className="text-xl font-black text-[#074292] mt-1">
                {paymentSummary ? formatNaira(paymentSummary.escrowKobo, true) : "—"}
              </p>
            </div>
            <div className="p-4 rounded-2xl bg-white border border-neutral-200 shadow-xs">
              <span className="text-[11px] font-semibold text-neutral-400 uppercase">
                Released to artisans
              </span>
              <p className="text-xl font-black text-emerald-700 mt-1">
                {paymentSummary ? formatNaira(paymentSummary.releasedKobo, true) : "—"}
              </p>
            </div>
            <div className="p-4 rounded-2xl bg-white border border-red-200 shadow-xs">
              <span className="text-[11px] font-semibold text-red-500 uppercase">Overdue / Attention</span>
              <p className="text-xl font-black text-red-700 mt-1">
                {paymentSummary ? paymentSummary.overdueCount : "—"}
              </p>
            </div>
          </div>

          <TalentFilterBar
            searchQuery={searchQuery}
            onSearchChange={setSearchQuery}
            statusOptions={paymentStatusOptions}
            statusFilter={paymentStatusFilter}
            onStatusChange={setPaymentStatusFilter}
            onReset={resetFilters}
            hasActiveFilters={Boolean(searchQuery) || paymentStatusFilter !== "ALL"}
          />

          <div className="bg-white rounded-2xl border border-neutral-200 shadow-xs overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="border-b border-neutral-200 bg-neutral-50/50 text-[11px] font-bold text-neutral-400 uppercase tracking-wider">
                    <th className="py-3 px-4">Talent</th>
                    <th className="py-3 px-4">Programme</th>
                    <th className="py-3 px-4">Master artisan</th>
                    <th className="py-3 px-4">Slot</th>
                    <th className="py-3 px-4">Total</th>
                    <th className="py-3 px-4">Paid</th>
                    <th className="py-3 px-4">Outstanding</th>
                    <th className="py-3 px-4">Reservation deadline</th>
                    <th className="py-3 px-4">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-neutral-100">
                  {payments.items.map((p) => (
                    <tr key={p.id} className="hover:bg-neutral-50/60 transition-colors">
                      <td className="py-3.5 px-4 font-bold text-[#001B40] whitespace-nowrap">
                        <Link href={`/ops/users/${p.talentId}`} className="hover:underline">
                          {p.talentName}
                        </Link>
                      </td>
                      <td className="py-3.5 px-4 font-medium text-neutral-900 whitespace-nowrap">
                        {p.programme}
                      </td>
                      <td className="py-3.5 px-4 font-semibold text-neutral-700 whitespace-nowrap">
                        {p.masterArtisanName}
                      </td>
                      <td className="py-3.5 px-4 text-neutral-500 whitespace-nowrap">{p.slot}</td>
                      <td className="py-3.5 px-4 font-bold text-neutral-900 whitespace-nowrap">
                        {formatNaira(p.totalFeeKobo, true)}
                      </td>
                      <td className="py-3.5 px-4 text-emerald-700 font-bold whitespace-nowrap">
                        {formatNaira(p.paidAmountKobo, true)}
                      </td>
                      <td className="py-3.5 px-4 text-neutral-700 font-medium whitespace-nowrap">
                        {p.outstandingAmountKobo > 0 ? formatNaira(p.outstandingAmountKobo, true) : "—"}
                      </td>
                      <td className="py-3.5 px-4 text-neutral-500 whitespace-nowrap">{p.nextDue}</td>
                      <td className="py-3.5 px-4 whitespace-nowrap">
                        <span
                          className={`whitespace-nowrap shrink-0 inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-bold ${badgeClass(
                            paymentStatusKind(p.status)
                          )}`}
                        >
                          ● {formatStatusLabel(p.status)}
                        </span>
                      </td>
                    </tr>
                  ))}
                  {payments.items.length === 0 && (
                    <TableStateRow
                      colSpan={9}
                      isLoading={payments.isLoading}
                      error={payments.error}
                      isEmpty
                      emptyLabel="No apprenticeship payments found."
                    />
                  )}
                </tbody>
              </table>
            </div>
            <PaginationFooter
              page={payments.page}
              hasPrev={payments.hasPrev}
              hasNext={payments.hasNext}
              isLoading={payments.isLoading}
              shownCount={payments.items.length}
              totalCount={payments.totalCount}
              onPrev={payments.goPrev}
              onNext={payments.goNext}
            />
          </div>
        </div>
      )}

      {/* Drawer for Application Details (Oversight Mode) */}
      <OpsTalentApplicationDrawer
        application={selectedApplication}
        isOpen={isAppDrawerOpen}
        onClose={() => {
          setIsAppDrawerOpen(false);
          setSelectedApplication(null);
        }}
        onReviewComplete={handleReviewComplete}
      />

      {/* Drawer for Programme Management */}
      <OpsProgrammeManageDrawer
        programme={selectedProgramme}
        isOpen={isProgrammeDrawerOpen}
        onClose={() => {
          setIsProgrammeDrawerOpen(false);
          setSelectedProgramme(null);
        }}
        onProgrammeUpdated={() => programmes.refetch()}
      />
    </div>
  );
}

// Standalone pagination footer for card grids (no table wrapper).
function PaginationCard({
  page,
  hasPrev,
  hasNext,
  isLoading,
  shownCount,
  totalCount,
  onPrev,
  onNext,
}: {
  page: number;
  hasPrev: boolean;
  hasNext: boolean;
  isLoading: boolean;
  shownCount: number;
  totalCount: number;
  onPrev: () => void;
  onNext: () => void;
}) {
  if (totalCount === 0) return null;
  return (
    <div className="flex items-center justify-between px-1 text-xs text-neutral-500">
      <span>
        Showing <strong className="text-neutral-800">{shownCount}</strong> of{" "}
        <strong className="text-neutral-800">{totalCount}</strong>
      </span>
      <div className="flex items-center gap-1.5">
        <button
          type="button"
          disabled={!hasPrev || isLoading}
          onClick={onPrev}
          className="px-2.5 py-1 rounded-lg border border-neutral-200 text-neutral-600 hover:bg-neutral-100 text-xs font-semibold disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
        >
          &lt; Prev
        </button>
        <span className="px-2 py-1 text-xs font-semibold text-neutral-700">Page {page}</span>
        <button
          type="button"
          disabled={!hasNext || isLoading}
          onClick={onNext}
          className="px-2.5 py-1 rounded-lg border border-neutral-200 text-neutral-600 hover:bg-neutral-100 text-xs font-semibold disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
        >
          Next &gt;
        </button>
      </div>
    </div>
  );
}
