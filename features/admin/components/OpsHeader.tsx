"use client";

import React, { useState, useEffect, useMemo, useCallback } from "react";
import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import toast from "react-hot-toast";
import { useAuth } from "@/lib/stores/auth-store";
import { BluefixxLoader } from "@/components/ui/BluefixxLoader";
import {
  getAdminDashboardOverviewApi,
  BackendDashboardOverviewResponse,
} from "@/lib/api/admin-dashboard";
import { adminGlobalSearchApi } from "@/lib/api/admin-users";

interface OpsHeaderProps {
  onOpenMobileMenu?: () => void;
}

interface OperationalAlertItem {
  id: string;
  title: string;
  description: string;
  level: "critical" | "warning" | "info";
  href: string;
}

export function OpsHeader({ onOpenMobileMenu }: OpsHeaderProps) {
  const { user, logout } = useAuth();
  const router = useRouter();

  const [searchQuery, setSearchQuery] = useState("");
  const [searchResults, setSearchResults] = useState<{
    accounts?: any[];
    jobs?: any[];
    verifications?: any[];
    cases?: any[];
    programs?: any[];
  } | null>(null);
  const [isSearching, setIsSearching] = useState(false);
  const [isSearchOpen, setIsSearchOpen] = useState(false);
  const [isNotifOpen, setIsNotifOpen] = useState(false);
  const [isProfileOpen, setIsProfileOpen] = useState(false);

  useEffect(() => {
    const q = searchQuery.trim();
    if (q.length < 2) {
      setSearchResults(null);
      setIsSearchOpen(false);
      return;
    }
    const timer = setTimeout(async () => {
      setIsSearching(true);
      try {
        const res = await adminGlobalSearchApi(q);
        setSearchResults(res?.results ?? null);
        setIsSearchOpen(true);
      } catch {
        setSearchResults(null);
      } finally {
        setIsSearching(false);
      }
    }, 300);
    return () => clearTimeout(timer);
  }, [searchQuery]);

  // Dynamic attention alerts state
  const [attention, setAttention] = useState<BackendDashboardOverviewResponse["attention"] | null>(null);
  const [isLoadingNotifs, setIsLoadingNotifs] = useState(false);

  const adminName = user?.fullName || "Operations Admin";
  const adminEmail = user?.email || "admin@bluefixx.ng";

  // Fetch live operational attention alerts for notification bell
  const fetchAttentionAlerts = useCallback(async () => {
    setIsLoadingNotifs(true);
    try {
      const res = await getAdminDashboardOverviewApi({ range: "today" });
      if (res && res.attention) {
        setAttention(res.attention);
      }
    } catch {
      // Silently handled - non-critical
    } finally {
      setIsLoadingNotifs(false);
    }
  }, []);

  useEffect(() => {
    fetchAttentionAlerts();
  }, [fetchAttentionAlerts]);

  // Click outside to close menus
  useEffect(() => {
    const handleOutsideClick = (e: MouseEvent) => {
      const target = e.target as HTMLElement;
      if (!target.closest("#admin-notif-menu") && !target.closest("#admin-profile-menu")) {
        setIsNotifOpen(false);
        setIsProfileOpen(false);
      }
    };
    document.addEventListener("click", handleOutsideClick);
    return () => document.removeEventListener("click", handleOutsideClick);
  }, []);

  // Compute active operational notifications
  const notificationItems = useMemo<OperationalAlertItem[]>(() => {
    if (!attention) return [];
    const items: OperationalAlertItem[] = [];

    if (attention.safetyIncidents && attention.safetyIncidents > 0) {
      items.push({
        id: "safety",
        title: `${attention.safetyIncidents} Safety Incident${attention.safetyIncidents > 1 ? "s" : ""}`,
        description: "Escalated incidents on active job sites requiring triage.",
        level: "critical",
        href: "/ops/safety",
      });
    }

    if (attention.openDisputes && attention.openDisputes > 0) {
      items.push({
        id: "disputes",
        title: `${attention.openDisputes} Open Dispute${attention.openDisputes > 1 ? "s" : ""}`,
        description: "Cases pending administrative mediation or arbitration.",
        level: "critical",
        href: "/ops/disputes",
      });
    }

    if (attention.failedWithdrawals && attention.failedWithdrawals > 0) {
      items.push({
        id: "withdrawals",
        title: `${attention.failedWithdrawals} Failed Withdrawal${attention.failedWithdrawals > 1 ? "s" : ""}`,
        description: "Payout exceptions requiring manual review or retry.",
        level: "critical",
        href: "/ops/finance?tab=withdrawals",
      });
    }

    if (attention.workersPendingVerification && attention.workersPendingVerification > 0) {
      items.push({
        id: "verifications",
        title: `${attention.workersPendingVerification} Worker${attention.workersPendingVerification > 1 ? "s" : ""} Pending Verification`,
        description: "Identity documents and certificates awaiting approval.",
        level: "warning",
        href: "/ops/verification",
      });
    }

    if (attention.refundsAwaitingApproval && attention.refundsAwaitingApproval > 0) {
      items.push({
        id: "refunds",
        title: `${attention.refundsAwaitingApproval} Refund${attention.refundsAwaitingApproval > 1 ? "s" : ""} Awaiting Sign-off`,
        description: "Escrow funds queued for refund approval.",
        level: "warning",
        href: "/ops/finance?tab=refunds",
      });
    }

    if (attention.supportTickets && attention.supportTickets > 0) {
      items.push({
        id: "support",
        title: `${attention.supportTickets} Open Support Ticket${attention.supportTickets > 1 ? "s" : ""}`,
        description: "Support requests open without first response.",
        level: "info",
        href: "/ops/support",
      });
    }

    return items;
  }, [attention]);

  const criticalCount = notificationItems.filter((i) => i.level === "critical").length;
  const totalCount = notificationItems.length;

  const handleLogout = async () => {
    try {
      toast.loading("Signing out...", { id: "admin-logout" });
      await logout();
      toast.success("Signed out successfully.", { id: "admin-logout" });
      router.push("/login");
    } catch {
      toast.error("Redirecting to sign in...", { id: "admin-logout" });
      router.push("/login");
    }
  };

  return (
    <header className="h-16 bg-white border-b border-neutral-200/90 px-4 sm:px-6 flex items-center justify-between gap-4 sticky top-0 z-20">
      <div className="flex items-center gap-3 flex-1 max-w-xl">
        {onOpenMobileMenu && (
          <button
            type="button"
            onClick={onOpenMobileMenu}
            className="md:hidden p-2 rounded-xl text-neutral-600 hover:bg-neutral-100"
            aria-label="Open navigation menu"
          >
            <svg className="w-5 h-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <line x1="3" y1="12" x2="21" y2="12" />
              <line x1="3" y1="6" x2="21" y2="6" />
              <line x1="3" y1="18" x2="21" y2="18" />
            </svg>
          </button>
        )}

        {/* Global Search Bar */}
        <div className="relative w-full">
          <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-neutral-400">
            <svg className="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <circle cx="11" cy="11" r="8" />
              <line x1="21" y1="21" x2="16.65" y2="16.65" />
            </svg>
          </div>
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            onFocus={() => {
              if (searchQuery.trim().length >= 2 && searchResults) setIsSearchOpen(true);
            }}
            placeholder="Search users, jobs, transactions, disputes, tickets..."
            className="w-full pl-10 pr-4 py-2 rounded-xl bg-neutral-100/80 hover:bg-neutral-100 focus:bg-white text-xs sm:text-sm text-neutral-900 border border-transparent focus:border-[#001B40] focus:outline-none transition-colors"
          />
          {isSearchOpen && (
            <div className="absolute left-0 right-0 top-full mt-2 bg-white rounded-2xl border border-neutral-200 shadow-xl z-50 max-h-80 overflow-y-auto p-2 space-y-2">
              <div className="flex items-center justify-between px-2 py-1 text-[11px] text-neutral-400">
                <span>{isSearching ? "Searching..." : `Results for "${searchQuery}"`}</span>
                <button
                  type="button"
                  onClick={() => setIsSearchOpen(false)}
                  className="text-neutral-500 hover:text-neutral-800 cursor-pointer"
                >
                  Close
                </button>
              </div>
              {searchResults?.accounts?.slice(0, 4).map((a: any) => (
                <button
                  key={`acc-${a.id}`}
                  type="button"
                  onClick={() => {
                    setIsSearchOpen(false);
                    router.push(`/ops/users/${a.id}`);
                  }}
                  className="w-full text-left px-3 py-2 rounded-xl hover:bg-neutral-50 text-xs flex items-center justify-between cursor-pointer"
                >
                  <span className="font-semibold text-[#0F1115]">{a.fullName || a.email || a.id}</span>
                  <span className="text-[10px] text-neutral-400 uppercase">User</span>
                </button>
              ))}
              {searchResults?.jobs?.slice(0, 4).map((j: any) => (
                <button
                  key={`job-${j.id}`}
                  type="button"
                  onClick={() => {
                    setIsSearchOpen(false);
                    router.push(`/ops/jobs`);
                  }}
                  className="w-full text-left px-3 py-2 rounded-xl hover:bg-neutral-50 text-xs flex items-center justify-between cursor-pointer"
                >
                  <span className="font-semibold text-[#0F1115]">{j.title || j.id}</span>
                  <span className="text-[10px] text-neutral-400 uppercase">Job</span>
                </button>
              ))}
              {searchResults?.cases?.slice(0, 4).map((c: any) => (
                <button
                  key={`case-${c.id}`}
                  type="button"
                  onClick={() => {
                    setIsSearchOpen(false);
                    router.push(`/ops/disputes/${c.id}`);
                  }}
                  className="w-full text-left px-3 py-2 rounded-xl hover:bg-neutral-50 text-xs flex items-center justify-between cursor-pointer"
                >
                  <span className="font-semibold text-[#0F1115]">{c.category || c.kind || c.id}</span>
                  <span className="text-[10px] text-neutral-400 uppercase">Case</span>
                </button>
              ))}
              {!isSearching &&
                !searchResults?.accounts?.length &&
                !searchResults?.jobs?.length &&
                !searchResults?.cases?.length && (
                  <p className="px-3 py-2 text-xs text-neutral-400">No matching records found.</p>
                )}
            </div>
          )}
        </div>
      </div>

      <div className="flex items-center gap-3">
        {/* Notification Bell with Dynamic Badge */}
        <div className="relative" id="admin-notif-menu">
          <button
            type="button"
            onClick={() => {
              setIsNotifOpen((prev) => !prev);
              setIsProfileOpen(false);
            }}
            className="relative p-2.5 rounded-xl hover:bg-neutral-100 text-neutral-600 transition-colors cursor-pointer"
            aria-label="Operations Notifications"
          >
            <svg className="w-5 h-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9" />
              <path d="M13.73 21a2 2 0 0 1-3.46 0" />
            </svg>

            {/* Dynamic unread count badge */}
            {totalCount > 0 && (
              <span
                className={`absolute top-1.5 right-1.5 min-w-[16px] h-4 px-1 rounded-full text-[9px] font-extrabold flex items-center justify-center text-white ring-2 ring-white ${
                  criticalCount > 0 ? "bg-red-600" : "bg-[#001B40]"
                }`}
              >
                {totalCount}
              </span>
            )}
          </button>

          {isNotifOpen && (
            <div className="absolute right-0 mt-2 w-80 sm:w-96 bg-white rounded-2xl shadow-xl border border-neutral-200/90 p-4 space-y-3 z-50 animate-in fade-in zoom-in-95">
              <div className="flex items-center justify-between pb-2 border-b border-neutral-100">
                <span className="font-heading font-bold text-xs text-[#001B40]">
                  Operations Notifications
                </span>
                {totalCount > 0 ? (
                  <span
                    className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                      criticalCount > 0
                        ? "text-red-700 bg-red-50 border border-red-200"
                        : "text-[#001B40] bg-neutral-100"
                    }`}
                  >
                    {criticalCount > 0 ? `${criticalCount} Critical` : `${totalCount} Active`}
                  </span>
                ) : (
                  <span className="text-[10px] font-bold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded-full border border-emerald-200">
                    All caught up
                  </span>
                )}
              </div>

              <div className="space-y-2 max-h-72 overflow-y-auto">
                {isLoadingNotifs ? (
                  <div className="py-4">
                    <BluefixxLoader size="sm" compact />
                  </div>
                ) : notificationItems.length === 0 ? (
                  <div className="py-8 text-center text-xs text-neutral-400">
                    <div className="text-2xl mb-1">🎉</div>
                    <p className="font-semibold text-neutral-700">No pending operational issues</p>
                    <p className="text-[11px] text-neutral-400 mt-0.5">
                      All verification, dispute and withdrawal queues are clear.
                    </p>
                  </div>
                ) : (
                  notificationItems.map((item) => (
                    <Link
                      key={item.id}
                      href={item.href}
                      onClick={() => setIsNotifOpen(false)}
                      className={`block p-2.5 rounded-xl border transition-colors ${
                        item.level === "critical"
                          ? "bg-red-50/70 border-red-200/80 hover:bg-red-50"
                          : item.level === "warning"
                          ? "bg-amber-50/70 border-amber-200/80 hover:bg-amber-50"
                          : "bg-blue-50/70 border-blue-200/80 hover:bg-blue-50"
                      }`}
                    >
                      <div className="flex items-center justify-between">
                        <p
                          className={`font-bold text-[11px] ${
                            item.level === "critical"
                              ? "text-red-900"
                              : item.level === "warning"
                              ? "text-amber-900"
                              : "text-blue-900"
                          }`}
                        >
                          {item.title}
                        </p>
                        <span className="text-[10px] text-neutral-400">→</span>
                      </div>
                      <p className="text-neutral-600 text-[11px] mt-0.5 leading-snug">
                        {item.description}
                      </p>
                    </Link>
                  ))
                )}
              </div>

              <div className="pt-2 border-t border-neutral-100 flex items-center justify-between">
                <Link
                  href="/ops/notifications"
                  onClick={() => setIsNotifOpen(false)}
                  className="text-[11px] font-bold text-[#001B40] hover:underline"
                >
                  Broadcasts &amp; Comms →
                </Link>
                <button
                  type="button"
                  onClick={fetchAttentionAlerts}
                  className="text-[10px] font-semibold text-neutral-400 hover:text-neutral-700"
                >
                  Refresh alerts
                </button>
              </div>
            </div>
          )}
        </div>

        {/* User Profile Pill with Dropdown & Logout */}
        <div className="relative" id="admin-profile-menu">
          <button
            type="button"
            onClick={() => {
              setIsProfileOpen((prev) => !prev);
              setIsNotifOpen(false);
            }}
            className="flex items-center gap-2.5 pl-2 border-l border-neutral-200/80 hover:opacity-90 transition-opacity cursor-pointer rounded-xl focus:outline-none group"
            aria-label="User profile menu"
          >
            <div className="relative w-9 h-9 rounded-full overflow-hidden bg-[#001B40] text-white flex items-center justify-center font-bold text-xs ring-2 ring-neutral-200">
              {user?.avatarUrl ? (
                <Image src={user.avatarUrl} alt={adminName} fill className="object-cover" />
              ) : (
                <span>{adminName.slice(0, 1)}</span>
              )}
            </div>
            <div className="hidden sm:block text-left">
              <div className="font-heading font-bold text-xs text-[#001B40] leading-tight flex items-center gap-1">
                <span>{adminName}</span>
                <svg
                  className={`w-3 h-3 text-neutral-400 transition-transform ${
                    isProfileOpen ? "rotate-180" : ""
                  }`}
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                >
                  <polyline points="6 9 12 15 18 9" />
                </svg>
              </div>
              <div className="text-[10px] text-neutral-400 font-medium">
                Operations Admin
              </div>
            </div>
          </button>

          {isProfileOpen && (
            <div className="absolute right-0 mt-2 w-64 bg-white rounded-2xl shadow-xl border border-neutral-200/90 py-2 z-50 animate-in fade-in zoom-in-95">
              <div className="px-4 py-3 border-b border-neutral-100">
                <p className="font-bold text-xs text-[#001B40] truncate">{adminName}</p>
                <p className="text-[11px] text-neutral-500 truncate mt-0.5">{adminEmail}</p>
                <span className="inline-block mt-1.5 px-2 py-0.5 rounded-full text-[9px] font-bold bg-blue-50 text-blue-700">
                  Operations Admin
                </span>
              </div>

              <div className="py-1 text-xs">
                <Link
                  href="/ops/settings"
                  onClick={() => setIsProfileOpen(false)}
                  className="flex items-center gap-2.5 px-4 py-2 hover:bg-neutral-50 text-neutral-700 font-medium transition-colors"
                >
                  <svg className="w-4 h-4 text-neutral-400" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                    <circle cx="12" cy="12" r="3" />
                    <path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 0 1 0 2.83 2 2 0 0 1-2.83 0l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-2 2 2 2 0 0 1-2-2v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 0 1-2.83 0 2 2 0 0 1 0-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1-2-2 2 2 0 0 1 2-2h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 0 1 0-2.83 2 2 0 0 1 2.83 0l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 2-2 2 2 0 0 1 2 2v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 0 1 2.83 0 2 2 0 0 1 0 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 2 2 2 2 0 0 1-2 2h-.09a1.65 1.65 0 0 0-1.51 1z" />
                  </svg>
                  <span>Platform Settings</span>
                </Link>

                <Link
                  href="/ops/activity-logs"
                  onClick={() => setIsProfileOpen(false)}
                  className="flex items-center gap-2.5 px-4 py-2 hover:bg-neutral-50 text-neutral-700 font-medium transition-colors"
                >
                  <svg className="w-4 h-4 text-neutral-400" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                    <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
                    <polyline points="14 2 14 8 20 8" />
                    <line x1="16" y1="13" x2="8" y2="13" />
                    <line x1="16" y1="17" x2="8" y2="17" />
                  </svg>
                  <span>Activity Logs &amp; Audits</span>
                </Link>
              </div>

              <div className="border-t border-neutral-100 pt-1">
                <button
                  type="button"
                  onClick={handleLogout}
                  className="w-full flex items-center gap-2.5 px-4 py-2.5 text-xs font-bold text-red-600 hover:bg-red-50 transition-colors text-left cursor-pointer"
                >
                  <svg className="w-4 h-4 text-red-500" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                    <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" />
                    <polyline points="16 17 21 12 16 7" />
                    <line x1="21" y1="12" x2="9" y2="12" />
                  </svg>
                  <span>Log out</span>
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </header>
  );
}