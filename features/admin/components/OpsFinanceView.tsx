"use client";

import React, { useState, useMemo, useEffect, useCallback } from "react";
import { useSearchParams, useRouter } from "next/navigation";
import toast from "react-hot-toast";
import {
  AdminTransaction,
  AdminWithdrawal,
  AdminRefund,
  CommissionTierConfig,
  WalletLedgerEntry,
} from "../types";
import {
  getAdminFinanceOverviewApi,
  getAdminTransactionsApi,
  getAdminWithdrawalsQueueApi,
  getAdminRefundsQueueApi,
  getAdminWalletActivityApi,
  getAdminCommissionPolicyApi,
  patchAdminCommissionPolicyApi,
  exportAdminFinanceLedgerApi,
  decideWithdrawalDecisionApi,
  mapBackendTransactionToAdminTransaction,
  mapBackendWithdrawalToAdminWithdrawal,
  mapBackendRefundToAdminRefund,
  mapBackendWalletActivityToLedgerEntry,
  BackendFinanceOverviewResponse,
} from "@/lib/api/admin-finance";
import { forceReleaseEscrowApi, refundEscrowApi } from "@/lib/api/admin-jobs";
import { OpsTransactionDetailDrawer } from "./OpsTransactionDetailDrawer";
import {
  OpsTxForceReleaseModal,
  OpsTxRefundModal,
} from "./OpsTransactionActionModals";
import {
  OpsWithdrawalReviewModal,
  OpsBatchPayoutModal,
} from "./OpsWithdrawalModals";
import { OpsCommissionConfigModal } from "./OpsCommissionConfigModal";
import { OpsSecurityPinModal } from "./OpsSecurityPinModal";

