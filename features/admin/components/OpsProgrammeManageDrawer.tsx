"use client";

import React, { useState, useEffect, useCallback } from "react";
import Link from "next/link";
import toast from "react-hot-toast";
import { formatNaira } from "@/lib/utils/currency";
import {
  AdminApprenticeshipProgramme,
  AdminApprenticeshipProgrammeStatus,
} from "../types";
import {
  getAdminTrainingProgramDetailApi,
  updateAdminTrainingProgramControlsApi,
  mapBackendProgramToAdminApprenticeshipProgramme,
} from "@/lib/api/admin-talent";

interface OpsProgrammeManageDrawerProps {
  programme: AdminApprenticeshipProgramme | null;
  isOpen: boolean;
  onClose: () => void;
  onProgrammeUpdated?: () => void;
}

const STATUS_OPTIONS: { value: AdminApprenticeshipProgrammeStatus; label: string }[] = [
  { value: "DRAFT", label: "Draft (not yet discoverable)" },
  { value: "PUBLISHED", label: "Published (open for applications)" },
  { value: "PAUSED", label: "Paused (admissions on hold)" },
  { value: "CLOSED", label: "Closed (cohort finished)" },
];

function statusBadgeClass(status: AdminApprenticeshipProgrammeStatus): string {
  switch (status) {
    case "PUBLISHED":
      return "bg-emerald-100 text-emerald-800";
    case "PAUSED":
      return "bg-amber-100 text-amber-800";
    case "CLOSED":
      return "bg-red-100 text-red-800";
    default:
      return "bg-neutral-200 text-neutral-700";
  }
}

function statusLabel(status: AdminApprenticeshipProgrammeStatus): string {
  return STATUS_OPTIONS.find((o) => o.value === status)?.label.split(" ")[0] || status;
}

