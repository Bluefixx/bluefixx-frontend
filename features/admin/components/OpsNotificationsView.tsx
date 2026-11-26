"use client";

import React, { useCallback, useEffect, useState } from "react";
import Image from "next/image";
import toast from "react-hot-toast";
import { AdminBroadcastNotification, AdminNotificationTemplate } from "../types";
import {
  getAdminBroadcastsApi,
  sendAdminBroadcastApi,
  retryAdminBroadcastApi,
  getAdminNotificationTemplatesApi,
  saveAdminNotificationTemplateApi,
  deleteAdminNotificationTemplateApi,
  mapBackendBroadcastToAdminBroadcast,
  mapBackendTemplateToAdminNotificationTemplate,
  BackendBroadcastChannel,
  BackendBroadcastSegment,
  BackendBroadcastStatus,
  SendAdminBroadcastPayload,
} from "@/lib/api/admin-notifications";
import { usePagedList } from "../hooks/usePagedList";
import { OpsSecurityPinModal } from "./OpsSecurityPinModal";

const PAGE_SIZE = 20;

const AUDIENCE_OPTIONS = [
  { value: "Workers", label: "Workers" },
  { value: "Customers", label: "Customers" },
  { value: "Talents", label: "Talents / Apprentices" },
  { value: "Pending verification", label: "Pending verification" },
  { value: "All users", label: "All users (Universal)" },
];

const SEGMENT_OPTIONS: { value: BackendBroadcastSegment; label: string }[] = [
  { value: "NONE", label: "No further filter" },
  { value: "LAGOS", label: "Lagos region only" },
  { value: "ABUJA", label: "Abuja region only" },
  { value: "VERIFIED", label: "Tier-2 verified only" },
  { value: "ACTIVE_30D", label: "Active in last 30 days" },
];

const CHANNEL_OPTIONS = [
  { label: "In-app", description: "In-app push & notification feed" },
  { label: "Email", description: "Email" },
  { label: "SMS", description: "SMS" },
];

const PRIORITY_OPTIONS = [
  { value: "NORMAL", label: "Normal" },
  { value: "HIGH", label: "High" },
  { value: "URGENT", label: "Urgent" },
];

const STATUS_OPTIONS: { value: BackendBroadcastStatus | "ALL"; label: string }[] = [
  { value: "ALL", label: "All statuses" },
  { value: "SCHEDULED", label: "Scheduled" },
  { value: "PROCESSING", label: "Processing" },
  { value: "SENT", label: "Sent" },
  { value: "PARTIAL", label: "Partial" },
  { value: "FAILED", label: "Failed" },
  { value: "CANCELLED", label: "Cancelled" },
];

function channelLabelToEnum(label: string): BackendBroadcastChannel {
  if (label === "Email") return "EMAIL";
  if (label === "SMS") return "SMS";
  return "IN_APP";
}

function statusBadgeClass(status: AdminBroadcastNotification["status"]): string {
  switch (status) {
    case "Successful":
      return "bg-emerald-100 text-emerald-800";
    case "Partial":
      return "bg-amber-100 text-amber-800";
    case "Failed":
      return "bg-red-100 text-red-800";
    default:
      return "bg-neutral-100 text-neutral-700";
  }
}

type ComposerPayload = Omit<SendAdminBroadcastPayload, "pin">;

type PendingAction =
  | { type: "send"; payload: ComposerPayload }
  | { type: "test"; payload: ComposerPayload }
  | { type: "retry"; id: string };

