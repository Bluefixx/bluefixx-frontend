"use client";

import React, { useEffect, useState } from "react";
import { formatNaira } from "@/lib/utils/currency";
import { AdminReferralItem } from "../types";

export type InvestigateAction = "hold" | "reject" | "release-hold";

interface OpsInvestigateReferralModalProps {
  referral: AdminReferralItem | null;
  isOpen: boolean;
  /** Which referral decision this modal captures. Defaults to "hold". */
  action?: InvestigateAction;
  onClose: () => void;
  onConfirmHold: (referralId: string, reason: string) => void;
}

interface InvestigateConfig {
  title: (id: string) => string;
  calloutClass: string;
  headingClass: string;
  calloutHeading: string;
  calloutList: (referral: AdminReferralItem) => React.ReactNode;
  cta: string;
  ctaClass: string;
}

const CONFIG: Record<InvestigateAction, InvestigateConfig> = {
  hold: {
    title: (id) => `Investigate ${id}`,
    calloutClass: "p-3.5 bg-amber-50 rounded-xl border border-amber-200 space-y-2",
    headingClass: "flex items-center gap-1.5 font-bold text-amber-900 text-xs",
    calloutHeading: "Flag this referral for fraud review",
    calloutList: (referral) => (
      <ul className="list-disc pl-4 space-y-1 text-amber-800 text-[11px] leading-relaxed">
        <li>
          Withhold <strong className="text-amber-950">{formatNaira(referral.rewardKobo, true)}</strong> pending payout to{" "}
          <strong className="text-amber-950">{referral.referrerName}</strong>.
        </li>
        <li>Linked accounts are checked for device and IP overlap.</li>
        <li>Referral earnings are frozen until fraud investigation completes.</li>
      </ul>
    ),
    cta: "Hold total reward",
    ctaClass: "bg-red-600 hover:bg-red-700",
  },
  reject: {
    title: (id) => `Reject reward · ${id}`,
    calloutClass: "p-3.5 bg-red-50 rounded-xl border border-red-200 space-y-2",
    headingClass: "flex items-center gap-1.5 font-bold text-red-900 text-xs",
    calloutHeading: "Reject this referral reward",
    calloutList: (referral) => (
      <ul className="list-disc pl-4 space-y-1 text-red-800 text-[11px] leading-relaxed">
        <li>
          No reward is paid to <strong className="text-red-950">{referral.referrerName}</strong> and the{" "}
          <strong className="text-red-950">{formatNaira(referral.rewardKobo, true)}</strong> bonus is cancelled.
        </li>
        <li>The referral is closed and the inviter is not credited.</li>
        <li>This decision is final and cannot be reversed from the console.</li>
      </ul>
    ),
    cta: "Reject reward",
    ctaClass: "bg-red-600 hover:bg-red-700",
  },
  "release-hold": {
    title: (id) => `Release hold · ${id}`,
    calloutClass: "p-3.5 bg-blue-50/60 rounded-xl border border-blue-200 space-y-2",
    headingClass: "flex items-center gap-1.5 font-bold text-[#001B40] text-xs",
    calloutHeading: "Release the investigation hold",
    calloutList: (referral) => (
      <ul className="list-disc pl-4 space-y-1 text-neutral-600 text-[11px] leading-relaxed">
        <li>
          Clears the fraud hold so the{" "}
          <strong className="text-neutral-900">{formatNaira(referral.rewardKobo, true)}</strong> reward for{" "}
          <strong className="text-neutral-900">{referral.referrerName}</strong> can be approved.
        </li>
        <li>Releasing does not pay the reward — it must still be approved separately.</li>
        <li>The referral returns to the pending payout queue.</li>
      </ul>
    ),
    cta: "Release hold",
    ctaClass: "bg-[#001B40] hover:bg-[#074292]",
  },
};

export function OpsInvestigateReferralModal({
  referral,
  isOpen,
  action = "hold",
  onClose,
  onConfirmHold,
}: OpsInvestigateReferralModalProps) {
  const [reason, setReason] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    if (isOpen) {
      setReason("");
      setIsSubmitting(false);
    }
  }, [isOpen, action]);

  if (!isOpen || !referral) return null;

  const config = CONFIG[action];

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!reason.trim()) return;

    setIsSubmitting(true);
    setTimeout(() => {
      onConfirmHold(referral.id, reason.trim());
      setIsSubmitting(false);
      onClose();
    }, 600);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 backdrop-blur-xs p-4 animate-in fade-in duration-200">
      <div className="w-full max-w-md bg-white rounded-2xl shadow-2xl border border-neutral-200 p-6 space-y-4 animate-in zoom-in-95 duration-200 text-xs">
        <div className="flex items-center justify-between border-b border-neutral-100 pb-3">
          <h3 className="text-base font-extrabold text-[#001B40]">
            {config.title(referral.id)}
          </h3>
          <button
            type="button"
            onClick={onClose}
            className="text-neutral-400 hover:text-neutral-700 text-sm p-1 rounded-md cursor-pointer"
          >
            ✕
          </button>
        </div>

        {/* Context Callout */}
        <div className={config.calloutClass}>
          <div className={config.headingClass}>
            <span>⚠</span>
            <span>{config.calloutHeading}</span>
          </div>
          {config.calloutList(referral)}
        </div>

        <form onSubmit={handleSubmit} className="space-y-3.5">
          <div>
            <div className="flex justify-between items-center mb-1">
              <label className="font-bold text-neutral-700">
                Reason <span className="text-red-500">*</span>
              </label>
              <span className="text-[10px] text-neutral-400">Share with fraud team and user log</span>
            </div>
            <textarea
              rows={3}
              required
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              placeholder="Explain the decision. This is recorded against your admin account."
              className="w-full p-2.5 rounded-xl border border-neutral-300 focus:outline-none focus:border-[#001B40] text-xs"
            />
          </div>

          <p className="text-[11px] text-neutral-500 italic">
            This action is written to the activity log with your admin ID and timestamp.
          </p>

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
              disabled={isSubmitting || !reason.trim()}
              className={`px-5 py-2 rounded-xl text-white font-bold transition-colors shadow-xs cursor-pointer disabled:opacity-50 ${config.ctaClass}`}
            >
              {isSubmitting ? "Submitting..." : config.cta}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
