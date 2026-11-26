"use client";

import React, { useCallback, useEffect, useState } from "react";
import toast from "react-hot-toast";
import { AdminContentItem, ContentKind, ContentAudienceScope } from "../types";
import {
  getAdminContentApi,
  saveAdminContentApi,
  deleteAdminContentApi,
  mapBackendContentToAdminContentItem,
  BackendContentStatus,
  SaveAdminContentPayload,
} from "@/lib/api/admin-content";
import { usePagedList } from "../hooks/usePagedList";
import { OpsContentModal } from "./OpsContentModal";

const PAGE_SIZE = 20;

const CONTENT_KINDS: ContentKind[] = ["FAQ", "TESTIMONIAL", "ANNOUNCEMENT"];

const STATUS_OPTIONS: { label: string; value: BackendContentStatus | "ALL" }[] = [
  { label: "All statuses", value: "ALL" },
  { label: "Published", value: "Published" },
  { label: "Pending review", value: "Pending review" },
  { label: "Draft", value: "Draft" },
  { label: "Pending", value: "Pending" },
  { label: "Expired", value: "Expired" },
];

const KIND_LABELS: Record<ContentKind, string> = {
  FAQ: "FAQs",
  TESTIMONIAL: "Testimonials",
  ANNOUNCEMENT: "Announcements",
};

function renderAudienceBadge(scope?: ContentAudienceScope) {
  switch (scope) {
    case "WORKERS_ONLY":
      return (
        <span className="whitespace-nowrap shrink-0 inline-flex items-center px-2 py-0.5 rounded-md text-[10px] font-bold bg-blue-50 text-blue-700 border border-blue-200">
          Workers Only
        </span>
      );
    case "CUSTOMERS_ONLY":
      return (
        <span className="whitespace-nowrap shrink-0 inline-flex items-center px-2 py-0.5 rounded-md text-[10px] font-bold bg-purple-50 text-purple-700 border border-purple-200">
          Customers Only
        </span>
      );
    case "TALENTS_ONLY":
      return (
        <span className="whitespace-nowrap shrink-0 inline-flex items-center px-2 py-0.5 rounded-md text-[10px] font-bold bg-teal-50 text-teal-700 border border-teal-200">
          Talents Only
        </span>
      );
    default:
      return (
        <span className="whitespace-nowrap shrink-0 inline-flex items-center px-2 py-0.5 rounded-md text-[10px] font-bold bg-neutral-100 text-neutral-600">
          Public / All
        </span>
      );
  }
}

function statusBadgeClass(status: AdminContentItem["status"]): string {
  switch (status) {
    case "Published":
      return "bg-emerald-100 text-emerald-800";
    case "Expired":
      return "bg-neutral-200 text-neutral-700";
    default:
      return "bg-amber-100 text-amber-800";
  }
}