export function OpsNotificationsView() {
  // Composer state
  const [audience, setAudience] = useState("Workers");
  const [segmentFilter, setSegmentFilter] = useState<BackendBroadcastSegment>("NONE");
  const [channels, setChannels] = useState<string[]>(["In-app"]);
  const [subject, setSubject] = useState("");
  const [message, setMessage] = useState("");
  const [callToAction, setCallToAction] = useState("");
  const [priority, setPriority] = useState<"NORMAL" | "HIGH" | "URGENT">("NORMAL");
  const [delivery, setDelivery] = useState("Immediately");
  const [scheduledAt, setScheduledAt] = useState("");

  // History filter
  const [statusFilter, setStatusFilter] = useState<BackendBroadcastStatus | "ALL">("ALL");

  // Templates
  const [templates, setTemplates] = useState<AdminNotificationTemplate[]>([]);
  const [templatesRefresh, setTemplatesRefresh] = useState(0);
  const [isTemplatePickerOpen, setIsTemplatePickerOpen] = useState(false);

  // PIN gate & submission
  const [pendingAction, setPendingAction] = useState<PendingAction | null>(null);
  const [isPinModalOpen, setIsPinModalOpen] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Load saved templates
  useEffect(() => {
    let active = true;
    getAdminNotificationTemplatesApi()
      .then((list) => {
        if (active) setTemplates(list.map(mapBackendTemplateToAdminNotificationTemplate));
      })
      .catch(() => {
        // Templates are optional; ignore failures
      });
    return () => {
      active = false;
    };
  }, [templatesRefresh]);

  const history = usePagedList<AdminBroadcastNotification>({
    fetchPage: useCallback(
      (cursor?: string) =>
        getAdminBroadcastsApi({
          status: statusFilter !== "ALL" ? statusFilter : undefined,
          limit: PAGE_SIZE,
          cursor,
        }).then((res) => ({
          items: res.items.map(mapBackendBroadcastToAdminBroadcast),
          totalCount: res.totalCount,
          nextCursor: res.nextCursor,
        })),
      [statusFilter]
    ),
  });

  const toggleChannel = (channel: string) => {
    setChannels((prev) =>
      prev.includes(channel) ? prev.filter((c) => c !== channel) : [...prev, channel]
    );
  };

  const buildPayload = (overrides?: Partial<ComposerPayload>): ComposerPayload => ({
    title: subject.trim(),
    message: message.trim(),
    audience,
    segmentFilter,
    channels: channels.map(channelLabelToEnum),
    priority,
    callToAction: callToAction.trim() || undefined,
    scheduledAt:
      delivery === "Schedule for later" && scheduledAt
        ? new Date(scheduledAt).toISOString()
        : undefined,
    ...overrides,
  });

  const resetComposer = () => {
    setSubject("");
    setMessage("");
    setCallToAction("");
    setDelivery("Immediately");
    setScheduledAt("");
  };

  const composerReady = Boolean(subject.trim() && message.trim() && channels.length > 0);

  const handleInitiateSend = (e: React.FormEvent) => {
    e.preventDefault();
    if (!composerReady) return;
    setPendingAction({ type: "send", payload: buildPayload() });
    setIsPinModalOpen(true);
  };

  const handleSendTest = () => {
    if (!composerReady) return;
    setPendingAction({ type: "test", payload: buildPayload({ testOnly: true }) });
    setIsPinModalOpen(true);
  };

  const handleRetryFailed = (id: string) => {
    setPendingAction({ type: "retry", id });
    setIsPinModalOpen(true);
  };

  const handlePinSuccess = async (pin: string) => {
    const action = pendingAction;
    setPendingAction(null);
    if (!action) return;

    setIsSubmitting(true);
    try {
      if (action.type === "retry") {
        await retryAdminBroadcastApi(action.id, pin);
        toast.success("Failed deliveries re-queued for retry.");
        history.refetch();
      } else {
        await sendAdminBroadcastApi({ ...action.payload, pin });
        toast.success(
          action.type === "test"
            ? "Test broadcast sent to your account."
            : "Broadcast dispatched successfully."
        );
        if (action.type === "send") {
          resetComposer();
          history.refetch();
        }
      }
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Broadcast request failed.");
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleSelectTemplate = (template: AdminNotificationTemplate) => {
    setSubject(template.title);
    setMessage(template.message);
    if (AUDIENCE_OPTIONS.some((o) => o.value === template.audience)) {
      setAudience(template.audience);
    }
    if (SEGMENT_OPTIONS.some((o) => o.value === template.segmentFilter)) {
      setSegmentFilter(template.segmentFilter as BackendBroadcastSegment);
    }
    setChannels(template.channels.length > 0 ? template.channels : ["In-app"]);
    setCallToAction(template.callToAction || "");
    setIsTemplatePickerOpen(false);
    toast.success(`Template "${template.title}" loaded into composer.`);
  };

  const handleSaveTemplate = async () => {
    if (!subject.trim() || !message.trim()) {
      toast.error("Add a subject and message before saving a template.");
      return;
    }
    try {
      await saveAdminNotificationTemplateApi({
        title: subject.trim(),
        audience,
        segmentFilter,
        channels: channels.map(channelLabelToEnum),
        message: message.trim(),
        callToAction: callToAction.trim() || undefined,
      });
      toast.success("Template saved.");
      setTemplatesRefresh((n) => n + 1);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to save template.");
    }
  };

  const handleDeleteTemplate = async (template: AdminNotificationTemplate) => {
    if (!window.confirm(`Delete template “${template.title}”?`)) return;
    try {
      await deleteAdminNotificationTemplateApi(template.id);
      toast.success("Template deleted.");
      setTemplatesRefresh((n) => n + 1);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to delete template.");
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="text-xs font-semibold text-neutral-400 mb-1">Notifications</div>
          <h1 className="text-2xl font-extrabold text-[#001B40] tracking-tight">
            Notifications
          </h1>
          <p className="text-xs text-neutral-500 mt-0.5">
            Mass communication is a one-way door. Audience size, channels and schedule are confirmed before anything sends.
          </p>
        </div>

        <button
          type="button"
          onClick={() => setIsTemplatePickerOpen(true)}
          className="inline-flex items-center gap-2 px-4 py-2 rounded-xl border border-neutral-300 bg-white hover:bg-neutral-50 text-xs font-bold text-[#001B40] shadow-2xs cursor-pointer"
        >
          <span>📑 Load Template</span>
        </button>
      </div>

      {/* Main 2-Column Composer & Preview Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Left Column: Composer Form (2 spans) */}
        <div className="lg:col-span-2 bg-white rounded-2xl border border-neutral-200 p-6 shadow-xs space-y-5 text-xs">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-bold text-[#001B40]">Composer</h2>
            <div className="flex items-center gap-4">
              <button
                type="button"
                onClick={() => setIsTemplatePickerOpen(true)}
                className="text-[11px] font-semibold text-[#074292] hover:underline cursor-pointer"
              >
                Choose from pre-built templates →
              </button>
              <button
                type="button"
                onClick={handleSaveTemplate}
                className="text-[11px] font-semibold text-neutral-500 hover:text-[#001B40] hover:underline cursor-pointer"
              >
                Save as template
              </button>
            </div>
          </div>

          <form onSubmit={handleInitiateSend} className="space-y-4">
            {/* Audience & Segment Filter */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block font-bold text-neutral-700 mb-1">
                  Audience <span className="text-red-500">*</span>
                </label>
                <select
                  value={audience}
                  onChange={(e) => setAudience(e.target.value)}
                  className="w-full p-2.5 rounded-xl border border-neutral-300 text-xs bg-white focus:outline-none focus:border-[#001B40]"
                >
                  {AUDIENCE_OPTIONS.map((opt) => (
                    <option key={opt.value} value={opt.value}>
                      {opt.label}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block font-bold text-neutral-700 mb-1">Segment filter</label>
                <select
                  value={segmentFilter}
                  onChange={(e) => setSegmentFilter(e.target.value as BackendBroadcastSegment)}
                  className="w-full p-2.5 rounded-xl border border-neutral-300 text-xs bg-white focus:outline-none focus:border-[#001B40]"
                >
                  {SEGMENT_OPTIONS.map((opt) => (
                    <option key={opt.value} value={opt.value}>
                      {opt.label}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {/* Channels Checkboxes */}
            <div>
              <label className="block font-bold text-neutral-700 mb-1.5">
                Channels <span className="text-red-500">*</span>
              </label>
              <div className="flex flex-wrap items-center gap-4">
                {CHANNEL_OPTIONS.map((opt) => (
                  <label
                    key={opt.label}
                    className="flex items-center gap-2 cursor-pointer font-medium text-neutral-800"
                  >
                    <input
                      type="checkbox"
                      checked={channels.includes(opt.label)}
                      onChange={() => toggleChannel(opt.label)}
                      className="rounded text-[#001B40]"
                    />
                    <span>{opt.description}</span>
                  </label>
                ))}
              </div>
            </div>

            {/* Subject */}
            <div>
              <label className="block font-bold text-neutral-700 mb-1">
                Subject <span className="text-red-500">*</span>
              </label>
              <input
                type="text"
                required
                value={subject}
                onChange={(e) => setSubject(e.target.value)}
                placeholder="e.g. September payout schedule update"
                className="w-full p-2.5 rounded-xl border border-neutral-300 text-xs focus:outline-none focus:border-[#001B40]"
              />
            </div>

            {/* Message Body with Character Counter */}
            <div>
              <div className="flex justify-between items-center mb-1">
                <label className="font-bold text-neutral-700">
                  Message <span className="text-red-500">*</span>
                </label>
                <span className="text-[10px] text-neutral-400">{message.length}/600</span>
              </div>
              <textarea
                rows={5}
                required
                maxLength={600}
                value={message}
                onChange={(e) => setMessage(e.target.value)}
                placeholder="Write in plain language. Include what changes, when, and what the user must do."
                className="w-full p-2.5 rounded-xl border border-neutral-300 text-xs focus:outline-none focus:border-[#001B40] leading-relaxed"
              />
            </div>

            {/* Call to Action, Priority & Delivery */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div>
                <label className="block font-bold text-neutral-700 mb-1">Call to action</label>
                <input
                  type="text"
                  value={callToAction}
                  onChange={(e) => setCallToAction(e.target.value)}
                  placeholder="e.g. View payout schedule"
                  className="w-full p-2.5 rounded-xl border border-neutral-300 text-xs focus:outline-none focus:border-[#001B40]"
                />
              </div>

              <div>
                <label className="block font-bold text-neutral-700 mb-1">Priority</label>
                <select
                  value={priority}
                  onChange={(e) => setPriority(e.target.value as "NORMAL" | "HIGH" | "URGENT")}
                  className="w-full p-2.5 rounded-xl border border-neutral-300 text-xs bg-white focus:outline-none focus:border-[#001B40]"
                >
                  {PRIORITY_OPTIONS.map((opt) => (
                    <option key={opt.value} value={opt.value}>
                      {opt.label}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block font-bold text-neutral-700 mb-1">Delivery</label>
                <select
                  value={delivery}
                  onChange={(e) => setDelivery(e.target.value)}
                  className="w-full p-2.5 rounded-xl border border-neutral-300 text-xs bg-white focus:outline-none focus:border-[#001B40]"
                >
                  <option value="Immediately">Immediately</option>
                  <option value="Schedule for later">Schedule for later</option>
                </select>
              </div>
            </div>

            {delivery === "Schedule for later" && (
              <div>
                <label className="block font-bold text-neutral-700 mb-1">Scheduled send time</label>
                <input
                  type="datetime-local"
                  value={scheduledAt}
                  onChange={(e) => setScheduledAt(e.target.value)}
                  className="w-full p-2.5 rounded-xl border border-neutral-300 text-xs focus:outline-none focus:border-[#001B40]"
                />
              </div>
            )}
          </form>
        </div>

        {/* Right Column: Live Push Preview & Send Summary (1 span) */}
        <div className="space-y-6">
          {/* Mobile Preview Box */}
          <div className="bg-white rounded-2xl border border-neutral-200 p-5 shadow-xs space-y-3 text-xs">
            <h2 className="text-xs font-bold text-neutral-500 uppercase tracking-wider">Preview</h2>

            <div className="p-3.5 rounded-xl bg-neutral-50 border border-neutral-200 space-y-2 shadow-2xs">
              <div className="flex items-center gap-2">
                <Image
                  src="/icons/BFLogoBlue.svg"
                  alt="Bluefixx"
                  width={18}
                  height={18}
                  className="shrink-0"
                />
                <span className="font-extrabold text-[#001B40] text-xs">Bluefixx</span>
                <span className="text-[10px] text-neutral-400 ml-auto">now</span>
              </div>

              <div className="font-bold text-neutral-900 text-xs">
                {subject.trim() || "Your subject appears here"}
              </div>

              <p className="text-[11px] text-neutral-600 line-clamp-3 leading-relaxed">
                {message.trim() ||
                  "Your message body appears here exactly as the user will read it on their device."}
              </p>

              {callToAction.trim() && (
                <div className="pt-1">
                  <span className="text-[11px] font-bold text-[#074292] underline">
                    {callToAction} →
                  </span>
                </div>
              )}
            </div>
          </div>

          {/* Send Summary Card */}
          <div className="bg-white rounded-2xl border border-neutral-200 p-5 shadow-xs space-y-4 text-xs">
            <h2 className="text-sm font-bold text-[#001B40]">Send summary</h2>

            <div className="space-y-2.5 divide-y divide-neutral-100">
              <div className="flex justify-between items-center pt-1">
                <span className="text-neutral-500">Audience</span>
                <span className="font-bold text-neutral-900 text-right">
                  {audience}
                  {segmentFilter !== "NONE" &&
                    ` · ${SEGMENT_OPTIONS.find((o) => o.value === segmentFilter)?.label ?? ""}`}
                </span>
              </div>

              <div className="flex justify-between items-center pt-2">
                <span className="text-neutral-500">Channels</span>
                <span className="font-bold text-neutral-900">
                  {channels.length > 0 ? channels.join(", ") : "None selected"}
                </span>
              </div>

              <div className="flex justify-between items-center pt-2">
                <span className="text-neutral-500">Priority</span>
                <span className="font-bold text-neutral-900">{priority}</span>
              </div>

              <div className="flex justify-between items-center pt-2">
                <span className="text-neutral-500">Delivery</span>
                <span className="font-bold text-neutral-900">
                  {delivery === "Schedule for later" && scheduledAt
                    ? new Date(scheduledAt).toLocaleString("en-GB", {
                        day: "numeric",
                        month: "short",
                        hour: "2-digit",
                        minute: "2-digit",
                      })
                    : delivery}
                </span>
              </div>
            </div>

            {/* Warning Callout */}
            <div className="p-3 bg-amber-50 rounded-xl border border-amber-200 text-xs space-y-1">
              <div className="flex items-center gap-1.5 font-bold text-amber-900 text-xs">
                <span>⚠</span>
                <span>This cannot be recalled</span>
              </div>
              <p className="text-amber-800 leading-relaxed text-[11px]">
                Once sent, messages cannot be withdrawn from a user&apos;s inbox. Send a test to yourself first.
              </p>
            </div>

            {/* Actions */}
            <div className="space-y-2 pt-2 border-t border-neutral-100">
              <button
                type="button"
                onClick={handleSendTest}
                disabled={isSubmitting || !composerReady}
                className="w-full py-2 px-3 rounded-xl border border-neutral-300 text-xs font-bold text-neutral-700 hover:bg-neutral-50 disabled:opacity-50 cursor-pointer"
              >
                Send test to me
              </button>
              <button
                type="button"
                onClick={handleInitiateSend}
                disabled={isSubmitting || !composerReady}
                className="w-full py-2.5 px-3 rounded-xl bg-[#001B40] text-white text-xs font-bold hover:bg-[#074292] disabled:opacity-50 transition-colors shadow-xs cursor-pointer"
              >
                {isSubmitting ? "Processing..." : "Send now"}
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Delivery History Section */}
      <div className="bg-white rounded-2xl border border-neutral-200 shadow-xs p-6 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <h2 className="text-sm font-bold text-[#001B40]">Delivery history</h2>
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value as BackendBroadcastStatus | "ALL")}
            className="p-2 rounded-xl border border-neutral-300 text-xs bg-white focus:outline-none focus:border-[#001B40]"
          >
            {STATUS_OPTIONS.map((opt) => (
              <option key={opt.value} value={opt.value}>
                {opt.label}
              </option>
            ))}
          </select>
        </div>

        {history.isLoading ? (
          <div className="py-12 text-center text-neutral-400 text-xs">Loading…</div>
        ) : history.error ? (
          <div className="py-12 text-center text-red-600 text-xs">{history.error}</div>
        ) : history.items.length === 0 ? (
          <div className="py-12 text-center text-neutral-400 text-xs">
            No broadcasts found. Only in-app sends appear in history.
          </div>
        ) : (
          <div className="divide-y divide-neutral-100">
            {history.items.map((h) => (
              <div
                key={h.id}
                className="py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs"
              >
                <div>
                  <h3 className="font-bold text-neutral-900 text-xs">{h.subject}</h3>
                  <p className="text-[11px] text-neutral-500 mt-0.5">
                    {h.audience} · {h.channels.join(" + ")} · {h.sentAt}
                  </p>
                </div>

                <div className="flex items-center gap-4 text-right">
                  <div>
                    <span className="font-bold text-neutral-800">
                      {h.deliveredCount.toLocaleString()} delivered
                    </span>
                    {h.failedCount > 0 && (
                      <span className="text-red-600 font-bold ml-2">
                        {h.failedCount} failed
                      </span>
                    )}
                  </div>

                  {/* 1-Click Retry Failed Recipients Action */}
                  {h.failedCount > 0 && (
                    <button
                      type="button"
                      disabled={isSubmitting}
                      onClick={() => handleRetryFailed(h.id)}
                      className="px-2.5 py-1 rounded-lg border border-red-200 bg-red-50 text-red-700 hover:bg-red-100 font-bold text-[11px] cursor-pointer transition-colors disabled:opacity-50"
                    >
                      Retry Failed ({h.failedCount})
                    </button>
                  )}

                  <span
                    className={`whitespace-nowrap shrink-0 inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-bold ${statusBadgeClass(
                      h.status
                    )}`}
                  >
                    ● {h.status}
                  </span>
                </div>
              </div>
            ))}
          </div>
        )}

        {/* Pagination */}
        <div className="flex items-center justify-between pt-3 border-t border-neutral-200 text-xs text-neutral-500">
          <span>
            Showing <strong className="text-neutral-800">{history.items.length}</strong> of{" "}
            <strong className="text-neutral-800">{history.totalCount}</strong>
          </span>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              disabled={!history.hasPrev || history.isLoading}
              onClick={history.goPrev}
              className="px-2.5 py-1 rounded-lg border border-neutral-200 text-neutral-600 hover:bg-neutral-100 text-xs font-semibold disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
            >
              &lt; Prev
            </button>
            <span className="px-2 py-1 text-xs font-semibold text-neutral-700">
              Page {history.page}
            </span>
            <button
              type="button"
              disabled={!history.hasNext || history.isLoading}
              onClick={history.goNext}
              className="px-2.5 py-1 rounded-lg border border-neutral-200 text-neutral-600 hover:bg-neutral-100 text-xs font-semibold disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
            >
              Next &gt;
            </button>
          </div>
        </div>
      </div>

      {/* Template Picker Modal */}
      {isTemplatePickerOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 backdrop-blur-xs p-4 animate-in fade-in duration-200">
          <div className="w-full max-w-xl bg-white rounded-2xl shadow-2xl border border-neutral-200 p-6 space-y-4 animate-in zoom-in-95 duration-200">
            <div className="flex items-center justify-between border-b border-neutral-100 pb-3">
              <div>
                <h3 className="text-base font-extrabold text-[#001B40]">
                  Broadcast Templates
                </h3>
                <p className="text-xs text-neutral-500 mt-0.5">
                  Pre-configured operational messages for common platform events.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setIsTemplatePickerOpen(false)}
                className="text-neutral-400 hover:text-neutral-700 text-sm p-1 rounded-md"
              >
                ✕
              </button>
            </div>

            <div className="space-y-2.5 max-h-[60vh] overflow-y-auto pr-1">
              {templates.length === 0 ? (
                <div className="py-10 text-center text-neutral-400 text-xs">
                  No saved templates yet.
                </div>
              ) : (
                templates.map((tmpl) => (
                  <div
                    key={tmpl.id}
                    onClick={() => handleSelectTemplate(tmpl)}
                    className="p-3.5 rounded-xl border border-neutral-200 hover:border-[#001B40] hover:bg-neutral-50/70 transition-all cursor-pointer space-y-1.5"
                  >
                    <div className="flex items-center justify-between">
                      <span className="font-bold text-[#001B40] text-xs">{tmpl.title}</span>
                      <div className="flex items-center gap-2">
                        <span className="text-[10px] bg-blue-50 text-[#001B40] px-2 py-0.5 rounded font-bold border border-blue-100">
                          {tmpl.audience}
                        </span>
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            handleDeleteTemplate(tmpl);
                          }}
                          className="text-[10px] font-bold text-red-600 hover:underline cursor-pointer"
                        >
                          Delete
                        </button>
                      </div>
                    </div>
                    <p className="text-[11px] text-neutral-500 line-clamp-2">{tmpl.message}</p>
                  </div>
                ))
              )}
            </div>

            <div className="flex justify-end pt-2 border-t border-neutral-100">
              <button
                type="button"
                onClick={() => setIsTemplatePickerOpen(false)}
                className="px-4 py-2 rounded-xl border border-neutral-300 text-xs font-bold text-neutral-700 hover:bg-neutral-100 cursor-pointer"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Admin Security PIN Modal for Broadcast Gate */}
      <OpsSecurityPinModal
        isOpen={isPinModalOpen}
        onClose={() => {
          setIsPinModalOpen(false);
          setPendingAction(null);
        }}
        onSuccess={handlePinSuccess}
        title="Authorize Mass Notification Broadcast"
        description={
          pendingAction?.type === "retry"
            ? "Confirm retry of failed channel deliveries for this broadcast."
            : `Confirm broadcast to ${audience}. This action is audited and cannot be recalled.`
        }
      />
    </div>
  );
}
