"use client";

import React, { useState, useEffect, useCallback } from "react";
import Link from "next/link";
import toast from "react-hot-toast";
import { AdminTalentApplication, AdminTalentApplicationStatus } from "../types";
import {
  getAdminTrainingApplicationDetailApi,
  reviewAdminTrainingApplicationApi,
  addAdminTrainingApplicationNoteApi,
  mapBackendApplicationToAdminTalentApplication,
} from "@/lib/api/admin-talent";

interface OpsTalentApplicationDrawerProps {
  application: AdminTalentApplication | null;
  isOpen: boolean;
  onClose: () => void;
  onReviewComplete?: () => void;
}

const STATUS_OPTIONS: { value: AdminTalentApplicationStatus; label: string }[] = [
  { value: "PENDING", label: "Pending" },
  { value: "REVIEWING", label: "Reviewing" },
  { value: "SHORTLISTED", label: "Shortlisted" },
  { value: "VERIFIED", label: "Verified" },
  { value: "REJECTED", label: "Rejected" },
  { value: "NEEDS_INFO", label: "Needs info" },
];

function statusBadgeClass(status: AdminTalentApplicationStatus): string {
  switch (status) {
    case "VERIFIED":
      return "bg-emerald-100 text-emerald-800";
    case "SHORTLISTED":
      return "bg-blue-100 text-blue-800";
    case "REJECTED":
      return "bg-red-100 text-red-800";
    case "NEEDS_INFO":
      return "bg-amber-100 text-amber-800";
    case "REVIEWING":
      return "bg-indigo-100 text-indigo-800";
    default:
      return "bg-neutral-200 text-neutral-700";
  }
}

function statusLabel(status: AdminTalentApplicationStatus): string {
  return STATUS_OPTIONS.find((o) => o.value === status)?.label || status;
}

