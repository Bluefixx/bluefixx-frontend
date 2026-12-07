"use client";

import React, { useState, useEffect, useCallback } from "react";
import toast from "react-hot-toast";
import {
  getArtisanEarningsApi,
  getNigerianBanksApi,
  getWithdrawalBeneficiariesApi,
  requestArtisanWithdrawalApi,
  saveBankBeneficiaryApi,
} from "@/lib/api/artisan";
import { resolveBankAccountApi, SUPPORTED_NIGERIAN_BANKS } from "@/lib/api/banks";
import { requestSecurityChallengeApi } from "@/lib/api/account";
import { koboToNaira, nairaToKobo } from "@/lib/utils/currency";
import { NigerianBank, WithdrawalBeneficiary } from "@/types/artisan";

type WithdrawStep =
  | "form"
  | "processing"
  | "sent"
  | "failed"
  | "add_account"
  | "confirm_pin"
  | "account_added";

interface ArtisanWithdrawFlowViewProps {
  availableBalance?: number;
  onBackToEarnings: () => void;
  onBackToHome: () => void;
}

export function ArtisanWithdrawFlowView({
  availableBalance,
  onBackToEarnings,
  onBackToHome,
}: ArtisanWithdrawFlowViewProps) {
  const [step, setStep] = useState<WithdrawStep>("form");
  const [liveBalance, setLiveBalance] = useState<number>(availableBalance ?? 0);
  const [banks, setBanks] = useState<NigerianBank[]>(
    SUPPORTED_NIGERIAN_BANKS.map((b) => ({ name: b.name, code: b.code }))
  );
  const [savedAccounts, setSavedAccounts] = useState<WithdrawalBeneficiary[]>([]);
  const [selectedSavedBankId, setSelectedSavedBankId] = useState<string>("");

  const [withdrawAmount, setWithdrawAmount] = useState("");
  const [selectedBankCode, setSelectedBankCode] = useState(
    SUPPORTED_NIGERIAN_BANKS[6]?.code || "058"
  );
  const [accountNumber, setAccountNumber] = useState("");
  const [resolvedName, setResolvedName] = useState<string>("");
  const [resolvedOwnership, setResolvedOwnership] = useState<string>("");
  const [isResolvingMain, setIsResolvingMain] = useState(false);
  const [withdrawPin, setWithdrawPin] = useState("");

  // Transfer outcome state
  const [transferReference, setTransferReference] = useState<string>("");
  const [failureMessage, setFailureMessage] = useState<string>("");

  // Add account form state
  const [newBankCode, setNewBankCode] = useState(
    SUPPORTED_NIGERIAN_BANKS[6]?.code || "058"
  );
  const [newAccountNumber, setNewAccountNumber] = useState("");
  const [newResolvedName, setNewResolvedName] = useState<string>("");
  const [newResolvedOwnership, setNewResolvedOwnership] = useState<string>("");
  const [isResolvingNew, setIsResolvingNew] = useState(false);
  const [challengeId, setChallengeId] = useState<string>("");
  const [challengeCode, setChallengeCode] = useState<string>("");
  const [pinDigits, setPinDigits] = useState(["", "", "", ""]);
  const [isSavingAccount, setIsSavingAccount] = useState(false);

  const loadAccountData = useCallback(async () => {
    const [earningsRes, banksRes, savedRes] = await Promise.allSettled([
      getArtisanEarningsApi(),
      getNigerianBanksApi(),
      getWithdrawalBeneficiariesApi(),
    ]);

    if (earningsRes.status === "fulfilled" && earningsRes.value) {
      setLiveBalance(koboToNaira(earningsRes.value.available ?? "0"));
    }
    if (banksRes.status === "fulfilled" && Array.isArray(banksRes.value) && banksRes.value.length > 0) {
      setBanks(banksRes.value);
    }
    if (savedRes.status === "fulfilled" && Array.isArray(savedRes.value)) {
      setSavedAccounts(savedRes.value);
      const def =
        savedRes.value.find((a) => (a as WithdrawalBeneficiary & { isDefault?: boolean }).isDefault) ||
        savedRes.value[0];
      if (def) {
        setSelectedSavedBankId(def.id);
        setSelectedBankCode(def.bankCode);
        setAccountNumber(`••••••${def.last4}`);
        setResolvedName(def.accountName);
        setResolvedOwnership(
          (def as WithdrawalBeneficiary & { ownershipStatus?: string }).ownershipStatus || "MATCHED"
        );
      }
    }
  }, []);

  useEffect(() => {
    void loadAccountData();
  }, [loadAccountData]);

  useEffect(() => {
    if (typeof availableBalance === "number" && availableBalance > 0) {
      setLiveBalance(availableBalance);
    }
  }, [availableBalance]);

  // Resolve account number via Paystack when 10 digits are entered on main form
  useEffect(() => {
    const clean = accountNumber.replace(/\D/g, "");
    if (clean.length !== 10 || !selectedBankCode || accountNumber.includes("•")) return;
    let active = true;
    setIsResolvingMain(true);
    resolveBankAccountApi(selectedBankCode, clean)
      .then((res) => {
        if (!active) return;
        setResolvedName(res.accountName);
        setResolvedOwnership(res.ownershipStatus || "");
      })
      .catch((err: unknown) => {
        if (!active) return;
        setResolvedName("");
        setResolvedOwnership("");
        toast.error(err instanceof Error ? err.message : "Could not resolve bank account.");
      })
      .finally(() => {
        if (active) setIsResolvingMain(false);
      });
    return () => {
      active = false;
    };
  }, [accountNumber, selectedBankCode]);

  // Resolve account number via Paystack when 10 digits are entered on Add Account form
  useEffect(() => {
    const clean = newAccountNumber.replace(/\D/g, "");
    if (clean.length !== 10 || !newBankCode) {
      setNewResolvedName("");
      setNewResolvedOwnership("");
      return;
    }
    let active = true;
    setIsResolvingNew(true);
    resolveBankAccountApi(newBankCode, clean)
      .then((res) => {
        if (!active) return;
        setNewResolvedName(res.accountName);
        setNewResolvedOwnership(res.ownershipStatus || "");
      })
      .catch((err: unknown) => {
        if (!active) return;
        setNewResolvedName("");
        setNewResolvedOwnership("");
        toast.error(err instanceof Error ? err.message : "Could not resolve bank account.");
      })
      .finally(() => {
        if (active) setIsResolvingNew(false);
      });
    return () => {
      active = false;
    };
  }, [newAccountNumber, newBankCode]);

  const selectedBankName =
    banks.find((b) => b.code === selectedBankCode)?.name || selectedBankCode;
  const newBankName =
    banks.find((b) => b.code === newBankCode)?.name || newBankCode;

  const numAmount = parseInt(withdrawAmount.replace(/\D/g, ""), 10) || 0;
  const transferFee = 0;
  const totalDeducted = numAmount > 0 ? numAmount + transferFee : 0;
  const balanceAfter = Math.max(0, liveBalance - totalDeducted);

  const handleStartWithdraw = async () => {
    if (numAmount < 500) {
      toast.error("Minimum withdrawal amount is ₦500.");
      return;
    }
    if (totalDeducted > liveBalance) {
      toast.error("Insufficient withdrawable balance.");
      return;
    }
    if (!selectedSavedBankId) {
      const clean = accountNumber.replace(/\D/g, "");
      if (clean.length === 10 && resolvedName) {
        setNewBankCode(selectedBankCode);
        setNewAccountNumber(clean);
        setNewResolvedName(resolvedName);
        setNewResolvedOwnership(resolvedOwnership);
        if (/^\d{4}$/.test(withdrawPin.trim())) {
          setPinDigits(withdrawPin.trim().split(""));
        }
        try {
          const res = await requestSecurityChallengeApi("BANK");
          setChallengeId(res.challengeId);
          setStep("confirm_pin");
          toast("Enter the 6-digit verification code sent to your email/phone to save this account.");
        } catch (err: unknown) {
          toast.error(
            err instanceof Error ? err.message : "Could not start bank verification challenge."
          );
        }
        return;
      }
      toast.error("Please add and verify a withdrawal bank account first.");
      return;
    }
    if (!/^(?:\d{4}|\d{6})$/.test(withdrawPin.trim())) {
      toast.error("Enter your 4 or 6-digit transaction PIN.");
      return;
    }

    setStep("processing");
    setFailureMessage("");

    try {
      const res = await requestArtisanWithdrawalApi({
        bankId: selectedSavedBankId,
        amount: nairaToKobo(numAmount),
        pin: withdrawPin.trim(),
      });
      setTransferReference((res as { reference?: string; id: string }).reference || res.id);
      setStep("sent");
      toast.success(`Withdrawal request for ₦${numAmount.toLocaleString()} submitted.`);
      void loadAccountData();
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Withdrawal could not be completed.";
      setFailureMessage(msg);
      setStep("failed");
      toast.error(msg);
    }
  };

  const handleContinueToPin = async () => {
    const clean = newAccountNumber.replace(/\D/g, "");
    if (clean.length !== 10 || !newResolvedName) {
      toast.error("Enter a valid 10-digit account number and wait for Paystack verification.");
      return;
    }
    try {
      const res = await requestSecurityChallengeApi("BANK");
      setChallengeId(res.challengeId);
      setStep("confirm_pin");
      toast.success("Verification code sent to your email/phone.");
    } catch (err: unknown) {
      toast.error(
        err instanceof Error ? err.message : "Could not initiate bank verification challenge."
      );
    }
  };

  const handleSaveBankAccount = async () => {
    const fullPin = pinDigits.join("");
    if (!/^(?:\d{4}|\d{6})$/.test(fullPin)) {
      toast.error("Enter your 4-digit transaction PIN.");
      return;
    }
    if (!/^\d{6}$/.test(challengeCode.trim())) {
      toast.error("Enter the 6-digit verification code.");
      return;
    }
    setIsSavingAccount(true);
    try {
      const saved = await saveBankBeneficiaryApi({
        bankCode: newBankCode,
        accountNumber: newAccountNumber.replace(/\D/g, ""),
        pin: fullPin,
        challengeId,
        code: challengeCode.trim(),
      });
      toast.success("Bank account verified and saved!");
      await loadAccountData();
      setSelectedSavedBankId(saved.id);
      setStep("account_added");
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : "Failed to save bank account.");
    } finally {
      setIsSavingAccount(false);
    }
  };

  return (
    <div className="max-w-5xl mx-auto py-6 px-4 sm:px-6 select-none animate-in fade-in duration-200">
      {/* ═══════════════════════════════════════════════════════════
          STATE 1: WITHDRAW FORM
          ═══════════════════════════════════════════════════════════ */}
      {step === "form" && (
        <div className="space-y-6">
          {/* Header */}
          <div className="flex items-center justify-between">
            <div>
              <button
                type="button"
                onClick={onBackToEarnings}
                className="inline-flex items-center gap-1.5 text-xs sm:text-sm font-semibold text-neutral-500 hover:text-neutral-900 mb-2 cursor-pointer transition-colors"
              >
                <svg className="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
                  <polyline points="15 18 9 12 15 6" />
                </svg>
                <span>Earnings</span>
              </button>
              <h1 className="text-2xl sm:text-3xl font-heading font-extrabold text-[#001B40] tracking-tight">
                Withdraw to bank
              </h1>
              <p className="text-xs sm:text-sm text-neutral-500 font-medium mt-0.5">
                Available balance ₦{liveBalance.toLocaleString()}
              </p>
            </div>

            <div className="flex items-center gap-1.5 bg-neutral-100 p-1 rounded-xl text-[11px] font-semibold text-neutral-600">
              <button
                type="button"
                onClick={() => setStep("add_account")}
                className="px-2.5 py-1 rounded-lg hover:bg-neutral-200 cursor-pointer"
              >
                + Add Account
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            {/* Left Form (8 cols) */}
            <div className="lg:col-span-8 bg-white rounded-3xl p-6 sm:p-8 border border-neutral-200/80 shadow-xs space-y-6">
              {/* Amount Input */}
              <div className="space-y-2">
                <label className="block text-xs font-bold text-[#0F1115]">
                  Amount
                </label>
                <div className="relative">
                  <span className="absolute left-4 top-1/2 -translate-y-1/2 text-sm font-bold text-neutral-400">
                    ₦
                  </span>
                  <input
                    type="text"
                    value={withdrawAmount}
                    onChange={(e) => setWithdrawAmount(e.target.value)}
                    placeholder="500"
                    className="w-full pl-9 pr-4 py-3 rounded-xl border border-neutral-200 text-sm font-bold text-[#001B40] focus:outline-none focus:ring-2 focus:ring-[#001B40]"
                  />
                </div>
                <p className="text-[11px] text-neutral-400">
                  Minimum ₦500 · ₦0 platform withdrawal fee
                </p>

                {/* Amount shortcut chips */}
                <div className="flex flex-wrap gap-2 pt-1">
                  {["5,000", "10,000", "20,000"].map((amt) => (
                    <button
                      key={amt}
                      type="button"
                      onClick={() => setWithdrawAmount(amt)}
                      className="px-3.5 py-1.5 rounded-full text-xs font-semibold bg-neutral-100 text-neutral-700 hover:bg-neutral-200 transition-colors cursor-pointer"
                    >
                      ₦{amt}
                    </button>
                  ))}
                  {liveBalance > transferFee && (
                    <button
                      type="button"
                      onClick={() => setWithdrawAmount(Math.max(0, liveBalance - transferFee).toLocaleString())}
                      className="px-3.5 py-1.5 rounded-full text-xs font-semibold bg-[#EBF1F7] text-[#001B40] hover:bg-blue-100 transition-colors cursor-pointer"
                    >
                      Withdraw all
                    </button>
                  )}
                </div>
              </div>

              {/* Saved Payout Account Selector */}
              {savedAccounts.length > 0 && (
                <div className="space-y-2">
                  <label className="block text-xs font-bold text-[#0F1115]">
                    Saved payout account
                  </label>
                  <select
                    value={selectedSavedBankId}
                    onChange={(e) => {
                      const acct = savedAccounts.find((a) => a.id === e.target.value);
                      setSelectedSavedBankId(e.target.value);
                      if (acct) {
                        setSelectedBankCode(acct.bankCode);
                        setAccountNumber(`••••••${acct.last4}`);
                        setResolvedName(acct.accountName);
                        setResolvedOwnership(
                          (acct as WithdrawalBeneficiary & { ownershipStatus?: string }).ownershipStatus ||
                            "MATCHED"
                        );
                      }
                    }}
                    className="w-full px-4 py-3 rounded-xl border border-neutral-200 text-xs sm:text-sm font-semibold text-neutral-900 focus:outline-none focus:ring-2 focus:ring-[#001B40] bg-white"
                  >
                    {savedAccounts.map((acct) => {
                      const bName = banks.find((b) => b.code === acct.bankCode)?.name || acct.bankCode;
                      return (
                        <option key={acct.id} value={acct.id}>
                          {acct.accountName} — {bName} (•••• {acct.last4})
                        </option>
                      );
                    })}
                  </select>
                </div>
              )}

              {/* Bank Selector */}
              <div className="space-y-2">
                <label className="block text-xs font-bold text-[#0F1115]">
                  Bank
                </label>
                <select
                  value={selectedBankCode}
                  onChange={(e) => {
                    setSelectedBankCode(e.target.value);
                    setSelectedSavedBankId("");
                  }}
                  className="w-full px-4 py-3 rounded-xl border border-neutral-200 text-xs sm:text-sm font-semibold text-neutral-900 focus:outline-none focus:ring-2 focus:ring-[#001B40] bg-white"
                >
                  {banks.map((b) => (
                    <option key={b.code} value={b.code}>
                      {b.name}
                    </option>
                  ))}
                </select>
              </div>

              {/* Account Number Input */}
              <div className="space-y-2">
                <label className="block text-xs font-bold text-[#0F1115]">
                  Account number
                </label>
                <input
                  type="text"
                  maxLength={10}
                  value={accountNumber}
                  onChange={(e) => {
                    setSelectedSavedBankId("");
                    setAccountNumber(e.target.value.replace(/\D/g, ""));
                  }}
                  placeholder="Enter 10-digit NUBAN"
                  className="w-full px-4 py-3 rounded-xl border border-neutral-200 text-xs sm:text-sm font-semibold text-neutral-900 focus:outline-none focus:ring-2 focus:ring-[#001B40]"
                />
                <p className="text-[11px] text-neutral-400">
                  {isResolvingMain ? "Resolving via Paystack..." : "10 digits"}
                </p>
              </div>

              {/* Verified Account Match Card */}
              {resolvedName && (
                <div className="p-4 rounded-2xl bg-emerald-50 border border-emerald-200/80 flex items-center gap-3">
                  <div className="w-8 h-8 rounded-full bg-emerald-100 text-emerald-800 flex items-center justify-center shrink-0">
                    <svg className="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3">
                      <polyline points="20 6 9 17 4 12" />
                    </svg>
                  </div>
                  <div>
                    <h4 className="font-heading font-extrabold text-xs sm:text-sm text-emerald-950">
                      {resolvedName}
                    </h4>
                    <p className="text-[11px] text-emerald-800/90">
                      {selectedBankName} · {accountNumber}
                      {resolvedOwnership ? ` · ${resolvedOwnership}` : ""}
                    </p>
                  </div>
                </div>
              )}

              {/* Transaction PIN */}
              <div className="space-y-2">
                <label className="block text-xs font-bold text-[#0F1115]">
                  Transaction PIN
                </label>
                <input
                  type="password"
                  maxLength={6}
                  value={withdrawPin}
                  onChange={(e) => setWithdrawPin(e.target.value.replace(/\D/g, ""))}
                  placeholder="Enter 4-digit transaction PIN"
                  className="w-full px-4 py-3 rounded-xl border border-neutral-200 text-xs sm:text-sm font-semibold text-neutral-900 focus:outline-none focus:ring-2 focus:ring-[#001B40]"
                />
              </div>

              {/* Blue Security Notice Card */}
              <div className="p-4 rounded-2xl bg-[#EBF1F7]/70 border border-[#CBDCE9] flex items-start gap-3">
                <svg className="w-5 h-5 text-[#001B40] shrink-0 mt-0.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <circle cx="12" cy="12" r="10" />
                  <line x1="12" y1="16" x2="12" y2="12" />
                  <line x1="12" y1="8" x2="12.01" y2="8" />
                </svg>
                <p className="text-xs text-[#001B40] leading-relaxed">
                  Withdrawals go only to accounts in your own name. Names that do not match your verified identity are blocked automatically.
                </p>
              </div>
            </div>

            {/* Right Summary Card (4 cols) */}
            <div className="lg:col-span-4 bg-white rounded-3xl p-6 border border-neutral-200/80 shadow-xs space-y-5 lg:sticky lg:top-24">
              <h3 className="font-heading font-extrabold text-base text-[#001B40]">
                Summary
              </h3>

              <div className="space-y-3 text-xs sm:text-sm">
                <div className="flex items-center justify-between text-neutral-600">
                  <span>Amount</span>
                  <span className="font-bold text-[#0F1115]">₦{numAmount.toLocaleString()}</span>
                </div>
                <div className="flex items-center justify-between text-neutral-600">
                  <span>Transfer fee</span>
                  <span className="font-bold text-[#0F1115]">₦{transferFee}</span>
                </div>
                <div className="pt-2 border-t border-neutral-100 flex items-center justify-between text-neutral-600 font-semibold">
                  <span>Total deducted</span>
                  <span className="text-[#001B40]">₦{totalDeducted.toLocaleString()}</span>
                </div>
                <div className="pt-2 border-t border-neutral-100 flex items-center justify-between font-bold text-sm">
                  <span className="text-neutral-500">Balance after</span>
                  <span className="text-[#001B40]">₦{balanceAfter.toLocaleString()}</span>
                </div>
              </div>

              <div className="space-y-2 pt-2">
                <button
                  type="button"
                  onClick={handleStartWithdraw}
                  className="w-full py-3.5 rounded-xl bg-[#001B40] hover:bg-[#074292] text-white text-xs sm:text-sm font-bold transition-all shadow-xs cursor-pointer"
                >
                  Withdraw ₦{totalDeducted.toLocaleString()}
                </button>
                <p className="text-[11px] text-center text-neutral-400">
                  Verified via Paystack &amp; your transaction PIN
                </p>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ═══════════════════════════════════════════════════════════
          STATE 2: WITHDRAWAL PROCESSING
          ═══════════════════════════════════════════════════════════ */}
      {step === "processing" && (
        <div className="max-w-md mx-auto my-12 bg-white rounded-3xl p-8 border border-neutral-200/80 shadow-lg text-center space-y-6">
          <div className="w-16 h-16 rounded-full border-4 border-neutral-100 border-t-[#001B40] animate-spin mx-auto" />
          <div className="space-y-1.5">
            <h2 className="text-xl font-heading font-extrabold text-[#001B40]">
              Withdrawal processing
            </h2>
            <p className="text-xs text-neutral-500 leading-relaxed max-w-sm mx-auto">
              Submitting your payout request to Paystack. We will notify you as soon as your bank confirms.
            </p>
          </div>
          <div className="divide-y divide-neutral-100 text-xs py-2 bg-neutral-50 rounded-2xl px-4">
            <div className="py-2.5 flex items-center justify-between">
              <span className="text-neutral-400">Amount</span>
              <span className="font-bold text-[#0F1115]">₦{numAmount.toLocaleString()}</span>
            </div>
            <div className="py-2.5 flex items-center justify-between">
              <span className="text-neutral-400">Bank</span>
              <span className="font-bold text-[#0F1115]">{selectedBankName}</span>
            </div>
            <div className="py-2.5 flex items-center justify-between">
              <span className="text-neutral-400">Account</span>
              <span className="font-bold text-[#0F1115]">•••• {accountNumber.slice(-4)}</span>
            </div>
          </div>
        </div>
      )}

      {/* ═══════════════════════════════════════════════════════════
          STATE 3: WITHDRAWAL SENT
          ═══════════════════════════════════════════════════════════ */}
      {step === "sent" && (
        <div className="max-w-md mx-auto my-12 bg-white rounded-3xl p-8 border border-neutral-200/80 shadow-lg text-center space-y-6">
          <div className="w-16 h-16 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 flex items-center justify-center mx-auto">
            <svg className="w-8 h-8" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3">
              <polyline points="20 6 9 17 4 12" />
            </svg>
          </div>
          <div className="space-y-1.5">
            <h2 className="text-xl font-heading font-extrabold text-[#001B40]">
              Withdrawal submitted
            </h2>
            <p className="text-xs text-neutral-500 leading-relaxed max-w-sm mx-auto">
              Your withdrawal has been queued for Paystack payout transfer.
            </p>
          </div>
          <div className="divide-y divide-neutral-100 text-xs py-2 bg-neutral-50 rounded-2xl px-4 text-left">
            <div className="py-2.5 flex items-center justify-between">
              <span className="text-neutral-400">Amount</span>
              <span className="font-bold text-[#0F1115]">₦{numAmount.toLocaleString()}</span>
            </div>
            <div className="py-2.5 flex items-center justify-between">
              <span className="text-neutral-400">Transfer fee</span>
              <span className="font-bold text-[#0F1115]">₦{transferFee}</span>
            </div>
            <div className="py-2.5 flex items-center justify-between">
              <span className="text-neutral-400">Bank</span>
              <span className="font-bold text-[#0F1115]">{selectedBankName}</span>
            </div>
            <div className="py-2.5 flex items-center justify-between">
              <span className="text-neutral-400">Account</span>
              <span className="font-bold text-[#0F1115]">•••• {accountNumber.slice(-4)}</span>
            </div>
            <div className="py-2.5 flex items-center justify-between">
              <span className="text-neutral-400">Reference</span>
              <span className="font-bold text-[#001B40]">{transferReference}</span>
            </div>
          </div>
          <div className="flex items-center gap-3 pt-2">
            <button
              type="button"
              onClick={onBackToHome}
              className="flex-1 py-3 rounded-xl border border-neutral-300 hover:bg-neutral-50 text-xs sm:text-sm font-bold text-[#001B40] transition-colors cursor-pointer"
            >
              Back to home
            </button>
            <button
              type="button"
              onClick={onBackToEarnings}
              className="flex-1 py-3 rounded-xl bg-[#001B40] hover:bg-[#074292] text-white text-xs sm:text-sm font-bold transition-all shadow-xs cursor-pointer"
            >
              Back to earnings
            </button>
          </div>
        </div>
      )}

      {/* ═══════════════════════════════════════════════════════════
          STATE 4: WITHDRAWAL FAILED
          ═══════════════════════════════════════════════════════════ */}
      {step === "failed" && (
        <div className="max-w-md mx-auto my-12 bg-white rounded-3xl p-8 border border-neutral-200/80 shadow-lg text-center space-y-6">
          <div className="w-16 h-16 rounded-full bg-red-50 text-red-600 border border-red-200 flex items-center justify-center mx-auto">
            <svg className="w-8 h-8" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
              <circle cx="12" cy="12" r="10" />
              <line x1="12" y1="8" x2="12" y2="12" />
              <line x1="12" y1="16" x2="12.01" y2="16" />
            </svg>
          </div>
          <div className="space-y-1.5">
            <h2 className="text-xl font-heading font-extrabold text-[#001B40]">
              Withdrawal could not be completed
            </h2>
            <p className="text-xs text-neutral-500 leading-relaxed max-w-sm mx-auto">
              {failureMessage || "We stopped the transfer and left your balance unchanged."}
            </p>
          </div>
          <div className="divide-y divide-neutral-100 text-xs py-2 bg-neutral-50 rounded-2xl px-4 text-left">
            <div className="py-2.5 flex items-center justify-between">
              <span className="text-neutral-400">Amount</span>
              <span className="font-bold text-[#0F1115]">₦{numAmount.toLocaleString()}</span>
            </div>
            {resolvedName && (
              <div className="py-2.5 flex items-center justify-between">
                <span className="text-neutral-400">Account name</span>
                <span className="font-bold text-[#001B40]">{resolvedName}</span>
              </div>
            )}
          </div>
          <div className="flex items-center gap-3 pt-2">
            <button
              type="button"
              onClick={onBackToEarnings}
              className="flex-1 py-3 rounded-xl border border-neutral-300 hover:bg-neutral-50 text-xs sm:text-sm font-bold text-[#001B40] transition-colors cursor-pointer"
            >
              Back to earnings
            </button>
            <button
              type="button"
              onClick={() => setStep("form")}
              className="flex-1 py-3 rounded-xl bg-[#001B40] hover:bg-[#074292] text-white text-xs sm:text-sm font-bold transition-all shadow-xs cursor-pointer"
            >
              Try again
            </button>
          </div>
        </div>
      )}

      {/* ═══════════════════════════════════════════════════════════
          STATE 5: ADD A WITHDRAWAL ACCOUNT
          ═══════════════════════════════════════════════════════════ */}
      {step === "add_account" && (
        <div className="space-y-6">
          <div>
            <button
              type="button"
              onClick={() => setStep("form")}
              className="inline-flex items-center gap-1.5 text-xs sm:text-sm font-semibold text-neutral-500 hover:text-neutral-900 mb-2 cursor-pointer transition-colors"
            >
              <svg className="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
                <polyline points="15 18 9 12 15 6" />
              </svg>
              <span>Withdraw</span>
            </button>
            <h1 className="text-2xl sm:text-3xl font-heading font-extrabold text-[#001B40] tracking-tight">
              Add a withdrawal account
            </h1>
            <p className="text-xs sm:text-sm text-neutral-500 font-medium mt-0.5">
              Payouts can only go to an account in your verified name
            </p>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            <div className="lg:col-span-8 bg-white rounded-3xl p-6 sm:p-8 border border-neutral-200/80 shadow-xs space-y-6">
              <div className="space-y-2">
                <label className="block text-xs font-bold text-[#0F1115]">Bank</label>
                <select
                  value={newBankCode}
                  onChange={(e) => setNewBankCode(e.target.value)}
                  className="w-full px-4 py-3 rounded-xl border border-neutral-200 text-xs sm:text-sm font-semibold text-neutral-900 focus:outline-none focus:ring-2 focus:ring-[#001B40] bg-white"
                >
                  {banks.map((b) => (
                    <option key={b.code} value={b.code}>
                      {b.name}
                    </option>
                  ))}
                </select>
              </div>

              <div className="space-y-2">
                <label className="block text-xs font-bold text-[#0F1115]">Account number</label>
                <input
                  type="text"
                  maxLength={10}
                  value={newAccountNumber}
                  onChange={(e) => setNewAccountNumber(e.target.value.replace(/\D/g, ""))}
                  placeholder="Enter 10-digit NUBAN"
                  className="w-full px-4 py-3 rounded-xl border border-neutral-200 text-xs sm:text-sm font-semibold text-neutral-900 focus:outline-none focus:ring-2 focus:ring-[#001B40]"
                />
                <p className="text-[11px] text-neutral-400">
                  {isResolvingNew ? "Resolving account name via Paystack..." : "10-digit NUBAN"}
                </p>
              </div>

              {newResolvedName && (
                <div className="p-4 rounded-2xl bg-emerald-50 border border-emerald-200/80 flex items-center gap-3">
                  <div className="w-8 h-8 rounded-full bg-emerald-100 text-emerald-800 flex items-center justify-center shrink-0">
                    <svg className="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3">
                      <polyline points="20 6 9 17 4 12" />
                    </svg>
                  </div>
                  <div>
                    <h4 className="font-heading font-extrabold text-xs sm:text-sm text-emerald-950">
                      {newResolvedName}
                    </h4>
                    <p className="text-[11px] text-emerald-800/90">
                      {newResolvedOwnership || "Resolved via Paystack"}
                    </p>
                  </div>
                </div>
              )}

              <div className="flex items-center gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setStep("form")}
                  className="px-6 py-3 rounded-xl border border-neutral-300 text-xs sm:text-sm font-bold text-[#001B40] hover:bg-neutral-50 transition-colors cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={handleContinueToPin}
                  className="px-8 py-3 rounded-xl bg-[#001B40] hover:bg-[#074292] text-white text-xs sm:text-sm font-bold transition-all shadow-xs cursor-pointer"
                >
                  Continue
                </button>
              </div>
            </div>

            <div className="lg:col-span-4 bg-white rounded-3xl p-6 border border-neutral-200/80 shadow-xs space-y-3">
              <h3 className="font-heading font-extrabold text-base text-[#001B40]">
                Why we check the name
              </h3>
              <p className="text-xs text-neutral-600 leading-relaxed">
                To protect your earnings, BlueFixx only pays into accounts in the same name as your verified ID. You can save up to 3 accounts.
              </p>
            </div>
          </div>
        </div>
      )}

      {/* ═══════════════════════════════════════════════════════════
          STATE 6: CONFIRM PIN & CHALLENGE OTP
          ═══════════════════════════════════════════════════════════ */}
      {step === "confirm_pin" && (
        <div className="space-y-6">
          <div>
            <button
              type="button"
              onClick={() => setStep("add_account")}
              className="inline-flex items-center gap-1.5 text-xs sm:text-sm font-semibold text-neutral-500 hover:text-neutral-900 mb-2 cursor-pointer transition-colors"
            >
              <svg className="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
                <polyline points="15 18 9 12 15 6" />
              </svg>
              <span>Back</span>
            </button>
            <h1 className="text-2xl sm:text-3xl font-heading font-extrabold text-[#001B40] tracking-tight">
              Add a withdrawal account
            </h1>
          </div>

          <div className="max-w-md mx-auto pt-4 sm:pt-8">
            <div className="bg-white rounded-3xl p-7 sm:p-9 border border-neutral-200/80 shadow-xs text-center space-y-6">
              <div className="w-14 h-14 rounded-full bg-neutral-100 flex items-center justify-center text-neutral-700 mx-auto">
                <svg className="w-7 h-7" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <path d="M3 21h18M3 10h18M5 10v11M9 10v11M15 10v11M19 10v11M12 2l10 5H2l10-5z" />
                </svg>
              </div>

              <div className="space-y-1.5">
                <h3 className="font-heading font-extrabold text-lg sm:text-xl text-[#0F1115]">
                  Enter your transaction PIN
                </h3>
                <p className="font-sans text-xs sm:text-sm text-neutral-500">
                  Confirm adding {newBankName} •••• {newAccountNumber.slice(-4)} ({newResolvedName}).
                </p>
              </div>

              {/* 4 PIN Boxes */}
              <div className="flex justify-center items-center gap-3">
                {[0, 1, 2, 3].map((index) => (
                  <input
                    key={index}
                    id={`pin-box-${index}`}
                    type="password"
                    maxLength={1}
                    value={pinDigits[index]}
                    onChange={(e) => {
                      const val = e.target.value.replace(/\D/g, "");
                      const next = [...pinDigits];
                      next[index] = val;
                      setPinDigits(next);
                      if (val && index < 3) {
                        document.getElementById(`pin-box-${index + 1}`)?.focus();
                      }
                    }}
                    onKeyDown={(e) => {
                      if (e.key === "Backspace" && !pinDigits[index] && index > 0) {
                        document.getElementById(`pin-box-${index - 1}`)?.focus();
                      }
                    }}
                    className="w-12 h-14 text-center text-2xl font-bold rounded-2xl border-2 border-neutral-200 focus:border-[#001B40] focus:outline-none transition-all"
                  />
                ))}
              </div>

              {/* 6-digit Challenge Code */}
              <div className="space-y-1.5 text-left">
                <label className="block text-xs font-bold text-[#0F1115]">
                  Verification code (6 digits)
                </label>
                <input
                  type="text"
                  maxLength={6}
                  value={challengeCode}
                  onChange={(e) => setChallengeCode(e.target.value.replace(/\D/g, ""))}
                  placeholder="Enter 6-digit code"
                  className="w-full px-4 py-3 rounded-xl border border-neutral-200 text-xs sm:text-sm font-semibold text-neutral-900 focus:outline-none focus:ring-2 focus:ring-[#001B40]"
                />
              </div>

              <button
                type="button"
                disabled={isSavingAccount}
                onClick={handleSaveBankAccount}
                className="w-full py-3.5 rounded-xl bg-[#001B40] hover:bg-[#074292] text-white font-sans font-bold text-xs sm:text-sm shadow-xs transition-all cursor-pointer disabled:opacity-60"
              >
                {isSavingAccount ? "Verifying & Saving..." : "Add account"}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ═══════════════════════════════════════════════════════════
          STATE 7: ACCOUNT ADDED
          ═══════════════════════════════════════════════════════════ */}
      {step === "account_added" && (
        <div className="space-y-6">
          <div>
            <button
              type="button"
              onClick={onBackToEarnings}
              className="inline-flex items-center gap-1.5 text-xs sm:text-sm font-semibold text-neutral-500 hover:text-neutral-900 mb-2 cursor-pointer transition-colors"
            >
              <svg className="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
                <polyline points="15 18 9 12 15 6" />
              </svg>
              <span>Earnings</span>
            </button>
            <h1 className="text-2xl sm:text-3xl font-heading font-extrabold text-[#001B40] tracking-tight">
              Add a withdrawal account
            </h1>
          </div>

          <div className="max-w-md mx-auto pt-4 sm:pt-8">
            <div className="bg-white rounded-3xl p-7 sm:p-9 border border-neutral-200/80 shadow-xs text-center space-y-6">
              <div className="w-14 h-14 rounded-full bg-emerald-100 text-emerald-600 flex items-center justify-center mx-auto">
                <svg className="w-7 h-7" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3">
                  <polyline points="20 6 9 17 4 12" />
                </svg>
              </div>
              <div className="space-y-2">
                <h3 className="font-heading font-extrabold text-xl text-[#0F1115]">
                  Account added
                </h3>
                <p className="font-sans text-xs sm:text-sm text-neutral-500 leading-relaxed">
                  {newBankName} •••• {newAccountNumber.slice(-4)} ({newResolvedName}) is now saved for withdrawals.
                </p>
              </div>
              <div className="flex items-center gap-3 pt-2">
                <button
                  type="button"
                  onClick={onBackToEarnings}
                  className="flex-1 py-3.5 rounded-xl border border-neutral-300 hover:bg-neutral-50 text-xs sm:text-sm font-bold text-[#001B40] transition-colors cursor-pointer"
                >
                  Back to earnings
                </button>
                <button
                  type="button"
                  onClick={() => setStep("form")}
                  className="flex-1 py-3.5 rounded-xl bg-[#001B40] hover:bg-[#074292] text-white text-xs sm:text-sm font-bold transition-all shadow-xs cursor-pointer"
                >
                  Withdraw now
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
