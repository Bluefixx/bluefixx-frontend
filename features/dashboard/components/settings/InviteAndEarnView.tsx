"use client";

import React, { useState, useEffect } from "react";
import toast from "react-hot-toast";
import { getReferralSummaryApi, getReferralHistoryApi, claimReferralRewardApi } from "@/lib/api";
import { BluefixxLoader } from "@/components/ui/BluefixxLoader";

interface InviteAndEarnViewProps {
  onBack: () => void;
}

interface ReferralStep {
  key: string;
  label: string;
  completed: boolean;
}

interface ReferralRecord {
  id: string;
  friendName: string;
  joinedDate: string;
  progressSummary: string;
  progressDetail: string;
  reward: string;
  expiresAt?: string;
  steps?: ReferralStep[];
  status: "Reward earned" | "In progress" | "Reward pending" | "Invited" | "Expired" | "Blocked";
  statusColor: string;
}

export function InviteAndEarnView({ onBack }: InviteAndEarnViewProps) {
  const [activeFilter, setActiveFilter] = useState<"All" | "In progress" | "Reward earned" | "Not qualified">("All");
  const [referralCode, setReferralCode] = useState("");
  const [referralUrl, setReferralUrl] = useState("");
  const [earnedKobo, setEarnedKobo] = useState(0);
  const [pendingKobo, setPendingKobo] = useState(0);
  const [invitedCount, setInvitedCount] = useState(0);
  const [activatedCount, setActivatedCount] = useState(0);
  const [maxReferrals, setMaxReferrals] = useState<number>(0);
  const [campaignName, setCampaignName] = useState<string | null>(null);
  const [campaignEndsAt, setCampaignEndsAt] = useState<string | null>(null);
  const [rewardAmountNaira, setRewardAmountNaira] = useState(2000);
  const [referrals, setReferrals] = useState<ReferralRecord[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isClaiming, setIsClaiming] = useState(false);
  const [claimCodeInput, setClaimCodeInput] = useState("");

  async function loadReferralData() {
    setIsLoading(true);
    try {
      const data = await getReferralSummaryApi();
      if (data) {
        // Backend returns "code", fallback to "referralCode"
        const code = data.code || data.referralCode || "";
        setReferralCode(code);

        // Backend returns "inviteUrl" (can be null), fallback to window origin link
        const url =
          data.inviteUrl ||
          data.referralLink ||
          (code && typeof window !== "undefined"
            ? `${window.location.origin}/signup?referralCode=${encodeURIComponent(code)}`
            : "");
        setReferralUrl(url);

        // Backend returns totals.earned (in kobo string or number)
        const rawEarned = data.totals?.earned ?? data.totalEarnedKobo ?? "0";
        const parsedEarned = typeof rawEarned === "string" ? parseInt(rawEarned, 10) : rawEarned;
        setEarnedKobo(isNaN(parsedEarned) ? 0 : parsedEarned);

        const rawInvited = data.totals?.invited ?? data.totalInvited ?? 0;
        setInvitedCount(rawInvited);

        const rawQualified = data.totals?.qualified ?? 0;
        setActivatedCount(rawQualified);

        const rawMax = (data as any).totals?.maxReferrals ?? (data as any).campaign?.maxReferralsPerUser ?? 0;
        setMaxReferrals(Number(rawMax) || 0);
        setCampaignName((data as any).campaign?.name ?? null);
        setCampaignEndsAt((data as any).campaign?.endsAt ?? null);

        setPendingKobo(data.pendingRewardKobo || 0);

        if (data.policy?.inviterReward) {
          const policyReward = parseInt(data.policy.inviterReward, 10);
          if (!isNaN(policyReward) && policyReward > 0) {
            setRewardAmountNaira(Math.round(policyReward / 100));
          }
        }
      }

      // Fetch referral history from API #89
      try {
        const historyData = await getReferralHistoryApi();
        if (Array.isArray(historyData) && historyData.length > 0) {
          const mapped: ReferralRecord[] = historyData.map((h: any, idx: number) => {
            const rawStatus = (h.status || "IN_PROGRESS").toUpperCase();
            const isEarned = rawStatus === "AWARDED" || rawStatus === "CLAIMED" || rawStatus === "COMPLETED";
            const isPending = rawStatus === "QUALIFIED" || rawStatus === "PENDING";
            const isBlocked = rawStatus === "BLOCKED" || rawStatus === "EXPIRED";
            const referee = h.refereeName || h.name || h.friendName || `Invited Friend #${idx + 1}`;
            const dateStr = h.createdAt
              ? `Joined ${new Date(h.createdAt).toLocaleDateString("en-NG", { month: "short", day: "numeric" })}`
              : "Recent";
            const rewardVal = h.rewardKobo ?? h.reward ?? rewardAmountNaira * 100;
            const rewardNum = typeof rewardVal === "string" ? parseInt(rewardVal, 10) : rewardVal;

            return {
              id: h.id || `ref-${idx}`,
              friendName: referee,
              joinedDate: dateStr,
              progressSummary: isEarned
                ? "Reward awarded"
                : isPending
                ? "Qualifying booking completed"
                : isBlocked
                ? "Not qualified"
                : "In progress",
              progressDetail: isEarned
                ? "Referral completed and paid into your wallet."
                : isPending
                ? "Qualifying booking completed; reward processing."
                : isBlocked
                ? "This referral did not meet qualification rules."
                : "Invite joined. Unlocks when they complete their first booking.",
              reward: `₦${(rewardNum / 100).toLocaleString()}`,
              expiresAt: h.expiresAt,
              steps: Array.isArray(h.steps) ? h.steps : undefined,
              status: isEarned
                ? "Reward earned"
                : isPending
                ? "Reward pending"
                : isBlocked
                ? "Blocked"
                : "In progress",
              statusColor: isEarned
                ? "bg-emerald-50 text-emerald-700"
                : isPending
                ? "bg-amber-50 text-amber-700"
                : isBlocked
                ? "bg-red-50 text-red-700"
                : "bg-blue-50 text-blue-700",
            };
          });
          setReferrals(mapped);
        } else if (data?.history && Array.isArray(data.history) && data.history.length > 0) {
          const mapped: ReferralRecord[] = data.history.map((h) => ({
            id: h.id,
            friendName: h.refereeName || "Friend",
            joinedDate: `Joined ${new Date(h.createdAt).toLocaleDateString("en-NG", { month: "short", day: "numeric" })}`,
            progressSummary:
              h.status === "CLAIMED"
                ? "Reward claimed"
                : h.status === "COMPLETED"
                ? "Ready to claim"
                : "In progress",
            progressDetail:
              h.status === "CLAIMED"
                ? "Referral completed and paid into your wallet."
                : h.status === "COMPLETED"
                ? "Qualifying job completed. Claim reward to wallet."
                : "Friend joined. Reward unlocks upon their first completed job.",
            reward: `₦${((h.rewardKobo || 200000) / 100).toLocaleString()}`,
            status:
              h.status === "AWARDED" || h.status === "CLAIMED"
                ? "Reward earned"
                : h.status === "QUALIFIED" || h.status === "COMPLETED"
                ? "Reward pending"
                : h.status === "BLOCKED" || h.status === "EXPIRED"
                ? "Blocked"
                : "In progress",
            statusColor:
              h.status === "AWARDED" || h.status === "CLAIMED"
                ? "bg-emerald-50 text-emerald-700"
                : h.status === "QUALIFIED" || h.status === "COMPLETED"
                ? "bg-amber-50 text-amber-700"
                : h.status === "BLOCKED" || h.status === "EXPIRED"
                ? "bg-red-50 text-red-700"
                : "bg-blue-50 text-blue-700",
          }));
          setReferrals(mapped);
        } else {
          setReferrals([]);
        }
      } catch {
        setReferrals([]);
      }
    } catch {
      setReferrals([]);
    } finally {
      setIsLoading(false);
    }
  }

  useEffect(() => {
    loadReferralData();
  }, []);

  const handleCopyCode = () => {
    if (!referralCode) return;
    navigator.clipboard.writeText(referralCode);
    toast.success("Referral code copied to clipboard!");
  };

  const handleCopyLink = () => {
    if (!referralUrl) return;
    navigator.clipboard.writeText(referralUrl);
    toast.success("Referral link copied to clipboard!");
  };

  const handleShareInvite = () => {
    if (!referralCode && !referralUrl) return;
    if (navigator.share) {
      navigator.share({
        title: "Join me on BlueFixx",
        text: `Use my invite code ${referralCode} to get ₦${rewardAmountNaira.toLocaleString()} off your first artisan repair on Bluefixx!`,
        url: referralUrl,
      }).catch(() => {});
    } else {
      handleCopyLink();
    }
  };

  const handleClaim = async (e?: React.FormEvent) => {
    e?.preventDefault();
    const codeToClaim = claimCodeInput.trim().toUpperCase();
    if (!codeToClaim) {
      toast.error("Please enter a friend's referral code.");
      return;
    }
    setIsClaiming(true);
    try {
      const res = await claimReferralRewardApi({ code: codeToClaim });
      toast.success(res.message || "Referral code applied!");
      setClaimCodeInput("");
      await loadReferralData();
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : "Failed to apply referral code.");
    } finally {
      setIsClaiming(false);
    }
  };

  const filteredReferrals = referrals.filter((r) => {
    if (activeFilter === "All") return true;
    if (activeFilter === "In progress") return r.status === "In progress" || r.status === "Reward pending" || r.status === "Invited";
    if (activeFilter === "Reward earned") return r.status === "Reward earned";
    if (activeFilter === "Not qualified") return r.status === "Expired" || r.status === "Blocked";
    return true;
  });

  return (
    <div className="space-y-6 max-w-5xl mx-auto pb-16 animate-in fade-in duration-150">
      {/* Top Breadcrumb & Header */}
      <div>
        <button
          type="button"
          onClick={onBack}
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-neutral-400 hover:text-neutral-800 transition-colors mb-2 cursor-pointer"
        >
          <svg className="w-3.5 h-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
            <polyline points="15 18 9 12 15 6" />
          </svg>
          <span>Settings</span>
        </button>
        <h1 className="font-heading font-extrabold text-2xl sm:text-3xl text-[#001B40]">
          Invite &amp; earn
        </h1>
        <p className="font-sans text-xs sm:text-sm text-neutral-400 mt-1">
          Share Bluefixx with friends who need a reliable artisan.
        </p>
      </div>

      {/* Top Section: Navy Hero Card & 4 Stats Cards */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
        {/* Navy Referral Card */}
        <div className="lg:col-span-7 bg-[#001B40] text-white rounded-3xl p-6 sm:p-7 flex flex-col justify-between shadow-xs space-y-5">
          <div className="space-y-1">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs text-blue-200/80 uppercase font-bold tracking-wider">
                {campaignName || "Refer a friend"}
              </span>
              {campaignEndsAt && (() => {
                const daysLeft = Math.ceil((new Date(campaignEndsAt).getTime() - Date.now()) / 86400000);
                return (
                  <span className="px-2.5 py-0.5 rounded-full bg-white/15 text-[11px] font-bold text-white">
                    {daysLeft > 0 ? `Ends in ${daysLeft} day${daysLeft === 1 ? "" : "s"}` : "Campaign ended"}
                  </span>
                );
              })()}
            </div>
            <h2 className="font-heading font-extrabold text-xl sm:text-2xl text-white tracking-tight">
              Give ₦{rewardAmountNaira.toLocaleString()}, get ₦{rewardAmountNaira.toLocaleString()} when they book
            </h2>
          </div>

          {/* Referral Code Box */}
          <div className="p-3.5 rounded-2xl bg-white/10 border border-white/15 flex items-center justify-between">
            <div>
              <span className="text-[10px] text-blue-200/80 block uppercase tracking-wider">
                Your referral code
              </span>
              <span className="font-mono font-black text-lg tracking-wider text-white">
                {referralCode}
              </span>
            </div>
            <button
              type="button"
              onClick={handleCopyCode}
              className="p-2 rounded-xl bg-white/10 hover:bg-white/20 text-white transition-colors cursor-pointer"
              title="Copy referral code"
            >
              <svg className="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <rect x="9" y="9" width="13" height="13" rx="2" ry="2" />
                <path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1" />
              </svg>
            </button>
          </div>

          {/* Action Buttons */}
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={handleShareInvite}
              className="flex-1 py-3 bg-white hover:bg-neutral-100 text-[#001B40] font-bold text-xs sm:text-sm rounded-xl text-center transition-colors shadow-sm cursor-pointer"
            >
              Share invite
            </button>
            <button
              type="button"
              onClick={handleCopyLink}
              className="flex-1 py-3 bg-transparent hover:bg-white/10 text-white border border-white/30 font-semibold text-xs sm:text-sm rounded-xl text-center transition-colors cursor-pointer"
            >
              Copy link
            </button>
          </div>
        </div>

        {/* 4 Stats Cards */}
        <div className="lg:col-span-5 grid grid-cols-2 gap-3.5">
          <div className="bg-white rounded-3xl p-5 border border-neutral-200/80 shadow-xs flex flex-col justify-between">
            <span className="font-heading font-black text-2xl sm:text-3xl text-[#001B40]">
              ₦{(earnedKobo / 100).toLocaleString()}
            </span>
            <span className="text-xs text-neutral-400 font-medium">Earned</span>
          </div>

          <div className="bg-white rounded-3xl p-5 border border-neutral-200/80 shadow-xs flex flex-col justify-between">
            <span className="font-heading font-black text-2xl sm:text-3xl text-[#001B40]">
              ₦{(pendingKobo / 100).toLocaleString()}
            </span>
            <div className="flex items-center justify-between gap-1">
              <span className="text-xs text-neutral-400 font-medium">Pending</span>
            </div>
          </div>

          <div className="bg-white rounded-3xl p-5 border border-neutral-200/80 shadow-xs flex flex-col justify-between">
            <span className="font-heading font-black text-2xl sm:text-3xl text-[#001B40]">
              {invitedCount}
            </span>
            <span className="text-xs text-neutral-400 font-medium">Invited</span>
          </div>

          <div className="bg-white rounded-3xl p-5 border border-neutral-200/80 shadow-xs flex flex-col justify-between">
            <span className="font-heading font-black text-2xl sm:text-3xl text-[#001B40]">
              {referrals.filter((r) => r.status === "Reward earned").length}
            </span>
            <span className="text-xs text-neutral-400 font-medium">Activated</span>
          </div>
        </div>
      </div>

      {/* Middle Section: Progress Card & Double Referral Week */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
        {/* Referral Progress */}
        <div className="lg:col-span-7 bg-white rounded-3xl p-6 border border-neutral-200/80 shadow-xs space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="font-heading font-bold text-sm text-[#001B40]">
              Referral progress
            </h3>
            <span className="px-2.5 py-1 rounded-full bg-emerald-50 text-emerald-700 text-[11px] font-bold">
              ₦{rewardAmountNaira.toLocaleString()} per qualifying referral
            </span>
          </div>

          {/* Progress Bar */}
          {(() => {
            const denom = maxReferrals > 0 ? maxReferrals : invitedCount;
            const pct = denom > 0 ? Math.min(100, Math.round((activatedCount / denom) * 100)) : 0;
            return (
              <div className="space-y-1.5">
                <div className="flex items-center justify-between text-xs text-neutral-500 font-medium">
                  <span>
                    {maxReferrals > 0
                      ? `${activatedCount}/${maxReferrals} referrals used`
                      : `${activatedCount}/${invitedCount} Activated`}
                  </span>
                  <span>{pct}%</span>
                </div>
                <div className="w-full h-2.5 rounded-full bg-neutral-100 overflow-hidden">
                  <div className="h-full bg-[#001B40] rounded-full transition-all" style={{ width: `${pct}%` }} />
                </div>
              </div>
            );
          })()}

          {/* Stepper info */}
          <div className="pt-2 text-xs text-neutral-600 space-y-1">
            <p className="font-medium">
              <span className="text-neutral-400">Customer:</span> Joined Bluefixx → Posted first job → Booked an artisan → Confirmed the job
            </p>
          </div>

          {/* Explanatory callout */}
          <div className="p-3.5 rounded-2xl bg-neutral-50 border border-neutral-200/60 text-xs text-neutral-500 space-y-1">
            <span className="font-bold text-[#001B40] block">When rewards are paid</span>
            <p className="leading-relaxed">
              Rewards are paid only after the qualifying action is completed and the transaction settles. Canceled or reversed transactions void the reward.
            </p>
          </div>
        </div>

        {/* Claim a Friend's Referral Code Card */}
        <form
          onSubmit={handleClaim}
          className="lg:col-span-5 bg-white rounded-3xl p-6 border border-neutral-200/80 shadow-xs flex flex-col justify-between space-y-4"
        >
          <div className="space-y-2">
            <h3 className="font-heading font-bold text-sm text-[#001B40]">
              Have a referral code?
            </h3>
            <p className="text-xs text-neutral-500 leading-relaxed">
              Enter a friend&apos;s invite code before your first booking to link your account to their referral reward.
            </p>
          </div>

          <div className="space-y-2.5 pt-2">
            <input
              type="text"
              value={claimCodeInput}
              onChange={(e) => setClaimCodeInput(e.target.value.toUpperCase())}
              placeholder="Enter invite code (e.g. BFX-1234)"
              className="w-full px-3.5 py-2.5 rounded-xl border border-neutral-200 text-xs sm:text-sm font-mono uppercase text-[#001B40] focus:outline-hidden focus:border-[#001B40]"
            />
            <button
              type="submit"
              disabled={isClaiming || !claimCodeInput.trim()}
              className="w-full py-2.5 bg-[#001B40] hover:bg-[#074292] disabled:opacity-50 text-white text-xs font-bold rounded-xl transition-colors cursor-pointer"
            >
              {isClaiming ? "Applying..." : "Apply Referral Code"}
            </button>
          </div>
        </form>
      </div>

      {/* Bottom Section: Referrals Table */}
      <div className="bg-white rounded-3xl p-6 border border-neutral-200/80 shadow-xs space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <h3 className="font-heading font-bold text-base text-[#001B40]">
            Your referrals
          </h3>

          {/* Filter Tabs */}
          <div className="flex flex-wrap gap-1.5 p-1 rounded-2xl bg-neutral-100/70 border border-neutral-200/60 text-xs">
            {(["All", "In progress", "Reward earned", "Not qualified"] as const).map((tab) => (
              <button
                key={tab}
                type="button"
                onClick={() => setActiveFilter(tab)}
                className={`px-3 py-1.5 rounded-xl font-semibold transition-all cursor-pointer ${
                  activeFilter === tab
                    ? "bg-white text-[#001B40] shadow-2xs"
                    : "text-neutral-500 hover:text-neutral-900"
                }`}
              >
                {tab}
              </button>
            ))}
          </div>
        </div>

        {/* Table */}
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-neutral-100 text-neutral-400 font-semibold uppercase tracking-wider text-[10px]">
                <th className="pb-3 pr-4">Friend</th>
                <th className="pb-3 px-4">Qualifying Step/Progress</th>
                <th className="pb-3 px-4 text-right">Reward</th>
                <th className="pb-3 pl-4 text-right">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-neutral-100">
              {isLoading ? (
                <tr>
                  <td colSpan={4} className="py-8">
                    <BluefixxLoader />
                  </td>
                </tr>
              ) : filteredReferrals.length === 0 ? (
                <tr>
                  <td colSpan={4} className="py-12 text-center">
                    <p className="text-sm font-semibold text-neutral-800">No referrals yet</p>
                    <p className="font-sans text-xs text-neutral-500 mt-1 max-w-sm mx-auto">
                      Share your referral code with friends. When they complete their first booking, you will earn ₦2,000!
                    </p>
                    <button
                      type="button"
                      onClick={handleShareInvite}
                      className="mt-4 px-4 py-2 rounded-xl bg-[#001B40] text-white text-xs font-semibold cursor-pointer shadow-xs"
                    >
                      Share invite link
                    </button>
                  </td>
                </tr>
              ) : (
                filteredReferrals.map((row) => (
                  <tr key={row.id} className="hover:bg-neutral-50/50 transition-colors">
                    <td className="py-4 pr-4 whitespace-nowrap">
                      <span className="font-bold text-[#001B40] block">
                        {row.friendName}
                      </span>
                      <span className="text-[11px] text-neutral-400">
                        {row.joinedDate}
                      </span>
                    </td>

                    <td className="py-4 px-4 min-w-[260px]">
                      <span className="font-semibold text-neutral-800 block">
                        {row.progressSummary}
                      </span>
                      {row.steps && row.steps.length > 0 ? (
                        <div className="flex flex-wrap gap-1.5 mt-1.5">
                          {row.steps.map((st) => (
                            <span
                              key={st.key}
                              className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold ${
                                st.completed
                                  ? "bg-emerald-50 text-emerald-700"
                                  : "bg-neutral-100 text-neutral-500"
                              }`}
                            >
                              {st.completed ? "✓" : "○"} {st.label}
                            </span>
                          ))}
                        </div>
                      ) : (
                        <span className="text-[11px] text-neutral-400 line-clamp-1">
                          {row.progressDetail}
                        </span>
                      )}
                    </td>

                    <td className="py-4 px-4 text-right whitespace-nowrap">
                      <span className="font-bold text-[#001B40]">
                        {row.reward}
                      </span>
                    </td>

                    <td className="py-4 pl-4 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-2">
                        <span className={`inline-block px-2.5 py-1 rounded-full text-[11px] font-bold ${row.statusColor}`}>
                          {row.status}
                        </span>
                        {row.status === "In progress" && (
                          <button
                            type="button"
                            onClick={() => {
                              const deadline = row.expiresAt
                                ? new Date(row.expiresAt).toLocaleDateString("en-NG", { dateStyle: "medium" })
                                : "soon";
                              const msg = `Hey ${row.friendName}, finish your first BlueFixx booking before ${deadline} to unlock your ₦${rewardAmountNaira.toLocaleString()} reward! ${referralUrl}`;
                              if (navigator.share) {
                                navigator.share({ title: "BlueFixx Referral Reminder", text: msg }).catch(() => {});
                              } else if (navigator.clipboard) {
                                navigator.clipboard.writeText(msg);
                                toast.success(`Reminder copied for ${row.friendName}!`);
                              }
                            }}
                            className="px-2.5 py-1 rounded-full border border-neutral-200 hover:bg-neutral-100 text-[11px] font-semibold text-[#001B40] cursor-pointer"
                          >
                            Remind
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
