"use client";

import React, { useCallback, useEffect, useState } from "react";
import toast from "react-hot-toast";
import { AdminMfaStatus, AdminRoleUser } from "../types";
import {
  getAdminRolesApi,
  getAdminAdministratorsApi,
  getAdminInvitationsApi,
  revokeAdminInvitationApi,
  updateAdminAdministratorApi,
  mapBackendAdministratorToAdminRoleUser,
  mapBackendInvitationToAdminRoleUser,
  BackendAdminRolePreset,
  ADMIN_PERMISSION_META,
} from "@/lib/api/admin-roles";
import { usePagedList } from "../hooks/usePagedList";
import { OpsInviteAdminModal } from "./OpsInviteAdminModal";
import { OpsEditAdminRoleDrawer } from "./OpsEditAdminRoleDrawer";

const PAGE_SIZE = 20;

export function OpsAdminsView() {
  const [activeTab, setActiveTab] = useState<"directory" | "matrix">("directory");
  const [searchQuery, setSearchQuery] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<"active" | "disabled" | "ALL">("ALL");

  const [isInviteOpen, setIsInviteOpen] = useState(false);
  const [selectedAdminForEdit, setSelectedAdminForEdit] = useState<AdminRoleUser | null>(null);
  const [isEditDrawerOpen, setIsEditDrawerOpen] = useState(false);

  const [rolePresets, setRolePresets] = useState<BackendAdminRolePreset[]>([]);
  const [invitations, setInvitations] = useState<AdminRoleUser[]>([]);
  const [invitationsRefresh, setInvitationsRefresh] = useState(0);

  // Debounce search
  useEffect(() => {
    const timer = setTimeout(() => setDebouncedSearch(searchQuery), 300);
    return () => clearTimeout(timer);
  }, [searchQuery]);

  // Load role presets (used by invite + edit + matrix)
  useEffect(() => {
    let active = true;
    getAdminRolesApi()
      .then((presets) => {
        if (active) setRolePresets(presets);
      })
      .catch(() => {
        // Role presets are non-critical for the directory list
      });
    return () => {
      active = false;
    };
  }, []);

  // Load pending invitations
  useEffect(() => {
    let active = true;
    getAdminInvitationsApi({ limit: 100 })
      .then((res) => {
        if (active) setInvitations(res.items.map(mapBackendInvitationToAdminRoleUser));
      })
      .catch(() => {
        // Invitations are supplementary; ignore failures
      });
    return () => {
      active = false;
    };
  }, [invitationsRefresh]);

  const directory = usePagedList<AdminRoleUser>({
    fetchPage: useCallback(
      (cursor?: string) =>
        getAdminAdministratorsApi({
          q: debouncedSearch || undefined,
          status: statusFilter !== "ALL" ? statusFilter : undefined,
          limit: PAGE_SIZE,
          cursor,
        }).then((res) => ({
          items: res.items.map(mapBackendAdministratorToAdminRoleUser),
          totalCount: res.totalCount,
          nextCursor: res.nextCursor,
        })),
      [debouncedSearch, statusFilter]
    ),
  });

  const refreshAll = () => {
    directory.refetch();
    setInvitationsRefresh((n) => n + 1);
  };

  const handleToggleSuspend = async (admin: AdminRoleUser) => {
    const nextEnabled = admin.status === "Suspended";
    try {
      await updateAdminAdministratorApi(admin.id, { enabled: nextEnabled });
      toast.success(nextEnabled ? "Administrator reactivated." : "Administrator suspended.");
      refreshAll();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to update access.");
    }
  };

  const handleEnforceMfa = async (admin: AdminRoleUser) => {
    try {
      await updateAdminAdministratorApi(admin.id, { mfaStatus: "ENFORCED" as AdminMfaStatus });
      toast.success("MFA policy enforced on account.");
      refreshAll();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to enforce MFA.");
    }
  };

  const handleRevokeInvitation = async (admin: AdminRoleUser) => {
    const id = admin.invitationId || admin.id;
    if (!window.confirm(`Revoke the pending invitation for ${admin.email}?`)) return;
    try {
      await revokeAdminInvitationApi(id);
      toast.success("Invitation revoked.");
      setInvitationsRefresh((n) => n + 1);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to revoke invitation.");
    }
  };

  const rolePresetNames = rolePresets.map((p) => p.name);
  const directoryCount = directory.totalCount + invitations.length;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="text-xs font-semibold text-neutral-400 mb-1">Administrators &amp; roles</div>
          <h1 className="text-2xl font-extrabold text-[#001B40] tracking-tight">
            Administrators and roles
          </h1>
          <p className="text-xs text-neutral-500 mt-0.5">
            Who can access what and with what authority. Role and permission changes are audited.
          </p>
        </div>

        <button
          type="button"
          onClick={() => setIsInviteOpen(true)}
          className="px-4 py-2.5 rounded-xl bg-[#001B40] text-white text-xs font-bold hover:bg-[#074292] shadow-xs flex items-center gap-1.5 cursor-pointer shrink-0 self-start sm:self-auto"
        >
          <span>+</span>
          <span>Invite admin</span>
        </button>
      </div>

      {/* Tab Navigation */}
      <div className="border-b border-neutral-200">
        <nav className="flex items-center gap-6 text-xs font-bold">
          <button
            type="button"
            onClick={() => setActiveTab("directory")}
            className={`pb-3 px-1 border-b-2 flex items-center gap-1.5 cursor-pointer transition-colors ${
              activeTab === "directory"
                ? "border-[#001B40] text-[#001B40]"
                : "border-transparent text-neutral-500 hover:text-neutral-800"
            }`}
          >
            <span>Staff Directory</span>
            <span className="text-[10px] text-neutral-400 font-normal">({directoryCount})</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab("matrix")}
            className={`pb-3 px-1 border-b-2 flex items-center gap-1.5 cursor-pointer transition-colors ${
              activeTab === "matrix"
                ? "border-[#001B40] text-[#001B40]"
                : "border-transparent text-neutral-500 hover:text-neutral-800"
            }`}
          >
            <span>Permissions Matrix</span>
            <span className="text-[10px] text-blue-600 bg-blue-50 px-1.5 py-0.5 rounded font-bold border border-blue-100">
              Governance
            </span>
          </button>
        </nav>
      </div>

      {/* Directory Tab */}
      {activeTab === "directory" && (
        <div className="space-y-4">
          {/* Filters */}
          <div className="flex flex-col sm:flex-row sm:items-center gap-3">
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search by name or email..."
              className="flex-1 p-2.5 rounded-xl border border-neutral-300 text-xs focus:outline-none focus:border-[#001B40]"
            />
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value as "active" | "disabled" | "ALL")}
              className="p-2.5 rounded-xl border border-neutral-300 text-xs bg-white focus:outline-none focus:border-[#001B40]"
            >
              <option value="ALL">All statuses</option>
              <option value="active">Active</option>
              <option value="disabled">Disabled</option>
            </select>
          </div>

          <div className="bg-white rounded-2xl border border-neutral-200 shadow-xs overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="border-b border-neutral-200 bg-neutral-50/50 text-[11px] font-bold text-neutral-400 uppercase tracking-wider">
                    <th className="py-3 px-4">Administrator</th>
                    <th className="py-3 px-4">Role</th>
                    <th className="py-3 px-4">MFA Security</th>
                    <th className="py-3 px-4">Status</th>
                    <th className="py-3 px-4">Last active</th>
                    <th className="py-3 px-4 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-neutral-100">
                  {/* Pending invitations */}
                  {invitations.map((adm) => (
                    <tr key={`inv-${adm.id}`} className="hover:bg-neutral-50/60 transition-colors bg-blue-50/20">
                      <td className="py-3.5 px-4 whitespace-nowrap">
                        <div className="flex items-center gap-3">
                          <div className="w-8 h-8 rounded-full bg-blue-100 text-blue-800 flex items-center justify-center font-bold text-xs shrink-0">
                            {adm.fullName.charAt(0)}
                          </div>
                          <div>
                            <span className="font-bold text-neutral-900 block">{adm.fullName}</span>
                            <span className="text-[11px] text-neutral-500 font-mono">{adm.email}</span>
                          </div>
                        </div>
                      </td>
                      <td className="py-3.5 px-4 whitespace-nowrap">
                        <span className="whitespace-nowrap shrink-0 inline-flex items-center px-2.5 py-0.5 rounded-md text-[11px] font-semibold bg-neutral-100 text-neutral-800">
                          {adm.role}
                        </span>
                      </td>
                      <td className="py-3.5 px-4 whitespace-nowrap text-neutral-400">—</td>
                      <td className="py-3.5 px-4 whitespace-nowrap">
                        <span className="whitespace-nowrap shrink-0 inline-flex items-center px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-blue-100 text-blue-800">
                          ● Invited
                        </span>
                      </td>
                      <td className="py-3.5 px-4 text-neutral-500 whitespace-nowrap">
                        {adm.invitationExpiresAt
                          ? `Expires ${new Date(adm.invitationExpiresAt).toLocaleDateString("en-GB", {
                              day: "numeric",
                              month: "short",
                            })}`
                          : "—"}
                      </td>
                      <td className="py-3.5 px-4 text-right whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() => handleRevokeInvitation(adm)}
                          className="text-xs font-semibold text-red-600 hover:underline cursor-pointer"
                        >
                          Revoke invite
                        </button>
                      </td>
                    </tr>
                  ))}

                  {/* Administrators */}
                  {directory.isLoading ? (
                    <tr>
                      <td colSpan={6} className="py-10 text-center text-neutral-400 text-xs">
                        Loading…
                      </td>
                    </tr>
                  ) : directory.error ? (
                    <tr>
                      <td colSpan={6} className="py-10 text-center text-red-600 text-xs">
                        {directory.error}
                      </td>
                    </tr>
                  ) : directory.items.length === 0 && invitations.length === 0 ? (
                    <tr>
                      <td colSpan={6} className="py-10 text-center text-neutral-400 text-xs">
                        No administrators found.
                      </td>
                    </tr>
                  ) : (
                    directory.items.map((adm) => (
                      <tr key={adm.id} className="hover:bg-neutral-50/60 transition-colors">
                        <td className="py-3.5 px-4 whitespace-nowrap">
                          <div className="flex items-center gap-3">
                            <div className="w-8 h-8 rounded-full bg-[#001B40] text-white flex items-center justify-center font-bold text-xs shrink-0">
                              {adm.fullName.charAt(0)}
                            </div>
                            <div>
                              <span className="font-bold text-neutral-900 block">{adm.fullName}</span>
                              <span className="text-[11px] text-neutral-500 font-mono">{adm.email}</span>
                            </div>
                          </div>
                        </td>

                        <td className="py-3.5 px-4 whitespace-nowrap">
                          <span className="whitespace-nowrap shrink-0 inline-flex items-center px-2.5 py-0.5 rounded-md text-[11px] font-semibold bg-neutral-100 text-neutral-800">
                            {adm.role}
                          </span>
                        </td>

                        <td className="py-3.5 px-4 whitespace-nowrap">
                          {adm.mfaStatus === "ENFORCED" ? (
                            <span className="whitespace-nowrap shrink-0 inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-emerald-100 text-emerald-800">
                              🛡️ Enforced ({adm.mfaMethod === "SMS_2FA" ? "SMS" : "App"})
                            </span>
                          ) : adm.mfaStatus === "PENDING_SETUP" ? (
                            <span className="whitespace-nowrap shrink-0 inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-amber-100 text-amber-800">
                              ⏳ Pending setup
                            </span>
                          ) : (
                            <div className="inline-flex items-center gap-2">
                              <span className="whitespace-nowrap shrink-0 inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-bold bg-red-100 text-red-800">
                                ✕ Disabled
                              </span>
                              <button
                                type="button"
                                onClick={() => handleEnforceMfa(adm)}
                                className="text-[10px] text-[#074292] font-bold hover:underline cursor-pointer"
                              >
                                Enforce
                              </button>
                            </div>
                          )}
                        </td>

                        <td className="py-3.5 px-4 whitespace-nowrap">
                          <span
                            className={`whitespace-nowrap shrink-0 inline-flex items-center px-2.5 py-0.5 rounded-full text-[10px] font-bold ${
                              adm.status === "Active"
                                ? "bg-emerald-100 text-emerald-800"
                                : "bg-red-100 text-red-800"
                            }`}
                          >
                            ● {adm.status}
                          </span>
                        </td>

                        <td className="py-3.5 px-4 text-neutral-500 whitespace-nowrap">
                          {adm.lastActive}
                        </td>

                        <td className="py-3.5 px-4 text-right whitespace-nowrap">
                          <div className="inline-flex items-center gap-3">
                            <button
                              type="button"
                              onClick={() => {
                                setSelectedAdminForEdit(adm);
                                setIsEditDrawerOpen(true);
                              }}
                              className="text-xs font-semibold text-[#074292] hover:underline cursor-pointer"
                            >
                              Edit role
                            </button>
                            <button
                              type="button"
                              onClick={() => handleToggleSuspend(adm)}
                              className={`text-xs font-semibold cursor-pointer ${
                                adm.status === "Suspended"
                                  ? "text-emerald-700 hover:underline"
                                  : "text-red-600 hover:underline"
                              }`}
                            >
                              {adm.status === "Suspended" ? "Reactivate" : "Suspend"}
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>

            {/* Footer */}
            <div className="p-4 border-t border-neutral-200 flex items-center justify-between text-xs text-neutral-500">
              <span>
                Showing <strong className="text-neutral-800">{directory.items.length}</strong> of{" "}
                <strong className="text-neutral-800">{directory.totalCount}</strong>
                {invitations.length > 0 && ` · ${invitations.length} pending invite(s)`}
              </span>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  disabled={!directory.hasPrev || directory.isLoading}
                  onClick={directory.goPrev}
                  className="px-2.5 py-1 rounded-lg border border-neutral-200 text-neutral-600 hover:bg-neutral-100 text-xs font-semibold disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
                >
                  &lt; Prev
                </button>
                <span className="px-2 py-1 text-xs font-semibold text-neutral-700">
                  Page {directory.page}
                </span>
                <button
                  type="button"
                  disabled={!directory.hasNext || directory.isLoading}
                  onClick={directory.goNext}
                  className="px-2.5 py-1 rounded-lg border border-neutral-200 text-neutral-600 hover:bg-neutral-100 text-xs font-semibold disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
                >
                  Next &gt;
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Permissions Matrix Tab */}
      {activeTab === "matrix" && (
        <div className="space-y-4">
          <div className="p-4 bg-blue-50/50 rounded-2xl border border-blue-100 text-xs text-neutral-600 space-y-1">
            <span className="font-bold text-[#001B40] block text-sm">
              Role Authority Matrix &amp; Principle of Least Privilege
            </span>
            <p>
              Admins only possess privileges strictly necessary for their departmental responsibilities. Sensitive operations require secondary PIN authorization and are logged to the immutable audit trail.
            </p>
          </div>

          {rolePresets.length === 0 ? (
            <div className="bg-white rounded-2xl border border-neutral-200 shadow-xs py-12 text-center text-neutral-400 text-xs">
              No role presets available.
            </div>
          ) : (
            <div className="bg-white rounded-2xl border border-neutral-200 shadow-xs overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="border-b border-neutral-200 bg-neutral-50/70 text-[11px] font-bold text-neutral-500 uppercase tracking-wider">
                      <th className="py-3 px-4 min-w-[240px]">Permission &amp; Scope</th>
                      {rolePresets.map((preset) => (
                        <th key={preset.name} className="py-3 px-3 text-center whitespace-nowrap min-w-[110px]">
                          <span className="font-extrabold text-[#001B40] block">{preset.name}</span>
                          {preset.permissions.length === 0 && (
                            <span className="text-[9px] text-emerald-700 font-bold">Full access</span>
                          )}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-neutral-100">
                    {ADMIN_PERMISSION_META.map((perm) => (
                      <tr key={perm.key} className="hover:bg-neutral-50/60 transition-colors">
                        <td className="py-3 px-4">
                          <span className="font-bold text-neutral-900 block">{perm.label}</span>
                          <span className="text-[11px] text-neutral-500 block">{perm.description}</span>
                        </td>
                        {rolePresets.map((preset) => {
                          const hasPerm =
                            preset.permissions.length === 0 || preset.permissions.includes(perm.key);
                          return (
                            <td key={`${preset.name}-${perm.key}`} className="py-3 px-3 text-center">
                              {hasPerm ? (
                                <span className="w-6 h-6 rounded-full bg-emerald-100 text-emerald-800 font-extrabold inline-flex items-center justify-center text-xs">
                                  ✓
                                </span>
                              ) : (
                                <span className="text-neutral-300 font-mono text-sm">—</span>
                              )}
                            </td>
                          );
                        })}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Invite Modal */}
      <OpsInviteAdminModal
        isOpen={isInviteOpen}
        onClose={() => setIsInviteOpen(false)}
        rolePresets={rolePresetNames}
        onInvited={() => {
          toast.success("Staff invitation sent.");
          setInvitationsRefresh((n) => n + 1);
        }}
      />

      {/* Edit Role Drawer */}
      <OpsEditAdminRoleDrawer
        admin={selectedAdminForEdit}
        isOpen={isEditDrawerOpen}
        rolePresets={rolePresets}
        onClose={() => {
          setIsEditDrawerOpen(false);
          setSelectedAdminForEdit(null);
        }}
        onChanged={refreshAll}
      />
    </div>
  );
}