export function OpsTalentApplicationDrawer({
  application,
  isOpen,
  onClose,
  onReviewComplete,
}: OpsTalentApplicationDrawerProps) {
  const [detail, setDetail] = useState<AdminTalentApplication | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);

  const [reviewStatus, setReviewStatus] = useState<AdminTalentApplicationStatus>("PENDING");
  const [reviewNote, setReviewNote] = useState("");
  const [isSubmittingReview, setIsSubmittingReview] = useState(false);

  const [adminNote, setAdminNote] = useState("");
  const [isSavingNote, setIsSavingNote] = useState(false);

  const applicationId = application?.id;

  const loadDetail = useCallback(async (id: string) => {
    setIsLoading(true);
    setLoadError(null);
    try {
      const raw = await getAdminTrainingApplicationDetailApi(id);
      setDetail(mapBackendApplicationToAdminTalentApplication(raw));
    } catch (err: unknown) {
      setLoadError(err instanceof Error ? err.message : "Failed to load application detail.");
    } finally {
      setIsLoading(false);
    }
  }, []);

  // Fetch full detail when the drawer opens for a new application
  useEffect(() => {
    if (!isOpen || !applicationId) {
      setDetail(null);
      setReviewNote("");
      setAdminNote("");
      return;
    }
    setDetail(application);
    setReviewStatus(application?.status || "PENDING");
    loadDetail(applicationId);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen, applicationId]);

  if (!isOpen || !application) return null;

  const view = detail || application;

  const handleReviewSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!applicationId) return;
    setIsSubmittingReview(true);
    try {
      const updated = await reviewAdminTrainingApplicationApi(applicationId, {
        status: reviewStatus,
        note: reviewNote.trim() || undefined,
      });
      setDetail(mapBackendApplicationToAdminTalentApplication(updated));
      setReviewNote("");
      toast.success(`Application marked as ${statusLabel(reviewStatus)}.`);
      onReviewComplete?.();
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : "Failed to submit review.");
    } finally {
      setIsSubmittingReview(false);
    }
  };

  const handleAddNote = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!applicationId || !adminNote.trim()) return;
    setIsSavingNote(true);
    try {
      await addAdminTrainingApplicationNoteApi(applicationId, adminNote.trim());
      setAdminNote("");
      toast.success("Internal note added.");
      await loadDetail(applicationId);
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : "Failed to add note.");
    } finally {
      setIsSavingNote(false);
    }
  };

  const answers = view.answers && view.answers.length > 0 ? view.answers : null;
  const notes = view.notes || [];

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-black/40 backdrop-blur-xs transition-opacity animate-in fade-in duration-200">
      <div className="w-full max-w-lg bg-white h-full shadow-2xl flex flex-col border-l border-neutral-200 overflow-hidden animate-in slide-in-from-right duration-200">
        {/* Header */}
        <div className="px-6 py-4 border-b border-neutral-200 flex items-center justify-between bg-neutral-50/70">
          <div>
            <div className="flex items-center gap-2">
              <span className="text-xs font-bold text-neutral-400 uppercase tracking-wider">
                Application Oversight
              </span>
              <span className="text-xs font-semibold px-2 py-0.5 rounded-full bg-neutral-200 text-neutral-700">
                {view.reference || view.id}
              </span>
            </div>
            <h2 className="text-base font-bold text-[#001B40] mt-0.5">{view.talentName}</h2>
            <p className="text-[11px] text-neutral-500 font-mono mt-0.5">{view.talentId}</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 text-neutral-400 hover:text-neutral-700 hover:bg-neutral-100 rounded-lg transition-colors cursor-pointer"
          >
            ✕
          </button>
        </div>

        {/* Content Body */}
        <div className="flex-1 overflow-y-auto px-6 py-5 space-y-5 text-xs">
          {/* Master Artisan Decision Authority Callout */}
          <div className="p-3.5 rounded-xl border border-blue-200 bg-blue-50/60 flex items-start gap-2.5">
            <span className="text-blue-600 text-base mt-0.5">ℹ</span>
            <div className="text-[11px] text-blue-900 leading-relaxed">
              <span className="font-bold block text-blue-950">Master Artisan Decision Authority</span>
              This application is submitted directly to the workshop&apos;s supervising Master Artisan.
              The master artisan evaluates and accepts or declines applicants through their artisan portal.
            </div>
          </div>

          {isLoading && (
            <div className="py-10 text-center text-neutral-400 text-xs">Loading application…</div>
          )}

          {loadError && !isLoading && (
            <div className="p-3 rounded-xl border border-red-200 bg-red-50 text-red-700 text-xs flex items-center justify-between gap-3">
              <span>{loadError}</span>
              <button
                type="button"
                onClick={() => applicationId && loadDetail(applicationId)}
                className="font-bold underline cursor-pointer"
              >
                Retry
              </button>
            </div>
          )}

          {/* Status & Programme Card */}
          <div className="p-4 rounded-xl border border-neutral-200 bg-neutral-50/40 space-y-3">
            <div className="flex items-center justify-between">
              <div>
                <span className="text-[10px] font-bold text-neutral-400 uppercase">Current Status</span>
                <div className="mt-1">
                  <span
                    className={`whitespace-nowrap shrink-0 inline-flex items-center px-2.5 py-1 rounded-full text-xs font-bold ${statusBadgeClass(
                      view.status
                    )}`}
                  >
                    ● {statusLabel(view.status)}
                  </span>
                </div>
              </div>
              <div className="text-right">
                <span className="text-[10px] font-bold text-neutral-400 uppercase">Applied Date</span>
                <p className="font-semibold text-neutral-800 mt-1">{view.appliedDate}</p>
              </div>
            </div>

            <div className="pt-2 border-t border-neutral-200/60 grid grid-cols-2 gap-2">
              <div>
                <span className="text-neutral-400 text-[10px] uppercase font-semibold">Programme:</span>
                <p className="font-bold text-neutral-900 text-xs mt-0.5">{view.programme}</p>
              </div>
              <div>
                <span className="text-neutral-400 text-[10px] uppercase font-semibold">Trade:</span>
                <p className="font-bold text-neutral-900 text-xs mt-0.5">{view.trade}</p>
              </div>
              <div>
                <span className="text-neutral-400 text-[10px] uppercase font-semibold">Location:</span>
                <p className="font-semibold text-neutral-800 text-xs mt-0.5">{view.location || "—"}</p>
              </div>
            </div>

            {(view.artisanName || view.enrollment) && (
              <div className="pt-2 border-t border-neutral-200/60 flex items-center justify-between">
                {view.artisanName ? (
                  <div>
                    <span className="text-neutral-400 text-[10px] uppercase font-semibold">
                      Master artisan
                    </span>
                    <p className="font-bold text-[#074292] text-xs mt-0.5">{view.artisanName}</p>
                  </div>
                ) : (
                  <span />
                )}
                {view.enrollment?.status && (
                  <div className="text-right">
                    <span className="text-neutral-400 text-[10px] uppercase font-semibold">
                      Enrollment
                    </span>
                    <p className="font-bold text-neutral-800 text-xs mt-0.5">
                      {view.enrollment.status}
                    </p>
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Admin Review Decision */}
          <form
            onSubmit={handleReviewSubmit}
            className="p-4 rounded-xl border border-neutral-200 bg-white space-y-3"
          >
            <h3 className="font-bold text-neutral-900 uppercase text-[11px] tracking-wider">
              Admin Review Decision
            </h3>
            <div>
              <label className="block text-[11px] font-semibold text-neutral-600 mb-1">
                Oversight status
              </label>
              <select
                value={reviewStatus}
                onChange={(e) => setReviewStatus(e.target.value as AdminTalentApplicationStatus)}
                className="w-full p-2.5 rounded-xl border border-neutral-300 text-xs bg-white focus:outline-none focus:border-[#001B40]"
              >
                {STATUS_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-neutral-600 mb-1">
                Review note (optional)
              </label>
              <textarea
                rows={2}
                value={reviewNote}
                onChange={(e) => setReviewNote(e.target.value)}
                placeholder="Reason or remark shared with the review trail…"
                className="w-full text-xs p-2.5 rounded-xl border border-neutral-300 focus:outline-none focus:border-[#001B40]"
              />
            </div>
            <div className="flex justify-end">
              <button
                type="submit"
                disabled={isSubmittingReview || reviewStatus === view.status}
                className="px-3 py-1.5 rounded-lg bg-[#001B40] text-white font-bold text-xs hover:bg-[#074292] disabled:opacity-50 cursor-pointer"
              >
                {isSubmittingReview ? "Submitting…" : "Submit review"}
              </button>
            </div>
            <p className="text-[10px] text-neutral-400 leading-relaxed">
              Admin review is an oversight state; artisan acceptance remains the enrollment decision.
            </p>
          </form>

          {/* Contact Details */}
          <div className="space-y-2">
            <h3 className="font-bold text-neutral-900 uppercase text-[11px] tracking-wider">
              Talent Profile &amp; Contact
            </h3>
            <div className="p-3.5 rounded-xl border border-neutral-200 bg-white space-y-2">
              <div className="flex justify-between">
                <span className="text-neutral-500">Phone:</span>
                <span className="font-semibold text-neutral-900">{view.phone || "—"}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-neutral-500">Email:</span>
                <span className="font-semibold text-neutral-900">{view.email || "—"}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-neutral-500">Education:</span>
                <span className="font-semibold text-neutral-900">{view.education || "—"}</span>
              </div>
              <div className="pt-2 border-t border-neutral-100 flex justify-end">
                <Link
                  href={`/ops/users/${view.talentId}`}
                  className="text-xs font-bold text-[#074292] hover:underline flex items-center gap-1"
                >
                  <span>Open Full Talent 360 Profile</span>
                  <span>→</span>
                </Link>
              </div>
            </div>
          </div>

          {/* Questionnaire Answers */}
          <div className="space-y-3">
            <h3 className="font-bold text-neutral-900 uppercase text-[11px] tracking-wider">
              Applicant Questionnaire
            </h3>

            {answers ? (
              answers.map((entry, idx) => (
                <div
                  key={idx}
                  className="p-3.5 rounded-xl border border-neutral-200 bg-white space-y-1"
                >
                  <span className="text-[10px] font-bold text-neutral-400 uppercase">
                    {entry.question || `Question ${idx + 1}`}
                  </span>
                  <p className="text-neutral-800 leading-relaxed font-medium">{entry.answer}</p>
                </div>
              ))
            ) : (
              <>
                <div className="p-3.5 rounded-xl border border-neutral-200 bg-white space-y-1">
                  <span className="text-[10px] font-bold text-neutral-400 uppercase">
                    Statement of Motivation
                  </span>
                  <p className="text-neutral-800 leading-relaxed font-medium">
                    &ldquo;{view.motivation || "Not provided."}&rdquo;
                  </p>
                </div>

                <div className="p-3.5 rounded-xl border border-neutral-200 bg-white space-y-1">
                  <span className="text-[10px] font-bold text-neutral-400 uppercase">
                    Prior Trade Experience
                  </span>
                  <p className="text-neutral-800 leading-relaxed font-medium">
                    {view.experience || "None declared."}
                  </p>
                </div>

                {view.refereeName && (
                  <div className="p-3.5 rounded-xl border border-neutral-200 bg-white space-y-1">
                    <span className="text-[10px] font-bold text-neutral-400 uppercase">
                      Guardian / Professional Reference
                    </span>
                    <p className="text-neutral-900 font-bold">{view.refereeName}</p>
                    <p className="text-neutral-500 text-[11px]">{view.refereeContact}</p>
                  </div>
                )}
              </>
            )}
          </div>

          {/* Work Media */}
          {view.workMedia && view.workMedia.length > 0 && (
            <div className="space-y-2">
              <h3 className="font-bold text-neutral-900 uppercase text-[11px] tracking-wider">
                Work Media
              </h3>
              <div className="space-y-1.5">
                {view.workMedia.map((media, idx) => (
                  <a
                    key={media.id || idx}
                    href={media.url || "#"}
                    target="_blank"
                    rel="noreferrer"
                    className="flex items-center justify-between p-2.5 rounded-lg border border-neutral-200 bg-white text-[11px] text-neutral-700 hover:bg-neutral-50"
                  >
                    <span className="font-semibold truncate">{media.name}</span>
                    <span className="text-[#074292] font-bold">View →</span>
                  </a>
                ))}
              </div>
            </div>
          )}

          {/* Internal Operations Notes */}
          <div className="space-y-3 pt-2 border-t border-neutral-200">
            <h3 className="font-bold text-neutral-900 uppercase text-[11px] tracking-wider">
              Internal Admin Notes
            </h3>

            <form onSubmit={handleAddNote} className="space-y-2">
              <textarea
                rows={2}
                value={adminNote}
                onChange={(e) => setAdminNote(e.target.value)}
                placeholder="Log internal note or verification remark..."
                className="w-full text-xs p-2.5 rounded-xl border border-neutral-300 focus:outline-none focus:border-[#001B40]"
              />
              <div className="flex justify-end">
                <button
                  type="submit"
                  disabled={isSavingNote || !adminNote.trim()}
                  className="px-3 py-1.5 rounded-lg bg-[#001B40] text-white font-bold text-xs hover:bg-[#074292] disabled:opacity-50 cursor-pointer"
                >
                  {isSavingNote ? "Adding..." : "Add Note"}
                </button>
              </div>
            </form>

            {notes.length > 0 && (
              <div className="space-y-1.5 pt-1">
                {notes.map((note, idx) => (
                  <div
                    key={note.id || idx}
                    className="p-2.5 rounded-lg bg-neutral-100 text-[11px] text-neutral-700"
                  >
                    <span className="font-bold text-neutral-900 block text-[10px]">
                      {note.authorName || "Admin"}
                      {note.createdAt ? ` · ${note.createdAt}` : ""}
                    </span>
                    {note.note}
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