export function OpsContentView() {
  const [activeTab, setActiveTab] = useState<ContentKind>("FAQ");
  const [searchQuery, setSearchQuery] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<BackendContentStatus | "ALL">("ALL");

  const [selectedItemForEdit, setSelectedItemForEdit] = useState<AdminContentItem | null>(null);
  const [isModalOpen, setIsModalOpen] = useState(false);

  const [counts, setCounts] = useState<Record<ContentKind, number>>({
    FAQ: 0,
    TESTIMONIAL: 0,
    ANNOUNCEMENT: 0,
  });
  const [countRefresh, setCountRefresh] = useState(0);

  // Debounce search input
  useEffect(() => {
    const timer = setTimeout(() => setDebouncedSearch(searchQuery), 300);
    return () => clearTimeout(timer);
  }, [searchQuery]);

  // Load per-kind counts for the tab badges
  useEffect(() => {
    let active = true;
    Promise.all(CONTENT_KINDS.map((kind) => getAdminContentApi({ kind, limit: 1 })))
      .then(([faq, testimonial, announcement]) => {
        if (!active) return;
        setCounts({
          FAQ: faq.totalCount,
          TESTIMONIAL: testimonial.totalCount,
          ANNOUNCEMENT: announcement.totalCount,
        });
      })
      .catch(() => {
        // Counts are non-critical; leave previous values in place
      });
    return () => {
      active = false;
    };
  }, [countRefresh]);

  const content = usePagedList<AdminContentItem>({
    fetchPage: useCallback(
      (cursor?: string) =>
        getAdminContentApi({
          kind: activeTab,
          q: debouncedSearch || undefined,
          status: statusFilter !== "ALL" ? statusFilter : undefined,
          limit: PAGE_SIZE,
          cursor,
        }).then((res) => ({
          items: res.items.map(mapBackendContentToAdminContentItem),
          totalCount: res.totalCount,
          nextCursor: res.nextCursor,
        })),
      [activeTab, debouncedSearch, statusFilter]
    ),
  });

  const refreshAll = useCallback(() => {
    setCountRefresh((n) => n + 1);
    content.refetch();
  }, [content]);

  const handleSubmit = async (payload: SaveAdminContentPayload) => {
    await saveAdminContentApi(payload);
    toast.success(payload.id ? "Entry updated." : "Entry created.");
    refreshAll();
  };

  const handleDelete = async (item: AdminContentItem) => {
    if (!window.confirm(`Delete “${item.title}”? This action cannot be undone.`)) return;
    try {
      await deleteAdminContentApi(item.id);
      toast.success("Entry deleted.");
      refreshAll();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to delete entry.");
    }
  };

  const openCreate = () => {
    setSelectedItemForEdit(null);
    setIsModalOpen(true);
  };

  const openEdit = (item: AdminContentItem) => {
    setSelectedItemForEdit(item);
    setIsModalOpen(true);
  };

  const items = content.items;

  const renderRow = (item: AdminContentItem) => (
    <div
      key={item.id}
      className="p-4 hover:bg-neutral-50/50 transition-colors flex items-center justify-between gap-4 text-xs"
    >
      <div className="space-y-1 min-w-0">
        <div className="flex items-center gap-2 flex-wrap">
          <h3 className="font-bold text-neutral-900 text-sm">
            {item.kind === "TESTIMONIAL" ? `“${item.title}”` : item.title}
          </h3>
          {renderAudienceBadge(item.audienceScope)}
          {item.kind === "ANNOUNCEMENT" && item.expiresAt && (
            <span className="text-[10px] text-amber-800 bg-amber-50 px-2 py-0.5 rounded border border-amber-200">
              ⏱ Expires {new Date(item.expiresAt).toLocaleString("en-GB", {
                day: "numeric",
                month: "short",
                year: "numeric",
                hour: "2-digit",
                minute: "2-digit",
              })}
            </span>
          )}
        </div>
        <p className="text-[11px] text-neutral-500">
          {item.kind === "TESTIMONIAL"
            ? `${item.authorName ?? "—"}${item.authorRole ? ` · ${item.authorRole}` : ""} · published ${item.updatedAt}`
            : item.kind === "FAQ"
            ? `${item.category ?? "General"} · updated ${item.updatedAt}`
            : `${item.targetAudience} · published ${item.updatedAt}`}
        </p>
      </div>

      <div className="flex items-center gap-3 shrink-0">
        <span
          className={`whitespace-nowrap shrink-0 inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-bold ${statusBadgeClass(
            item.status
          )}`}
        >
          ● {item.status}
        </span>
        <button
          type="button"
          onClick={() => openEdit(item)}
          className="px-3 py-1 rounded-lg border border-neutral-300 text-neutral-700 font-semibold hover:bg-neutral-100 cursor-pointer"
        >
          {item.kind === "TESTIMONIAL" ? "Review" : "Edit"}
        </button>
        <button
          type="button"
          onClick={() => handleDelete(item)}
          className="px-3 py-1 rounded-lg border border-red-200 text-red-600 font-semibold hover:bg-red-50 cursor-pointer"
        >
          Delete
        </button>
      </div>
    </div>
  );

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="text-xs font-semibold text-neutral-400 mb-1">Growth & content</div>
          <h1 className="text-2xl font-extrabold text-[#001B40] tracking-tight">Content</h1>
          <p className="text-xs text-neutral-500 mt-1">
            Public-facing copy that answers the questions support keeps receiving. Configured with audience segmentation and scheduled auto-expiry.
          </p>
        </div>

        <button
          type="button"
          onClick={openCreate}
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#001B40] text-white text-xs font-bold hover:bg-[#074292] shadow-xs cursor-pointer"
        >
          <span>+ New entry</span>
        </button>
      </div>

      {/* Tabs */}
      <div className="border-b border-neutral-200">
        <nav className="flex space-x-6 text-xs font-bold">
          {CONTENT_KINDS.map((kind) => (
            <button
              key={kind}
              type="button"
              onClick={() => setActiveTab(kind)}
              className={`pb-3 px-1 border-b-2 flex items-center gap-1.5 cursor-pointer transition-colors ${
                activeTab === kind
                  ? "border-[#001B40] text-[#001B40]"
                  : "border-transparent text-neutral-500 hover:text-neutral-800"
              }`}
            >
              <span>{KIND_LABELS[kind]}</span>
              <span className="text-[10px] text-neutral-400 font-normal">({counts[kind]})</span>
            </button>
          ))}
        </nav>
      </div>

      {/* Filters */}
      <div className="flex flex-col sm:flex-row sm:items-center gap-3">
        <input
          type="text"
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          placeholder="Search by title or content..."
          className="flex-1 p-2.5 rounded-xl border border-neutral-300 text-xs focus:outline-none focus:border-[#001B40]"
        />
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value as BackendContentStatus | "ALL")}
          className="p-2.5 rounded-xl border border-neutral-300 text-xs bg-white focus:outline-none focus:border-[#001B40]"
        >
          {STATUS_OPTIONS.map((opt) => (
            <option key={opt.value} value={opt.value}>
              {opt.label}
            </option>
          ))}
        </select>
      </div>

      {/* List */}
      <div className="bg-white rounded-2xl border border-neutral-200 shadow-xs overflow-hidden">
        {content.isLoading ? (
          <div className="py-16 text-center text-neutral-400 text-xs">Loading…</div>
        ) : content.error ? (
          <div className="py-16 text-center text-red-600 text-xs">{content.error}</div>
        ) : items.length === 0 ? (
          <div className="py-16 text-center text-neutral-400 text-xs">
            No {KIND_LABELS[activeTab].toLowerCase()} found.
          </div>
        ) : (
          <div className="divide-y divide-neutral-100">{items.map(renderRow)}</div>
        )}

        {/* Pagination */}
        <div className="flex items-center justify-between px-4 py-3 border-t border-neutral-200 text-xs text-neutral-500">
          <span>
            Showing <strong className="text-neutral-800">{items.length}</strong> of{" "}
            <strong className="text-neutral-800">{content.totalCount}</strong>
          </span>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              disabled={!content.hasPrev || content.isLoading}
              onClick={content.goPrev}
              className="px-2.5 py-1 rounded-lg border border-neutral-200 text-neutral-600 hover:bg-neutral-100 text-xs font-semibold disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
            >
              &lt; Prev
            </button>
            <span className="px-2 py-1 text-xs font-semibold text-neutral-700">
              Page {content.page}
            </span>
            <button
              type="button"
              disabled={!content.hasNext || content.isLoading}
              onClick={content.goNext}
              className="px-2.5 py-1 rounded-lg border border-neutral-200 text-neutral-600 hover:bg-neutral-100 text-xs font-semibold disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
            >
              Next &gt;
            </button>
          </div>
        </div>
      </div>

      {/* Modal */}
      <OpsContentModal
        item={selectedItemForEdit}
        defaultKind={activeTab}
        isOpen={isModalOpen}
        onClose={() => {
          setIsModalOpen(false);
          setSelectedItemForEdit(null);
        }}
        onSubmit={handleSubmit}
      />
    </div>
  );
}
