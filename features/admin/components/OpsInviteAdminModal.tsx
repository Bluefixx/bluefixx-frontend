"use client";

import React, { useEffect, useState } from "react";
import { createAdminInvitationApi } from "@/lib/api/admin-roles";

interface OpsInviteAdminModalProps {
  isOpen: boolean;
  onClose: () => void;
  /** Named role presets from GET /admin/roles. */
  rolePresets: string[];
  /** Called after a successful invitation is dispatched. */
  onInvited: () => void;
}

export function OpsInviteAdminModal({
  isOpen,
  onClose,
  rolePresets,
  onInvited,
}: OpsInviteAdminModalProps) {
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [role, setRole] = useState("");
  const [enforceMfa, setEnforceMfa] = useState(true);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (isOpen) {
      setFullName("");
      setEmail("");
      setRole(rolePresets[0] || "Support Agent");
      setEnforceMfa(true);
      setIsSubmitting(false);
      setError(null);
    }
  }, [isOpen, rolePresets]);

  if (!isOpen) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!fullName.trim() || !email.trim()) return;

    setIsSubmitting(true);
    setError(null);
    try {
      await createAdminInvitationApi({
        fullName: fullName.trim(),
        email: email.trim().toLowerCase(),
        role,
        enforceMfa,
      });
      onInvited();
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to send invitation.");
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 backdrop-blur-xs p-4 animate-in fade-in duration-200">
      <div className="w-full max-w-md bg-white rounded-2xl shadow-2xl border border-neutral-200 p-6 space-y-4 animate-in zoom-in-95 duration-200">
        <div className="flex items-center justify-between border-b border-neutral-100 pb-3">
          <h3 className="text-base font-extrabold text-[#001B40]">
            Invite New Administrator
          </h3>
          <button
            type="button"
            onClick={onClose}
            className="text-neutral-400 hover:text-neutral-700 text-sm p-1 rounded-md"
          >
            ✕
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-3.5 text-xs">
          {error && (
            <div className="p-2.5 rounded-xl bg-red-50 border border-red-200 text-red-700 font-semibold">
              {error}
            </div>
          )}

          <div>
            <label className="block font-bold text-neutral-700 mb-1">
              Full Name <span className="text-red-500">*</span>
            </label>
            <input
              type="text"
              required
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              placeholder="e.g. Ebuka Emmanuel"
              className="w-full p-2.5 rounded-xl border border-neutral-300 focus:outline-none focus:border-[#001B40]"
            />
          </div>

          <div>
            <label className="block font-bold text-neutral-700 mb-1">
              Work Email Address <span className="text-red-500">*</span>
            </label>
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="name@bluefixxllp.com"
              className="w-full p-2.5 rounded-xl border border-neutral-300 focus:outline-none focus:border-[#001B40]"
            />
          </div>

          <div>
            <label className="block font-bold text-neutral-700 mb-1">
              Assigned Operational Role
            </label>
            <select
              value={role}
              onChange={(e) => setRole(e.target.value)}
              className="w-full p-2.5 rounded-xl border border-neutral-300 bg-white focus:outline-none focus:border-[#001B40]"
            >
              {rolePresets.length === 0 && <option value="">Loading roles…</option>}
              {rolePresets.map((preset) => (
                <option key={preset} value={preset}>
                  {preset}
                </option>
              ))}
            </select>
          </div>

          {/* MFA Enforcement Toggle */}
          <div className="p-3 bg-blue-50/60 rounded-xl border border-blue-100 flex items-start gap-2.5">
            <input
              type="checkbox"
              id="enforceMfa"
              checked={enforceMfa}
              onChange={(e) => setEnforceMfa(e.target.checked)}
              className="rounded text-[#001B40] mt-0.5"
            />
            <label htmlFor="enforceMfa" className="cursor-pointer">
              <span className="font-bold text-[#001B40] block">Enforce Multi-Factor Authentication (2FA)</span>
              <span className="text-[11px] text-neutral-600 block mt-0.5">
                The invitee will be required to add a second factor before the policy is satisfied on their account.
              </span>
            </label>
          </div>

          <p className="text-[11px] text-neutral-500 italic pt-1">
            An invite email with a 24-hour single-use setup link will be dispatched to this address. The invitee must authenticate with this email before accepting.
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
              disabled={isSubmitting}
              className="px-5 py-2 rounded-xl bg-[#001B40] text-white font-bold hover:bg-[#074292] disabled:opacity-50 transition-colors shadow-xs cursor-pointer"
            >
              {isSubmitting ? "Sending invite..." : "Send Invite"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
