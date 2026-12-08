"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import toast from "react-hot-toast";
import { formatNaira } from "@/lib/utils/currency";
import { BluefixxLoader } from "@/components/ui/BluefixxLoader";
import { AdminReferralItem, ReferralFraudRules } from "../types";
import {
  AdminReferralSummary,
  BackendReferralPayoutStatus,
  BackendReferralPolicy,
  BackendReferralStatus,
  UpdateReferralPolicyPayload,
  batchDecideAdminReferralsApi,
  decideAdminReferralApi,
  getAdminReferralControlsApi,
  getAdminReferralPolicyApi,
  getAdminReferralSummaryApi,
  getAdminReferralsApi,
  mapBackendReferralToAdminReferral,
  releaseAdminReferralHoldApi,
  updateAdminReferralControlsApi,
  updateAdminReferralPolicyApi,
} from "@/lib/api/admin-referrals";
import { OpsPayReferralModal } from "./OpsPayReferralModal";
import { OpsInvestigateReferralModal, InvestigateAction } from "./OpsInvestigateReferralModal";
import { OpsReferralPolicyModal } from "./OpsReferralPolicyModal";
import { OpsFraudRulesModal } from "./OpsFraudRulesModal";
import { OpsSecurityPinModal } from "./OpsSecurityPinModal";
import { usePagedList } from "../hooks/usePagedList";

const PAGE_SIZE = 20;
/** The approve flow is authorized through the reused Pay / PIN modals, which do not collect a free-text reason. */
const APPROVE_REASON = "Reward approved after verifying the qualifying marketplace activity.";
const DEFAULT_CONTROLS: ReferralFraudRules = {
  maxAccountsPerDevice: 2,
  maxReferralsPer24h: 3,
  autoHoldOnVpn: false,
  requireFirstJobCompleted: true,
};
const EMPTY_SUMMARY: AdminReferralSummary = {
  total: 0,
  pending: 0,
  paid: 0,
  held: 0,
  paidInviterRewardsKobo: 0,
};

type PinContext =
  | { kind: "single"; referralId: string }
  | { kind: "batch"; ids: string[] };