export function OpsProgrammeManageDrawer({
  programme,
  isOpen,
  onClose,
  onProgrammeUpdated,
}: OpsProgrammeManageDrawerProps) {
  const [detail, setDetail] = useState<AdminApprenticeshipProgramme | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);

  const [capacity, setCapacity] = useState(programme?.capacity || 0);
  const [status, setStatus] = useState<AdminApprenticeshipProgrammeStatus>(
    programme?.status || "PUBLISHED"
  );
  const [isAdmissionsPaused, setIsAdmissionsPaused] = useState(Boolean(programme?.admissionsPaused));
  const [isSaving, setIsSaving] = useState(false);

  const programmeId = programme?.id;

  const loadDetail = useCallback(async (id: string) => {
    setIsLoading(true);
    setLoadError(null);
    try {
      const raw = await getAdminTrainingProgramDetailApi(id);
      const mapped = mapBackendProgramToAdminApprenticeshipProgramme(raw);
      setDetail(mapped);
      setCapacity(mapped.capacity);
      setStatus(mapped.status);
      setIsAdmissionsPaused(Boolean(mapped.admissionsPaused));
    } catch (err: unknown) {
      setLoadError(err instanceof Error ? err.message : "Failed to load programme detail.");
    } finally {
      setIsLoading(false);
    }
  }, []);

  // Fetch full detail when the drawer opens for a new programme
  useEffect(() => {
    if (!isOpen || !programmeId) {
      setDetail(null);
      return;
    }
    setDetail(programme);
    setCapacity(programme?.capacity || 0);
    setStatus(programme?.status || "PUBLISHED");
    setIsAdmissionsPaused(Boolean(programme?.admissionsPaused));
    loadDetail(programmeId);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen, programmeId]);

  if (!isOpen || !programme) return null;

  const view = detail || programme;
  const enrolledCount = view.enrolledCount;
  const effectiveCapacity = capacity || view.capacity;
  const percentEnrolled =
    effectiveCapacity > 0 ? Math.round((enrolledCount / effectiveCapacity) * 100) : 0;
  const escrowPool = view.escrowPoolKobo ?? view.feeKobo * enrolledCount;

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!programmeId) return;
    if (capacity < enrolledCount) {
      toast.error(`Capacity cannot be lower than current enrollment (${enrolledCount}).`);
      return;
    }
    setIsSaving(true);
    try {
      const updated = await updateAdminTrainingProgramControlsApi(programmeId, {
        capacity,
        admissionsPaused: isAdmissionsPaused,
        status,
      });
      const mapped = mapBackendProgramToAdminApprenticeshipProgramme(updated);
      setDetail(mapped);
      toast.success("Programme settings updated.");
      onProgrammeUpdated?.();
      onClose();
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : "Failed to update programme settings.");
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-black/40 backdrop-blur-xs transition-opacity animate-in fade-in duration-200">
      <div className="w-full max-w-lg bg-white h-full shadow-2xl flex flex-col border-l border-neutral-200 overflow-hidden animate-in slide-in-from-right duration-200">
        {/* Header */}
        <div className="px-6 py-4 border-b border-neutral-200 flex items-center justify-between bg-neutral-50/70">
          <div>
            <div className="flex items-center gap-2">
              <span className="text-xs font-bold text-neutral-400 uppercase tracking-wider">
                Programme Management
              </span>
              <span className="text-xs font-semibold px-2 py-0.5 rounded-full bg-neutral-200 text-neutral-700">
                {view.id}
              </span>
            </div>
            <h2 className="text-base font-bold text-[#001B40] mt-0.5">{view.title}</h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 text-neutral-400 hover:text-neutral-700 hover:bg-neutral-100 rounded-lg transition-colors cursor-pointer"
          >
            ✕
          </button>
        </div>

        {/* Content Body */}
        <div className="flex-1 overflow-y-auto px-6 py-5 space-y-5 text-xs">
          {isLoading && (
            <div className="py-6 text-center text-neutral-400 text-xs">Loading programme…</div>
          )}

          {loadError && !isLoading && (
            <div className="p-3 rounded-xl border border-red-200 bg-red-50 text-red-700 text-xs flex items-center justify-between gap-3">
              <span>{loadError}</span>
              <button
                type="button"
                onClick={() => programmeId && loadDetail(programmeId)}
                className="font-bold underline cursor-pointer"
              >
                Retry
              </button>
            </div>
          )}

          {/* Quick Specifications */}
          <div className="p-4 rounded-xl border border-neutral-200 bg-neutral-50/40 grid grid-cols-2 gap-3.5">
            <div>
              <span className="text-[10px] font-bold text-neutral-400 uppercase">Trade</span>
              <p className="font-bold text-neutral-900 mt-0.5">{view.trade}</p>
            </div>
            <div>
              <span className="text-[10px] font-bold text-neutral-400 uppercase">Cohort</span>
              <p className="font-bold text-neutral-900 mt-0.5">{view.cohort}</p>
            </div>
            <div>
              <span className="text-[10px] font-bold text-neutral-400 uppercase">Location</span>
              <p className="font-semibold text-neutral-800 mt-0.5">{view.location || "—"}</p>
            </div>
            <div>
              <span className="text-[10px] font-bold text-neutral-400 uppercase">Duration</span>
              <p className="font-semibold text-neutral-800 mt-0.5">{view.duration}</p>
            </div>
          </div>

          {/* Master Artisan Card */}
          <div className="p-4 rounded-xl border border-neutral-200 bg-white flex items-center justify-between">
            <div>
              <span className="text-[10px] font-bold text-neutral-400 uppercase">
                Supervising Master Artisan
              </span>
              <p className="font-bold text-sm text-[#001B40] mt-0.5">{view.masterArtisanName}</p>
              <p className="text-[11px] text-neutral-500">{view.trade} Specialist</p>
            </div>
            {view.masterArtisanId && (
              <Link
                href={`/ops/users/${view.masterArtisanId}`}
                className="px-3 py-1.5 rounded-lg border border-neutral-300 text-xs font-bold text-neutral-700 hover:bg-neutral-50"
              >
                View Profile →
              </Link>
            )}
          </div>

          {/* Enrollment Progress & Capacity */}
          <div className="p-4 rounded-xl border border-neutral-200 bg-white space-y-3">
            <div className="flex items-center justify-between">
              <div>
                <span className="text-[10px] font-bold text-neutral-400 uppercase">
                  Enrollment &amp; Capacity
                </span>
                <p className="font-bold text-sm text-neutral-900 mt-0.5">
                  {enrolledCount} of {effectiveCapacity} slots filled ({percentEnrolled}%)
                </p>
              </div>
              <span
                className={`whitespace-nowrap shrink-0 inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-bold ${statusBadgeClass(
                  status
                )}`}
              >
                ● {statusLabel(status)}
              </span>
            </div>

            <div className="w-full h-2 bg-neutral-200 rounded-full overflow-hidden">
              <div
                className="h-full bg-[#001B40] rounded-full transition-all"
                style={{ width: `${Math.min(percentEnrolled, 100)}%` }}
              />
            </div>

            <div className="flex justify-between text-[11px] text-neutral-500 pt-1">
              <span>
                Remaining Open Slots:{" "}
                <strong className="text-neutral-800">
                  {Math.max(effectiveCapacity - enrolledCount, 0)}
                </strong>
              </span>
              <span>
                Cohort Fee: <strong className="text-neutral-800">{formatNaira(view.feeKobo, true)}</strong>
              </span>
            </div>
          </div>

          {/* Financial Pool Summary */}
          <div className="p-4 rounded-xl border border-neutral-200 bg-neutral-50/50 space-y-2">
            <span className="text-[10px] font-bold text-neutral-400 uppercase">
              Cohort Financial Escrow Pool
            </span>
            <div className="grid grid-cols-2 gap-3 pt-1">
              <div>
                <span className="text-neutral-500 text-[11px]">Fee per Apprentice:</span>
                <p className="font-bold text-neutral-900 text-sm">{formatNaira(view.feeKobo, true)}</p>
              </div>
              <div>
                <span className="text-neutral-500 text-[11px]">Total Escrow Pool:</span>
                <p className="font-bold text-emerald-700 text-sm">{formatNaira(escrowPool, true)}</p>
              </div>
            </div>
            <p className="text-[11px] text-neutral-500 italic pt-1">
              Escrow is released incrementally to the master artisan upon confirmed attendance and
              syllabus milestones.
            </p>
          </div>

          {/* Operational Controls Form */}
          <form onSubmit={handleSave} className="pt-2 border-t border-neutral-200 space-y-4">
            <h3 className="font-bold text-neutral-900 uppercase text-[11px] tracking-wider">
              Operational Governance Controls
            </h3>

            {/* Adjust Capacity */}
            <div>
              <label className="block text-xs font-bold text-neutral-700 mb-1">
                Total Capacity (Available Slots)
              </label>
              <input
                type="number"
                min={enrolledCount}
                max={100}
                value={capacity}
                onChange={(e) => setCapacity(parseInt(e.target.value, 10) || enrolledCount)}
                className="w-full p-2.5 rounded-xl border border-neutral-300 text-xs focus:outline-none focus:border-[#001B40]"
              />
              <span className="text-[10px] text-neutral-400 mt-0.5 block">
                Cannot be lower than current enrollment ({enrolledCount} apprentices).
              </span>
            </div>

            {/* Change Status */}
            <div>
              <label className="block text-xs font-bold text-neutral-700 mb-1">
                Cohort Lifecycle Status
              </label>
              <select
                value={status}
                onChange={(e) =>
                  setStatus(e.target.value as AdminApprenticeshipProgrammeStatus)
                }
                className="w-full p-2.5 rounded-xl border border-neutral-300 text-xs bg-white focus:outline-none focus:border-[#001B40]"
              >
                {STATUS_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </div>

            {/* Pause Admissions Toggle */}
            <div className="p-3 rounded-xl border border-neutral-200 bg-neutral-50/50 flex items-center justify-between">
              <div>
                <p className="font-bold text-neutral-900">Pause Admissions</p>
                <p className="text-[11px] text-neutral-500">
                  Temporarily prevent new talent applications from being submitted. Paused admissions are
                  excluded from public programme discovery.
                </p>
              </div>
              <input
                type="checkbox"
                checked={isAdmissionsPaused}
                onChange={(e) => setIsAdmissionsPaused(e.target.checked)}
                className="w-4 h-4 cursor-pointer"
              />
            </div>

            {/* Submit Action */}
            <div className="flex items-center justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2 rounded-xl border border-neutral-300 text-xs font-bold text-neutral-700 hover:bg-neutral-100 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={isSaving || isLoading}
                className="px-5 py-2 rounded-xl bg-[#001B40] text-white text-xs font-bold hover:bg-[#074292] disabled:opacity-50 transition-colors shadow-xs cursor-pointer"
              >
                {isSaving ? "Saving..." : "Save Changes"}
              </button>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
}
