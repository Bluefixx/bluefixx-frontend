"use client";

import React, { useEffect, useState } from "react";
import { nairaToKobo, koboToNaira, formatNaira } from "@/lib/utils/currency";
import { BackendReferralPolicy, UpdateReferralPolicyPayload } from "@/lib/api/admin-referrals";

interface OpsReferralPolicyModalProps {
  isOpen: boolean;
  policy: BackendReferralPolicy | null;
  onClose: () => void;
  onSave: (payload: UpdateReferralPolicyPayload) => Promise<void>;
}

const MAX_REWARD_KOBO = 100_000_000;

export function OpsReferralPolicyModal({
  isOpen,
  policy,
  onClose,
  onSave,
}: OpsReferralPolicyModalProps) {
  const [enabled, setEnabled] = useState(true);
  const [inviterReward, setInviterReward] = useState("0");
  const [inviteeReward, setInviteeReward] = useState("0");
  const [expiryDays, setExpiryDays] = useState("30");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (isOpen) {
      setEnabled(policy?.enabled ?? true);
      setInviterReward(String(koboToNaira(policy?.inviterReward ?? 0)));
      setInviteeReward(String(koboToNaira(policy?.inviteeReward ?? 0)));
      setExpiryDays(String(policy?.expiryDays ?? 30));
      setIsSubmitting(false);
      setError(null);
    }
  }, [isOpen, policy]);

  if (!isOpen) return null;

  const inviterKobo = nairaToKobo(inviterReward);
  const inviteeKobo = nairaToKobo(inviteeReward);
  const expiryNum = Number(expiryDays);

  const rewardsWithinCap = inviterKobo <= MAX_REWARD_KOBO && inviteeKobo <= MAX_REWARD_KOBO;
  const expiryValid = Number.isInteger(expiryNum) && expiryNum >= 1 && expiryNum <= 365;
  const enablingRequirement = !enabled || inviterKobo > 0 || inviteeKobo > 0;
  const canSubmit = rewardsWithinCap && expiryValid && enablingRequirement && !isSubmitting;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!canSubmit) return;
    setIsSubmitting(true);
    setError(null);
    try {
      await onSave({
        enabled,
        inviterReward: inviterKobo,
        inviteeReward: inviteeKobo,
        expiryDays: expiryNum,
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to update the referral policy.");
      setIsSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 backdrop-blur-xs p-4 animate-in fade-in duration-200">
      <div className="w-full max-w-lg bg-white rounded-2xl shadow-2xl border border-neutral-200 p-6 space-y-4 animate-in zoom-in-95 duration-200 text-xs">
        <div className="flex items-center justify-between border-b border-neutral-100 pb-3">
          <div>
            <h3 className="text-base font-extrabold text-[#001B40]">Referral Reward Policy</h3>
            <p className="text-neutral-500 text-xs mt-0.5">
              Global reward amounts, invite expiry and programme availability.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="text-neutral-400 hover:text-neutral-700 text-sm p-1 rounded-md cursor-pointer"
          >
            ✕
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <label className="flex items-start gap-2.5 p-3 rounded-xl border border-neutral-200 bg-neutral-50/60 cursor-pointer">
            <input
              type="checkbox"
              checked={enabled}
              onChange={(e) => setEnabled(e.target.checked)}
              className="rounded text-[#001B40] mt-0.5"
            />
            <div>
              <span className="font-bold text-neutral-900 block">Referral programme enabled</span>
              <span className="text-[11px] text-neutral-500 block">
                When disabled, new referral claims and payouts are paused platform-wide.
              </span>
            </div>
          </label>

          <div className="grid grid-cols-2 gap-3">
            <div className="p-3 bg-neutral-50 rounded-xl border border-neutral-200">
              <label className="block font-bold text-neutral-800 mb-1">Inviter reward (₦)</label>
              <input
                type="number"
                min={0}
                value={inviterReward}
                onChange={(e) => setInviterReward(e.target.value)}
                className="w-full p-2 bg-white rounded-lg border border-neutral-300 font-bold text-neutral-900 focus:outline-none focus:border-[#001B40]"
              />
              <span className="text-[10px] text-neutral-500 block mt-1">{formatNaira(inviterKobo, true)}</span>
            </div>

            <div className="p-3 bg-neutral-50 rounded-xl border border-neutral-200">
              <label className="block font-bold text-neutral-800 mb-1">Invitee reward (₦)</label>
              <input
                type="number"
                min={0}
                value={inviteeReward}
                onChange={(e) => setInviteeReward(e.target.value)}
                className="w-full p-2 bg-white rounded-lg border border-neutral-300 font-bold text-neutral-900 focus:outline-none focus:border-[#001B40]"
              />
              <span className="text-[10px] text-neutral-500 block mt-1">{formatNaira(inviteeKobo, true)}</span>
            </div>
          </div>

          <div className="p-3 bg-neutral-50 rounded-xl border border-neutral-200 max-w-[50%]">
            <label className="block font-bold text-neutral-800 mb-1">Claim expiry (days)</label>
            <input
              type="number"
              min={1}
              max={365}
              value={expiryDays}
              onChange={(e) => setExpiryDays(e.target.value)}
              className="w-full p-2 bg-white rounded-lg border border-neutral-300 font-bold text-neutral-900 focus:outline-none focus:border-[#001B40]"
            />
            <span className="text-[10px] text-neutral-500 block mt-1">1–365 days</span>
          </div>

          {!rewardsWithinCap && (
            <p className="text-[11px] font-semibold text-red-600">
              Each reward must not exceed {formatNaira(MAX_REWARD_KOBO, true)}.
            </p>
          )}
          {!enablingRequirement && (
            <p className="text-[11px] font-semibold text-red-600">
              At least one reward must be non-zero when the programme is enabled.
            </p>
          )}

          {error && (
            <p className="text-[11px] font-semibold text-red-600 bg-red-50 border border-red-200 rounded-lg p-2.5">
              {error}
            </p>
          )}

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
              disabled={!canSubmit}
              className="px-5 py-2 rounded-xl bg-[#001B40] text-white font-bold hover:bg-[#074292] shadow-xs cursor-pointer disabled:opacity-50"
            >
              {isSubmitting ? "Saving..." : "Save policy"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
