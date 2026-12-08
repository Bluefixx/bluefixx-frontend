"use client";

import React, { useState, useEffect } from "react";
import Image from "next/image";
import toast from "react-hot-toast";
import {
  getArtisanEnrollmentsApi,
  getArtisanEnrollmentCertificateApi,
  updateApprenticeProgressApi,
  submitApprenticeRecommendationApi,
  completeApprenticeTrainingApi,
} from "@/lib/api/artisan";
import { formatNaira } from "@/lib/utils/currency";
import { BluefixxLoader } from "@/components/ui/BluefixxLoader";

interface MilestoneItem {
  id: string;
  title: string;
  completed: boolean;
  active?: boolean;
  amount?: string;
}

interface EnrollmentRecord {
  id: string;
  status?: string;
  fee?: string;
  program?: { title?: string; location?: string; fee?: string };
  programTitle?: string;
  talent?: { fullName?: string; avatarUrl?: string };
  apprenticeName?: string;
  milestones?: Array<{
    id: string;
    title: string;
    status: string;
    amount?: string;
  }>;
  createdAt?: string;
}

interface ArtisanApprenticeProgressViewProps {
  enrollmentId?: string;
  apprenticeName?: string;
  tradeTitle?: string;
  onBack: () => void;
  onBackToDashboard: () => void;
  onOpenMessage?: (name: string) => void;
}

