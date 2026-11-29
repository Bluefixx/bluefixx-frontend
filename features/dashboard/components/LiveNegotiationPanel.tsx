"use client";

import React, { useEffect, useState, useMemo, useCallback } from "react";
import toast from "react-hot-toast";
import {
  acceptOfferApi,
  counterOfferApi,
  getQuoteNegotiationApi,
  respondQuoteApi,
  NegotiationState,
} from "@/lib/api/quotes";
import { getSocket, emitWithAck } from "@/lib/realtime/socket";
import { formatNaira, nairaToKobo } from "@/lib/utils/currency";
import { generateIdempotencyKey } from "@/lib/utils/idempotency";

interface LiveNegotiationPanelProps {
  quoteId: string;
  role: "CUSTOMER" | "ARTISAN";
  variant?: "card" | "banner";
  onAccepted?: (bookingId?: string | null) => void;
}

export function LiveNegotiationPanel({
  quoteId,
  role,
  variant = "card",
  onAccepted,
}: LiveNegotiationPanelProps) {
  const [state, setState] = useState<NegotiationState | null>(null);
  const [counterNaira, setCounterNaira] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [showHistory, setShowHistory] = useState(false);
  const [timeLeft, setTimeLeft] = useState<string | null>(null);
  const [isUrgent, setIsUrgent] = useState(false);

  // Load and listen to negotiation state
  useEffect(() => {
    let mounted = true;

    const fetchState = () => {
      getQuoteNegotiationApi(quoteId)
        .then((res) => {
          if (mounted) setState(res);
        })
        .catch(() => {
          if (mounted) setState(null);
        });
    };

    fetchState();

    const socket = getSocket();
    if (!socket) {
      return () => {
        mounted = false;
      };
    }

    const join = () => {
      emitWithAck<NegotiationState>(socket, "negotiation.join", { quoteId })
        .then((res) => {
          if (mounted && res && res.quoteId === quoteId) {
            setState(res);
          }
        })
        .catch(() => {});
    };

    if (socket.connected) join();
    socket.on("connect", join);

    const onUpdated = (payload: NegotiationState) => {
      if (mounted && payload?.quoteId === quoteId) {
        setState(payload);
      }
    };

    const onAcceptedEvent = (payload: { quoteId?: string; bookingId?: string }) => {
      if (!mounted || payload?.quoteId !== quoteId) return;
      fetchState();
      onAccepted?.(payload.bookingId);
    };

    const onOfferCreated = () => {
      if (!mounted) return;
      fetchState();
    };

    const onExpired = (payload: { quoteId?: string }) => {
      if (!mounted || payload?.quoteId !== quoteId) return;
      fetchState();
      toast.error("The current negotiation offer has expired.");
    };

    socket.on("negotiation.updated", onUpdated);
    socket.on("negotiation.accepted", onAcceptedEvent);
    socket.on("offer.created", onOfferCreated);
    socket.on("negotiation.expired", onExpired);

    return () => {
      mounted = false;
      socket.off("connect", join);
      socket.off("negotiation.updated", onUpdated);
      socket.off("negotiation.accepted", onAcceptedEvent);
      socket.off("offer.created", onOfferCreated);
      socket.off("negotiation.expired", onExpired);
    };
  }, [quoteId, onAccepted]);

  // Clock-skew safe countdown timer
  useEffect(() => {
    if (!state?.offer?.expiresAt || state.status !== "OPEN" || state.offer.status !== "OPEN") {
      setTimeLeft(null);
      setIsUrgent(false);
      return;
    }

    const targetExpiry = Date.parse(state.offer.expiresAt);
    const serverTimestamp = state.serverTime ? Date.parse(state.serverTime) : Date.now();
    const clockOffset = serverTimestamp - Date.now();

    const updateTimer = () => {
      const nowSynced = Date.now() + clockOffset;
      const diffMs = targetExpiry - nowSynced;

      if (diffMs <= 0) {
        setTimeLeft("Expired");
        setIsUrgent(true);
        return;
      }

      const totalSec = Math.floor(diffMs / 1000);
      const minutes = Math.floor(totalSec / 60);
      const seconds = totalSec % 60;

      setIsUrgent(minutes < 5);

      if (minutes >= 60) {
        const hours = Math.floor(minutes / 60);
        const remMin = minutes % 60;
        setTimeLeft(`${hours}h ${remMin}m`);
      } else {
        setTimeLeft(`${minutes}:${seconds < 10 ? "0" : ""}${seconds}`);
      }
    };

    updateTimer();
    const interval = setInterval(updateTimer, 1000);
    return () => clearInterval(interval);
  }, [state?.offer?.expiresAt, state?.serverTime, state?.status, state?.offer?.status]);

  const offer = state?.offer;
  const isMyTurn = state?.turn === role && state?.status === "OPEN" && offer?.status === "OPEN";
  const displayAmount = offer ? (role === "CUSTOMER" ? offer.customerTotal : offer.artisanEarnings) : "0";

  // Calculate current base in Naira
  const currentBaseNaira = useMemo(() => {
    if (!offer?.base) return 0;
    return Math.round(parseFloat(offer.base) / 100);
  }, [offer?.base]);

  // Compute 1-tap quick counter suggestions (InDrive style)
  const quickCounterSuggestions = useMemo(() => {
    if (!currentBaseNaira || currentBaseNaira <= 0 || !isMyTurn) return [];

    const suggestions: Array<{ label: string; amount: number }> = [];

    if (role === "CUSTOMER") {
      // Customer proposals are lower
      const targetBudget = state?.budget?.maximum ? Math.round(parseFloat(state.budget.maximum) / 100) : null;
      if (targetBudget && targetBudget < currentBaseNaira) {
        suggestions.push({
          label: `Budget Target (₦${targetBudget.toLocaleString()})`,
          amount: targetBudget,
        });
      }

      const diffs = [1000, 2000, 5000];
      for (const diff of diffs) {
        if (currentBaseNaira - diff >= 1000 && !suggestions.some((s) => s.amount === currentBaseNaira - diff)) {
          suggestions.push({
            label: `-₦${diff.toLocaleString()}`,
            amount: currentBaseNaira - diff,
          });
        }
      }

      // -10% option
      const minusTenPercent = Math.round((currentBaseNaira * 0.9) / 500) * 500;
      if (minusTenPercent >= 1000 && !suggestions.some((s) => s.amount === minusTenPercent)) {
        suggestions.push({
          label: "-10%",
          amount: minusTenPercent,
        });
      }
    } else {
      // Artisan proposals are higher or adjustments
      const diffs = [1000, 2000, 5000];
      for (const diff of diffs) {
        suggestions.push({
          label: `+₦${diff.toLocaleString()}`,
          amount: currentBaseNaira + diff,
        });
      }

      // +10% option
      const plusTenPercent = Math.round((currentBaseNaira * 1.1) / 500) * 500;
      if (!suggestions.some((s) => s.amount === plusTenPercent)) {
        suggestions.push({
          label: "+10%",
          amount: plusTenPercent,
        });
      }
    }

    return suggestions.slice(0, 4);
  }, [currentBaseNaira, isMyTurn, role, state?.budget?.maximum]);

  const handleCounter = async (priceToSubmit?: number) => {
    if (!offer) return;

    let numeric = priceToSubmit;
    if (numeric === undefined) {
      numeric = parseFloat(counterNaira.replace(/,/g, ""));
    }

    if (!numeric || numeric <= 0) {
      toast.error("Enter a valid counter-offer amount in Naira.");
      return;
    }

    setIsSubmitting(true);
    try {
      const next = await counterOfferApi(
        quoteId,
        nairaToKobo(numeric),
        offer.version,
        generateIdempotencyKey()
      );
      setState(next);
      setCounterNaira("");
      toast.success(`Counter-offer of ₦${numeric.toLocaleString()} sent!`);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not send counter-offer");
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleAccept = async () => {
    if (!offer) return;
    setIsSubmitting(true);
    try {
      const booking = await acceptOfferApi(offer.id, generateIdempotencyKey());
      toast.success("Offer accepted! Booking created.");
      const updated = await getQuoteNegotiationApi(quoteId).catch(() => null);
      if (updated) setState(updated);
      onAccepted?.(booking?.id ?? null);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not accept offer");
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleDecline = useCallback(async () => {
    if (!window.confirm("Are you sure you want to decline this price offer?")) return;
    setIsSubmitting(true);
    try {
      const socket = getSocket();
      if (socket?.connected) {
        await emitWithAck(socket, "negotiation.decline", { quoteId });
      } else {
        await respondQuoteApi(quoteId, { action: "DECLINE" });
      }
      toast.success("Offer declined.");
      const updated = await getQuoteNegotiationApi(quoteId).catch(() => null);
      if (updated) setState(updated);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not decline offer");
    } finally {
      setIsSubmitting(false);
    }
  }, [quoteId]);

  if (!state || !state.offer) {
    return null;
  }

  const currentOffer = state.offer;

  // Budget position badge styling
  const renderBudgetBadge = (position?: "BELOW" | "WITHIN" | "ABOVE" | null) => {
    if (!position) return null;
    const colors = {
      WITHIN: "bg-emerald-50 text-emerald-700 border-emerald-200",
      BELOW: "bg-blue-50 text-blue-700 border-blue-200",
      ABOVE: "bg-amber-50 text-amber-800 border-amber-200",
    }[position];

    return (
      <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold border ${colors}`}>
        {position} BUDGET
      </span>
    );
  };

  // BANNER VARIANT (Pinned above chat messages)
  if (variant === "banner") {
    return (
      <div className="rounded-2xl border border-blue-200/90 bg-gradient-to-r from-blue-50/90 to-indigo-50/70 p-3 sm:p-4 shadow-2xs space-y-3">
        {/* Top Header */}
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <span className="w-2 h-2 rounded-full bg-blue-600 animate-pulse" />
            <span className="text-[11px] font-bold uppercase tracking-wider text-blue-900">
              Live In-Drive Price Negotiation
            </span>
            <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-white/90 text-neutral-600 border border-neutral-200/80">
              Round {state.round}/{state.maxRounds}
            </span>
          </div>

          {timeLeft && (
            <div
              className={`flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold border ${
                isUrgent
                  ? "bg-rose-50 text-rose-700 border-rose-200 animate-pulse"
                  : "bg-white text-neutral-700 border-neutral-200"
              }`}
            >
              <svg className="w-3 h-3 text-neutral-400" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <circle cx="12" cy="12" r="10" />
                <polyline points="12 6 12 12 16 14" />
              </svg>
              <span>{timeLeft}</span>
            </div>
          )}
        </div>

        {/* Current Price & Status */}
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <div>
            <span className="text-[11px] text-neutral-500 block">
              {role === "CUSTOMER" ? "Offered total (Escrow protected)" : "Your take-home earnings"}
            </span>
            <div className="flex items-center gap-2">
              <span className="text-xl sm:text-2xl font-heading font-extrabold text-[#001B40]">
                {formatNaira(displayAmount, true)}
              </span>
              {renderBudgetBadge(currentOffer.budgetPosition)}
            </div>
          </div>

          <div className="text-right">
            {state.status !== "OPEN" ? (
              <span className="px-2.5 py-1 rounded-full text-xs font-bold bg-emerald-100 text-emerald-800">
                {state.status}
              </span>
            ) : isMyTurn ? (
              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-bold bg-emerald-50 text-emerald-700 border border-emerald-200">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-600 animate-ping" />
                Your turn to respond
              </span>
            ) : (
              <span className="text-xs text-neutral-500 font-medium">
                Waiting for {state.turn === "CUSTOMER" ? "customer" : "artisan"}...
              </span>
            )}
          </div>
        </div>

        {/* 1-Tap Quick Counter Chips & Actions when it is user's turn */}
        {isMyTurn && (
          <div className="space-y-2.5 pt-1 border-t border-blue-100/80">
            {/* Quick Increment/Decrement Chips */}
            {quickCounterSuggestions.length > 0 && (
              <div className="flex items-center gap-1.5 flex-wrap">
                <span className="text-[10px] font-bold text-neutral-500 uppercase tracking-wider mr-1">
                  1-Tap Suggest:
                </span>
                {quickCounterSuggestions.map((item, idx) => (
                  <button
                    key={idx}
                    type="button"
                    onClick={() => {
                      setCounterNaira(String(item.amount));
                    }}
                    className="px-2.5 py-1 rounded-lg bg-white hover:bg-blue-600 hover:text-white border border-blue-200 text-blue-900 text-[11px] font-bold transition-all shadow-2xs cursor-pointer active:scale-95"
                  >
                    {item.label}
                  </button>
                ))}
              </div>
            )}

            {/* Counter Form & Buttons */}
            <div className="flex flex-col sm:flex-row gap-2">
              <div className="flex-1 flex gap-2">
                <input
                  type="number"
                  min="1"
                  step="1"
                  value={counterNaira}
                  onChange={(e) => setCounterNaira(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") {
                      e.preventDefault();
                      void handleCounter();
                    }
                  }}
                  placeholder="Enter counter ₦"
                  className="flex-1 min-w-0 px-3 py-2 rounded-xl border border-neutral-300 bg-white text-xs font-medium text-neutral-900 focus:outline-hidden focus:border-[#001B40] shadow-2xs"
                />
                <button
                  type="button"
                  onClick={() => void handleCounter()}
                  disabled={isSubmitting || !counterNaira}
                  className="px-4 py-2 rounded-xl bg-blue-700 hover:bg-blue-800 text-white text-xs font-bold transition-colors disabled:opacity-50 cursor-pointer shadow-2xs"
                >
                  Send Counter
                </button>
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={isSubmitting}
                  onClick={handleAccept}
                  className="flex-1 sm:flex-none px-4 py-2 rounded-xl bg-[#001B40] hover:bg-[#074292] text-white text-xs font-bold transition-colors disabled:opacity-50 cursor-pointer shadow-2xs text-center"
                >
                  Accept {formatNaira(displayAmount, true)}
                </button>

                <button
                  type="button"
                  disabled={isSubmitting}
                  onClick={handleDecline}
                  className="px-3 py-2 rounded-xl border border-rose-200 hover:bg-rose-50 text-rose-700 text-xs font-semibold transition-colors disabled:opacity-50 cursor-pointer text-center"
                >
                  Decline
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    );
  }

  // CARD VARIANT (For Sidebars, Drawers, or Full Display)
  return (
    <div className="rounded-2xl border border-blue-200/80 bg-blue-50/40 p-4 space-y-3.5">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-1.5">
          <span className="w-2 h-2 rounded-full bg-blue-600 animate-pulse" />
          <span className="text-[11px] font-bold uppercase tracking-wider text-blue-900">
            Live Negotiation
          </span>
        </div>
        <div className="flex items-center gap-2">
          <span className="text-[11px] font-semibold text-neutral-500">
            Round {state.round}/{state.maxRounds}
          </span>
          {timeLeft && (
            <span
              className={`px-2 py-0.5 rounded-full text-[10px] font-bold border ${
                isUrgent
                  ? "bg-rose-50 text-rose-700 border-rose-200"
                  : "bg-white text-neutral-700 border-neutral-200"
              }`}
            >
              {timeLeft}
            </span>
          )}
        </div>
      </div>

      <div className="flex items-baseline justify-between">
        <div>
          <span className="text-[11px] text-neutral-500 block">
            {role === "CUSTOMER" ? "Current total" : "Your earnings"}
          </span>
          <span className="text-xl font-heading font-extrabold text-[#001B40]">
            {formatNaira(displayAmount, true)}
          </span>
        </div>
        {renderBudgetBadge(currentOffer.budgetPosition)}
      </div>

      <div className="text-[11px] text-neutral-600 flex items-center justify-between">
        {state.status !== "OPEN" ? (
          <span className="font-semibold text-emerald-700">Status: {state.status}</span>
        ) : isMyTurn ? (
          <span className="font-semibold text-emerald-700 flex items-center gap-1.5">
            <span className="w-1.5 h-1.5 rounded-full bg-emerald-600 animate-ping" />
            Your turn to respond
          </span>
        ) : (
          <span>Waiting for {state.turn === "CUSTOMER" ? "customer" : "artisan"} response</span>
        )}

        {state.history && state.history.length > 1 && (
          <button
            type="button"
            onClick={() => setShowHistory((v) => !v)}
            className="text-[11px] text-blue-700 font-semibold hover:underline cursor-pointer"
          >
            {showHistory ? "Hide History" : `History (${state.history.length})`}
          </button>
        )}
      </div>

      {/* Trajectory History Drawer */}
      {showHistory && state.history && (
        <div className="space-y-1.5 p-2.5 rounded-xl bg-white border border-neutral-200/80 text-[11px]">
          <span className="text-[10px] font-bold text-neutral-400 uppercase tracking-wider block mb-1">
            Negotiation Rounds
          </span>
          {state.history.map((h, i) => (
            <div key={i} className="flex items-center justify-between py-1 border-b border-neutral-100 last:border-0">
              <span className="font-medium text-neutral-700">
                v{h.version} · {h.authorRole === "ARTISAN" ? "Artisan offer" : "Customer counter"}
              </span>
              <span className="font-bold text-[#001B40]">
                {formatNaira(parseFloat(h.customerTotal) / 100, true)}
              </span>
            </div>
          ))}
        </div>
      )}

      {/* 1-Tap Quick Counter Chips & Action Buttons */}
      {isMyTurn && (
        <div className="space-y-2.5 pt-1">
          {quickCounterSuggestions.length > 0 && (
            <div className="flex items-center gap-1.5 flex-wrap">
              <span className="text-[10px] font-bold text-neutral-500 uppercase tracking-wider">
                1-Tap:
              </span>
              {quickCounterSuggestions.map((item, idx) => (
                <button
                  key={idx}
                  type="button"
                  onClick={() => setCounterNaira(String(item.amount))}
                  className="px-2 py-0.5 rounded-lg bg-white hover:bg-blue-600 hover:text-white border border-blue-200 text-blue-900 text-[10px] font-bold transition-all shadow-2xs cursor-pointer active:scale-95"
                >
                  {item.label}
                </button>
              ))}
            </div>
          )}

          <form onSubmit={(e) => { e.preventDefault(); void handleCounter(); }} className="flex gap-2">
            <input
              type="number"
              min="1"
              step="1"
              value={counterNaira}
              onChange={(e) => setCounterNaira(e.target.value)}
              placeholder="Counter ₦"
              className="flex-1 min-w-0 px-3 py-2 rounded-xl border border-neutral-200 bg-white text-xs text-neutral-900 focus:outline-hidden focus:border-[#001B40] shadow-2xs"
            />
            <button
              type="button"
              onClick={() => void handleCounter()}
              disabled={isSubmitting || !counterNaira}
              className="px-3.5 py-2 rounded-xl border border-[#001B40] text-[#001B40] hover:bg-[#001B40] hover:text-white text-xs font-bold transition-colors disabled:opacity-50 cursor-pointer shadow-2xs"
            >
              Counter
            </button>
          </form>

          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={isSubmitting}
              onClick={handleAccept}
              className="flex-1 py-2.5 rounded-xl bg-[#001B40] hover:bg-[#074292] text-white text-xs font-bold transition-colors disabled:opacity-50 cursor-pointer shadow-2xs text-center"
            >
              Accept {formatNaira(displayAmount, true)}
            </button>

            <button
              type="button"
              disabled={isSubmitting}
              onClick={handleDecline}
              className="px-3 py-2.5 rounded-xl border border-rose-200 hover:bg-rose-50 text-rose-700 text-xs font-semibold transition-colors disabled:opacity-50 cursor-pointer text-center"
            >
              Decline
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