export function OpsReferralsView() {
  const [searchQuery, setSearchQuery] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<"ALL" | BackendReferralStatus>("ALL");
  const [payoutFilter, setPayoutFilter] = useState<"ALL" | BackendReferralPayoutStatus>("ALL");

  const [summary, setSummary] = useState<AdminReferralSummary>(EMPTY_SUMMARY);
  const [summaryLoading, setSummaryLoading] = useState(true);
  const [controls, setControls] = useState<ReferralFraudRules>(DEFAULT_CONTROLS);
  const [policy, setPolicy] = useState<BackendReferralPolicy | null>(null);
  const [refreshKey, setRefreshKey] = useState(0);

  const [selectedReferralForPay, setSelectedReferralForPay] = useState<AdminReferralItem | null>(null);
  const [isPayModalOpen, setIsPayModalOpen] = useState(false);

  const [selectedReferralForInvestigate, setSelectedReferralForInvestigate] = useState<AdminReferralItem | null>(null);
  const [investigateAction, setInvestigateAction] = useState<InvestigateAction>("hold");
  const [isInvestigateOpen, setIsInvestigateOpen] = useState(false);

  const [pinContext, setPinContext] = useState<PinContext | null>(null);
  const [isRulesOpen, setIsRulesOpen] = useState(false);
  const [isPolicyOpen, setIsPolicyOpen] = useState(false);
  const [isHowItWorksOpen, setIsHowItWorksOpen] = useState(false);

  useEffect(() => {
    const timer = setTimeout(() => setDebouncedSearch(searchQuery), 300);
    return () => clearTimeout(timer);
  }, [searchQuery]);

  const fetchPage = useCallback(
    async (cursor?: string) => {
      const res = await getAdminReferralsApi({
        q: debouncedSearch || undefined,
        status: statusFilter,
        payoutStatus: payoutFilter,
        limit: PAGE_SIZE,
        cursor,
      });
      return {
        items: res.items.map(mapBackendReferralToAdminReferral),
        totalCount: res.totalCount,
        nextCursor: res.nextCursor,
      };
    },
    [debouncedSearch, statusFilter, payoutFilter]
  );

  const list = usePagedList<AdminReferralItem>({ fetchPage });

  useEffect(() => {
    let active = true;
    setSummaryLoading(true);
    Promise.all([
      getAdminReferralSummaryApi(),
      getAdminReferralControlsApi().catch(() => null),
      getAdminReferralPolicyApi().catch(() => null),
    ])
      .then(([summaryRes, controlsRes, policyRes]) => {
        if (!active) return;
        setSummary(summaryRes);
        if (controlsRes) setControls(controlsRes);
        if (policyRes) setPolicy(policyRes);
      })
      .catch((err: unknown) => {
        if (!active) return;
        toast.error(err instanceof Error ? err.message : "Failed to load referral summary.");
      })
      .finally(() => {
        if (active) setSummaryLoading(false);
      });
    return () => {
      active = false;
    };
  }, [refreshKey]);

  const refreshAll = useCallback(() => {
    list.refetch();
    setRefreshKey((n) => n + 1);
  }, [list]);

  const eligibleBatchIds = useMemo(
    () =>
      list.items
        .filter((r) => r.payoutStatus === "Pending" && r.conversionStatus === "Converted")
        .map((r) => r.id),
    [list.items]
  );
  const eligibleBatchKobo = useMemo(
    () =>
      list.items
        .filter((r) => r.payoutStatus === "Pending" && r.conversionStatus === "Converted")
        .reduce((acc, r) => acc + r.rewardKobo, 0),
    [list.items]
  );

  const hasActiveFilters =
    searchQuery.trim() !== "" || statusFilter !== "ALL" || payoutFilter !== "ALL";

  const resetFilters = () => {
    setSearchQuery("");
    setStatusFilter("ALL");
    setPayoutFilter("ALL");
  };

  const openPay = (referral: AdminReferralItem) => {
    setSelectedReferralForPay(referral);
    setIsPayModalOpen(true);
  };

  const openInvestigate = (referral: AdminReferralItem, action: InvestigateAction) => {
    setSelectedReferralForInvestigate(referral);
    setInvestigateAction(action);
    setIsInvestigateOpen(true);
  };

  // "Pay reward" (approve) is confirmed in the reused Pay modal, then authorized with the PIN modal.
  const handleConfirmPay = (referralId: string) => {
    setPinContext({ kind: "single", referralId });
  };

  const handleConfirmInvestigate = async (referralId: string, reason: string): Promise<void> => {
    try {
      if (investigateAction === "release-hold") {
        await releaseAdminReferralHoldApi(referralId, reason);
        toast.success("Investigation hold released.");
      } else {
        await decideAdminReferralApi(referralId, { action: investigateAction, reason });
        toast.success(
          investigateAction === "reject"
            ? "Referral reward rejected."
            : "Referral reward held for investigation."
        );
      }
      refreshAll();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to submit the decision.");
    }
  };

  const handlePinSuccess = async (pin: string): Promise<void> => {
    const ctx = pinContext;
    if (!ctx) return;
    try {
      if (ctx.kind === "batch") {
        await batchDecideAdminReferralsApi({
          referralIds: ctx.ids,
          action: "approve",
          reason: APPROVE_REASON,
          pin,
        });
        toast.success(`Batch approval submitted for ${ctx.ids.length} referrals.`);
      } else {
        await decideAdminReferralApi(ctx.referralId, {
          action: "approve",
          reason: APPROVE_REASON,
          pin,
        });
        toast.success("Referral reward approved and credited.");
      }
      refreshAll();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to approve the referral reward.");
    } finally {
      setPinContext(null);
    }
  };

  const handleSaveControls = async (next: ReferralFraudRules): Promise<void> => {
    const saved = await updateAdminReferralControlsApi(next);
    setControls(saved);
    setIsRulesOpen(false);
    toast.success("Anti-fraud velocity limits updated.");
  };

  const handleSavePolicy = async (payload: UpdateReferralPolicyPayload): Promise<void> => {
    const saved = await updateAdminReferralPolicyApi(payload);
    setPolicy(saved);
    setIsPolicyOpen(false);
    toast.success("Referral reward policy updated.");
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="text-xs font-semibold text-neutral-400 mb-1">Growth &amp; content</div>
          <h1 className="text-2xl font-extrabold text-[#001B40] tracking-tight">Referrals</h1>
          <div className="flex items-center gap-2 mt-0.5">
            <p className="text-xs text-neutral-500">
              Growth engine with anti-fraud safeguards. Rewards only pay out on genuine marketplace activity.
            </p>
            <button
              type="button"
              onClick={() => setIsHowItWorksOpen(true)}
              className="text-xs font-bold text-[#074292] hover:underline cursor-pointer shrink-0"
            >
              How it works &gt;
            </button>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0 self-start sm:self-auto">
          <button
            type="button"
            onClick={() => setIsPolicyOpen(true)}
            className="px-3.5 py-2 rounded-xl border border-neutral-300 bg-white hover:bg-neutral-50 text-neutral-800 text-xs font-bold shadow-2xs cursor-pointer flex items-center gap-1.5"
          >
            <span>💸 Reward Policy</span>
          </button>

          <button
            type="button"
            onClick={() => setIsRulesOpen(true)}
            className="px-3.5 py-2 rounded-xl border border-neutral-300 bg-white hover:bg-neutral-50 text-neutral-800 text-xs font-bold shadow-2xs cursor-pointer flex items-center gap-1.5"
          >
            <span>⚙️ Velocity Rules</span>
          </button>

          <button
            type="button"
            disabled={eligibleBatchIds.length === 0}
            onClick={() => setPinContext({ kind: "batch", ids: eligibleBatchIds })}
            className="px-4 py-2 rounded-xl bg-[#001B40] text-white text-xs font-bold hover:bg-[#074292] disabled:opacity-50 transition-colors shadow-xs cursor-pointer flex items-center gap-1.5"
          >
            <span>Batch Pay Verified ({formatNaira(eligibleBatchKobo, true)})</span>
          </button>
        </div>
      </div>

      {/* 5 KPI Summary Cards */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3.5">
        <div className="p-4 bg-white rounded-2xl border border-neutral-200 shadow-2xs space-y-1">
          <span className="text-[11px] font-semibold text-neutral-400">Total referrals</span>
          <div className="text-2xl font-extrabold text-[#001B40]">
            {summaryLoading ? "—" : summary.total}
          </div>
        </div>

        <div className="p-4 bg-white rounded-2xl border border-neutral-200 shadow-2xs space-y-1">
          <span className="text-[11px] font-semibold text-neutral-400">Pending</span>
          <div className="text-2xl font-extrabold text-blue-600">
            {summaryLoading ? "—" : summary.pending}
          </div>
        </div>

        <div className="p-4 bg-white rounded-2xl border border-neutral-200 shadow-2xs space-y-1">
          <span className="text-[11px] font-semibold text-neutral-400">Paid</span>
          <div className="text-2xl font-extrabold text-emerald-600">
            {summaryLoading ? "—" : summary.paid}
          </div>
        </div>

        <div className="p-4 bg-white rounded-2xl border border-neutral-200 shadow-2xs space-y-1">
          <span className="text-[11px] font-semibold text-neutral-400">Held</span>
          <div className="text-2xl font-extrabold text-amber-600">
            {summaryLoading ? "—" : summary.held}
          </div>
        </div>

        <div className="p-4 bg-white rounded-2xl border border-neutral-200 shadow-2xs space-y-1">
          <span className="text-[11px] font-semibold text-neutral-400">Total bonus paid</span>
          <div className="text-2xl font-extrabold text-[#001B40]">
            {summaryLoading ? "—" : formatNaira(summary.paidInviterRewardsKobo, true)}
          </div>
        </div>
      </div>

      {/* Held-rewards banner (data-driven) */}
      {summary.held > 0 && (
        <div className="p-4 rounded-2xl bg-amber-50/80 border border-amber-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
          <div className="flex items-start gap-2.5">
            <span className="text-amber-800 text-base leading-none mt-0.5">⚠</span>
            <div>
              <h3 className="font-extrabold text-amber-950 text-xs">
                {summary.held} reward{summary.held === 1 ? "" : "s"} held for investigation
              </h3>
              <p className="text-amber-900 text-[11px] mt-0.5">
                Fraud signals triggered a payout hold. Review each case to release the hold or reject the reward.
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => setPayoutFilter("Withheld")}
            className="px-3.5 py-1.5 rounded-xl bg-amber-900 text-white font-bold text-[11px] hover:bg-amber-950 shrink-0 cursor-pointer self-start sm:self-auto"
          >
            Review held referrals
          </button>
        </div>
      )}

      {/* Filter Bar */}
      <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 text-xs">
        <div className="flex-1 flex flex-wrap items-center gap-2.5">
          <div className="relative flex-1 min-w-[200px] max-w-sm">
            <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-neutral-400 text-xs">🔍</span>
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Referrer or referred user..."
              className="w-full pl-9 pr-3 py-2 rounded-xl border border-neutral-200 bg-white text-xs text-neutral-800 placeholder-neutral-400 focus:outline-none focus:border-[#001B40]"
            />
          </div>

          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value as "ALL" | BackendReferralStatus)}
            className="p-2 rounded-xl border border-neutral-200 bg-white text-xs text-neutral-700 focus:outline-none focus:border-[#001B40]"
          >
            <option value="ALL">Status: All</option>
            <option value="Converted">Converted</option>
            <option value="Pending">Pending</option>
            <option value="Suspended">Suspended</option>
          </select>

          <select
            value={payoutFilter}
            onChange={(e) => setPayoutFilter(e.target.value as "ALL" | BackendReferralPayoutStatus)}
            className="p-2 rounded-xl border border-neutral-200 bg-white text-xs text-neutral-700 focus:outline-none focus:border-[#001B40]"
          >
            <option value="ALL">Payout: All</option>
            <option value="Paid">Paid</option>
            <option value="Pending">Pending</option>
            <option value="Withheld">Withheld</option>
          </select>

          {hasActiveFilters && (
            <button
              type="button"
              onClick={resetFilters}
              className="text-xs text-red-600 hover:underline px-2 font-semibold cursor-pointer"
            >
              Reset
            </button>
          )}
        </div>
      </div>

      {/* Referrals Table */}
      <div className="bg-white rounded-2xl border border-neutral-200 shadow-xs overflow-hidden text-xs">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-neutral-200 bg-neutral-50/50 text-[11px] font-bold text-neutral-400 uppercase tracking-wider">
                <th className="py-3 px-4">Referrer or referred user</th>
                <th className="py-3 px-4">Type</th>
                <th className="py-3 px-4">Date</th>
                <th className="py-3 px-4">Status</th>
                <th className="py-3 px-4">Reward</th>
                <th className="py-3 px-4">Payout</th>
                <th className="py-3 px-4">Related activity</th>
                <th className="py-3 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-neutral-100">
              {list.isLoading && (
                <tr>
                  <td colSpan={8} className="py-4">
                    <BluefixxLoader size="sm" />
                  </td>
                </tr>
              )}

              {!list.isLoading && list.error && (
                <tr>
                  <td colSpan={8} className="py-10 text-center text-red-600 font-semibold">
                    {list.error}
                  </td>
                </tr>
              )}

              {!list.isLoading && !list.error && list.items.length === 0 && (
                <tr>
                  <td colSpan={8} className="py-10 text-center text-neutral-500">
                    No referrals match the current filters.
                  </td>
                </tr>
              )}

              {!list.isLoading &&
                !list.error &&
                list.items.map((r) => (
                  <tr key={r.id} className="hover:bg-neutral-50/60 transition-colors">
                    <td className="py-3.5 px-4 whitespace-nowrap">
                      <div>
                        <span className="font-bold text-neutral-900 block">{r.referrerName}</span>
                        <span className="text-[11px] text-neutral-500 block">
                          invited <strong className="text-neutral-700">{r.referredName}</strong>
                        </span>
                      </div>
                    </td>

                    <td className="py-3.5 px-4 whitespace-nowrap">
                      <span
                        className={`whitespace-nowrap shrink-0 inline-flex items-center px-2 py-0.5 rounded-md text-[10px] font-bold ${
                          r.referrerRole === "Worker"
                            ? "bg-blue-100 text-blue-800"
                            : r.referrerRole === "Customer"
                            ? "bg-purple-100 text-purple-800"
                            : "bg-teal-100 text-teal-800"
                        }`}
                      >
                        {r.referrerRole}
                      </span>
                    </td>

                    <td className="py-3.5 px-4 text-neutral-500 whitespace-nowrap">{r.date}</td>

                    <td className="py-3.5 px-4 whitespace-nowrap">
                      <span
                        className={`whitespace-nowrap shrink-0 inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-bold ${
                          r.conversionStatus === "Converted"
                            ? "bg-emerald-100 text-emerald-800"
                            : r.conversionStatus === "Pending"
                            ? "bg-blue-100 text-blue-800"
                            : "bg-red-100 text-red-800"
                        }`}
                      >
                        ● {r.conversionStatus}
                      </span>
                    </td>

                    <td className="py-3.5 px-4 whitespace-nowrap">
                      <div className="flex items-center gap-1.5">
                        <span className="font-extrabold text-neutral-900">
                          {formatNaira(r.rewardKobo, true)}
                        </span>
                        {r.tierBadge?.includes("Priority") && (
                          <span className="text-[9px] font-bold px-1.5 py-0.2 rounded bg-amber-50 text-amber-800 border border-amber-200">
                            Priority Trade
                          </span>
                        )}
                      </div>
                    </td>

                    <td className="py-3.5 px-4 whitespace-nowrap">
                      <span
                        className={`whitespace-nowrap shrink-0 inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-bold ${
                          r.payoutStatus === "Paid"
                            ? "bg-emerald-100 text-emerald-800"
                            : r.payoutStatus === "Pending"
                            ? "bg-amber-100 text-amber-800"
                            : "bg-red-100 text-red-800"
                        }`}
                      >
                        ● {r.payoutStatus}
                      </span>
                    </td>

                    <td className="py-3.5 px-4 text-neutral-700 whitespace-nowrap">
                      <span>{r.relatedActivity}</span>
                    </td>

                    <td className="py-3.5 px-4 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-2">
                        {r.payoutStatus === "Pending" && (
                          <>
                            <button
                              type="button"
                              onClick={() => openPay(r)}
                              className="px-2.5 py-1 rounded-lg bg-[#001B40] text-white font-bold hover:bg-[#074292] text-[11px] cursor-pointer"
                            >
                              Pay reward
                            </button>
                            <button
                              type="button"
                              onClick={() => openInvestigate(r, "hold")}
                              className="text-[11px] font-semibold text-amber-700 hover:underline cursor-pointer"
                            >
                              Investigate
                            </button>
                            <button
                              type="button"
                              onClick={() => openInvestigate(r, "reject")}
                              className="text-[11px] font-semibold text-red-600 hover:underline cursor-pointer"
                            >
                              Reject
                            </button>
                          </>
                        )}

                        {r.payoutStatus === "Withheld" && (
                          <>
                            <button
                              type="button"
                              onClick={() => openInvestigate(r, "release-hold")}
                              className="px-2.5 py-1 rounded-lg bg-[#001B40] text-white font-bold hover:bg-[#074292] text-[11px] cursor-pointer"
                            >
                              Release hold
                            </button>
                            <button
                              type="button"
                              onClick={() => openInvestigate(r, "reject")}
                              className="text-[11px] font-semibold text-red-600 hover:underline cursor-pointer"
                            >
                              Reject
                            </button>
                          </>
                        )}

                        {r.payoutStatus === "Paid" && (
                          <span className="text-neutral-400 text-xs font-semibold">Settled</span>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
            </tbody>
          </table>
        </div>

        {/* Footer */}
        <div className="p-4 border-t border-neutral-200 flex items-center justify-between text-xs text-neutral-500">
          <span>
            {list.items.length === 0
              ? `0 of ${list.totalCount} entries`
              : `${(list.page - 1) * PAGE_SIZE + 1}–${(list.page - 1) * PAGE_SIZE + list.items.length} of ${list.totalCount} entries`}
          </span>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              disabled={!list.hasPrev}
              onClick={list.goPrev}
              className="px-2 py-1 rounded border border-neutral-200 text-neutral-600 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
            >
              &lt; Prev
            </button>
            <span className="font-semibold text-neutral-700">Page {list.page}</span>
            <button
              type="button"
              disabled={!list.hasNext}
              onClick={list.goNext}
              className="px-2 py-1 rounded border border-neutral-200 text-neutral-600 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
            >
              Next &gt;
            </button>
          </div>
        </div>
      </div>

      {/* Pay reward (approve) — reuses the existing pay + PIN modals */}
      <OpsPayReferralModal
        referral={selectedReferralForPay}
        isOpen={isPayModalOpen}
        onClose={() => {
          setIsPayModalOpen(false);
          setSelectedReferralForPay(null);
        }}
        onConfirmPay={handleConfirmPay}
      />

      {/* Investigate / Reject / Release hold — reuses the existing investigate modal */}
      <OpsInvestigateReferralModal
        referral={selectedReferralForInvestigate}
        isOpen={isInvestigateOpen}
        action={investigateAction}
        onClose={() => {
          setIsInvestigateOpen(false);
          setSelectedReferralForInvestigate(null);
        }}
        onConfirmHold={handleConfirmInvestigate}
      />

      <OpsFraudRulesModal
        rules={controls}
        isOpen={isRulesOpen}
        onClose={() => setIsRulesOpen(false)}
        onSave={handleSaveControls}
      />

      <OpsReferralPolicyModal
        policy={policy}
        isOpen={isPolicyOpen}
        onClose={() => setIsPolicyOpen(false)}
        onSave={handleSavePolicy}
      />

      {/* Approval PIN gate (single payout + batch payout) */}
      <OpsSecurityPinModal
        isOpen={pinContext !== null}
        onClose={() => setPinContext(null)}
        onSuccess={handlePinSuccess}
        title={
          pinContext?.kind === "batch"
            ? "Authorize Batch Referral Payout"
            : "Authorize Referral Reward Payout"
        }
        description={
          pinContext?.kind === "batch"
            ? `Confirm release of ${formatNaira(eligibleBatchKobo, true)} across all verified pending referral bonuses.`
            : "Confirm the payout of this referral reward to the referrer wallet."
        }
        actionLabel="Authorize payout"
      />

      {/* How it Works Modal */}
      {isHowItWorksOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 backdrop-blur-xs p-4 animate-in fade-in duration-200">
          <div className="w-full max-w-lg bg-white rounded-2xl shadow-2xl border border-neutral-200 p-6 space-y-4 animate-in zoom-in-95 duration-200 text-xs">
            <div className="flex items-center justify-between border-b border-neutral-100 pb-3">
              <h3 className="text-base font-extrabold text-[#001B40]">
                How Bluefixx Referral Rewards Work
              </h3>
              <button
                type="button"
                onClick={() => setIsHowItWorksOpen(false)}
                className="text-neutral-400 hover:text-neutral-700 text-sm p-1 rounded-md cursor-pointer"
              >
                ✕
              </button>
            </div>
            <div className="space-y-3 text-neutral-600 leading-relaxed">
              <p>
                <strong>1. Transparent Multi-Role Eligibility:</strong> Customers, Artisans, and Talents
                receive custom referral invitation links from their respective dashboards.
              </p>
              <p>
                <strong>2. Genuine Activity Trigger:</strong> Rewards unlock only when the referred user
                completes verified platform actions (e.g. an artisan completes their first job, a customer
                posts a paid job, or a talent enrols with tuition paid).
              </p>
              <p>
                <strong>3. Configurable Rewards:</strong> Inviter and invitee reward amounts and the claim
                expiry window are set through the{" "}
                <button
                  type="button"
                  onClick={() => {
                    setIsHowItWorksOpen(false);
                    setIsPolicyOpen(true);
                  }}
                  className="font-bold text-[#074292] hover:underline cursor-pointer"
                >
                  Reward Policy
                </button>
                .
              </p>
              <p>
                <strong>4. Anti-Fraud Device Intelligence:</strong> Referral claims may include a device
                fingerprint (stored as a one-way hash) plus the request IP; device and referrer velocity are
                checked before a referral is created.
              </p>
            </div>
            <div className="flex justify-end pt-2 border-t border-neutral-100">
              <button
                type="button"
                onClick={() => setIsHowItWorksOpen(false)}
                className="px-4 py-2 rounded-xl bg-[#001B40] text-white font-bold hover:bg-[#074292] cursor-pointer"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