export function OpsFinanceView() {
  const searchParams = useSearchParams();
  const router = useRouter();
  const currentTab = searchParams.get("tab") || "all";

  const [hasMounted, setHasMounted] = useState(false);
  useEffect(() => {
    setHasMounted(true);
  }, []);

  // ── Overview KPI & Trend State ─────────────────────────────────────────────
  const [overview, setOverview] = useState<BackendFinanceOverviewResponse | null>(null);
  const [isLoadingOverview, setIsLoadingOverview] = useState(true);

  // ── Tab 1: Transactions State ──────────────────────────────────────────────
  const [transactions, setTransactions] = useState<AdminTransaction[]>([]);
  const [isLoadingTx, setIsLoadingTx] = useState(true);
  const [txError, setTxError] = useState<string | null>(null);
  const [txCursor, setTxCursor] = useState<string | null>(null);
  const [isLoadingMoreTx, setIsLoadingMoreTx] = useState(false);
  const [txSearchQuery, setTxSearchQuery] = useState("");
  const [debouncedTxSearch, setDebouncedTxSearch] = useState("");
  const [txFilterStatus, setTxFilterStatus] = useState<string>("ALL");
  const [txFilterMethod, setTxFilterMethod] = useState<string>("ALL");
  const [showFailedPaymentsOnly, setShowFailedPaymentsOnly] = useState(false);

  // ── Tab 2: Withdrawals State ───────────────────────────────────────────────
  const [withdrawals, setWithdrawals] = useState<AdminWithdrawal[]>([]);
  const [isLoadingWd, setIsLoadingWd] = useState(true);
  const [wdError, setWdError] = useState<string | null>(null);
  const [wdCursor, setWdCursor] = useState<string | null>(null);
  const [isLoadingMoreWd, setIsLoadingMoreWd] = useState(false);
  const [selectedWithdrawalIds, setSelectedWithdrawalIds] = useState<string[]>([]);

  // ── Tab 3: Refunds State ───────────────────────────────────────────────────
  const [refunds, setRefunds] = useState<AdminRefund[]>([]);
  const [isLoadingRf, setIsLoadingRf] = useState(true);
  const [rfError, setRfError] = useState<string | null>(null);
  const [rfCursor, setRfCursor] = useState<string | null>(null);
  const [isLoadingMoreRf, setIsLoadingMoreRf] = useState(false);

  // ── Tab 4: Commission Policy State ─────────────────────────────────────────
  const [commissionConfig, setCommissionConfig] = useState<CommissionTierConfig>({
    standardCommissionPercent: 10,
    solarCommissionPercent: 7.5,
    apprenticeshipCommissionPercent: 5,
    withdrawalFlatFee: 100,
    categoryOverrides: [],
  });

  // ── Tab 5: Wallet Operations State ─────────────────────────────────────────
  const [walletLedger, setWalletLedger] = useState<WalletLedgerEntry[]>([]);
  const [isLoadingWallet, setIsLoadingWallet] = useState(true);
  const [walletError, setWalletError] = useState<string | null>(null);
  const [walletCursor, setWalletCursor] = useState<string | null>(null);
  const [isLoadingMoreWallet, setIsLoadingMoreWallet] = useState(false);
  const [walletSearchQuery, setWalletSearchQuery] = useState("");
  const [debouncedWalletSearch, setDebouncedWalletSearch] = useState("");
  const [walletSummary, setWalletSummary] = useState<{
    walletAvailableKobo?: string | number;
    walletReservedKobo?: string | number;
    escrowHeldKobo?: string | number;
  } | null>(null);

  // ── Modals & Drawers State ─────────────────────────────────────────────────
  const [selectedTxForDrawer, setSelectedTxForDrawer] = useState<AdminTransaction | null>(null);
  const [txForForceRelease, setTxForForceRelease] = useState<AdminTransaction | null>(null);
  const [txForRefund, setTxForRefund] = useState<AdminTransaction | null>(null);
  const [activeMenuTxId, setActiveMenuTxId] = useState<string | null>(null);

  const [selectedWdForReview, setSelectedWdForReview] = useState<AdminWithdrawal | null>(null);
  const [isBatchPayoutModalOpen, setIsBatchPayoutModalOpen] = useState(false);
  const [isCommissionModalOpen, setIsCommissionModalOpen] = useState(false);

  // ── PIN Security Authorization State ───────────────────────────────────────
  const [pendingPinAction, setPendingPinAction] = useState<{
    isOpen: boolean;
    title: string;
    description: string;
    actionLabel: string;
    onSuccess: () => void;
  }>({
    isOpen: false,
    title: "",
    description: "",
    actionLabel: "",
    onSuccess: () => {},
  });

  const requirePinAuth = (
    title: string,
    description: string,
    actionLabel: string,
    onSuccess: () => void
  ) => {
    setPendingPinAction({
      isOpen: true,
      title,
      description,
      actionLabel,
      onSuccess,
    });
  };

  // Debounce search query
  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedTxSearch(txSearchQuery.trim());
    }, 350);
    return () => clearTimeout(timer);
  }, [txSearchQuery]);

  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedWalletSearch(walletSearchQuery.trim());
    }, 350);
    return () => clearTimeout(timer);
  }, [walletSearchQuery]);

  // Reset filters when tab changes
  useEffect(() => {
    setSelectedWithdrawalIds([]);
  }, [currentTab]);

  const handleTabChange = (tab: string) => {
    if (tab === "all") {
      router.push("/ops/finance");
    } else {
      router.push(`/ops/finance?tab=${tab}`);
    }
  };

  // ── 1. Fetch Finance Overview (All tabs share this) ────────────────────────
  const fetchOverview = useCallback(async () => {
    try {
      setIsLoadingOverview(true);
      const data = await getAdminFinanceOverviewApi(30);
      setOverview(data);
    } catch (err) {
      console.error("Failed to fetch finance overview:", err);
    } finally {
      setIsLoadingOverview(false);
    }
  }, []);

  useEffect(() => {
    fetchOverview();
  }, [fetchOverview]);

  // ── 2. Fetch Transactions (Tab 1) ──────────────────────────────────────────
  const fetchTransactions = useCallback(async () => {
    try {
      setIsLoadingTx(true);
      setTxError(null);
      const params: Parameters<typeof getAdminTransactionsApi>[0] = {
        limit: 30,
      };
      if (debouncedTxSearch) params.q = debouncedTxSearch;
      if (showFailedPaymentsOnly) {
        params.status = "FAILED";
      } else if (txFilterStatus !== "ALL") {
        params.status = txFilterStatus;
      }
      if (txFilterMethod !== "ALL") {
        if (txFilterMethod.includes("Paystack") || txFilterMethod === "CARD") {
          params.method = "PAYSTACK";
        } else if (txFilterMethod.includes("Wallet")) {
          params.method = "WALLET";
        }
      }

      const res = await getAdminTransactionsApi(params);
      const mapped = (res.items || []).map(mapBackendTransactionToAdminTransaction);
      setTransactions(mapped);
      setTxCursor(res.nextCursor || null);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Failed to load transactions.";
      setTxError(msg);
      toast.error(msg);
    } finally {
      setIsLoadingTx(false);
    }
  }, [debouncedTxSearch, txFilterStatus, txFilterMethod, showFailedPaymentsOnly]);

  const handleLoadMoreTx = async () => {
    if (!txCursor || isLoadingMoreTx) return;
    try {
      setIsLoadingMoreTx(true);
      const params: Parameters<typeof getAdminTransactionsApi>[0] = {
        limit: 30,
        cursor: txCursor,
      };
      if (debouncedTxSearch) params.q = debouncedTxSearch;
      if (showFailedPaymentsOnly) {
        params.status = "FAILED";
      } else if (txFilterStatus !== "ALL") {
        params.status = txFilterStatus;
      }
      if (txFilterMethod !== "ALL") {
        if (txFilterMethod.includes("Paystack") || txFilterMethod === "CARD") {
          params.method = "PAYSTACK";
        } else if (txFilterMethod.includes("Wallet")) {
          params.method = "WALLET";
        }
      }

      const res = await getAdminTransactionsApi(params);
      const mapped = (res.items || []).map(mapBackendTransactionToAdminTransaction);
      setTransactions((prev) => [...prev, ...mapped]);
      setTxCursor(res.nextCursor || null);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Failed to load more transactions.";
      toast.error(msg);
    } finally {
      setIsLoadingMoreTx(false);
    }
  };

  useEffect(() => {
    if (currentTab === "all") {
      fetchTransactions();
    }
  }, [currentTab, fetchTransactions]);

  // ── 3. Fetch Withdrawals (Tab 2) ───────────────────────────────────────────
  const fetchWithdrawals = useCallback(async () => {
    try {
      setIsLoadingWd(true);
      setWdError(null);
      const res = await getAdminWithdrawalsQueueApi({ limit: 30 });
      const mapped = (res.items || []).map(mapBackendWithdrawalToAdminWithdrawal);
      setWithdrawals(mapped);
      setWdCursor(res.nextCursor || null);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Failed to load withdrawals queue.";
      setWdError(msg);
      toast.error(msg);
    } finally {
      setIsLoadingWd(false);
    }
  }, []);

  const handleLoadMoreWd = async () => {
    if (!wdCursor || isLoadingMoreWd) return;
    try {
      setIsLoadingMoreWd(true);
      const res = await getAdminWithdrawalsQueueApi({ limit: 30, cursor: wdCursor });
      const mapped = (res.items || []).map(mapBackendWithdrawalToAdminWithdrawal);
      setWithdrawals((prev) => [...prev, ...mapped]);
      setWdCursor(res.nextCursor || null);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Failed to load more withdrawals.";
      toast.error(msg);
    } finally {
      setIsLoadingMoreWd(false);
    }
  };

  useEffect(() => {
    if (currentTab === "withdrawals") {
      fetchWithdrawals();
    }
  }, [currentTab, fetchWithdrawals]);

  // ── 4. Fetch Refunds (Tab 3) ───────────────────────────────────────────────
  const fetchRefunds = useCallback(async () => {
    try {
      setIsLoadingRf(true);
      setRfError(null);
      const res = await getAdminRefundsQueueApi({ limit: 30 });
      const mapped = (res.items || []).map(mapBackendRefundToAdminRefund);
      setRefunds(mapped);
      setRfCursor(res.nextCursor || null);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Failed to load refunds.";
      setRfError(msg);
      toast.error(msg);
    } finally {
      setIsLoadingRf(false);
    }
  }, []);

  const handleLoadMoreRf = async () => {
    if (!rfCursor || isLoadingMoreRf) return;
    try {
      setIsLoadingMoreRf(true);
      const res = await getAdminRefundsQueueApi({ limit: 30, cursor: rfCursor });
      const mapped = (res.items || []).map(mapBackendRefundToAdminRefund);
      setRefunds((prev) => [...prev, ...mapped]);
      setRfCursor(res.nextCursor || null);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Failed to load more refunds.";
      toast.error(msg);
    } finally {
      setIsLoadingMoreRf(false);
    }
  };

  useEffect(() => {
    if (currentTab === "refunds") {
      fetchRefunds();
    }
  }, [currentTab, fetchRefunds]);

  const [withdrawalLimits, setWithdrawalLimits] = useState({
    enabled: true,
    minimum: 50000,
    maximum: 50000000,
    dailyMaximum: 100000000,
  });

  // ── 5. Fetch Commission Policy (Tab 4) ─────────────────────────────────────
  const fetchCommissionPolicy = useCallback(async () => {
    try {
      const policy = (await getAdminCommissionPolicyApi()) as any;
      const bp = policy.standard?.basisPoints ?? policy.standardBasisPoints;
      const standardPercent = bp ? bp / 100 : 10;
      const flatFee = policy.withdrawalPolicy?.flatFee
        ? Math.round(policy.withdrawalPolicy.flatFee / 100)
        : 0;
      if (policy.withdrawalPolicy) {
        setWithdrawalLimits({
          enabled: policy.withdrawalPolicy.enabled ?? true,
          minimum: Number(policy.withdrawalPolicy.minimum ?? 50000),
          maximum: Number(policy.withdrawalPolicy.maximum ?? 50000000),
          dailyMaximum: Number(policy.withdrawalPolicy.dailyMaximum ?? 100000000),
        });
      }
      const categoryOverrides = (policy.categoryOverrides || []).map((o: any) => ({
        trade: o.tradeId,
        percent: o.basisPoints / 100,
      }));

      setCommissionConfig({
        standardCommissionPercent: standardPercent,
        solarCommissionPercent: 7.5,
        apprenticeshipCommissionPercent: 5,
        withdrawalFlatFee: flatFee,
        categoryOverrides,
      });
    } catch (err) {
      console.error("Failed to load commission policy:", err);
    }
  }, []);

  useEffect(() => {
    if (currentTab === "revenue") {
      fetchCommissionPolicy();
    }
  }, [currentTab, fetchCommissionPolicy]);

  // ── 6. Fetch Wallet Activity (Tab 5) ───────────────────────────────────────
  const fetchWalletActivity = useCallback(async () => {
    try {
      setIsLoadingWallet(true);
      setWalletError(null);
      const params: Parameters<typeof getAdminWalletActivityApi>[0] = {
        limit: 30,
      };
      if (debouncedWalletSearch) params.q = debouncedWalletSearch;

      const res = await getAdminWalletActivityApi(params);
      const mapped = (res.items || []).map(mapBackendWalletActivityToLedgerEntry);
      setWalletLedger(mapped);
      setWalletCursor(res.nextCursor || null);
      setWalletSummary(res.summary ?? null);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Failed to load wallet ledger.";
      setWalletError(msg);
      toast.error(msg);
    } finally {
      setIsLoadingWallet(false);
    }
  }, [debouncedWalletSearch]);

  const handleLoadMoreWallet = async () => {
    if (!walletCursor || isLoadingMoreWallet) return;
    try {
      setIsLoadingMoreWallet(true);
      const params: Parameters<typeof getAdminWalletActivityApi>[0] = {
        limit: 30,
        cursor: walletCursor,
      };
      if (debouncedWalletSearch) params.q = debouncedWalletSearch;

      const res = await getAdminWalletActivityApi(params);
      const mapped = (res.items || []).map(mapBackendWalletActivityToLedgerEntry);
      setWalletLedger((prev) => [...prev, ...mapped]);
      setWalletCursor(res.nextCursor || null);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Failed to load more wallet entries.";
      toast.error(msg);
    } finally {
      setIsLoadingMoreWallet(false);
    }
  };

  useEffect(() => {
    if (currentTab === "wallet") {
      fetchWalletActivity();
    }
  }, [currentTab, fetchWalletActivity]);

  // ── Batch Withdrawals Selection ────────────────────────────────────────────
  const selectedWithdrawals = useMemo(() => {
    return withdrawals.filter((w) => selectedWithdrawalIds.includes(w.id));
  }, [withdrawals, selectedWithdrawalIds]);

  // ── Action Handlers ────────────────────────────────────────────────────────
  const handleForceReleaseConfirm = (tx: AdminTransaction, justification: string) => {
    requirePinAuth(
      "Authorize Force Escrow Release",
      `Releasing ₦${tx.workerEarnings.toLocaleString()} to ${tx.worker.name} requires Operations Admin PIN authorization.`,
      "Confirm Release",
      async () => {
        try {
          const bookingId = tx.job.id;
          await forceReleaseEscrowApi(bookingId, { reason: justification });
          toast.success(`Escrow released for ${tx.id}. Worker wallet credited.`);
          fetchTransactions();
          fetchOverview();
        } catch (err: unknown) {
          const msg = err instanceof Error ? err.message : "Force release request failed.";
          toast.error(msg);
        }
      }
    );
  };

  const handleRefundConfirm = (
    tx: AdminTransaction,
    refundAmount: number,
    splitPercent: number,
    reason: string
  ) => {
    requirePinAuth(
      "Authorize Escrow Refund",
      `Executing refund of ₦${refundAmount.toLocaleString()} to ${tx.customer.name} requires Operations Admin PIN authorization.`,
      "Confirm Refund",
      async () => {
        try {
          const bookingId = tx.job.id;
          await refundEscrowApi(bookingId, {
            reason,
            amountKobo: Math.round(refundAmount * 100),
          });
          toast.success(`Refund of ₦${refundAmount.toLocaleString()} processed for ${tx.id}.`);
          fetchTransactions();
          fetchOverview();
        } catch (err: unknown) {
          const msg = err instanceof Error ? err.message : "Refund request failed.";
          toast.error(msg);
        }
      }
    );
  };

  const handleSingleWithdrawalApprove = (wd: AdminWithdrawal) => {
    requirePinAuth(
      "Authorize Withdrawal Payout",
      `Releasing ₦${wd.amount.toLocaleString()} to ${wd.worker.name}'s ${wd.destinationBank.bankName} account requires Admin PIN.`,
      "Approve Payout",
      async () => {
        try {
          await decideWithdrawalDecisionApi(wd.id, {
            decision: "APPROVE",
            reason: "Payout approved by Operations Admin.",
          });
          toast.success(`Withdrawal ${wd.id} approved. Funds dispatched via NIBSS.`);
          fetchWithdrawals();
          fetchOverview();
        } catch (err: unknown) {
          const msg = err instanceof Error ? err.message : "Approval failed.";
          toast.error(msg);
        }
      }
    );
  };

  const handleSingleWithdrawalReject = async (wd: AdminWithdrawal, reason: string) => {
    try {
      await decideWithdrawalDecisionApi(wd.id, {
        decision: "REJECT",
        reason,
      });
      toast.error(`Withdrawal ${wd.id} rejected and funds returned to worker wallet.`);
      fetchWithdrawals();
      fetchOverview();
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Rejection failed.";
      toast.error(msg);
    }
  };

  const handleBatchPayoutConfirm = (batch: AdminWithdrawal[]) => {
    const total = batch.reduce((acc, w) => acc + w.amount, 0);
    requirePinAuth(
      "Authorize Batch Payout",
      `Executing consolidated batch release of ₦${total.toLocaleString()} across ${batch.length} worker accounts requires Admin PIN.`,
      "Disburse Batch",
      async () => {
        toast.loading(`Processing batch payout of ${batch.length} withdrawals...`, { id: "batch-payout" });
        let succeeded = 0;
        let failed = 0;

        for (const item of batch) {
          try {
            await decideWithdrawalDecisionApi(item.id, {
              decision: "APPROVE",
              reason: "Consolidated batch payout authorized by Operations Admin.",
            });
            succeeded++;
          } catch (err) {
            console.error(`Failed to approve withdrawal ${item.id}:`, err);
            failed++;
          }
        }

        setSelectedWithdrawalIds([]);
        fetchWithdrawals();
        fetchOverview();

        if (failed === 0) {
          toast.success(`All ${succeeded} withdrawals in batch approved successfully!`, { id: "batch-payout" });
        } else {
          toast.success(`Batch processed: ${succeeded} succeeded, ${failed} failed.`, { id: "batch-payout" });
        }
      }
    );
  };

  const handleCommissionSave = async (newCfg: CommissionTierConfig) => {
    try {
      await patchAdminCommissionPolicyApi({
        standardBasisPoints: Math.round(newCfg.standardCommissionPercent * 100),
        categoryOverrides: (newCfg.categoryOverrides || []).map((o) => ({
          tradeId: o.trade,
          basisPoints: Math.round(o.percent * 100),
        })),
        withdrawal: {
          enabled: withdrawalLimits.enabled,
          minimum: withdrawalLimits.minimum,
          maximum: withdrawalLimits.maximum,
          dailyMaximum: withdrawalLimits.dailyMaximum,
          flatFee: Math.round(newCfg.withdrawalFlatFee * 100),
        },
      });
      setCommissionConfig(newCfg);
      toast.success("Platform commission tiers updated successfully.");
      setIsCommissionModalOpen(false);
      fetchCommissionPolicy();
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Failed to update commission policy.";
      toast.error(msg);
    }
  };

  const handleExportLedger = async () => {
    try {
      toast.loading("Generating finance ledger CSV...", { id: "export-ledger" });
      const blob = await exportAdminFinanceLedgerApi();
      const downloadBlob = blob instanceof Blob ? blob : new Blob([blob], { type: "text/csv;charset=utf-8;" });
      const url = URL.createObjectURL(downloadBlob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `bluefixx_finance_ledger_${Date.now()}.csv`;
      a.click();
      URL.revokeObjectURL(url);
      toast.success("Ledger exported to CSV.", { id: "export-ledger" });
    } catch (err) {
      console.error("Failed to export ledger:", err);
      // Fallback: export currently loaded transactions if backend export route is pending
      const csv = transactions
        .map(
          (t) =>
            `"${t.id}","${t.customer.name}","${t.worker.name}","${t.job.id}",${t.grossAmount},${t.platformFee},${t.workerEarnings},"${t.method}","${t.status}","${t.date}"`
        )
        .join("\n");
      const blob = new Blob(
        ["Tx ID,Customer,Worker,Job,Gross,Platform Fee,Worker Earnings,Method,Status,Date\n" + csv],
        { type: "text/csv;charset=utf-8;" }
      );
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `bluefixx_finance_${currentTab}_${Date.now()}.csv`;
      a.click();
      URL.revokeObjectURL(url);
      toast.success("Ledger exported to CSV.", { id: "export-ledger" });
    }
  };

  // Safe numerical calculations from overview
  const grossVolumeNaira = overview?.grossVolumeKobo
    ? Math.round(Number(overview.grossVolumeKobo) / 100)
    : 0;
  const platformFeeNaira = overview?.platformFeeKobo
    ? Math.round(Number(overview.platformFeeKobo) / 100)
    : 0;
  const workerEarningsNaira = overview?.workerEarningsKobo
    ? Math.round(Number(overview.workerEarningsKobo) / 100)
    : 0;
  const pendingEscrowNaira = overview?.pendingEscrowKobo
    ? Math.round(Number(overview.pendingEscrowKobo) / 100)
    : 0;
  const walletLiquidityNaira = overview?.walletLiquidityKobo
    ? Math.round(Number(overview.walletLiquidityKobo) / 100)
    : 0;
  const walletReservedNaira = overview?.walletReservedKobo
    ? Math.round(Number(overview.walletReservedKobo) / 100)
    : 0;
  const disputedAndFailedCount = (overview?.disputedCount ?? 0) + (overview?.failedPaymentsCount ?? 0);

  // Wallet tab summary (falls back to the finance overview when absent)
  const walletReservedDisplay =
    walletSummary?.walletReservedKobo != null
      ? Math.round(Number(walletSummary.walletReservedKobo) / 100)
      : walletReservedNaira;
  const escrowHeldDisplay =
    walletSummary?.escrowHeldKobo != null
      ? Math.round(Number(walletSummary.escrowHeldKobo) / 100)
      : pendingEscrowNaira;
  const walletAvailableDisplay =
    walletSummary?.walletAvailableKobo != null
      ? Math.round(Number(walletSummary.walletAvailableKobo) / 100)
      : walletLiquidityNaira;

  // Revenue trend chart geometry derived from the overview trend series
  const trendData = useMemo(() => {
    const items = overview?.trend ?? [];
    if (items.length === 0) return null;
    const width = 500;
    const height = 120;
    const pad = 8;
    const gross = items.map((t) => Number(t.grossKobo || 0) / 100);
    const fee = items.map((t) => Number(t.feeKobo || 0) / 100);
    const max = Math.max(...gross, ...fee, 1);
    const stepX = items.length > 1 ? width / (items.length - 1) : 0;
    const toY = (v: number) => height - pad - (v / max) * (height - pad * 2);
    const grossPoints = items
      .map((_, i) => `${(i * stepX).toFixed(1)},${toY(gross[i]).toFixed(1)}`)
      .join(" ");
    const feePoints = items
      .map((_, i) => `${(i * stepX).toFixed(1)},${toY(fee[i]).toFixed(1)}`)
      .join(" ");
    return {
      grossPoints,
      feePoints,
      areaPoints: `0,${height} ${grossPoints} ${width},${height}`,
    };
  }, [overview]);

  // Tab Badge counts
  const pendingWithdrawalsCount = withdrawals.filter(
    (w) => w.status === "PENDING" || w.status === "FLAGGED"
  ).length;
  const pendingRefundsCount = refunds.filter((r) => r.status === "Pending").length;

  return (
    <div className="space-y-6">
      {/* Top Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-neutral-900">Transactions & finance</h1>
          <p className="text-xs text-neutral-500 mt-0.5">
            Customer payment, Bluefixx platform fee and worker earnings appear separately on every row — they can never exist apart.
          </p>
        </div>

        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={handleExportLedger}
            className="px-3.5 py-2 text-xs font-bold bg-[#001B40] text-white rounded-xl hover:bg-neutral-800 transition-colors flex items-center gap-1.5 shadow-xs"
          >
            <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4" />
            </svg>
            Export ledger
          </button>
        </div>
      </div>

      {/* Tabs Navigation */}
      <div className="bg-white rounded-3xl border border-neutral-200 shadow-xs overflow-hidden">
        <div className="border-b border-neutral-200 px-6 pt-3 flex gap-6 overflow-x-auto">
          {[
            { id: "all", label: "All transactions" },
            { id: "withdrawals", label: "Withdrawals", badge: pendingWithdrawalsCount },
            { id: "refunds", label: "Refunds", badge: pendingRefundsCount },
            { id: "revenue", label: "Platform revenue" },
            { id: "wallet", label: "Wallet activity" },
          ].map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => handleTabChange(tab.id)}
              className={`pb-3 text-xs font-bold border-b-2 flex items-center gap-1.5 transition-colors whitespace-nowrap ${
                currentTab === tab.id
                  ? "border-[#001B40] text-[#001B40]"
                  : "border-transparent text-neutral-500 hover:text-neutral-900"
              }`}
            >
              <span>{tab.label}</span>
              {tab.badge !== undefined && (
                <span
                  className={`px-1.5 py-0.2 rounded-full text-[10px] font-bold ${
                    tab.badge > 0 ? "bg-rose-100 text-rose-700" : "bg-neutral-100 text-neutral-600"
                  }`}
                >
                  {tab.badge}
                </span>
              )}
            </button>
          ))}
        </div>

        {/* TAB 1: ALL TRANSACTIONS */}
        {currentTab === "all" && (
          <div>
            {/* 6 KPI Metric Cards */}
            <div className="p-6 border-b border-neutral-100 bg-neutral-50/50">
              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
                <div className="p-3.5 bg-white rounded-2xl border border-neutral-200 shadow-xs">
                  <div className="text-[10px] font-bold text-neutral-400 uppercase">Gross Volume</div>
                  <div className="text-base font-extrabold text-neutral-900 mt-1">
                    {isLoadingOverview ? "..." : `₦${grossVolumeNaira.toLocaleString()}`}
                  </div>
                  <span className="text-[10px] text-emerald-600 font-medium">Across all jobs</span>
                </div>

                <div className="p-3.5 bg-white rounded-2xl border border-neutral-200 shadow-xs">
                  <div className="text-[10px] font-bold text-blue-700 uppercase">Platform Fee</div>
                  <div className="text-base font-extrabold text-blue-900 mt-1">
                    {isLoadingOverview ? "..." : `₦${platformFeeNaira.toLocaleString()}`}
                  </div>
                  <span className="text-[10px] text-blue-600 font-medium">Platform take</span>
                </div>

                <div className="p-3.5 bg-white rounded-2xl border border-neutral-200 shadow-xs">
                  <div className="text-[10px] font-bold text-emerald-700 uppercase">Worker Earnings</div>
                  <div className="text-base font-extrabold text-emerald-900 mt-1">
                    {isLoadingOverview ? "..." : `₦${workerEarningsNaira.toLocaleString()}`}
                  </div>
                  <span className="text-[10px] text-emerald-600 font-medium">Net share</span>
                </div>

                <div className="p-3.5 bg-white rounded-2xl border border-neutral-200 shadow-xs">
                  <div className="text-[10px] font-bold text-amber-700 uppercase">Pending Escrow</div>
                  <div className="text-base font-extrabold text-amber-900 mt-1">
                    {isLoadingOverview ? "..." : `₦${pendingEscrowNaira.toLocaleString()}`}
                  </div>
                  <span className="text-[10px] text-amber-600 font-medium">Held securely</span>
                </div>

                <div className="p-3.5 bg-white rounded-2xl border border-neutral-200 shadow-xs">
                  <div className="text-[10px] font-bold text-rose-700 uppercase">Disputed / Failed</div>
                  <div className="text-base font-extrabold text-rose-900 mt-1">
                    {isLoadingOverview ? "..." : disputedAndFailedCount}
                  </div>
                  <span className="text-[10px] text-rose-600 font-medium">Requires audit</span>
                </div>

                <div className="p-3.5 bg-white rounded-2xl border border-neutral-200 shadow-xs">
                  <div className="text-[10px] font-bold text-neutral-500 uppercase">Wallet Liquidity</div>
                  <div className="text-base font-extrabold text-neutral-900 mt-1">
                    {isLoadingOverview ? "..." : `₦${walletLiquidityNaira.toLocaleString()}`}
                  </div>
                  <span className="text-[10px] text-neutral-500 font-medium">Settled funds</span>
                </div>
              </div>
            </div>

            {/* Alert Banner: Failed Payments on Active Jobs */}
            {overview?.failedPaymentsCount !== undefined && overview.failedPaymentsCount > 0 && (
              <div className="mx-6 my-4 p-3.5 bg-amber-50/90 border border-amber-200 rounded-2xl flex items-center justify-between gap-4">
                <div className="flex items-center gap-3">
                  <span className="text-amber-600 text-lg">⚠️</span>
                  <div>
                    <div className="text-xs font-bold text-amber-900">
                      Failed payments on active jobs
                    </div>
                    <div className="text-[11px] text-amber-800">
                      Work may already be underway with no money held in escrow.
                    </div>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => setShowFailedPaymentsOnly((prev) => !prev)}
                  className="text-xs font-bold text-neutral-900 hover:underline shrink-0 flex items-center gap-1"
                >
                  <span>{showFailedPaymentsOnly ? "Clear filter" : `Filter to these (${overview.failedPaymentsCount})`}</span>
                  <span>→</span>
                </button>
              </div>
            )}

            {/* Filter Bar */}
            <div className="p-4 border-b border-neutral-100 flex flex-wrap items-center justify-between gap-3 bg-neutral-50/50">
              <div className="flex flex-wrap items-center gap-2.5 flex-1">
                <div className="relative min-w-[240px] max-w-sm flex-1">
                  <svg
                    className="w-4 h-4 text-neutral-400 absolute left-3 top-1/2 -translate-y-1/2"
                    fill="none"
                    stroke="currentColor"
                    viewBox="0 0 24 24"
                  >
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
                  </svg>
                  <input
                    type="text"
                    placeholder="Search by Tx ID, customer or worker..."
                    value={txSearchQuery}
                    onChange={(e) => setTxSearchQuery(e.target.value)}
                    className="w-full pl-9 pr-3 py-1.5 text-xs bg-white border border-neutral-200 rounded-xl focus:outline-hidden focus:ring-1 focus:ring-[#001B40]"
                  />
                </div>

                <select
                  value={txFilterStatus}
                  onChange={(e) => setTxFilterStatus(e.target.value)}
                  className="text-xs bg-white border border-neutral-200 rounded-xl px-3 py-1.5 text-neutral-700"
                >
                  <option value="ALL">All Statuses</option>
                  <option value="IN_ESCROW">In Escrow</option>
                  <option value="HOLDING">Holding</option>
                  <option value="RELEASED">Released</option>
                  <option value="DISPUTED">Disputed</option>
                  <option value="REFUNDED">Refunded</option>
                  <option value="FAILED">Failed</option>
                </select>

                <select
                  value={txFilterMethod}
                  onChange={(e) => setTxFilterMethod(e.target.value)}
                  className="text-xs bg-white border border-neutral-200 rounded-xl px-3 py-1.5 text-neutral-700"
                >
                  <option value="ALL">Payment Method</option>
                  <option value="Card — Paystack">Card — Paystack</option>
                  <option value="Bank transfer">Bank transfer</option>
                  <option value="Wallet balance">Wallet balance</option>
                </select>

                {(txSearchQuery || txFilterStatus !== "ALL" || txFilterMethod !== "ALL" || showFailedPaymentsOnly) && (
                  <button
                    type="button"
                    onClick={() => {
                      setTxSearchQuery("");
                      setTxFilterStatus("ALL");
                      setTxFilterMethod("ALL");
                      setShowFailedPaymentsOnly(false);
                    }}
                    className="text-xs font-semibold text-neutral-500 hover:text-neutral-900 px-2 py-1"
                  >
                    Reset filters
                  </button>
                )}
              </div>
            </div>

            {/* Error Banner */}
            {txError && (
              <div className="m-6 p-4 bg-rose-50 border border-rose-200 rounded-2xl flex items-center justify-between text-xs text-rose-800">
                <div className="flex items-center gap-2">
                  <span>⚠️</span>
                  <span>{txError}</span>
                </div>
                <button
                  type="button"
                  onClick={fetchTransactions}
                  className="px-3 py-1 bg-white border border-rose-300 font-bold rounded-lg hover:bg-rose-100"
                >
                  Retry
                </button>
              </div>
            )}

            {/* Transactions Table */}
            <div className="overflow-x-auto min-h-[360px] pb-16">
              <table className="w-full text-left text-xs">
                <thead className="bg-neutral-50/80 text-neutral-500 uppercase tracking-wider text-[11px] border-b border-neutral-200 font-semibold">
                  <tr>
                    <th className="py-3 px-4">Tx ID</th>
                    <th className="py-3 px-4">Customer</th>
                    <th className="py-3 px-4">Worker</th>
                    <th className="py-3 px-4">Job</th>
                    <th className="py-3 px-4">Gross Amount</th>
                    <th className="py-3 px-4">Platform Fee</th>
                    <th className="py-3 px-4">Worker Earnings</th>
                    <th className="py-3 px-4">Method</th>
                    <th className="py-3 px-4">Status</th>
                    <th className="py-3 px-4">Date</th>
                    <th className="py-3 px-4 text-right">Actions</th>
                  </tr>
                </thead>

                <tbody className="divide-y divide-neutral-100 text-neutral-800">
                  {isLoadingTx ? (
                    Array.from({ length: 6 }).map((_, i) => (
                      <tr key={`tx-skel-${i}`} className="animate-pulse">
                        <td className="py-3.5 px-4"><div className="h-4 bg-neutral-200 rounded-md w-16" /></td>
                        <td className="py-3.5 px-4"><div className="h-4 bg-neutral-200 rounded-md w-28" /></td>
                        <td className="py-3.5 px-4"><div className="h-4 bg-neutral-200 rounded-md w-24" /></td>
                        <td className="py-3.5 px-4"><div className="h-4 bg-neutral-200 rounded-md w-14" /></td>
                        <td className="py-3.5 px-4"><div className="h-4 bg-neutral-200 rounded-md w-20" /></td>
                        <td className="py-3.5 px-4"><div className="h-4 bg-neutral-200 rounded-md w-16" /></td>
                        <td className="py-3.5 px-4"><div className="h-4 bg-neutral-200 rounded-md w-20" /></td>
                        <td className="py-3.5 px-4"><div className="h-4 bg-neutral-200 rounded-md w-20" /></td>
                        <td className="py-3.5 px-4"><div className="h-4 bg-neutral-200 rounded-md w-16" /></td>
                        <td className="py-3.5 px-4"><div className="h-4 bg-neutral-200 rounded-md w-16" /></td>
                        <td className="py-3.5 px-4 text-right"><div className="h-4 bg-neutral-200 rounded-md w-8 ml-auto" /></td>
                      </tr>
                    ))
                  ) : transactions.length === 0 ? (
                    <tr>
                      <td colSpan={11} className="py-16 text-center text-neutral-400">
                        <div className="text-3xl mb-2">💳</div>
                        <div className="font-semibold text-neutral-700 text-sm">No transactions found</div>
                        <div className="text-xs text-neutral-400 mt-1">
                          Try adjusting your search query or filter parameters.
                        </div>
                      </td>
                    </tr>
                  ) : (
                    transactions.map((tx, index) => {
                      const isMenuOpen = activeMenuTxId === tx.id;
                      const openUpwards = index >= Math.max(0, transactions.length - 2);

                      return (
                        <tr
                          key={tx.id}
                          onClick={() => setSelectedTxForDrawer(tx)}
                          className="hover:bg-neutral-50/70 transition-colors cursor-pointer group"
                        >
                          <td className="py-3.5 px-4 font-mono font-bold text-[#001B40] group-hover:underline">
                            {tx.id}
                          </td>
                          <td className="py-3.5 px-4 font-semibold text-neutral-900">
                            {tx.customer.name}
                          </td>
                          <td className="py-3.5 px-4 text-neutral-700">
                            {tx.worker.name}
                            <span className="text-[10px] text-neutral-400 block font-normal">
                              {tx.worker.trade}
                            </span>
                          </td>
                          <td className="py-3.5 px-4 font-mono text-[#001B40]">{tx.job.id}</td>
                          <td className="py-3.5 px-4 font-extrabold text-neutral-900">
                            ₦{tx.grossAmount.toLocaleString()}
                          </td>
                          <td className="py-3.5 px-4 font-semibold text-blue-700">
                            ₦{tx.platformFee.toLocaleString()}
                          </td>
                          <td className="py-3.5 px-4 font-semibold text-emerald-700">
                            ₦{tx.workerEarnings.toLocaleString()}
                          </td>
                          <td className="py-3.5 px-4 text-neutral-600 whitespace-nowrap">{tx.method}</td>
                          <td className="py-3.5 px-4 whitespace-nowrap">
                            {tx.status === "IN_ESCROW" && (
                              <span className="inline-flex items-center whitespace-nowrap shrink-0 px-2 py-0.5 rounded-full text-[11px] font-semibold bg-blue-50 text-blue-700 border border-blue-200">
                                In Escrow
                              </span>
                            )}
                            {tx.status === "HOLDING" && (
                              <span className="inline-flex items-center whitespace-nowrap shrink-0 px-2 py-0.5 rounded-full text-[11px] font-semibold bg-amber-50 text-amber-700 border border-amber-200">
                                Holding
                              </span>
                            )}
                            {tx.status === "RELEASED" && (
                              <span className="inline-flex items-center whitespace-nowrap shrink-0 px-2 py-0.5 rounded-full text-[11px] font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200">
                                Released
                              </span>
                            )}
                            {tx.status === "DISPUTED" && (
                              <span className="inline-flex items-center whitespace-nowrap shrink-0 px-2 py-0.5 rounded-full text-[11px] font-semibold bg-rose-50 text-rose-700 border border-rose-200">
                                Disputed
                              </span>
                            )}
                            {tx.status === "REFUNDED" && (
                              <span className="inline-flex items-center whitespace-nowrap shrink-0 px-2 py-0.5 rounded-full text-[11px] font-semibold bg-neutral-100 text-neutral-600 border border-neutral-300">
                                Refunded
                              </span>
                            )}
                            {tx.status === "FAILED" && (
                              <span className="inline-flex items-center whitespace-nowrap shrink-0 px-2 py-0.5 rounded-full text-[11px] font-semibold bg-red-100 text-red-700 border border-red-300">
                                Failed
                              </span>
                            )}
                          </td>
                          <td className="py-3.5 px-4 text-neutral-500 whitespace-nowrap">{tx.date}</td>
                          <td
                            className="py-3.5 px-4 text-right relative"
                            onClick={(e) => e.stopPropagation()}
                          >
                            <button
                              type="button"
                              onClick={() => setActiveMenuTxId(isMenuOpen ? null : tx.id)}
                              className="p-1 rounded-lg text-neutral-400 hover:text-neutral-700 hover:bg-neutral-100"
                            >
                              <svg className="w-5 h-5" fill="currentColor" viewBox="0 0 20 20">
                                <path d="M6 10a2 2 0 11-4 0 2 2 0 014 0zM12 10a2 2 0 11-4 0 2 2 0 014 0zM16 12a2 2 0 100-4 2 2 0 000 4z" />
                              </svg>
                            </button>

                            {isMenuOpen && (
                              <>
                                <div className="fixed inset-0 z-30" onClick={() => setActiveMenuTxId(null)} />
                                <div
                                  className={`absolute right-4 w-48 bg-white rounded-2xl shadow-xl border border-neutral-200 py-1.5 z-40 text-left animate-in fade-in zoom-in-95 ${
                                    openUpwards ? "bottom-8 mb-1" : "top-full mt-1"
                                  }`}
                                >
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setSelectedTxForDrawer(tx);
                                      setActiveMenuTxId(null);
                                    }}
                                    className="w-full px-4 py-2 text-xs font-semibold text-neutral-800 hover:bg-neutral-50 flex items-center gap-2"
                                  >
                                    <span>🔍</span> Inspect Details
                                  </button>

                                  {tx.status === "IN_ESCROW" && (
                                    <button
                                      type="button"
                                      onClick={() => {
                                        setTxForForceRelease(tx);
                                        setActiveMenuTxId(null);
                                      }}
                                      className="w-full px-4 py-2 text-xs font-semibold text-emerald-700 hover:bg-emerald-50 flex items-center gap-2"
                                    >
                                      <span>💰</span> Force Release
                                    </button>
                                  )}

                                  {(tx.status === "IN_ESCROW" || tx.status === "HOLDING" || tx.status === "DISPUTED") && (
                                    <button
                                      type="button"
                                      onClick={() => {
                                        setTxForRefund(tx);
                                        setActiveMenuTxId(null);
                                      }}
                                      className="w-full px-4 py-2 text-xs font-semibold text-rose-700 hover:bg-rose-50 flex items-center gap-2"
                                    >
                                      <span>↩️</span> Issue Refund
                                    </button>
                                  )}
                                </div>
                              </>
                            )}
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>

              {/* Load More Pagination */}
              {txCursor && (
                <div className="p-4 border-t border-neutral-100 text-center">
                  <button
                    type="button"
                    onClick={handleLoadMoreTx}
                    disabled={isLoadingMoreTx}
                    className="px-4 py-2 text-xs font-bold text-[#001B40] bg-neutral-100 hover:bg-neutral-200 rounded-xl transition-colors disabled:opacity-50"
                  >
                    {isLoadingMoreTx ? "Loading more..." : "Load more transactions"}
                  </button>
                </div>
              )}
            </div>
          </div>
        )}

        {/* TAB 2: WITHDRAWALS & BATCH PAYOUTS */}
        {currentTab === "withdrawals" && (
          <div className="p-6 space-y-5">
            <div>
              <h2 className="text-lg font-bold text-neutral-900">Withdrawals</h2>
              <p className="text-xs text-neutral-500 mt-0.5">
                Payouts approved manually or automatically. Suspicious withdrawals require administrator sign-off before payout release.
              </p>
            </div>

            {/* Error Banner */}
            {wdError && (
              <div className="p-4 bg-rose-50 border border-rose-200 rounded-2xl flex items-center justify-between text-xs text-rose-800">
                <div className="flex items-center gap-2">
                  <span>⚠️</span>
                  <span>{wdError}</span>
                </div>
                <button
                  type="button"
                  onClick={fetchWithdrawals}
                  className="px-3 py-1 bg-white border border-rose-300 font-bold rounded-lg hover:bg-rose-100"
                >
                  Retry
                </button>
              </div>
            )}

            {/* Batch Selection Bar */}
            {selectedWithdrawalIds.length > 0 && (
              <div className="p-3.5 bg-[#001B40] text-white rounded-2xl flex items-center justify-between shadow-lg animate-in fade-in">
                <div className="flex items-center gap-3 text-xs">
                  <span className="font-bold">{selectedWithdrawalIds.length} withdrawals selected</span>
                  <span>•</span>
                  <span>
                    Total: ₦{selectedWithdrawals.reduce((a, b) => a + b.amount, 0).toLocaleString()}
                  </span>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setSelectedWithdrawalIds([])}
                    className="px-3 py-1 text-xs text-neutral-300 hover:text-white"
                  >
                    Deselect All
                  </button>
                  <button
                    type="button"
                    onClick={() => setIsBatchPayoutModalOpen(true)}
                    className="px-4 py-1.5 text-xs font-bold bg-emerald-500 hover:bg-emerald-600 text-white rounded-xl shadow-xs"
                  >
                    Authorize Batch Payout
                  </button>
                </div>
              </div>
            )}

            {/* Withdrawals Table */}
            <div className="border border-neutral-200 rounded-2xl overflow-hidden">
              <table className="w-full text-left text-xs">
                <thead className="bg-neutral-50 text-neutral-500 uppercase tracking-wider text-[11px] border-b border-neutral-200 font-semibold">
                  <tr>
                    <th className="py-3 px-4 w-10">
                      <input
                        type="checkbox"
                        checked={withdrawals.length > 0 && selectedWithdrawalIds.length === withdrawals.length}
                        onChange={() => {
                          if (selectedWithdrawalIds.length === withdrawals.length) {
                            setSelectedWithdrawalIds([]);
                          } else {
                            setSelectedWithdrawalIds(withdrawals.map((w) => w.id));
                          }
                        }}
                        className="rounded"
                      />
                    </th>
                    <th className="py-3 px-4">Worker</th>
                    <th className="py-3 px-4">Amount</th>
                    <th className="py-3 px-4">Requested</th>
                    <th className="py-3 px-4">Destination Bank</th>
                    <th className="py-3 px-4">Status</th>
                    <th className="py-3 px-4">Assigned Admin</th>
                    <th className="py-3 px-4 text-right">Actions</th>
                  </tr>
                </thead>

                <tbody className="divide-y divide-neutral-100 text-neutral-800">
                  {isLoadingWd ? (
                    Array.from({ length: 4 }).map((_, i) => (
                      <tr key={`wd-skel-${i}`} className="animate-pulse">
                        <td className="py-3.5 px-4"><div className="h-4 bg-neutral-200 rounded-md w-4" /></td>
                        <td className="py-3.5 px-4"><div className="h-4 bg-neutral-200 rounded-md w-32" /></td>
                        <td className="py-3.5 px-4"><div className="h-4 bg-neutral-200 rounded-md w-20" /></td>
                        <td className="py-3.5 px-4"><div className="h-4 bg-neutral-200 rounded-md w-20" /></td>
                        <td className="py-3.5 px-4"><div className="h-4 bg-neutral-200 rounded-md w-36" /></td>
                        <td className="py-3.5 px-4"><div className="h-4 bg-neutral-200 rounded-md w-16" /></td>
                        <td className="py-3.5 px-4"><div className="h-4 bg-neutral-200 rounded-md w-20" /></td>
                        <td className="py-3.5 px-4 text-right"><div className="h-4 bg-neutral-200 rounded-md w-16 ml-auto" /></td>
                      </tr>
                    ))
                  ) : withdrawals.length === 0 ? (
                    <tr>
                      <td colSpan={8} className="py-16 text-center text-neutral-400">
                        <div className="text-3xl mb-2">🏦</div>
                        <div className="font-semibold text-neutral-700 text-sm">No withdrawals in queue</div>
                        <div className="text-xs text-neutral-400 mt-1">
                          When workers request payouts, pending requests will appear here for audit and disbursement.
                        </div>
                      </td>
                    </tr>
                  ) : (
                    withdrawals.map((wd) => {
                      const isChecked = selectedWithdrawalIds.includes(wd.id);

                      return (
                        <tr key={wd.id} className="hover:bg-neutral-50/70">
                          <td className="py-3.5 px-4">
                            <input
                              type="checkbox"
                              checked={isChecked}
                              onChange={() => {
                                setSelectedWithdrawalIds((prev) =>
                                  prev.includes(wd.id) ? prev.filter((id) => id !== wd.id) : [...prev, wd.id]
                                );
                              }}
                              className="rounded"
                            />
                          </td>
                          <td className="py-3.5 px-4">
                            <div className="font-bold text-neutral-900">{wd.worker.name}</div>
                            <div className="text-[11px] text-neutral-400 font-mono">
                              {wd.worker.code} • {wd.worker.trade}
                            </div>
                          </td>
                          <td className="py-3.5 px-4 font-extrabold text-neutral-900">
                            ₦{wd.amount.toLocaleString()}
                          </td>
                          <td className="py-3.5 px-4 text-neutral-500 whitespace-nowrap">{wd.requestedAt}</td>
                          <td className="py-3.5 px-4">
                            <div className="font-semibold text-neutral-800">
                              {wd.destinationBank.bankName} · {wd.destinationBank.accountNumber}
                            </div>
                            <div className="flex items-center gap-1.5 text-[11px] text-neutral-500 mt-0.5">
                              <span>{wd.destinationBank.accountName}</span>
                              {wd.destinationBank.nameMatchStatus === "MATCH" && (
                                <span className="text-[9px] font-bold px-1.5 py-0.2 rounded bg-emerald-100 text-emerald-800">
                                  ✓ Match
                                </span>
                              )}
                              {wd.destinationBank.nameMatchStatus === "PARTIAL" && (
                                <span className="text-[9px] font-bold px-1.5 py-0.2 rounded bg-amber-100 text-amber-800">
                                  ⚠️ Partial
                                </span>
                              )}
                              {wd.destinationBank.nameMatchStatus === "MISMATCH" && (
                                <span className="text-[9px] font-bold px-1.5 py-0.2 rounded bg-rose-100 text-rose-800">
                                  🚨 Mismatch
                                </span>
                              )}
                            </div>
                          </td>
                          <td className="py-3.5 px-4 whitespace-nowrap">
                            {wd.status === "PENDING" && (
                              <span className="inline-flex items-center whitespace-nowrap shrink-0 px-2 py-0.5 rounded-full text-[11px] font-semibold bg-amber-50 text-amber-800 border border-amber-200">
                                Pending
                              </span>
                            )}
                            {wd.status === "APPROVED" && (
                              <span className="inline-flex items-center whitespace-nowrap shrink-0 px-2 py-0.5 rounded-full text-[11px] font-semibold bg-emerald-50 text-emerald-800 border border-emerald-200">
                                Approved
                              </span>
                            )}
                            {wd.status === "FLAGGED" && (
                              <span className="inline-flex items-center whitespace-nowrap shrink-0 px-2 py-0.5 rounded-full text-[11px] font-semibold bg-rose-50 text-rose-800 border border-rose-200">
                                Flagged
                              </span>
                            )}
                            {wd.status === "IN_REVIEW" && (
                              <span className="inline-flex items-center whitespace-nowrap shrink-0 px-2 py-0.5 rounded-full text-[11px] font-semibold bg-blue-50 text-blue-800 border border-blue-200">
                                In Review
                              </span>
                            )}
                            {wd.status === "REJECTED" && (
                              <span className="inline-flex items-center whitespace-nowrap shrink-0 px-2 py-0.5 rounded-full text-[11px] font-semibold bg-neutral-100 text-neutral-600 border border-neutral-300">
                                Rejected
                              </span>
                            )}
                          </td>
                          <td className="py-3.5 px-4 text-neutral-600">{wd.assignedAdmin}</td>
                          <td className="py-3.5 px-4 text-right">
                            <button
                              type="button"
                              onClick={() => setSelectedWdForReview(wd)}
                              className="px-3 py-1.5 text-xs font-bold text-[#001B40] hover:bg-neutral-100 rounded-lg transition-colors border border-neutral-200"
                            >
                              Review & Decide
                            </button>
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>

              {/* Load More Pagination */}
              {wdCursor && (
                <div className="p-4 border-t border-neutral-100 text-center">
                  <button
                    type="button"
                    onClick={handleLoadMoreWd}
                    disabled={isLoadingMoreWd}
                    className="px-4 py-2 text-xs font-bold text-[#001B40] bg-neutral-100 hover:bg-neutral-200 rounded-xl transition-colors disabled:opacity-50"
                  >
                    {isLoadingMoreWd ? "Loading more..." : "Load more withdrawals"}
                  </button>
                </div>
              )}
            </div>
          </div>
        )}

        {/* TAB 3: REFUNDS */}
        {currentTab === "refunds" && (
          <div className="p-6 space-y-5">
            <div>
              <h2 className="text-lg font-bold text-neutral-900">Refunds</h2>
              <p className="text-xs text-neutral-500 mt-0.5">
                Every refund carries a reason, an approving admin, and a reversal of the matching platform fee.
              </p>
            </div>

            {/* Error Banner */}
            {rfError && (
              <div className="p-4 bg-rose-50 border border-rose-200 rounded-2xl flex items-center justify-between text-xs text-rose-800">
                <div className="flex items-center gap-2">
                  <span>⚠️</span>
                  <span>{rfError}</span>
                </div>
                <button
                  type="button"
                  onClick={fetchRefunds}
                  className="px-3 py-1 bg-white border border-rose-300 font-bold rounded-lg hover:bg-rose-100"
                >
                  Retry
                </button>
              </div>
            )}

            <div className="border border-neutral-200 rounded-2xl overflow-hidden">
              <table className="w-full text-left text-xs">
                <thead className="bg-neutral-50 text-neutral-500 uppercase tracking-wider text-[11px] border-b border-neutral-200 font-semibold">
                  <tr>
                    <th className="py-3 px-4">Refund ID</th>
                    <th className="py-3 px-4">Transaction</th>
                    <th className="py-3 px-4">Customer</th>
                    <th className="py-3 px-4">Worker</th>
                    <th className="py-3 px-4">Job</th>
                    <th className="py-3 px-4">Amount</th>
                    <th className="py-3 px-4">Reason</th>
                    <th className="py-3 px-4">Status</th>
                    <th className="py-3 px-4">Admin</th>
                    <th className="py-3 px-4 text-right">Date</th>
                  </tr>
                </thead>

                <tbody className="divide-y divide-neutral-100 text-neutral-800">
                  {isLoadingRf ? (
                    Array.from({ length: 4 }).map((_, i) => (
                      <tr key={`rf-skel-${i}`} className="animate-pulse">
                        <td className="py-3.5 px-4"><div className="h-4 bg-neutral-200 rounded-md w-16" /></td>
                        <td className="py-3.5 px-4"><div className="h-4 bg-neutral-200 rounded-md w-16" /></td>
                        <td className="py-3.5 px-4"><div className="h-4 bg-neutral-200 rounded-md w-28" /></td>
                        <td className="py-3.5 px-4"><div className="h-4 bg-neutral-200 rounded-md w-28" /></td>
                        <td className="py-3.5 px-4"><div className="h-4 bg-neutral-200 rounded-md w-16" /></td>
                        <td className="py-3.5 px-4"><div className="h-4 bg-neutral-200 rounded-md w-20" /></td>
                        <td className="py-3.5 px-4"><div className="h-4 bg-neutral-200 rounded-md w-32" /></td>
                        <td className="py-3.5 px-4"><div className="h-4 bg-neutral-200 rounded-md w-16" /></td>
                        <td className="py-3.5 px-4"><div className="h-4 bg-neutral-200 rounded-md w-16" /></td>
                        <td className="py-3.5 px-4 text-right"><div className="h-4 bg-neutral-200 rounded-md w-16 ml-auto" /></td>
                      </tr>
                    ))
                  ) : refunds.length === 0 ? (
                    <tr>
                      <td colSpan={10} className="py-16 text-center text-neutral-400">
                        <div className="text-3xl mb-2">↩️</div>
                        <div className="font-semibold text-neutral-700 text-sm">No refunds recorded</div>
                        <div className="text-xs text-neutral-400 mt-1">
                          Settled or in-progress refunds will appear here with full audit history and reverse fees.
                        </div>
                      </td>
                    </tr>
                  ) : (
                    refunds.map((rf) => (
                      <tr key={rf.id} className="hover:bg-neutral-50/70">
                        <td className="py-3.5 px-4 font-mono font-bold text-rose-700">{rf.id}</td>
                        <td className="py-3.5 px-4 font-mono text-[#001B40]">{rf.transactionId}</td>
                        <td className="py-3.5 px-4 font-semibold">{rf.customer.name}</td>
                        <td className="py-3.5 px-4 text-neutral-700">{rf.worker.name}</td>
                        <td className="py-3.5 px-4 font-mono text-neutral-500">{rf.job.id}</td>
                        <td className="py-3.5 px-4 font-extrabold text-rose-700">
                          ₦{rf.amount.toLocaleString()}
                        </td>
                        <td className="py-3.5 px-4 text-neutral-600 max-w-xs">{rf.reason}</td>
                        <td className="py-3.5 px-4 whitespace-nowrap">
                          <span className="inline-flex items-center whitespace-nowrap shrink-0 px-2 py-0.5 rounded-full text-[11px] font-semibold bg-emerald-50 text-emerald-800">
                            {rf.status}
                          </span>
                        </td>
                        <td className="py-3.5 px-4 text-neutral-600">{rf.admin}</td>
                        <td className="py-3.5 px-4 text-right text-neutral-500 whitespace-nowrap">{rf.date}</td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>

              {/* Load More Pagination */}
              {rfCursor && (
                <div className="p-4 border-t border-neutral-100 text-center">
                  <button
                    type="button"
                    onClick={handleLoadMoreRf}
                    disabled={isLoadingMoreRf}
                    className="px-4 py-2 text-xs font-bold text-[#001B40] bg-neutral-100 hover:bg-neutral-200 rounded-xl transition-colors disabled:opacity-50"
                  >
                    {isLoadingMoreRf ? "Loading more..." : "Load more refunds"}
                  </button>
                </div>
              )}
            </div>
          </div>
        )}

        {/* TAB 4: PLATFORM REVENUE & COMMISSION OVERRIDE */}
        {currentTab === "revenue" && (
          <div className="p-6 space-y-6">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div>
                <h2 className="text-lg font-bold text-neutral-900">Platform revenue</h2>
                <p className="text-xs text-neutral-500 mt-0.5">
                  Commission earned, refunded and settled — the only place where Bluefixx money is the subject.
                </p>
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setIsCommissionModalOpen(true)}
                  className="px-3.5 py-1.5 text-xs font-bold bg-[#001B40] text-white rounded-xl hover:bg-neutral-800 transition-colors shadow-xs"
                >
                  ⚙️ Edit Commission Policy
                </button>
              </div>
            </div>

            {/* 4 Metric Cards */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3.5">
              <div className="p-4 rounded-2xl bg-white border border-neutral-200 shadow-xs">
                <div className="text-[10px] font-bold text-neutral-400 uppercase">Gross Merchandise Value</div>
                <div className="text-xl font-extrabold text-neutral-900 mt-1">
                  ₦{grossVolumeNaira.toLocaleString()}
                </div>
                <span className="text-[10px] text-emerald-600 font-semibold">Total Marketplace GMV</span>
              </div>

              <div className="p-4 rounded-2xl bg-blue-50/60 border border-blue-200 shadow-xs">
                <div className="text-[10px] font-bold text-blue-700 uppercase">Net Platform Revenue</div>
                <div className="text-xl font-extrabold text-blue-900 mt-1">
                  ₦{platformFeeNaira.toLocaleString()}
                </div>
                <span className="text-[10px] text-blue-700 font-semibold">
                  {commissionConfig.standardCommissionPercent}% Standard take rate
                </span>
              </div>

              <div className="p-4 rounded-2xl bg-rose-50/60 border border-rose-200 shadow-xs">
                <div className="text-[10px] font-bold text-rose-700 uppercase">Disputed / In Escrow</div>
                <div className="text-xl font-extrabold text-rose-900 mt-1">
                  ₦{pendingEscrowNaira.toLocaleString()}
                </div>
                <span className="text-[10px] text-rose-600 font-semibold">Pending escrow settlements</span>
              </div>

              <div className="p-4 rounded-2xl bg-emerald-50/60 border border-emerald-200 shadow-xs">
                <div className="text-[10px] font-bold text-emerald-700 uppercase">Net Settled Profit</div>
                <div className="text-xl font-extrabold text-emerald-900 mt-1">
                  ₦{walletLiquidityNaira.toLocaleString()}
                </div>
                <span className="text-[10px] text-emerald-700 font-semibold">Liquid operating capital</span>
              </div>
            </div>

            {/* Revenue Trend SVG Chart */}
            <div className="p-5 bg-white border border-neutral-200 rounded-2xl shadow-xs space-y-3">
              <div className="flex items-center justify-between text-xs">
                <span className="font-bold text-neutral-800">Revenue Trend (30 Days)</span>
                <span className="text-neutral-500 font-mono">Net GTV vs Commission</span>
              </div>

              <div className="h-40 w-full relative flex items-end">
                {trendData ? (
                  <svg className="w-full h-full overflow-visible" viewBox="0 0 500 120" preserveAspectRatio="none">
                    {/* Grid Lines */}
                    <line x1="0" y1="30" x2="500" y2="30" stroke="#f1f5f9" strokeWidth="1" />
                    <line x1="0" y1="60" x2="500" y2="60" stroke="#f1f5f9" strokeWidth="1" />
                    <line x1="0" y1="90" x2="500" y2="90" stroke="#f1f5f9" strokeWidth="1" />

                    {/* Gradient Area */}
                    <defs>
                      <linearGradient id="revenueGrad" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="0%" stopColor="#001B40" stopOpacity="0.2" />
                        <stop offset="100%" stopColor="#001B40" stopOpacity="0.0" />
                      </linearGradient>
                    </defs>

                    <polygon points={trendData.areaPoints} fill="url(#revenueGrad)" />
                    <polyline
                      points={trendData.grossPoints}
                      fill="none"
                      stroke="#001B40"
                      strokeWidth="3"
                      strokeLinejoin="round"
                      strokeLinecap="round"
                    />
                    <polyline
                      points={trendData.feePoints}
                      fill="none"
                      stroke="#0F9D58"
                      strokeWidth="2"
                      strokeDasharray="4 3"
                      strokeLinejoin="round"
                      strokeLinecap="round"
                    />
                  </svg>
                ) : (
                  <div className="w-full h-full flex items-center justify-center text-xs text-neutral-400">
                    No trend data recorded for this period.
                  </div>
                )}
              </div>
              <div className="flex items-center gap-4 text-[10px] font-semibold text-neutral-500">
                <span className="flex items-center gap-1.5">
                  <span className="w-4 h-0.5 bg-[#001B40] rounded-full" /> Gross volume
                </span>
                <span className="flex items-center gap-1.5">
                  <span className="w-4 h-0.5 bg-[#0F9D58] rounded-full" /> Commission
                </span>
              </div>
            </div>

            {/* Revenue by Trade & Commission Configuration Split */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
              {/* Revenue by Trade */}
              <div className="p-5 bg-white border border-neutral-200 rounded-2xl space-y-3 shadow-xs">
                <h3 className="font-bold text-xs uppercase text-neutral-500 tracking-wider">
                  Revenue by Trade
                </h3>
                <div className="space-y-2.5 text-xs">
                  {overview?.revenueByTrade && overview.revenueByTrade.length > 0 ? (
                    overview.revenueByTrade.map((t) => {
                      const rev = Math.round(Number(t.grossKobo || 0) / 100);
                      const max = Math.max(
                        ...overview.revenueByTrade!.map((x) => Math.round(Number(x.grossKobo || 0) / 100)),
                        1
                      );

                      return (
                        <div key={t.trade}>
                          <div className="flex justify-between font-semibold text-neutral-800 mb-1">
                            <span>{t.trade}</span>
                            <span>₦{rev.toLocaleString()}</span>
                          </div>
                          <div className="w-full bg-neutral-100 rounded-full h-2 overflow-hidden">
                            <div
                              style={{ width: `${Math.min(100, (rev / max) * 100)}%` }}
                              className="bg-[#001B40] h-full rounded-full"
                            />
                          </div>
                        </div>
                      );
                    })
                  ) : (
                    <div className="py-6 text-center text-neutral-400">
                      No revenue by trade data recorded for this period.
                    </div>
                  )}
                </div>
              </div>

              {/* Commission Configuration */}
              <div className="p-5 bg-white border border-neutral-200 rounded-2xl space-y-3 shadow-xs">
                <div className="flex items-center justify-between">
                  <h3 className="font-bold text-xs uppercase text-neutral-500 tracking-wider">
                    Commission Configuration
                  </h3>
                  <button
                    type="button"
                    onClick={() => setIsCommissionModalOpen(true)}
                    className="text-xs font-bold text-[#001B40] hover:underline"
                  >
                    Edit Policy →
                  </button>
                </div>

                <div className="space-y-2.5 text-xs">
                  <div className="flex justify-between p-2.5 bg-neutral-50 rounded-xl">
                    <span className="text-neutral-600">Standard Marketplace Take Rate:</span>
                    <strong className="text-neutral-900">{commissionConfig.standardCommissionPercent}%</strong>
                  </div>
                  <div className="flex justify-between p-2.5 bg-neutral-50 rounded-xl">
                    <span className="text-neutral-600">Solar Installation Discounted Rate:</span>
                    <strong className="text-neutral-900">{commissionConfig.solarCommissionPercent}%</strong>
                  </div>
                  <div className="flex justify-between p-2.5 bg-neutral-50 rounded-xl">
                    <span className="text-neutral-600">Apprenticeship Program Fee:</span>
                    <strong className="text-neutral-900">{commissionConfig.apprenticeshipCommissionPercent}%</strong>
                  </div>
                  <div className="flex justify-between p-2.5 bg-neutral-50 rounded-xl">
                    <span className="text-neutral-600">Worker Flat Withdrawal Fee:</span>
                    <strong className="text-neutral-900">₦{commissionConfig.withdrawalFlatFee}</strong>
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* TAB 5: WALLET OPERATIONS */}
        {currentTab === "wallet" && (
          <div className="p-6 space-y-6">
            <div>
              <h2 className="text-lg font-bold text-neutral-900">Wallet operations</h2>
              <p className="text-xs text-neutral-500 mt-0.5">
                Every wallet balance across the marketplace: Bluefixx balance (held safely), liabilities vs platform revenue.
              </p>
            </div>

            {/* 4 System Balance Cards */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3.5">
              <div className="p-4 rounded-2xl bg-white border border-neutral-200 shadow-xs">
                <div className="text-[10px] font-bold text-neutral-400 uppercase">Balances Held on Behalf of Users</div>
                <div className="text-xl font-extrabold text-neutral-900 mt-1">
                  ₦{walletReservedDisplay.toLocaleString()}
                </div>
                <span className="text-[10px] text-neutral-500 font-medium">User deposits</span>
              </div>

              <div className="p-4 rounded-2xl bg-amber-50/60 border border-amber-200 shadow-xs">
                <div className="text-[10px] font-bold text-amber-800 uppercase">Total in Escrow (Held)</div>
                <div className="text-xl font-extrabold text-amber-900 mt-1">
                  ₦{escrowHeldDisplay.toLocaleString()}
                </div>
                <span className="text-[10px] text-amber-700 font-medium">Locked for active jobs</span>
              </div>

              <div className="p-4 rounded-2xl bg-emerald-50/60 border border-emerald-200 shadow-xs">
                <div className="text-[10px] font-bold text-emerald-800 uppercase">Available Liquid Balances</div>
                <div className="text-xl font-extrabold text-emerald-900 mt-1">
                  ₦{walletAvailableDisplay.toLocaleString()}
                </div>
                <span className="text-[10px] text-emerald-700 font-medium">Ready for withdrawal</span>
              </div>

              <div className="p-4 rounded-2xl bg-blue-50/60 border border-blue-200 shadow-xs">
                <div className="text-[10px] font-bold text-blue-800 uppercase">Platform Revenue</div>
                <div className="text-xl font-extrabold text-blue-900 mt-1">
                  ₦{platformFeeNaira.toLocaleString()}
                </div>
                <span className="text-[10px] text-blue-700 font-medium">Separated ledger funds</span>
              </div>
            </div>

            {/* Filter Bar */}
            <div className="flex items-center justify-between gap-3">
              <div className="relative min-w-[240px] max-w-sm flex-1">
                <svg
                  className="w-4 h-4 text-neutral-400 absolute left-3 top-1/2 -translate-y-1/2"
                  fill="none"
                  stroke="currentColor"
                  viewBox="0 0 24 24"
                >
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
                </svg>
                <input
                  type="text"
                  placeholder="Search wallet activity by account or reference..."
                  value={walletSearchQuery}
                  onChange={(e) => setWalletSearchQuery(e.target.value)}
                  className="w-full pl-9 pr-3 py-1.5 text-xs bg-white border border-neutral-200 rounded-xl focus:outline-hidden focus:ring-1 focus:ring-[#001B40]"
                />
              </div>

              {walletSearchQuery && (
                <button
                  type="button"
                  onClick={() => setWalletSearchQuery("")}
                  className="text-xs font-semibold text-neutral-500 hover:text-neutral-900"
                >
                  Clear search
                </button>
              )}
            </div>

            {/* Error Banner */}
            {walletError && (
              <div className="p-4 bg-rose-50 border border-rose-200 rounded-2xl flex items-center justify-between text-xs text-rose-800">
                <div className="flex items-center gap-2">
                  <span>⚠️</span>
                  <span>{walletError}</span>
                </div>
                <button
                  type="button"
                  onClick={fetchWalletActivity}
                  className="px-3 py-1 bg-white border border-rose-300 font-bold rounded-lg hover:bg-rose-100"
                >
                  Retry
                </button>
              </div>
            )}

            {/* Live Ledger Table */}
            <div className="border border-neutral-200 rounded-2xl overflow-hidden">
              <table className="w-full text-left text-xs">
                <thead className="bg-neutral-50 text-neutral-500 uppercase tracking-wider text-[11px] border-b border-neutral-200 font-semibold">
                  <tr>
                    <th className="py-3 px-4">Tx ID</th>
                    <th className="py-3 px-4">User</th>
                    <th className="py-3 px-4">Type</th>
                    <th className="py-3 px-4">Amount</th>
                    <th className="py-3 px-4">Status</th>
                    <th className="py-3 px-4 text-right">Date</th>
                  </tr>
                </thead>

                <tbody className="divide-y divide-neutral-100 text-neutral-800">
                  {isLoadingWallet ? (
                    Array.from({ length: 4 }).map((_, i) => (
                      <tr key={`wallet-skel-${i}`} className="animate-pulse">
                        <td className="py-3.5 px-4"><div className="h-4 bg-neutral-200 rounded-md w-16" /></td>
                        <td className="py-3.5 px-4"><div className="h-4 bg-neutral-200 rounded-md w-32" /></td>
                        <td className="py-3.5 px-4"><div className="h-4 bg-neutral-200 rounded-md w-24" /></td>
                        <td className="py-3.5 px-4"><div className="h-4 bg-neutral-200 rounded-md w-20" /></td>
                        <td className="py-3.5 px-4"><div className="h-4 bg-neutral-200 rounded-md w-16" /></td>
                        <td className="py-3.5 px-4 text-right"><div className="h-4 bg-neutral-200 rounded-md w-20 ml-auto" /></td>
                      </tr>
                    ))
                  ) : walletLedger.length === 0 ? (
                    <tr>
                      <td colSpan={6} className="py-16 text-center text-neutral-400">
                        <div className="text-3xl mb-2">👛</div>
                        <div className="font-semibold text-neutral-700 text-sm">No wallet activity recorded</div>
                        <div className="text-xs text-neutral-400 mt-1">
                          Escrow credits, wallet fundings, and payouts will appear here in chronological order.
                        </div>
                      </td>
                    </tr>
                  ) : (
                    walletLedger.map((w) => (
                      <tr key={w.id} className="hover:bg-neutral-50/70">
                        <td className="py-3.5 px-4 font-mono font-bold text-[#001B40]">{w.id}</td>
                        <td className="py-3.5 px-4 font-semibold">
                          {w.user.name}
                          <span className="text-[10px] text-neutral-400 font-mono block">
                            {w.user.code} • {w.user.role}
                          </span>
                        </td>
                        <td className="py-3.5 px-4 text-neutral-700">{w.type}</td>
                        <td className="py-3.5 px-4 font-extrabold text-neutral-900">
                          ₦{w.amount.toLocaleString()}
                        </td>
                        <td className="py-3.5 px-4 whitespace-nowrap">
                          <span
                            className={`inline-flex items-center whitespace-nowrap shrink-0 px-2 py-0.5 rounded-full text-[11px] font-semibold ${
                              w.status === "Successful"
                                ? "bg-emerald-50 text-emerald-800"
                                : "bg-amber-50 text-amber-800"
                            }`}
                          >
                            {w.status}
                          </span>
                        </td>
                        <td className="py-3.5 px-4 text-right text-neutral-500 whitespace-nowrap">{w.date}</td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>

              {/* Load More Pagination */}
              {walletCursor && (
                <div className="p-4 border-t border-neutral-100 text-center">
                  <button
                    type="button"
                    onClick={handleLoadMoreWallet}
                    disabled={isLoadingMoreWallet}
                    className="px-4 py-2 text-xs font-bold text-[#001B40] bg-neutral-100 hover:bg-neutral-200 rounded-xl transition-colors disabled:opacity-50"
                  >
                    {isLoadingMoreWallet ? "Loading more..." : "Load more wallet activity"}
                  </button>
                </div>
              )}
            </div>
          </div>
        )}
      </div>

      {/* Transaction 360° Detail Drawer */}
      <OpsTransactionDetailDrawer
        transaction={selectedTxForDrawer}
        isOpen={Boolean(selectedTxForDrawer)}
        onClose={() => setSelectedTxForDrawer(null)}
        onForceRelease={(tx) => setTxForForceRelease(tx)}
        onIssueRefund={(tx) => setTxForRefund(tx)}
      />

      {/* Force Escrow Release Modal */}
      <OpsTxForceReleaseModal
        transaction={txForForceRelease}
        isOpen={Boolean(txForForceRelease)}
        onClose={() => setTxForForceRelease(null)}
        onConfirm={handleForceReleaseConfirm}
      />

      {/* Issue Refund Modal */}
      <OpsTxRefundModal
        transaction={txForRefund}
        isOpen={Boolean(txForRefund)}
        onClose={() => setTxForRefund(null)}
        onConfirm={handleRefundConfirm}
      />

      {/* Single Withdrawal Review Modal */}
      <OpsWithdrawalReviewModal
        withdrawal={selectedWdForReview}
        isOpen={Boolean(selectedWdForReview)}
        onClose={() => setSelectedWdForReview(null)}
        onApprove={handleSingleWithdrawalApprove}
        onReject={handleSingleWithdrawalReject}
      />

      {/* Batch Payout Execution Modal */}
      <OpsBatchPayoutModal
        selectedWithdrawals={selectedWithdrawals}
        isOpen={isBatchPayoutModalOpen}
        onClose={() => setIsBatchPayoutModalOpen(false)}
        onConfirmBatch={handleBatchPayoutConfirm}
      />

      {/* Commission Configuration Modal */}
      <OpsCommissionConfigModal
        currentConfig={commissionConfig}
        isOpen={isCommissionModalOpen}
        onClose={() => setIsCommissionModalOpen(false)}
        onSave={handleCommissionSave}
      />

      {/* Admin Security PIN Authorization */}
      <OpsSecurityPinModal
        isOpen={pendingPinAction.isOpen}
        title={pendingPinAction.title}
        description={pendingPinAction.description}
        actionLabel={pendingPinAction.actionLabel}
        onClose={() => setPendingPinAction((prev) => ({ ...prev, isOpen: false }))}
        onSuccess={pendingPinAction.onSuccess}
      />
    </div>
  );
}