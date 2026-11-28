import { apiClient } from "./client";
import { AdminPlatformSettings } from "@/features/admin/types";

// ============================================================================
// Backend Contract (Admin Platform Settings API Contract)
// Prefix: /api/v1 · Requires an admin bearer token with ADMIN scope.
// GET /admin/settings returns the full 6-tab configuration.
// PATCH /admin/settings/{tab} performs a single-tab partial update.
// Monetary values are integer kobo (strings in responses, numbers in requests).
// ============================================================================

export type AdminSettingsTab =
  | "general"
  | "marketplace"
  | "payments"
  | "withdrawals"
  | "refunds"
  | "security";

interface BackendSettingsGeneral {
  platformName?: string;
  supportEmail?: string;
  supportPhone?: string;
  defaultRegion?: string;
}

interface BackendSettingsMarketplace {
  requireVerificationBeforeMatching?: boolean;
  allowCustomerInviteSpecificWorker?: boolean;
  minimumJobValueKobo?: string | number;
  freeCancellationWindowHours?: number;
}

interface BackendSettingsPayments {
  standardCommissionRate?: number;
  singleTransactionLimitKobo?: string | number;
  autoReleaseEscrowOnCustomerConfirmation?: boolean;
  splitFeeForPreWorkDrawingOrMaterial?: boolean;
}

interface BackendSettingsWithdrawals {
  minimumWithdrawalKobo?: string | number;
  manualApprovalThresholdKobo?: string | number;
  payoutBank?: string;
  transactionPinRequired?: "ALWAYS" | "OVER_THRESHOLD" | "DISABLED";
}

interface BackendSettingsRefunds {
  requireReasonOnEveryRefund?: boolean;
  removePlatformFeeOnFullRefunds?: boolean;
  refundRequestWindowHours?: number;
}

interface BackendSettingsSecurity {
  enforceMfaForAllAdmins?: boolean;
  sessionTimeoutMinutes?: number;
  alertOnSensitiveActionOutsideWorkingHours?: boolean;
  maintenanceModeActive?: boolean;
}

export interface BackendAdminSettingsResponse {
  general?: BackendSettingsGeneral;
  marketplace?: BackendSettingsMarketplace;
  payments?: BackendSettingsPayments;
  withdrawals?: BackendSettingsWithdrawals;
  refunds?: BackendSettingsRefunds;
  security?: BackendSettingsSecurity;
  updatedBy?: string | null;
  updatedAt?: string | null;
}

// ============================================================================
// Data Adapter
// ============================================================================

function toKoboNumber(value: unknown): number {
  if (typeof value === "number") return value;
  if (typeof value === "string") {
    const parsed = parseInt(value, 10);
    return isNaN(parsed) ? 0 : parsed;
  }
  return 0;
}

export function mapBackendSettingsToAdminPlatformSettings(
  res: BackendAdminSettingsResponse
): AdminPlatformSettings {
  return {
    general: {
      platformName: res.general?.platformName ?? "",
      supportEmail: res.general?.supportEmail ?? "",
      supportPhone: res.general?.supportPhone ?? "",
      defaultRegion: res.general?.defaultRegion ?? "",
    },
    marketplace: {
      requireVerificationBeforeMatching: res.marketplace?.requireVerificationBeforeMatching ?? false,
      allowCustomerInviteSpecificWorker: res.marketplace?.allowCustomerInviteSpecificWorker ?? false,
      minimumJobValueKobo: toKoboNumber(res.marketplace?.minimumJobValueKobo),
      freeCancellationWindowHours: res.marketplace?.freeCancellationWindowHours ?? 1,
    },
    payments: {
      standardCommissionRate: res.payments?.standardCommissionRate ?? 0,
      singleTransactionLimitKobo: toKoboNumber(res.payments?.singleTransactionLimitKobo),
      autoReleaseEscrowOnCustomerConfirmation:
        res.payments?.autoReleaseEscrowOnCustomerConfirmation ?? false,
      splitFeeForPreWorkDrawingOrMaterial:
        res.payments?.splitFeeForPreWorkDrawingOrMaterial ?? false,
    },
    withdrawals: {
      minimumWithdrawalKobo: toKoboNumber(res.withdrawals?.minimumWithdrawalKobo),
      manualApprovalThresholdKobo: toKoboNumber(res.withdrawals?.manualApprovalThresholdKobo),
      payoutBank: res.withdrawals?.payoutBank ?? "",
      transactionPinRequired: res.withdrawals?.transactionPinRequired ?? "ALWAYS",
    },
    refunds: {
      requireReasonOnEveryRefund: res.refunds?.requireReasonOnEveryRefund ?? false,
      removePlatformFeeOnFullRefunds: res.refunds?.removePlatformFeeOnFullRefunds ?? false,
      refundRequestWindowHours: res.refunds?.refundRequestWindowHours ?? 48,
    },
    security: {
      enforceMfaForAllAdmins: res.security?.enforceMfaForAllAdmins ?? false,
      sessionTimeoutMinutes: res.security?.sessionTimeoutMinutes ?? 30,
      alertOnSensitiveActionOutsideWorkingHours:
        res.security?.alertOnSensitiveActionOutsideWorkingHours ?? false,
      maintenanceModeActive: res.security?.maintenanceModeActive ?? false,
    },
  };
}

// ============================================================================
// API Client Functions
// ============================================================================

/** GET /api/v1/admin/settings — read all 6 settings tabs. */
export async function getAdminSettingsApi(): Promise<AdminPlatformSettings> {
  const res = await apiClient.get<BackendAdminSettingsResponse>("/admin/settings");
  return mapBackendSettingsToAdminPlatformSettings(res);
}

/**
 * PATCH /api/v1/admin/settings/{tab} — single-tab partial update.
 * Every change writes a SENSITIVE audit record server-side.
 */
export async function updateAdminSettingsTabApi(
  tab: AdminSettingsTab,
  payload: Partial<AdminPlatformSettings[AdminSettingsTab]>
): Promise<void> {
  await apiClient.patch<unknown>(`/admin/settings/${tab}`, payload);
}
