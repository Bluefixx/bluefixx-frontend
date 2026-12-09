"use client";

import React, { useState, useMemo, useEffect, useCallback } from "react";
import toast from "react-hot-toast";
import { formatNaira } from "@/lib/utils/currency";
import { AdminTradeCategory } from "../types";
import {
  getAdminTradesApi,
  getAdminTradeDetailApi,
  getAdminServiceDetailApi,
  createOrUpdateTradeApi,
  mapBackendTradeToAdminTrade,
  mapBackendServiceToAdminService,
  exportAdminTradesCsvApi,
} from "@/lib/api/admin-categories";
import { OpsDropdown, OpsDropdownOption } from "./OpsDropdown";
import { OpsCreateTradeModal } from "./OpsCreateTradeModal";
import { OpsInactivateTradeModal } from "./OpsInactivateTradeModal";

export function OpsCategoriesView() {
  const [trades, setTrades] = useState<AdminTradeCategory[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [fetchError, setFetchError] = useState<string | null>(null);
  const [totalCount, setTotalCount] = useState(0);

  // Pagination with cursor stack
  const [nextCursor, setNextCursor] = useState<string | null>(null);
  const [cursorStack, setCursorStack] = useState<string[]>([]);
  const [currentCursor, setCurrentCursor] = useState<string | undefined>(undefined);

  // Filters & Search
  const [searchQuery, setSearchQuery] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [demandFilter, setDemandFilter] = useState("ALL");
  const [refreshTrigger, setRefreshTrigger] = useState(0);

  // Modals state
  const [selectedTradeForEdit, setSelectedTradeForEdit] = useState<AdminTradeCategory | null>(null);
  const [isCreateOrEditOpen, setIsCreateOrEditOpen] = useState(false);
  const [isLoadingEdit, setIsLoadingEdit] = useState(false);

  const [selectedTradeForInactivate, setSelectedTradeForInactivate] = useState<AdminTradeCategory | null>(null);
  const [isInactivateOpen, setIsInactivateOpen] = useState(false);

  // Debounce search query
  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearch(searchQuery);
    }, 300);
    return () => clearTimeout(timer);
  }, [searchQuery]);

  // Reset pagination cursor when filters change
  useEffect(() => {
    setCurrentCursor(undefined);
    setCursorStack([]);
  }, [debouncedSearch, statusFilter, demandFilter]);

  // Live Trades API Fetcher
  const fetchTrades = useCallback(async () => {
    setIsLoading(true);
    setFetchError(null);
    try {
      const statusParam =
        statusFilter === "Active"
          ? "ACTIVE"
          : statusFilter === "Inactive"
          ? "INACTIVE"
          : undefined;

      const res = await getAdminTradesApi({
        q: debouncedSearch.trim() || undefined,
        status: statusParam,
        limit: 30,
        cursor: currentCursor,
      });

      const mapped = (res.items || []).map(mapBackendTradeToAdminTrade);
      setTrades(mapped);
      setTotalCount(res.totalCount ?? mapped.length);
      setNextCursor(res.nextCursor || null);
    } catch (err: unknown) {
      console.error("Failed to load trades:", err);
      const msg = err instanceof Error ? err.message : "Failed to load trades from server.";
      setFetchError(msg);
      setTrades([]);
    } finally {
      setIsLoading(false);
    }
  }, [debouncedSearch, statusFilter, currentCursor]);

  useEffect(() => {
    fetchTrades();
  }, [fetchTrades, refreshTrigger]);

  const handlePrevPage = () => {
    if (cursorStack.length === 0 || isLoading) return;
    const newStack = [...cursorStack];
    const prevCursor = newStack.pop();
    setCursorStack(newStack);
    setCurrentCursor(prevCursor || undefined);
  };

  const handleNextPage = () => {
    if (!nextCursor || isLoading) return;
    setCursorStack((prev) => [...prev, currentCursor || ""]);
    setCurrentCursor(nextCursor);
  };

  const handleSaveTrade = () => {
    setRefreshTrigger((prev) => prev + 1);
  };

  // Pull the full service hierarchy (subcategories + questions) before editing.
  const handleOpenEdit = async (trade: AdminTradeCategory) => {
    setIsLoadingEdit(true);
    try {
      const detail = await getAdminTradeDetailApi(trade.id);
      const mapped = mapBackendTradeToAdminTrade(detail);

      if (detail.services && detail.services.length > 0) {
        let hydrationFailed = false;
        const hydratedServices = await Promise.all(
          mapped.services.map(async (service) => {
            if (!service.id || service.hasDetails) return service;
            try {
              const serviceDetail = await getAdminServiceDetailApi(service.id);
              return mapBackendServiceToAdminService(serviceDetail, service.position);
            } catch (err: unknown) {
              console.warn(`Could not load service ${service.id}:`, err);
              hydrationFailed = true;
              return { ...service, detailsUnavailable: true };
            }
          })
        );
        if (hydrationFailed) {
          toast.error(
            "Some service details could not be loaded. Reopen the editor before changing those services."
          );
        }
        setSelectedTradeForEdit({ ...mapped, services: hydratedServices });
      } else {
        setSelectedTradeForEdit({
          ...mapped,
          services: trade.services.map((service) => ({
            ...service,
            detailsUnavailable: !service.hasDetails,
          })),
        });
      }
    } catch (err: unknown) {
      console.warn("Could not load full trade detail; using list data:", err);
      setSelectedTradeForEdit({
        ...trade,
        services: trade.services.map((service) => ({
          ...service,
          detailsUnavailable: !service.hasDetails,
        })),
      });
      toast.error("Could not load the full service hierarchy. Showing cached data.");
    } finally {
      setIsLoadingEdit(false);
      setIsCreateOrEditOpen(true);
    }
  };

  const handleConfirmInactivate = async (tradeId: string, _reason: string) => {
    const target = trades.find((t) => t.id === tradeId);
    if (!target) return;
    try {
      const newActive = target.status !== "Active";
      await createOrUpdateTradeApi({
        id: target.id,
        name: target.name,
        category: "Home & Construction",
        active: newActive,
        warrantyDays: target.warrantyDays,
        verificationRequirements: target.verificationRequirements,
      });
      toast.success(
        `Trade ${target.name} ${newActive ? "activated" : "deactivated"} successfully.`
      );
      setRefreshTrigger((prev) => prev + 1);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Failed to update trade status.";
      toast.error(msg);
    }
  };

  // Export CSV
  const handleExportCSV = async () => {
    try {
      const blob = await exportAdminTradesCsvApi();
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = `bluefixx_trades_${new Date().toISOString().slice(0, 10)}.csv`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      URL.revokeObjectURL(url);
      toast.success("Trades exported to CSV successfully.");
    } catch {
      // Fallback export with current displayed trades
      if (trades.length === 0) {
        toast.error("No trades to export.");
        return;
      }
      const headers = [
        "Trade",
        "Services",
        "Warranty (Days)",
        "Active Workers",
        "Jobs (30d)",
        "Demand",
        "Avg Job Value",
        "Status",
      ];
      const rows = displayedTrades.map((t) => [
        t.name,
        `"${t.serviceNames.join("; ")}"`,
        t.warrantyDays || 14,
        t.activeWorkers,
        t.jobs30d,
        t.demand,
        formatNaira(t.avgJobValueKobo, true),
        t.status,
      ]);
      const csvContent =
        "data:text/csv;charset=utf-8," + [headers.join(","), ...rows.map((e) => e.join(","))].join("\n");
      const encodedUri = encodeURI(csvContent);
      const link = document.createElement("a");
      link.setAttribute("href", encodedUri);
      link.setAttribute("download", `bluefixx_trades_${new Date().toISOString().slice(0, 10)}.csv`);
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      toast.success("Trades exported to CSV successfully.");
    }
  };

  const statusOptions: OpsDropdownOption[] = [
    { label: "Status", value: "ALL" },
    { label: "Active", value: "Active" },
    { label: "Inactive", value: "Inactive" },
  ];

  const demandOptions: OpsDropdownOption[] = [
    { label: "Demand", value: "ALL" },
    { label: "High", value: "High" },
    { label: "Medium", value: "Medium" },
    { label: "Low", value: "Low" },
  ];

  const displayedTrades = useMemo(() => {
    return trades.filter((t) => {
      if (demandFilter !== "ALL" && t.demand !== demandFilter) return false;
      return true;
    });
  }, [trades, demandFilter]);

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="text-xs font-semibold text-neutral-400 mb-1">Categories / trades</div>
          <h1 className="text-2xl font-extrabold text-[#001B40] tracking-tight">
            Trades and categories
          </h1>
          <p className="text-xs text-neutral-500 mt-0.5">
            The taxonomy that drives matching, verification requirements and commission. Each trade
            holds the services, subcategories and extra questions customers see when posting a job.
          </p>
        </div>

        <button
          type="button"
          onClick={() => {
            setSelectedTradeForEdit(null);
            setIsCreateOrEditOpen(true);
          }}
          className="px-4 py-2.5 rounded-xl bg-[#001B40] text-white text-xs font-bold hover:bg-[#074292] shadow-xs flex items-center gap-1.5 cursor-pointer shrink-0 self-start sm:self-auto"
        >
          <span>+</span>
          <span>Create trade</span>
        </button>
      </div>

      {/* Filters Bar */}
      <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
        <div className="flex-1 flex flex-wrap items-center gap-2.5">
          <div className="relative flex-1 min-w-[200px] max-w-sm">
            <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-neutral-400 text-xs">
              🔍
            </span>
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Trade or service"
              className="w-full pl-9 pr-3 py-2 rounded-xl border border-neutral-200 bg-white text-xs text-neutral-800 placeholder-neutral-400 focus:outline-none focus:border-[#001B40]"
            />
          </div>

          <OpsDropdown options={statusOptions} value={statusFilter} onChange={setStatusFilter} />
          <OpsDropdown options={demandOptions} value={demandFilter} onChange={setDemandFilter} />

          {(searchQuery || statusFilter !== "ALL" || demandFilter !== "ALL") && (
            <button
              type="button"
              onClick={() => {
                setSearchQuery("");
                setStatusFilter("ALL");
                setDemandFilter("ALL");
              }}
              className="text-xs text-red-600 hover:underline px-2 font-semibold cursor-pointer"
            >
              Reset
            </button>
          )}
        </div>

        <button
          type="button"
          onClick={handleExportCSV}
          className="px-4 py-2 rounded-xl border border-neutral-200 bg-white text-xs font-bold text-neutral-800 hover:bg-neutral-50 shadow-xs flex items-center justify-center gap-1.5 cursor-pointer shrink-0"
        >
          <svg className="w-3.5 h-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
            <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
            <polyline points="7 10 12 15 17 10" />
            <line x1="12" y1="15" x2="12" y2="3" />
          </svg>
          <span>Export</span>
        </button>
      </div>

      {/* Trades Table */}
      <div className="bg-white rounded-2xl border border-neutral-200 shadow-xs overflow-hidden">
        <div className="overflow-x-auto min-h-[300px]">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="border-b border-neutral-200 bg-neutral-50/50 text-[11px] font-bold text-neutral-400 uppercase tracking-wider">
                <th className="py-3 px-4">Trade</th>
                <th className="py-3 px-4 text-center">Warranty</th>
                <th className="py-3 px-4 text-center">Active workers</th>
                <th className="py-3 px-4 text-center">Jobs (30d)</th>
                <th className="py-3 px-4">Demand</th>
                <th className="py-3 px-4">Avg job value</th>
                <th className="py-3 px-4 text-center">Jobs/worker</th>
                <th className="py-3 px-4">Status</th>
                <th className="py-3 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-neutral-100">
              {isLoading ? (
                Array.from({ length: 5 }).map((_, idx) => (
                  <tr key={`skel-${idx}`} className="animate-pulse">
                    <td className="py-3.5 px-4">
                      <div className="h-3.5 bg-neutral-200 rounded w-28 mb-1" />
                      <div className="h-2.5 bg-neutral-100 rounded w-44" />
                    </td>
                    <td className="py-3.5 px-4 text-center">
                      <div className="h-5 bg-neutral-100 rounded w-12 mx-auto" />
                    </td>
                    <td className="py-3.5 px-4 text-center">
                      <div className="h-3.5 bg-neutral-200 rounded w-8 mx-auto" />
                    </td>
                    <td className="py-3.5 px-4 text-center">
                      <div className="h-3.5 bg-neutral-200 rounded w-8 mx-auto" />
                    </td>
                    <td className="py-3.5 px-4">
                      <div className="h-5 bg-neutral-100 rounded-full w-16" />
                    </td>
                    <td className="py-3.5 px-4">
                      <div className="h-3.5 bg-neutral-200 rounded w-16" />
                    </td>
                    <td className="py-3.5 px-4 text-center">
                      <div className="h-3.5 bg-neutral-100 rounded w-8 mx-auto" />
                    </td>
                    <td className="py-3.5 px-4">
                      <div className="h-5 bg-neutral-100 rounded-full w-16" />
                    </td>
                    <td className="py-3.5 px-4 text-right">
                      <div className="h-7 bg-neutral-100 rounded w-16 ml-auto" />
                    </td>
                  </tr>
                ))
              ) : fetchError ? (
                <tr>
                  <td colSpan={9} className="py-12 text-center">
                    <div className="flex flex-col items-center justify-center gap-2">
                      <span className="text-rose-600 font-semibold">{fetchError}</span>
                      <button
                        type="button"
                        onClick={() => fetchTrades()}
                        className="px-3.5 py-1.5 bg-[#001B40] text-white text-xs font-semibold rounded-xl hover:bg-neutral-800 transition-colors shadow-xs"
                      >
                        Retry
                      </button>
                    </div>
                  </td>
                </tr>
              ) : displayedTrades.length === 0 ? (
                <tr>
                  <td colSpan={9} className="py-12 text-center text-neutral-400">
                    No trades match the specified criteria.
                  </td>
                </tr>
              ) : (
                displayedTrades.map((t) => (
                  <tr key={t.id} className="hover:bg-neutral-50/60 transition-colors">
                    {/* Trade Name & Subcategories */}
                    <td className="py-3.5 px-4 max-w-xs">
                      <span className="font-bold text-neutral-900 text-xs block">
                        {t.name}
                      </span>
                      <span className="text-[11px] text-neutral-500 font-normal line-clamp-1 mt-0.5">
                        {t.serviceNames.length > 0
                          ? t.serviceNames.join(", ")
                          : "No active services configured"}
                      </span>
                    </td>

                    {/* Warranty Window */}
                    <td className="py-3.5 px-4 text-center whitespace-nowrap">
                      <span className="px-2 py-0.5 rounded-md bg-blue-50 text-[#001B40] font-bold text-[11px] border border-blue-100 inline-flex items-center gap-1">
                        🛡️ {t.warrantyDays || 14}d
                      </span>
                    </td>

                    {/* Active Workers */}
                    <td className="py-3.5 px-4 text-center font-bold text-neutral-800 whitespace-nowrap">
                      {t.activeWorkers}
                    </td>

                    {/* Jobs (30d) */}
                    <td className="py-3.5 px-4 text-center font-bold text-neutral-900 whitespace-nowrap">
                      {t.jobs30d.toLocaleString()}
                    </td>

                    {/* Demand Indicator */}
                    <td className="py-3.5 px-4 whitespace-nowrap">
                      <span
                        className={`whitespace-nowrap shrink-0 inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-bold ${
                          t.demand === "High"
                            ? "bg-emerald-100 text-emerald-800"
                            : t.demand === "Medium"
                            ? "bg-blue-100 text-blue-800"
                            : "bg-neutral-200 text-neutral-700"
                        }`}
                      >
                        ● {t.demand}
                      </span>
                    </td>

                    {/* Avg Job Value */}
                    <td className="py-3.5 px-4 font-bold text-neutral-900 whitespace-nowrap">
                      {formatNaira(t.avgJobValueKobo, true)}
                    </td>

                    {/* Ratio Jobs per Worker */}
                    <td className="py-3.5 px-4 text-center font-medium text-neutral-700 whitespace-nowrap">
                      {t.jobsPerWorker}
                    </td>

                    {/* Status */}
                    <td className="py-3.5 px-4 whitespace-nowrap">
                      <span
                        className={`whitespace-nowrap shrink-0 inline-flex items-center px-2.5 py-0.5 rounded-full text-[10px] font-bold ${
                          t.status === "Active"
                            ? "bg-emerald-100 text-emerald-800"
                            : "bg-red-100 text-red-800"
                        }`}
                      >
                        ● {t.status}
                      </span>
                    </td>

                    {/* Actions */}
                    <td className="py-3.5 px-4 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-1.5">
                        <button
                          type="button"
                          disabled={isLoadingEdit}
                          onClick={() => handleOpenEdit(t)}
                          className="px-2.5 py-1 rounded-lg border border-neutral-300 text-[11px] font-bold text-neutral-700 hover:bg-neutral-100 flex items-center gap-1 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
                        >
                          <span>✎</span>
                          <span>{isLoadingEdit ? "Loading…" : "Edit"}</span>
                        </button>

                        <button
                          type="button"
                          onClick={() => {
                            setSelectedTradeForInactivate(t);
                            setIsInactivateOpen(true);
                          }}
                          title={t.status === "Active" ? "Deactivate trade" : "Reactivate trade"}
                          className={`p-1.5 rounded-lg border border-neutral-300 hover:bg-neutral-100 cursor-pointer ${
                            t.status === "Active"
                              ? "text-neutral-500 hover:text-red-700"
                              : "text-emerald-700"
                          }`}
                        >
                          ⏻
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        {/* Footer */}
        <div className="p-4 border-t border-neutral-200 flex items-center justify-between text-xs text-neutral-500 bg-neutral-50/50">
          <span>
            Showing <strong className="text-neutral-800">{displayedTrades.length}</strong> of{" "}
            <strong className="text-neutral-800">{totalCount}</strong> trades
          </span>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              disabled={cursorStack.length === 0 || isLoading}
              onClick={handlePrevPage}
              className="px-2.5 py-1 rounded-lg border border-neutral-200 text-neutral-600 hover:bg-neutral-100 text-xs font-semibold disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
            >
              &lt; Prev
            </button>
            <span className="px-2 py-1 text-xs font-semibold text-neutral-700">
              Page {cursorStack.length + 1}
            </span>
            <button
              type="button"
              disabled={!nextCursor || isLoading}
              onClick={handleNextPage}
              className="px-2.5 py-1 rounded-lg border border-neutral-200 text-neutral-600 hover:bg-neutral-100 text-xs font-semibold disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
            >
              Next &gt;
            </button>
          </div>
        </div>
      </div>

      {/* Modals */}
      <OpsCreateTradeModal
        trade={selectedTradeForEdit}
        isOpen={isCreateOrEditOpen}
        onClose={() => {
          setIsCreateOrEditOpen(false);
          setSelectedTradeForEdit(null);
        }}
        onSave={handleSaveTrade}
      />

      <OpsInactivateTradeModal
        trade={selectedTradeForInactivate}
        isOpen={isInactivateOpen}
        onClose={() => {
          setIsInactivateOpen(false);
          setSelectedTradeForInactivate(null);
        }}
        onConfirm={handleConfirmInactivate}
      />
    </div>
  );
}
