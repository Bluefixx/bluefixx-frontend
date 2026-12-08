"use client";

import React, { useState, useMemo, useEffect, useCallback } from "react";
import toast from "react-hot-toast";
import { AdminAuditLog } from "../types";
import { OpsDropdown, OpsDropdownOption } from "./OpsDropdown";
import { OpsActivityLogDetailDrawer } from "./OpsActivityLogDetailDrawer";
import { usePagedList } from "../hooks/usePagedList";
import { BluefixxLoader } from "@/components/ui/BluefixxLoader";
import {
  getAdminAuditsApi,
  exportAdminAuditsApi,
  AuditCategory,
  AuditSensitivity,
} from "@/lib/api/admin-audits";

/** Converts an export "Time Scope" label into ISO from/to bounds. */
function computeExportRange(label: string): { from?: string; to?: string } {
  const days =
    label === "Last 24 hours" ? 1 : label === "Last 7 days" ? 7 : label === "Last 30 days" ? 30 : 0;
  if (days === 0) return {};
  const to = new Date();
  const from = new Date(to.getTime() - days * 24 * 60 * 60 * 1000);
  return { from: from.toISOString(), to: to.toISOString() };
}

export function OpsActivityLogsView() {
  const [searchQuery, setSearchQuery] = useState("");
  const [debouncedQuery, setDebouncedQuery] = useState("");
  const [adminFilter, setAdminFilter] = useState("ALL"); // holds actorId
  const [objectFilter, setObjectFilter] = useState("ALL");
  const [sensitivityFilter, setSensitivityFilter] = useState<AuditSensitivity>("ALL");
  const [quickFilter, setQuickFilter] = useState<AuditCategory>("ALL");

  // Filter metadata returned alongside each audit page (exhaustive option lists).
  const [meta, setMeta] = useState<{ admins: { id: string; fullName?: string | null }[]; objectTypes: string[]; sensitiveCount: number }>(
    { admins: [], objectTypes: [], sensitiveCount: 0 }
  );

  const [selectedLog, setSelectedLog] = useState<AdminAuditLog | null>(null);
  const [isDrawerOpen, setIsDrawerOpen] = useState(false);

  // Compliance Export Modal State
  const [isExportModalOpen, setIsExportModalOpen] = useState(false);
  const [exportFormat, setExportFormat] = useState<"CSV" | "JSON">("CSV");
  const [exportDateRange, setExportDateRange] = useState("Last 30 days");
  const [complianceReason, setComplianceReason] = useState("Quarterly Internal Security & Financial Audit");
  const [isExporting, setIsExporting] = useState(false);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  // Debounce the search box so each keystroke doesn't trigger a server round-trip.
  useEffect(() => {
    const t = setTimeout(() => setDebouncedQuery(searchQuery), 350);
    return () => clearTimeout(t);
  }, [searchQuery]);

  // GET /api/v1/admin/audits — cursor paginated, server-side filtered, newest-first.
  const fetchPage = useCallback(async (cursor?: string) => {
    const res = await getAdminAuditsApi({
      q: debouncedQuery.trim() || undefined,
      actorId: adminFilter !== "ALL" ? adminFilter : undefined,
      objectType: objectFilter !== "ALL" ? objectFilter : undefined,
      sensitivity: sensitivityFilter,
      category: quickFilter,
      limit: 20,
      cursor: cursor || undefined,
    });
    setMeta({ admins: res.admins, objectTypes: res.objectTypes, sensitiveCount: res.sensitiveCount });
    return { items: res.items, totalCount: res.totalCount, nextCursor: res.nextCursor };
  }, [debouncedQuery, adminFilter, objectFilter, sensitivityFilter, quickFilter]);

  const {
    items: logs,
    isLoading,
    error,
    totalCount,
    hasPrev,
    hasNext,
    page,
    goNext,
    goPrev,
    refetch,
  } = usePagedList<AdminAuditLog>({ fetchPage });

  // Dropdown options derived from the backend-provided filter metadata.
  const adminOptions: OpsDropdownOption[] = useMemo(() => {
    return [
      { label: "Admin", value: "ALL" },
      ...meta.admins.map((a) => ({ label: a.fullName || a.id, value: a.id })),
    ];
  }, [meta.admins]);

  const objectOptions: OpsDropdownOption[] = useMemo(() => {
    return [
      { label: "Object", value: "ALL" },
      ...meta.objectTypes.map((object) => ({ label: object, value: object })),
    ];
  }, [meta.objectTypes]);

  const sensitivityOptions: OpsDropdownOption[] = [
    { label: "Sensitivity", value: "ALL" },
    { label: "Sensitive Only", value: "SENSITIVE" },
    { label: "Standard Only", value: "STANDARD" },
  ];

  const hasActiveFilters =
    searchQuery.trim() !== "" ||
    adminFilter !== "ALL" ||
    objectFilter !== "ALL" ||
    sensitivityFilter !== "ALL" ||
    quickFilter !== "ALL";

  const resetFilters = () => {
    setSearchQuery("");
    setAdminFilter("ALL");
    setObjectFilter("ALL");
    setSensitivityFilter("ALL");
    setQuickFilter("ALL");
  };

  // Execute Compliance Export via the signed backend endpoint.
  const handleExecuteExport = async () => {
    if (!complianceReason.trim()) {
      toast.error("Please provide an audit purpose / justification.");
      return;
    }
    setIsExporting(true);
    try {
      const { from, to } = computeExportRange(exportDateRange);
      const res = await exportAdminAuditsApi({
        format: exportFormat,
        q: debouncedQuery.trim() || undefined,
        actorId: adminFilter !== "ALL" ? adminFilter : undefined,
        objectType: objectFilter !== "ALL" ? objectFilter : undefined,
        category: quickFilter,
        sensitivity: sensitivityFilter,
        from,
        to,
        reason: complianceReason.trim(),
      });

      const blob = new Blob([res.content], { type: res.contentType || "text/plain" });
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.setAttribute("download", res.filename);
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      URL.revokeObjectURL(url);

      setIsExportModalOpen(false);
      setToastMessage(
        `Signed audit report exported by ${res.exportedBy} (${res.recordCount} records · ${res.sha256.slice(0, 12)}…)`
      );
      setTimeout(() => setToastMessage(null), 5000);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to export audit trail.");
    } finally {
      setIsExporting(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div>
        <div className="text-xs font-semibold text-neutral-400 mb-1">Activity logs</div>
        <h1 className="text-2xl font-extrabold text-[#001B40] tracking-tight">
          Activity logs
        </h1>
        <p className="text-xs text-neutral-500 mt-0.5">
          Complete immutable audit trail with cryptographic tamper-evident signatures, admin authorization, and state diffs.
        </p>
      </div>

      {toastMessage && (
        <div className="p-3 bg-emerald-50 border border-emerald-200 text-emerald-800 rounded-xl text-xs font-bold flex items-center gap-2 animate-in fade-in duration-200">
          <span>✓</span>
          <span>{toastMessage}</span>
        </div>
      )}

      {/* Quick Filter Pill Buttons */}
      <div className="flex flex-wrap items-center gap-2 text-xs">
        <button
          type="button"
          onClick={() => setQuickFilter("ALL")}
          className={`px-3 py-1.5 rounded-xl font-bold cursor-pointer transition-colors ${
            quickFilter === "ALL"
              ? "bg-[#001B40] text-white shadow-2xs"
              : "bg-white text-neutral-700 border border-neutral-200 hover:bg-neutral-50"
          }`}
        >
          All Operations ({totalCount})
        </button>

        <button
          type="button"
          onClick={() => setQuickFilter("SENSITIVE")}
          className={`px-3 py-1.5 rounded-xl font-bold cursor-pointer transition-colors flex items-center gap-1.5 ${
            quickFilter === "SENSITIVE"
              ? "bg-amber-800 text-white shadow-2xs"
              : "bg-amber-50 text-amber-900 border border-amber-200 hover:bg-amber-100"
          }`}
        >
          <span>🔒 Sensitive Only</span>
          <span className="text-[10px] bg-amber-200/60 text-amber-900 px-1.5 py-0.2 rounded-full">
            {meta.sensitiveCount}
          </span>
        </button>

        <button
          type="button"
          onClick={() => setQuickFilter("FINANCE")}
          className={`px-3 py-1.5 rounded-xl font-bold cursor-pointer transition-colors ${
            quickFilter === "FINANCE"
              ? "bg-purple-800 text-white shadow-2xs"
              : "bg-purple-50 text-purple-900 border border-purple-200 hover:bg-purple-100"
          }`}
        >
          Financial Settlements &amp; Refunds
        </button>

        <button
          type="button"
          onClick={() => setQuickFilter("SECURITY")}
          className={`px-3 py-1.5 rounded-xl font-bold cursor-pointer transition-colors ${
            quickFilter === "SECURITY"
              ? "bg-blue-800 text-white shadow-2xs"
              : "bg-blue-50 text-blue-900 border border-blue-200 hover:bg-blue-100"
          }`}
        >
          Staff &amp; Access Controls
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
              placeholder="Search admin or object ID..."
              className="w-full pl-9 pr-3 py-2 rounded-xl border border-neutral-200 bg-white text-xs text-neutral-800 placeholder-neutral-400 focus:outline-none focus:border-[#001B40]"
            />
          </div>

          <OpsDropdown options={adminOptions} value={adminFilter} onChange={setAdminFilter} />
          <OpsDropdown options={objectOptions} value={objectFilter} onChange={setObjectFilter} />
          <OpsDropdown
            options={sensitivityOptions}
            value={sensitivityFilter}
            onChange={(v) => setSensitivityFilter(v as AuditSensitivity)}
          />

          {hasActiveFilters && (
            <button
              type="button"
              onClick={resetFilters}
              className="text-xs text-red-600 hover:underline px-2 font-semibold cursor-pointer"
            >
              Reset filters
            </button>
          )}
        </div>

        {/* Compliance Export Button */}
        <button
          type="button"
          onClick={() => setIsExportModalOpen(true)}
          className="px-4 py-2 rounded-xl border border-neutral-200 bg-white text-xs font-bold text-neutral-800 hover:bg-neutral-50 shadow-xs flex items-center justify-center gap-1.5 cursor-pointer shrink-0"
        >
          <svg className="w-3.5 h-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
            <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
            <polyline points="7 10 12 15 17 10" />
            <line x1="12" x2="12" y1="15" y2="3" />
          </svg>
          <span>Export Audit Trail</span>
        </button>
      </div>

      {/* Activity Logs Table */}
      <div className="bg-white rounded-2xl border border-neutral-200 shadow-xs overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="border-b border-neutral-200 bg-neutral-50/50 text-[11px] font-bold text-neutral-400 uppercase tracking-wider">
                <th className="py-3 px-4">Date / time</th>
                <th className="py-3 px-4">Admin</th>
                <th className="py-3 px-4">Action</th>
                <th className="py-3 px-4">Object</th>
                <th className="py-3 px-4">Object ID</th>
                <th className="py-3 px-4">Change</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-neutral-100">
              {isLoading && (
                <tr>
                  <td colSpan={6} className="py-4">
                    <BluefixxLoader size="sm" />
                  </td>
                </tr>
              )}

              {!isLoading && error && (
                <tr>
                  <td colSpan={6} className="py-10 text-center">
                    <p className="text-red-600 font-semibold mb-2">{error}</p>
                    <button
                      type="button"
                      onClick={refetch}
                      className="px-3 py-1.5 rounded-lg border border-neutral-200 font-bold text-neutral-700 hover:bg-neutral-50 cursor-pointer"
                    >
                      Retry
                    </button>
                  </td>
                </tr>
              )}

              {!isLoading && !error && logs.length === 0 && (
                <tr>
                  <td colSpan={6} className="py-10 text-center text-neutral-400">
                    No audit records match the current filters.
                  </td>
                </tr>
              )}

              {!isLoading &&
                !error &&
                logs.map((log) => (
                <tr
                  key={log.id}
                  onClick={() => {
                    setSelectedLog(log);
                    setIsDrawerOpen(true);
                  }}
                  className="hover:bg-neutral-50/70 transition-colors cursor-pointer"
                >
                  {/* Date Time */}
                  <td className="py-3.5 px-4 text-neutral-500 whitespace-nowrap">
                    {log.dateTime}
                  </td>

                  {/* Admin Name */}
                  <td className="py-3.5 px-4 font-bold text-[#001B40] whitespace-nowrap">
                    {log.adminName}
                  </td>

                  {/* Action with Sensitive Badge */}
                  <td className="py-3.5 px-4 whitespace-nowrap">
                    <div className="flex items-center gap-2">
                      <span className="font-semibold text-neutral-800">{log.action}</span>
                      {log.isSensitive && (
                        <span className="whitespace-nowrap shrink-0 inline-flex items-center px-1.5 py-0.2 rounded text-[9px] font-bold bg-amber-100 text-amber-800 border border-amber-200">
                          Sensitive
                        </span>
                      )}
                    </div>
                  </td>

                  {/* Object */}
                  <td className="py-3.5 px-4 text-neutral-600 whitespace-nowrap">
                    {log.object}
                  </td>

                  {/* Object ID */}
                  <td className="py-3.5 px-4 font-mono font-bold text-neutral-700 whitespace-nowrap">
                    {log.objectId}
                  </td>

                  {/* Change Transition */}
                  <td className="py-3.5 px-4 font-medium text-neutral-700 whitespace-nowrap">
                    {log.change}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {/* Footer */}
        <div className="p-4 border-t border-neutral-200 flex items-center justify-between text-xs text-neutral-500">
          <span>
            {logs.length} of {totalCount} entries
          </span>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={goPrev}
              disabled={!hasPrev || isLoading}
              className="px-2 py-1 rounded border border-neutral-200 text-neutral-700 hover:bg-neutral-50 disabled:text-neutral-300 disabled:hover:bg-transparent cursor-pointer disabled:cursor-not-allowed"
            >
              &lt; Prev
            </button>
            <span className="font-semibold text-neutral-700">Page {page}</span>
            <button
              type="button"
              onClick={goNext}
              disabled={!hasNext || isLoading}
              className="px-2 py-1 rounded border border-neutral-200 text-neutral-700 hover:bg-neutral-50 disabled:text-neutral-300 disabled:hover:bg-transparent cursor-pointer disabled:cursor-not-allowed"
            >
              Next &gt;
            </button>
          </div>
        </div>
      </div>

      {/* Compliance Audit Trail Export Modal */}
      {isExportModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 backdrop-blur-xs p-4 animate-in fade-in duration-200">
          <div className="w-full max-w-lg bg-white rounded-2xl shadow-2xl border border-neutral-200 p-6 space-y-4 animate-in zoom-in-95 duration-200 text-xs">
            <div className="flex items-center justify-between border-b border-neutral-100 pb-3">
              <div>
                <h3 className="text-base font-extrabold text-[#001B40]">
                  Export Compliance Audit Log
                </h3>
                <p className="text-neutral-500 text-xs mt-0.5">
                  Generate a tamper-evident, cryptographically sealed record of operational actions.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setIsExportModalOpen(false)}
                className="text-neutral-400 hover:text-neutral-700 text-sm p-1 rounded-md"
              >
                ✕
              </button>
            </div>

            <div className="space-y-3.5">
              {/* Export Format */}
              <div>
                <label className="block font-bold text-neutral-700 mb-1">Export Format</label>
                <div className="grid grid-cols-2 gap-3">
                  <button
                    type="button"
                    onClick={() => setExportFormat("CSV")}
                    className={`p-3 rounded-xl border text-left cursor-pointer transition-colors ${
                      exportFormat === "CSV"
                        ? "border-[#001B40] bg-blue-50/40 text-[#001B40]"
                        : "border-neutral-200 hover:bg-neutral-50"
                    }`}
                  >
                    <span className="font-bold block">CSV (Spreadsheet)</span>
                    <span className="text-[11px] text-neutral-500 block mt-0.5">
                      Formatted table with SHA-256 header signature for Excel/Sheets.
                    </span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setExportFormat("JSON")}
                    className={`p-3 rounded-xl border text-left cursor-pointer transition-colors ${
                      exportFormat === "JSON"
                        ? "border-[#001B40] bg-blue-50/40 text-[#001B40]"
                        : "border-neutral-200 hover:bg-neutral-50"
                    }`}
                  >
                    <span className="font-bold block">JSON (Security Audit)</span>
                    <span className="text-[11px] text-neutral-500 block mt-0.5">
                      Structured object with raw cryptographic seals and IP records.
                    </span>
                  </button>
                </div>
              </div>

              {/* Date Scope */}
              <div>
                <label className="block font-bold text-neutral-700 mb-1">Time Scope</label>
                <select
                  value={exportDateRange}
                  onChange={(e) => setExportDateRange(e.target.value)}
                  className="w-full p-2.5 rounded-xl border border-neutral-300 bg-white focus:outline-none focus:border-[#001B40]"
                >
                  <option value="Last 24 hours">Last 24 hours</option>
                  <option value="Last 7 days">Last 7 days</option>
                  <option value="Last 30 days">Last 30 days</option>
                  <option value="All Time">All Time</option>
                </select>
              </div>

              {/* Justification Reason */}
              <div>
                <label className="block font-bold text-neutral-700 mb-1">
                  Audit Purpose / Justification <span className="text-red-500">*</span>
                </label>
                <input
                  type="text"
                  required
                  value={complianceReason}
                  onChange={(e) => setComplianceReason(e.target.value)}
                  placeholder="e.g. CBN Regulatory Audit or Quarterly Financial Review"
                  className="w-full p-2.5 rounded-xl border border-neutral-300 focus:outline-none focus:border-[#001B40]"
                />
                <span className="text-[10px] text-neutral-400 block mt-1">
                  This purpose is permanently embedded in the export metadata and recorded to admin activity.
                </span>
              </div>
            </div>

            <div className="flex items-center justify-end gap-2 pt-2 border-t border-neutral-100">
              <button
                type="button"
                onClick={() => setIsExportModalOpen(false)}
                className="px-4 py-2 rounded-xl border border-neutral-300 font-bold text-neutral-700 hover:bg-neutral-100 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleExecuteExport}
                disabled={isExporting}
                className="px-5 py-2 rounded-xl bg-[#001B40] text-white font-bold hover:bg-[#074292] shadow-xs cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
              >
                {isExporting ? "Exporting…" : "Download Signed Audit"}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Audit Detail Drawer */}
      <OpsActivityLogDetailDrawer
        log={selectedLog}
        isOpen={isDrawerOpen}
        onClose={() => {
          setIsDrawerOpen(false);
          setSelectedLog(null);
        }}
      />
    </div>
  );
}
