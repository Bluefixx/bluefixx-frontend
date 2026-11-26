"use client";

import React, { useEffect, useState } from "react";
import { AdminMfaStatus, AdminRoleUser } from "../types";
import {
  BackendAdminPermission,
  BackendAdminRolePreset,
  ADMIN_PERMISSION_META,
  updateAdminAdministratorApi,
  deleteAdminAdministratorApi,
} from "@/lib/api/admin-roles";

interface OpsEditAdminRoleDrawerProps {
  admin: AdminRoleUser | null;
  isOpen: boolean;
  rolePresets: BackendAdminRolePreset[];
  onClose: () => void;
  /** Called after a successful update or removal so the directory can refetch. */
  onChanged: () => void;
}

const MFA_OPTIONS: { value: AdminMfaStatus; label: string }[] = [
  { value: "ENFORCED", label: "Enforced (policy configured)" },
  { value: "PENDING_SETUP", label: "Pending setup" },
  { value: "DISABLED", label: "Disabled" },
];

export function OpsEditAdminRoleDrawer({
  admin,
  isOpen,
  rolePresets,
  onClose,
  onChanged,
}: OpsEditAdminRoleDrawerProps) {
  const [role, setRole] = useState("");
  const [permissions, setPermissions] = useState<string[]>([]);
  const [mfaStatus, setMfaStatus] = useState<AdminMfaStatus>("PENDING_SETUP");
  const [enabled, setEnabled] = useState(true);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isRemoving, setIsRemoving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (admin) {
      setRole(admin.role);
      setPermissions(admin.permissions ?? []);
      setMfaStatus(admin.mfaStatus);
      setEnabled(admin.status !== "Suspended");
      setError(null);
      setIsSubmitting(false);
      setIsRemoving(false);
    }
  }, [admin]);

  if (!isOpen || !admin) return null;

  const handleRoleChange = (value: string) => {
    setRole(value);
    const preset = rolePresets.find((p) => p.name === value);
    if (preset) setPermissions(preset.permissions);
  };

  const togglePermission = (key: BackendAdminPermission) => {
    setPermissions((prev) =>
      prev.includes(key) ? prev.filter((p) => p !== key) : [...prev, key]
    );
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSubmitting(true);
    setError(null);
    try {
      await updateAdminAdministratorApi(admin.id, {
        role,
        permissions: permissions as BackendAdminPermission[],
        mfaStatus,
        enabled,
      });
      onChanged();
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to update administrator.");
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleRemove = async () => {
    if (!window.confirm(`Remove administrator access for ${admin.fullName}? Other roles are preserved.`)) {
      return;
    }
    setIsRemoving(true);
    setError(null);
    try {
      await deleteAdminAdministratorApi(admin.id);
      onChanged();
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to remove administrator access.");
    } finally {
      setIsRemoving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-black/40 backdrop-blur-xs transition-opacity animate-in fade-in duration-200">
      <div className="w-full max-w-md bg-white h-full shadow-2xl flex flex-col border-l border-neutral-200 overflow-hidden animate-in slide-in-from-right duration-200">
        <div className="px-6 py-4 border-b border-neutral-200 flex items-center justify-between bg-neutral-50/70">
          <div>
            <span className="text-xs font-bold text-neutral-400 uppercase tracking-wider">
              Role &amp; Permissions
            </span>
            <h2 className="text-base font-bold text-[#001B40] mt-0.5">
              {admin.fullName}
            </h2>
            <p className="text-[11px] text-neutral-500 font-mono">{admin.email}</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 text-neutral-400 hover:text-neutral-700 hover:bg-neutral-100 rounded-lg transition-colors cursor-pointer"
          >
            ✕
          </button>
        </div>

        <form onSubmit={handleSave} className="flex-1 overflow-y-auto px-6 py-5 space-y-5 text-xs">
          {error && (
            <div className="p-3 bg-red-50 border border-red-200 text-red-700 rounded-xl font-semibold">
              {error}
            </div>
          )}

          <div>
            <label className="block font-bold text-neutral-700 mb-1.5 uppercase tracking-wider text-[11px]">
              Assigned Operational Role
            </label>
            <select
              value={role}
              onChange={(e) => handleRoleChange(e.target.value)}
              className="w-full p-2.5 rounded-xl border border-neutral-300 text-xs bg-white focus:outline-none focus:border-[#001B40]"
            >
              {!rolePresets.some((p) => p.name === role) && role && (
                <option value={role}>{role}</option>
              )}
              {rolePresets.map((preset) => (
                <option key={preset.name} value={preset.name}>
                  {preset.name}
                </option>
              ))}
            </select>
          </div>

          {/* Permission scopes */}
          <div className="space-y-2">
            <span className="text-[10px] font-bold text-neutral-400 uppercase">
              Permission Scopes
            </span>
            {permissions.length === 0 && (
              <p className="text-[11px] text-amber-800 bg-amber-50 border border-amber-200 rounded-lg p-2">
                No granular permissions set — this account retains legacy full-admin access.
              </p>
            )}
            <div className="space-y-1.5">
              {ADMIN_PERMISSION_META.map((perm) => (
                <label
                  key={perm.key}
                  className="flex items-start gap-2.5 p-2.5 rounded-xl border border-neutral-200 hover:bg-neutral-50/70 cursor-pointer"
                >
                  <input
                    type="checkbox"
                    checked={permissions.includes(perm.key)}
                    onChange={() => togglePermission(perm.key)}
                    className="rounded text-[#001B40] mt-0.5"
                  />
                  <span>
                    <span className="font-bold text-neutral-900 block">{perm.label}</span>
                    <span className="text-[11px] text-neutral-500 block">{perm.description}</span>
                  </span>
                </label>
              ))}
            </div>
          </div>

          {/* MFA policy */}
          <div>
            <label className="block font-bold text-neutral-700 mb-1.5 uppercase tracking-wider text-[11px]">
              Multi-Factor Authentication
            </label>
            <select
              value={mfaStatus}
              onChange={(e) => setMfaStatus(e.target.value as AdminMfaStatus)}
              className="w-full p-2.5 rounded-xl border border-neutral-300 text-xs bg-white focus:outline-none focus:border-[#001B40]"
            >
              {MFA_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>
            <p className="text-[10px] text-neutral-500 mt-1.5 leading-relaxed">
              Stored as configured policy. Authentication does not yet perform a second-factor challenge, so
              this is not proof a second factor was completed.
            </p>
          </div>

          {/* Access state */}
          <div>
            <label className="block font-bold text-neutral-700 mb-1.5 uppercase tracking-wider text-[11px]">
              Access State
            </label>
            <select
              value={enabled ? "enabled" : "disabled"}
              onChange={(e) => setEnabled(e.target.value === "enabled")}
              className="w-full p-2.5 rounded-xl border border-neutral-300 text-xs bg-white focus:outline-none focus:border-[#001B40]"
            >
              <option value="enabled">Enabled</option>
              <option value="disabled">Suspended (revokes active sessions)</option>
            </select>
          </div>

          <div className="p-3 rounded-xl border border-amber-200 bg-amber-50 text-[11px] text-amber-900 leading-relaxed">
            <span className="font-bold block">Sensitive privilege changes are audited</span>
            Granting or revoking access is logged to the immutable audit trail.
          </div>

          <div className="pt-4 border-t border-neutral-200 flex items-center justify-between gap-2">
            <button
              type="button"
              onClick={handleRemove}
              disabled={isRemoving || isSubmitting}
              className="px-4 py-2 rounded-xl border border-red-200 text-red-600 font-bold hover:bg-red-50 disabled:opacity-50 cursor-pointer"
            >
              {isRemoving ? "Removing..." : "Remove admin access"}
            </button>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2 rounded-xl border border-neutral-300 font-bold text-neutral-700 hover:bg-neutral-100 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={isSubmitting || isRemoving}
                className="px-5 py-2 rounded-xl bg-[#001B40] text-white font-bold hover:bg-[#074292] disabled:opacity-50 transition-colors shadow-xs cursor-pointer"
              >
                {isSubmitting ? "Saving..." : "Save changes"}
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
}