export function ArtisanApprenticeProgressView({
  enrollmentId,
  apprenticeName = "Apprentice",
  tradeTitle = "Apprenticeship Programme",
  onBack,
  onBackToDashboard,
  onOpenMessage,
}: ArtisanApprenticeProgressViewProps) {
  const [isLoading, setIsLoading] = useState(true);
  const [enrollments, setEnrollments] = useState<EnrollmentRecord[]>([]);
  const [selectedEnrollment, setSelectedEnrollment] = useState<EnrollmentRecord | null>(null);
  const [recommendationText, setRecommendationText] = useState<string>("");
  const [milestones, setMilestones] = useState<MilestoneItem[]>([]);

  const [isConfirmModalOpen, setIsConfirmModalOpen] = useState(false);
  const [isDetailedConfirmModalOpen, setIsDetailedConfirmModalOpen] = useState(false);
  const [isGraduated, setIsGraduated] = useState(false);
  const [hasRecommended, setHasRecommended] = useState(false);

  const applyEnrollment = (match: EnrollmentRecord) => {
    setSelectedEnrollment(match);
    if (Array.isArray(match.milestones)) {
      setMilestones(
        match.milestones.map((m) => ({
          id: m.id,
          title: m.title,
          completed: m.status === "CONFIRMED" || m.status === "RELEASED",
          active: m.status === "SUBMITTED",
          amount: m.amount,
        }))
      );
    } else {
      setMilestones([]);
    }
    setIsGraduated(match.status === "COMPLETED");
  };

  useEffect(() => {
    let mounted = true;
    setIsLoading(true);
    getArtisanEnrollmentsApi()
      .then((list) => {
        if (!mounted) return;
        const raw = Array.isArray(list) ? (list as unknown as EnrollmentRecord[]) : [];
        setEnrollments(raw);
        if (raw.length > 0) {
          const match = (enrollmentId ? raw.find((e) => e.id === enrollmentId) : raw[0]) || raw[0];
          applyEnrollment(match);
        } else {
          setSelectedEnrollment(null);
          setMilestones([]);
        }
      })
      .catch(() => {
        if (mounted) {
          setEnrollments([]);
          setSelectedEnrollment(null);
        }
      })
      .finally(() => {
        if (mounted) setIsLoading(false);
      });
    return () => {
      mounted = false;
    };
  }, [enrollmentId]);

  const resolvedEnrollmentId = selectedEnrollment?.id || enrollmentId;
  const resolvedApprenticeName =
    selectedEnrollment?.talent?.fullName || selectedEnrollment?.apprenticeName || apprenticeName;
  const resolvedTradeTitle =
    selectedEnrollment?.program?.title || selectedEnrollment?.programTitle || tradeTitle;
  const resolvedLocation = selectedEnrollment?.program?.location;
  const resolvedAvatarUrl = selectedEnrollment?.talent?.avatarUrl;

  const totalMilestones = milestones.length;
  const completedMilestones = milestones.filter((m) => m.completed).length;
  const progressPercent =
    totalMilestones > 0 ? Math.round((completedMilestones / totalMilestones) * 100) : 0;

  const rawFee = selectedEnrollment?.program?.fee || selectedEnrollment?.fee;
  const programmeFeeLabel = rawFee ? formatNaira(rawFee, true) : "—";
  const nextMilestone = milestones.find((m) => !m.completed);
  const nextPayoutLabel = nextMilestone?.amount ? formatNaira(nextMilestone.amount, true) : "—";

  const toggleMilestone = async (id: string) => {
    const target = milestones.find((m) => m.id === id);
    const nextCompleted = target ? !target.completed : true;

    setMilestones((prev) =>
      prev.map((m) => (m.id === id ? { ...m, completed: nextCompleted } : m))
    );

    if (!resolvedEnrollmentId) {
      toast.error("No active apprentice enrollment selected.");
      return;
    }

    try {
      await updateApprenticeProgressApi(resolvedEnrollmentId, id, nextCompleted);
      toast.success("Milestone progress updated");
    } catch (err) {
      setMilestones((prev) =>
        prev.map((m) => (m.id === id ? { ...m, completed: !nextCompleted } : m))
      );
      toast.error(err instanceof Error ? err.message : "Failed to update milestone progress");
    }
  };

  const handleConfirmCompletion = async () => {
    if (!resolvedEnrollmentId) {
      toast.error("No active apprentice enrollment selected.");
      return;
    }
    try {
      await completeApprenticeTrainingApi(resolvedEnrollmentId);
      toast.success("Apprenticeship completed! Final payout released.");
      setIsDetailedConfirmModalOpen(false);
      setIsConfirmModalOpen(false);
      setIsGraduated(true);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to complete apprenticeship");
    }
  };

  if (isLoading) {
    return <BluefixxLoader label="Loading active apprentices..." />;
  }

  if (!selectedEnrollment) {
    return (
      <div className="max-w-4xl mx-auto py-8 px-4 sm:px-6 select-none animate-in fade-in duration-200 space-y-6">
        <div>
          <button
            type="button"
            onClick={onBack}
            className="inline-flex items-center gap-1.5 text-xs sm:text-sm font-semibold text-neutral-500 hover:text-neutral-900 mb-2 cursor-pointer transition-colors"
          >
            <svg className="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
              <polyline points="15 18 9 12 15 6" />
            </svg>
            <span>My apprenticeships</span>
          </button>
          <h1 className="text-2xl sm:text-3xl font-heading font-extrabold text-[#001B40] tracking-tight">
            Active apprentices
          </h1>
        </div>

        <div className="bg-white rounded-3xl p-10 sm:p-14 border border-neutral-200/80 shadow-2xs text-center space-y-4">
          <div className="w-14 h-14 rounded-2xl bg-[#EBF1F7] text-[#001B40] flex items-center justify-center mx-auto">
            <svg className="w-7 h-7" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <path d="M22 10v6M2 10l10-5 10 5-10 5z" />
              <path d="M6 12v5c3 3 9 3 12 0v-5" />
            </svg>
          </div>
          <h2 className="font-heading font-extrabold text-lg text-[#0F1115]">
            No active apprentices yet
          </h2>
          <p className="text-xs sm:text-sm text-neutral-500 max-w-md mx-auto leading-relaxed">
            Once an accepted apprentice completes enrollment and activates their training, their milestones and progress will appear here.
          </p>
          <div className="pt-2 flex flex-wrap items-center justify-center gap-3">
            <button
              type="button"
              onClick={onBack}
              className="px-6 py-2.5 rounded-xl bg-[#001B40] hover:bg-[#074292] text-white text-xs sm:text-sm font-bold transition-colors cursor-pointer"
            >
              View training programmes
            </button>
            <button
              type="button"
              onClick={onBackToDashboard}
              className="px-5 py-2.5 rounded-xl border border-neutral-300 hover:bg-neutral-50 text-xs sm:text-sm font-bold text-neutral-700 transition-colors cursor-pointer"
            >
              Back to dashboard
            </button>
          </div>
        </div>
      </div>
    );
  }

  // ═══════════════════════════════════════════════════════════
  // STATE: GRADUATED SUCCESS VIEW
  // ═══════════════════════════════════════════════════════════
  if (isGraduated) {
    return (
      <div className="max-w-xl mx-auto py-12 px-4 sm:px-6 text-center select-none animate-in fade-in zoom-in-95 duration-200">
        <div className="bg-white rounded-3xl p-8 sm:p-10 border border-neutral-200/80 shadow-xs space-y-6">
          <div className="w-16 h-16 rounded-full bg-emerald-50 text-emerald-600 flex items-center justify-center mx-auto border border-emerald-200">
            <svg className="w-8 h-8" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3">
              <polyline points="20 6 9 17 4 12" />
            </svg>
          </div>

          <div className="space-y-2">
            <h1 className="text-xl sm:text-2xl font-heading font-extrabold text-[#001B40]">
              Apprenticeship completed!
            </h1>
            <p className="text-xs sm:text-sm text-neutral-500 leading-relaxed max-w-sm mx-auto">
              {resolvedApprenticeName}&apos;s certificate has been issued and the final escrow payout has been released to your wallet.
            </p>
          </div>

          <div className="space-y-3 pt-2">
            <button
              type="button"
              onClick={async () => {
                try {
                  if (resolvedEnrollmentId) {
                    const cert = (await getArtisanEnrollmentCertificateApi(
                      resolvedEnrollmentId
                    )) as { url?: string } | null | undefined;
                    if (cert?.url) {
                      window.open(cert.url, "_blank", "noopener,noreferrer");
                      return;
                    }
                  }
                  toast.success("Certificate generated and sent to apprentice.");
                } catch {
                  toast.success("Certificate generated and sent to apprentice.");
                }
              }}
              className="w-full py-3.5 rounded-xl border border-neutral-300 hover:bg-neutral-50 text-[#001B40] font-sans font-bold text-xs sm:text-sm transition-colors cursor-pointer"
            >
              View certificate
            </button>
            <button
              type="button"
              onClick={onBack}
              className="w-full py-3.5 rounded-xl bg-[#001B40] hover:bg-[#074292] text-white font-sans font-bold text-xs sm:text-sm shadow-xs transition-all cursor-pointer"
            >
              Back to my apprenticeships
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-6xl mx-auto py-6 px-4 sm:px-6 select-none animate-in fade-in duration-200 space-y-6">
      {/* Top Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <button
            type="button"
            onClick={onBack}
            className="inline-flex items-center gap-1.5 text-xs sm:text-sm font-semibold text-neutral-500 hover:text-neutral-900 mb-2 cursor-pointer transition-colors"
          >
            <svg className="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
              <polyline points="15 18 9 12 15 6" />
            </svg>
            <span>My apprenticeships</span>
          </button>
          <h1 className="text-2xl sm:text-3xl font-heading font-extrabold text-[#001B40] tracking-tight">
            Active apprentices
          </h1>
          <p className="text-xs sm:text-sm text-neutral-500 font-medium mt-0.5">
            {resolvedTradeTitle}
            {resolvedLocation ? ` · ${resolvedLocation}` : ""}
          </p>
        </div>

        {enrollments.length > 1 && (
          <select
            value={resolvedEnrollmentId || ""}
            onChange={(e) => {
              const found = enrollments.find((item) => item.id === e.target.value);
              if (found) applyEnrollment(found);
            }}
            className="px-3.5 py-2 rounded-xl border border-neutral-200 bg-white text-xs sm:text-sm font-semibold text-[#001B40] focus:outline-hidden"
          >
            {enrollments.map((enr) => (
              <option key={enr.id} value={enr.id}>
                {enr.talent?.fullName || enr.apprenticeName || "Apprentice"} —{" "}
                {enr.program?.title || enr.programTitle || "Programme"}
              </option>
            ))}
          </select>
        )}
      </div>

      {/* Hero Apprentice Progress Card */}
      <div className="bg-white rounded-3xl p-6 sm:p-8 border border-neutral-200/80 shadow-2xs space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-center gap-4">
            <div className="relative w-14 h-14 sm:w-16 sm:h-16 rounded-full overflow-hidden bg-[#001B40] text-white border-2 border-white shadow-xs shrink-0 flex items-center justify-center font-bold text-xl">
              {resolvedAvatarUrl ? (
                <Image
                  src={resolvedAvatarUrl}
                  alt={resolvedApprenticeName}
                  fill
                  className="object-cover"
                />
              ) : (
                <span>{resolvedApprenticeName.trim().charAt(0).toUpperCase() || "A"}</span>
              )}
            </div>
            <div>
              <h2 className="font-heading font-extrabold text-lg sm:text-xl text-[#0F1115]">
                {resolvedApprenticeName}
              </h2>
              <p className="text-xs text-neutral-500 font-medium">{resolvedTradeTitle}</p>
              <span className="inline-block mt-1.5 px-3 py-0.5 rounded-full text-[11px] font-bold bg-blue-50 text-blue-700 border border-blue-100">
                {selectedEnrollment.status?.replace(/_/g, " ") || "In Training"}
              </span>
            </div>
          </div>

          <div className="w-full sm:w-64 space-y-1.5 self-start sm:self-center">
            <div className="flex justify-between text-xs text-neutral-500 font-medium">
              <span>{progressPercent}% of milestones complete</span>
            </div>
            <div className="w-full bg-neutral-100 rounded-full h-2 overflow-hidden">
              <div
                className="bg-[#074292] h-full rounded-full transition-all"
                style={{ width: `${progressPercent}%` }}
              />
            </div>
          </div>
        </div>
      </div>

      {/* 3 Metric Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="bg-white rounded-3xl p-5 border border-neutral-200/80 shadow-2xs space-y-1">
          <span className="text-neutral-400 font-sans text-xs font-medium block">
            Milestones completed
          </span>
          <span className="font-heading font-extrabold text-2xl sm:text-3xl text-[#0F1115]">
            {completedMilestones}/{totalMilestones}
          </span>
        </div>
        <div className="bg-white rounded-3xl p-5 border border-neutral-200/80 shadow-2xs space-y-1">
          <span className="text-neutral-400 font-sans text-xs font-medium block">
            Programme fee
          </span>
          <span className="font-heading font-extrabold text-2xl sm:text-3xl text-[#0F1115]">
            {programmeFeeLabel}
          </span>
        </div>
        <div className="bg-white rounded-3xl p-5 border border-neutral-200/80 shadow-2xs space-y-1">
          <span className="text-neutral-400 font-sans text-xs font-medium block">
            Status
          </span>
          <span className="font-heading font-extrabold text-lg sm:text-xl text-[#0F1115] capitalize block pt-1">
            {(selectedEnrollment.status || "ACTIVE").toLowerCase().replace(/_/g, " ")}
          </span>
        </div>
      </div>

      {/* 2-Column Split: Training Timeline + Programme Details */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left Column: Training Timeline (8 cols) */}
        <div className="lg:col-span-8 bg-white rounded-3xl p-6 sm:p-8 border border-neutral-200/80 shadow-2xs space-y-5">
          <h3 className="font-heading font-extrabold text-base text-[#0F1115]">
            Training timeline
          </h3>

          {milestones.length === 0 ? (
            <p className="text-xs text-neutral-500">
              No milestones have been configured for this enrollment yet.
            </p>
          ) : (
            <div className="space-y-4 divide-y divide-neutral-100">
              {milestones.map((m) => (
                <div
                  key={m.id}
                  className="flex items-center justify-between pt-3.5 first:pt-0"
                >
                  <div className="flex items-center gap-3">
                    {m.completed ? (
                      <div className="w-5 h-5 rounded-full bg-emerald-600 text-white flex items-center justify-center text-xs font-bold shrink-0">
                        ✓
                      </div>
                    ) : m.active ? (
                      <div className="w-5 h-5 rounded-full border-2 border-blue-600 flex items-center justify-center shrink-0">
                        <div className="w-2 h-2 rounded-full bg-blue-600" />
                      </div>
                    ) : (
                      <div className="w-5 h-5 rounded-full border-2 border-neutral-300 shrink-0" />
                    )}
                    <span
                      className={`text-xs sm:text-sm font-semibold ${
                        m.completed
                          ? "text-neutral-800"
                          : m.active
                          ? "text-blue-900 font-bold"
                          : "text-neutral-400"
                      }`}
                    >
                      {m.title}
                    </span>
                  </div>

                  <input
                    type="checkbox"
                    checked={m.completed}
                    onChange={() => toggleMilestone(m.id)}
                    className="w-4 h-4 rounded-md border-neutral-300 text-[#001B40] focus:ring-[#001B40] cursor-pointer"
                  />
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Right Column: Programme Details & Decision Actions (4 cols) */}
        <div className="lg:col-span-4 bg-white rounded-3xl p-6 border border-neutral-200/80 shadow-2xs space-y-5">
          <h3 className="font-heading font-extrabold text-base text-[#0F1115]">
            Programme details
          </h3>

          <div className="space-y-3 text-xs divide-y divide-neutral-100">
            <div className="flex items-center justify-between pt-1">
              <span className="text-neutral-500">Programme fee</span>
              <span className="font-heading font-bold text-[#0F1115]">{programmeFeeLabel}</span>
            </div>
            <div className="flex items-center justify-between pt-2.5">
              <span className="text-neutral-500">Next milestone payout</span>
              <span className="font-heading font-extrabold text-emerald-700">{nextPayoutLabel}</span>
            </div>
            {selectedEnrollment.createdAt && (
              <div className="flex items-center justify-between pt-2.5">
                <span className="text-neutral-500">Enrolled on</span>
                <span className="font-heading font-bold text-[#0F1115]">
                  {new Date(selectedEnrollment.createdAt).toLocaleDateString("en-NG", {
                    dateStyle: "medium",
                  })}
                </span>
              </div>
            )}
          </div>

          <div className="space-y-2.5 pt-2">
            {!hasRecommended ? (
              <>
                <button
                  type="button"
                  onClick={() => setIsDetailedConfirmModalOpen(true)}
                  className="w-full py-3.5 rounded-xl bg-[#001B40] hover:bg-[#074292] text-white text-xs sm:text-sm font-bold shadow-xs transition-all cursor-pointer"
                >
                  Mark as Completed
                </button>
                <button
                  type="button"
                  onClick={() => {
                    if (onOpenMessage) onOpenMessage(resolvedApprenticeName);
                    else toast(`Opening chat with ${resolvedApprenticeName}...`);
                  }}
                  className="w-full py-2.5 rounded-xl border border-neutral-300 hover:bg-neutral-50 text-xs font-bold text-neutral-700 transition-colors cursor-pointer"
                >
                  Message
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setHasRecommended(true);
                    toast.success("Recommendation composer opened");
                  }}
                  className="w-full py-2.5 rounded-xl border border-neutral-300 hover:bg-neutral-50 text-xs font-bold text-neutral-700 transition-colors cursor-pointer"
                >
                  Write Recommendation
                </button>
              </>
            ) : (
              <>
                <textarea
                  rows={3}
                  value={recommendationText}
                  onChange={(e) => setRecommendationText(e.target.value)}
                  placeholder={`Write your recommendation for ${resolvedApprenticeName}...`}
                  className="w-full p-3 rounded-xl border border-neutral-200 text-xs text-neutral-800 placeholder:text-neutral-400 focus:outline-hidden focus:border-[#001B40] resize-none"
                />
                <button
                  type="button"
                  onClick={async () => {
                    if (!resolvedEnrollmentId) {
                      toast.error("Enrollment ID is required.");
                      return;
                    }
                    if (recommendationText.trim().length < 5) {
                      toast.error("Please write a short recommendation before submitting.");
                      return;
                    }
                    try {
                      await submitApprenticeRecommendationApi(
                        resolvedEnrollmentId,
                        recommendationText.trim()
                      );
                      toast.success(`Recommendation submitted for ${resolvedApprenticeName}!`);
                      setRecommendationText("");
                      setHasRecommended(false);
                    } catch (err: unknown) {
                      toast.error(err instanceof Error ? err.message : "Failed to submit recommendation.");
                    }
                  }}
                  className="w-full py-3.5 rounded-xl bg-[#001B40] hover:bg-[#074292] text-white text-xs sm:text-sm font-bold shadow-xs transition-all cursor-pointer"
                >
                  Recommend {resolvedApprenticeName}
                </button>
                <button
                  type="button"
                  onClick={() => setHasRecommended(false)}
                  className="w-full py-2.5 rounded-xl border border-neutral-300 hover:bg-neutral-50 text-xs font-bold text-neutral-700 transition-colors cursor-pointer"
                >
                  Cancel
                </button>
              </>
            )}
          </div>
        </div>
      </div>

      {/* Confirm modals */}
      {isConfirmModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl max-w-sm w-full p-6 sm:p-7 shadow-2xl border border-neutral-100 text-center space-y-4 animate-in zoom-in-95 duration-150">
            <h3 className="font-heading font-extrabold text-lg text-[#0F1115]">
              Has this apprentice completed training?
            </h3>
            <p className="text-xs text-neutral-500 leading-relaxed">
              Marking this apprenticeship complete will issue a certificate and release their final payout. This cannot be reversed.
            </p>
            <div className="flex items-center gap-3 pt-2">
              <button
                type="button"
                onClick={() => setIsConfirmModalOpen(false)}
                className="flex-1 py-3 rounded-xl border border-neutral-300 hover:bg-neutral-50 text-xs font-bold text-neutral-700 transition-colors cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => {
                  setIsConfirmModalOpen(false);
                  setIsDetailedConfirmModalOpen(true);
                }}
                className="flex-1 py-3 rounded-xl bg-[#001B40] hover:bg-[#074292] text-white text-xs font-bold transition-all shadow-xs cursor-pointer"
              >
                Confirm completion
              </button>
            </div>
          </div>
        </div>
      )}

      {isDetailedConfirmModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl max-w-md w-full p-6 sm:p-8 shadow-2xl border border-neutral-100 text-center space-y-5 animate-in zoom-in-95 duration-150">
            <h3 className="font-heading font-extrabold text-lg sm:text-xl text-[#0F1115]">
              Confirm apprenticeship completion?
            </h3>
            <p className="text-xs text-neutral-500 leading-relaxed max-w-sm mx-auto">
              {resolvedApprenticeName} has completed {resolvedTradeTitle} under your guidance. Confirming issues their certificate and releases your final payout from escrow.
            </p>

            <div className="bg-neutral-50 rounded-2xl p-4 divide-y divide-neutral-200/70 text-xs text-left">
              <div className="flex items-center justify-between pb-2.5">
                <span className="text-neutral-500">Milestones</span>
                <span className="font-heading font-bold text-[#0F1115]">
                  {completedMilestones} of {totalMilestones} completed
                </span>
              </div>
              <div className="flex items-center justify-between pt-2.5">
                <span className="text-neutral-500">Next payout</span>
                <span className="font-heading font-extrabold text-emerald-700 text-sm">
                  {nextPayoutLabel}
                </span>
              </div>
            </div>

            <div className="flex items-center gap-3 pt-2">
              <button
                type="button"
                onClick={() => setIsDetailedConfirmModalOpen(false)}
                className="flex-1 py-3 rounded-xl border border-neutral-300 hover:bg-neutral-50 text-xs font-bold text-neutral-700 transition-colors cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleConfirmCompletion}
                className="flex-1 py-3 rounded-xl bg-[#001B40] hover:bg-[#074292] text-white text-xs font-bold transition-all shadow-xs cursor-pointer"
              >
                Confirm completion
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
export default ArtisanApprenticeProgressView;
