"use client";

import React, { useState, useEffect } from "react";
import { AdminContentItem, ContentKind, ContentAudienceScope } from "../types";
import { SaveAdminContentPayload } from "@/lib/api/admin-content";

type ContentStatus = AdminContentItem["status"];

interface OpsContentModalProps {
  item: AdminContentItem | null;
  defaultKind: ContentKind;
  isOpen: boolean;
  onClose: () => void;
  onSubmit: (payload: SaveAdminContentPayload) => Promise<void>;
}

/** Convert a backend ISO timestamp into a `datetime-local` input value. */
function toDatetimeLocal(iso?: string): string {
  if (!iso) return "";
  const date = new Date(iso);
  if (isNaN(date.getTime())) return "";
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(
    date.getHours()
  )}:${pad(date.getMinutes())}`;
}

export function OpsContentModal({
  item,
  defaultKind,
  isOpen,
  onClose,
  onSubmit,
}: OpsContentModalProps) {
  const isEdit = Boolean(item);

  const [kind, setKind] = useState<ContentKind>(item?.kind || defaultKind);
  const [title, setTitle] = useState(item?.title || "");
  const [content, setContent] = useState(item?.content || "");
  const [category, setCategory] = useState(item?.category || "General");
  const [authorName, setAuthorName] = useState(item?.authorName || "");
  const [authorRole, setAuthorRole] = useState(item?.authorRole || "Customer");
  const [targetAudience, setTargetAudience] = useState(item?.targetAudience || "All users");
  const [audienceScope, setAudienceScope] = useState<ContentAudienceScope>(
    item?.audienceScope || "ALL"
  );
  const [expiresAt, setExpiresAt] = useState(toDatetimeLocal(item?.expiresAt));
  const [status, setStatus] = useState<ContentStatus>(item?.status || "Published");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setError(null);
    if (item) {
      setKind(item.kind);
      setTitle(item.title);
      setContent(item.content);
      setCategory(item.category || "General");
      setAuthorName(item.authorName || "");
      setAuthorRole(item.authorRole || "Customer");
      setTargetAudience(item.targetAudience);
      setAudienceScope(item.audienceScope || "ALL");
      setExpiresAt(toDatetimeLocal(item.expiresAt));
      setStatus(item.status);
    } else {
      setKind(defaultKind);
      setTitle("");
      setContent("");
      setCategory("General");
      setAuthorName("");
      setAuthorRole("Customer");
      setTargetAudience("All users");
      setAudienceScope("ALL");
      setExpiresAt("");
      setStatus("Published");
    }
  }, [item, defaultKind, isOpen]);

  if (!isOpen) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !content.trim()) return;

    setIsSubmitting(true);
    setError(null);
    try {
      await onSubmit({
        id: item?.id,
        kind,
        title: title.trim(),
        content: content.trim(),
        category: kind === "FAQ" ? category : undefined,
        authorName: kind === "TESTIMONIAL" ? authorName.trim() || undefined : undefined,
        authorRole: kind === "TESTIMONIAL" ? authorRole.trim() || undefined : undefined,
        targetAudience: targetAudience.trim() || undefined,
        audienceScope,
        status,
        expiresAt:
          kind === "ANNOUNCEMENT" && expiresAt ? new Date(expiresAt).toISOString() : undefined,
      });
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to save entry.");
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 backdrop-blur-xs p-4 animate-in fade-in duration-200">
      <div className="w-full max-w-xl max-h-[92vh] overflow-y-auto bg-white rounded-2xl shadow-2xl border border-neutral-200 p-6 space-y-4 animate-in zoom-in-95 duration-200">
        <div className="flex items-center justify-between border-b border-neutral-100 pb-3">
          <h3 className="text-base font-extrabold text-[#001B40]">
            {isEdit ? `Edit ${kind}` : `New ${kind} entry`}
          </h3>
          <button
            type="button"
            onClick={onClose}
            className="text-neutral-400 hover:text-neutral-700 text-sm p-1 rounded-md"
          >
            ✕
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-3.5 text-xs">
          {error && (
            <div className="p-2.5 rounded-xl bg-red-50 border border-red-200 text-red-700 font-semibold">
              {error}
            </div>
          )}

          {/* Content Kind */}
          {!isEdit && (
            <div>
              <label className="block font-bold text-neutral-700 mb-1">Content Type</label>
              <div className="grid grid-cols-3 gap-2">
                {(["FAQ", "TESTIMONIAL", "ANNOUNCEMENT"] as ContentKind[]).map((k) => (
                  <button
                    key={k}
                    type="button"
                    onClick={() => setKind(k)}
                    className={`py-2 px-3 rounded-xl border text-center font-bold cursor-pointer transition-colors ${
                      kind === k
                        ? "bg-[#001B40] text-white border-[#001B40]"
                        : "bg-white text-neutral-700 border-neutral-200 hover:bg-neutral-50"
                    }`}
                  >
                    {k === "FAQ" ? "FAQ" : k === "TESTIMONIAL" ? "Testimonial" : "Announcement"}
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Title or Question */}
          <div>
            <label className="block font-bold text-neutral-700 mb-1">
              {kind === "FAQ"
                ? "Question *"
                : kind === "TESTIMONIAL"
                ? "Testimonial Headline *"
                : "Announcement Headline *"}
            </label>
            <input
              type="text"
              required
              maxLength={200}
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder={
                kind === "FAQ"
                  ? "e.g. How does Bluefixx escrow protect my funds?"
                  : kind === "TESTIMONIAL"
                  ? "e.g. Completed 12 jobs in my first week"
                  : "e.g. August payout settlement schedule"
              }
              className="w-full p-2.5 rounded-xl border border-neutral-300 text-xs focus:outline-none focus:border-[#001B40]"
            />
          </div>

          {/* Testimonial Author Info */}
          {kind === "TESTIMONIAL" && (
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block font-bold text-neutral-700 mb-1">Author Name</label>
                <input
                  type="text"
                  value={authorName}
                  onChange={(e) => setAuthorName(e.target.value)}
                  placeholder="e.g. Kunle Adebayo"
                  className="w-full p-2.5 rounded-xl border border-neutral-300 text-xs focus:outline-none focus:border-[#001B40]"
                />
              </div>
              <div>
                <label className="block font-bold text-neutral-700 mb-1">Author Role</label>
                <select
                  value={authorRole}
                  onChange={(e) => setAuthorRole(e.target.value)}
                  className="w-full p-2.5 rounded-xl border border-neutral-300 text-xs bg-white focus:outline-none focus:border-[#001B40]"
                >
                  <option value="Customer">Customer</option>
                  <option value="Artisan">Artisan</option>
                  <option value="Talent">Talent</option>
                </select>
              </div>
            </div>
          )}

          {/* FAQ Category */}
          {kind === "FAQ" && (
            <div>
              <label className="block font-bold text-neutral-700 mb-1">Category</label>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className="w-full p-2.5 rounded-xl border border-neutral-300 text-xs bg-white focus:outline-none focus:border-[#001B40]"
              >
                <option value="Payments / Escrow">Payments / Escrow</option>
                <option value="Verification">Verification</option>
                <option value="Apprenticeship">Apprenticeship</option>
                <option value="Withdrawals">Withdrawals</option>
                <option value="Disputes & Safety">Disputes &amp; Safety</option>
                <option value="General">General</option>
              </select>
            </div>
          )}

          {/* Target Audience Scope & Text */}
          <div className="grid grid-cols-2 gap-3 p-3 bg-neutral-50/70 rounded-xl border border-neutral-200">
            <div>
              <label className="block font-bold text-neutral-700 mb-1">
                Audience Scope (Display Destination)
              </label>
              <select
                value={audienceScope}
                onChange={(e) => setAudienceScope(e.target.value as ContentAudienceScope)}
                className="w-full p-2 rounded-lg border border-neutral-300 text-xs bg-white focus:outline-none focus:border-[#001B40]"
              >
                <option value="ALL">All Users (Universal public view)</option>
                <option value="WORKERS_ONLY">Workers Only (Artisan app feed)</option>
                <option value="CUSTOMERS_ONLY">Customers Only (Customer app/web)</option>
                <option value="TALENTS_ONLY">Talents Only (Apprenticeship hub)</option>
              </select>
            </div>

            <div>
              <label className="block font-bold text-neutral-700 mb-1">Audience Label</label>
              <input
                type="text"
                value={targetAudience}
                onChange={(e) => setTargetAudience(e.target.value)}
                placeholder="e.g. All workers, Lagos talents"
                className="w-full p-2 rounded-lg border border-neutral-300 text-xs bg-white focus:outline-none focus:border-[#001B40]"
              />
            </div>
          </div>

          {/* Expiration Date for Announcements */}
          {kind === "ANNOUNCEMENT" && (
            <div className="p-3 bg-amber-50/50 rounded-xl border border-amber-200 space-y-1.5">
              <div className="flex justify-between items-center">
                <label className="block font-bold text-neutral-800">
                  Scheduled Auto-Archive Date (Expiration)
                </label>
                <span className="text-[10px] text-amber-700 font-medium">Auto-hides when expired</span>
              </div>
              <input
                type="datetime-local"
                value={expiresAt}
                onChange={(e) => setExpiresAt(e.target.value)}
                className="w-full p-2 rounded-lg border border-neutral-300 text-xs bg-white focus:outline-none focus:border-[#001B40]"
              />
              <p className="text-[10px] text-neutral-500">
                Temporary maintenance notices and urgent alerts will automatically unpublish after this date.
              </p>
            </div>
          )}

          {/* Full Body Content */}
          <div>
            <label className="block font-bold text-neutral-700 mb-1">
              {kind === "FAQ" ? "Answer / Explanation *" : "Body Content *"}
            </label>
            <textarea
              rows={4}
              required
              maxLength={20000}
              value={content}
              onChange={(e) => setContent(e.target.value)}
              placeholder="Write the public response in clear language..."
              className="w-full p-2.5 rounded-xl border border-neutral-300 text-xs focus:outline-none focus:border-[#001B40]"
            />
          </div>

          {/* Status */}
          <div>
            <label className="block font-bold text-neutral-700 mb-1">Publication Status</label>
            <select
              value={status}
              onChange={(e) => setStatus(e.target.value as ContentStatus)}
              className="w-full p-2.5 rounded-xl border border-neutral-300 text-xs bg-white focus:outline-none focus:border-[#001B40]"
            >
              <option value="Published">Published (Live to public)</option>
              <option value="Pending review">Pending review</option>
              <option value="Draft">Draft</option>
              <option value="Pending">Pending scheduled release</option>
              <option value="Expired">Expired (Archived)</option>
            </select>
          </div>

          <div className="flex items-center justify-end gap-2 pt-2 border-t border-neutral-100">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-xl border border-neutral-300 font-bold text-neutral-700 hover:bg-neutral-100 cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isSubmitting}
              className="px-5 py-2 rounded-xl bg-[#001B40] text-white font-bold hover:bg-[#074292] shadow-xs cursor-pointer disabled:opacity-50"
            >
              {isSubmitting ? "Saving..." : isEdit ? "Save changes" : "Create entry"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
