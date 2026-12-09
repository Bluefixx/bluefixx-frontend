"use client";

import React, { useState, useEffect } from "react";
import toast from "react-hot-toast";
import {
  AdminQuestionType,
  AdminService,
  AdminServiceQuestion,
  AdminServiceSubcategory,
  AdminTradeCategory,
} from "../types";
import {
  createOrUpdateServiceApi,
  createOrUpdateTradeApi,
  patchServiceQuestionsApi,
  patchServiceSubcategoriesApi,
  slugify,
} from "@/lib/api/admin-categories";

interface OpsCreateTradeModalProps {
  trade: AdminTradeCategory | null; // null for create, object for edit
  isOpen: boolean;
  onClose: () => void;
  onSave: () => void;
}

const QUESTION_TYPE_LABELS: Record<AdminQuestionType, string> = {
  BOOLEAN: "Yes / No",
  TEXT: "Free text",
  SELECT: "Multiple choice",
};

function makeSubcategory(name: string, position: number): AdminServiceSubcategory {
  return {
    name,
    slug: slugify(name),
    position,
    active: true,
  };
}

function makeQuestion(position: number): AdminServiceQuestion {
  return {
    question: "",
    type: "BOOLEAN",
    options: [],
    required: false,
    position,
    active: true,
  };
}

function makeService(name: string, position: number): AdminService {
  return {
    name,
    slug: slugify(name),
    position,
    active: true,
    subcategories: [],
    questions: [],
  };
}

export function OpsCreateTradeModal({
  trade,
  isOpen,
  onClose,
  onSave,
}: OpsCreateTradeModalProps) {
  const isEdit = Boolean(trade);

  const [tradeName, setTradeName] = useState("");
  const [services, setServices] = useState<AdminService[]>([]);
  const [removedServices, setRemovedServices] = useState<AdminService[]>([]);
  const [expandedServiceIndex, setExpandedServiceIndex] = useState<number | null>(null);
  const [commissionOverride, setCommissionOverride] = useState("Standard 10%");
  const [warrantyDays, setWarrantyDays] = useState<number>(14);
  const [status, setStatus] = useState<"Active" | "Inactive">("Active");
  const [selectedRequirements, setSelectedRequirements] = useState<string[]>([
    "NIN slip",
    "Trade test certificate",
  ]);
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    if (trade) {
      setTradeName(trade.name);
      setServices(trade.services.map((service, index) => ({ ...service, position: index + 1 })));
      setCommissionOverride(trade.commissionOverride || "Standard 10%");
      setWarrantyDays(trade.warrantyDays || 14);
      setStatus(trade.status);
      setSelectedRequirements(trade.verificationRequirements || ["NIN slip"]);
    } else {
      setTradeName("");
      setServices([]);
      setCommissionOverride("Standard 10%");
      setWarrantyDays(14);
      setStatus("Active");
      setSelectedRequirements(["NIN slip", "Trade test certificate"]);
    }
    setRemovedServices([]);
    setExpandedServiceIndex(null);
  }, [trade, isOpen]);

  if (!isOpen) return null;

  const toggleRequirement = (req: string) => {
    setSelectedRequirements((prev) =>
      prev.includes(req) ? prev.filter((r) => r !== req) : [...prev, req]
    );
  };

  // ── Service handlers ─────────────────────────────────────────
  const updateService = (index: number, patch: Partial<AdminService>) => {
    setServices((prev) => prev.map((service, i) => (i === index ? { ...service, ...patch } : service)));
  };

  const handleRemoveService = (index: number) => {
    const target = services[index];
    if (target?.id) {
      setRemovedServices((prev) => [...prev, target]);
    }
    setServices((prev) =>
      prev
        .filter((_, i) => i !== index)
        .map((service, i) => ({ ...service, position: i + 1 }))
    );
    setExpandedServiceIndex((current) => {
      if (current === null) return null;
      if (current === index) return null;
      return current > index ? current - 1 : current;
    });
  };

  const handleMoveService = (index: number, direction: "up" | "down") => {
    const targetIdx = direction === "up" ? index - 1 : index + 1;
    if (targetIdx < 0 || targetIdx >= services.length) return;
    const updated = [...services];
    [updated[index], updated[targetIdx]] = [updated[targetIdx], updated[index]];
    setServices(updated.map((service, i) => ({ ...service, position: i + 1 })));
    setExpandedServiceIndex((current) => {
      if (current === null) return null;
      if (current === index) return targetIdx;
      if (current === targetIdx) return index;
      return current;
    });
  };

  // ── Subcategory handlers ─────────────────────────────────────
  const updateSubcategory = (
    serviceIndex: number,
    subIndex: number,
    patch: Partial<AdminServiceSubcategory>
  ) => {
    setServices((prev) =>
      prev.map((service, i) => {
        if (i !== serviceIndex) return service;
        return {
          ...service,
          subcategories: service.subcategories.map((sub, j) =>
            j === subIndex ? { ...sub, ...patch } : sub
          ),
        };
      })
    );
  };

  const handleAddSubcategory = (serviceIndex: number, name: string) => {
    const trimmed = name.trim();
    if (!trimmed) return;
    setServices((prev) =>
      prev.map((service, i) => {
        if (i !== serviceIndex) return service;
        return {
          ...service,
          subcategories: [
            ...service.subcategories,
            makeSubcategory(trimmed, service.subcategories.length + 1),
          ],
        };
      })
    );
  };

  const handleRemoveSubcategory = (serviceIndex: number, subIndex: number) => {
    setServices((prev) =>
      prev.map((service, i) => {
        if (i !== serviceIndex) return service;
        return {
          ...service,
          subcategories: service.subcategories
            .filter((_, j) => j !== subIndex)
            .map((sub, j) => ({ ...sub, position: j + 1 })),
        };
      })
    );
  };

  const handleMoveSubcategory = (
    serviceIndex: number,
    subIndex: number,
    direction: "up" | "down"
  ) => {
    setServices((prev) =>
      prev.map((service, i) => {
        if (i !== serviceIndex) return service;
        const targetIdx = direction === "up" ? subIndex - 1 : subIndex + 1;
        if (targetIdx < 0 || targetIdx >= service.subcategories.length) return service;
        const updated = [...service.subcategories];
        [updated[subIndex], updated[targetIdx]] = [updated[targetIdx], updated[subIndex]];
        return {
          ...service,
          subcategories: updated.map((sub, j) => ({ ...sub, position: j + 1 })),
        };
      })
    );
  };

  // ── Question handlers ────────────────────────────────────────
  const updateQuestion = (
    serviceIndex: number,
    questionIndex: number,
    patch: Partial<AdminServiceQuestion>
  ) => {
    setServices((prev) =>
      prev.map((service, i) => {
        if (i !== serviceIndex) return service;
        return {
          ...service,
          questions: service.questions.map((question, j) =>
            j === questionIndex ? { ...question, ...patch } : question
          ),
        };
      })
    );
  };

  const handleAddQuestion = (serviceIndex: number) => {
    setServices((prev) =>
      prev.map((service, i) => {
        if (i !== serviceIndex) return service;
        return {
          ...service,
          questions: [...service.questions, makeQuestion(service.questions.length + 1)],
        };
      })
    );
  };

  const handleRemoveQuestion = (serviceIndex: number, questionIndex: number) => {
    setServices((prev) =>
      prev.map((service, i) => {
        if (i !== serviceIndex) return service;
        return {
          ...service,
          questions: service.questions
            .filter((_, j) => j !== questionIndex)
            .map((question, j) => ({ ...question, position: j + 1 })),
        };
      })
    );
  };

  const handleMoveQuestion = (
    serviceIndex: number,
    questionIndex: number,
    direction: "up" | "down"
  ) => {
    setServices((prev) =>
      prev.map((service, i) => {
        if (i !== serviceIndex) return service;
        const targetIdx = direction === "up" ? questionIndex - 1 : questionIndex + 1;
        if (targetIdx < 0 || targetIdx >= service.questions.length) return service;
        const updated = [...service.questions];
        [updated[questionIndex], updated[targetIdx]] = [
          updated[targetIdx],
          updated[questionIndex],
        ];
        return {
          ...service,
          questions: updated.map((question, j) => ({ ...question, position: j + 1 })),
        };
      })
    );
  };

  // ── Validation & Submit ──────────────────────────────────────
  const validate = (): string | null => {
    if (!tradeName.trim()) return "Please enter a trade name.";

    for (let i = 0; i < services.length; i += 1) {
      const service = services[i];
      if (!service.name.trim()) return `Service #${i + 1} needs a name.`;
      if (!service.active) continue;
      if (service.detailsUnavailable) continue;

      for (let j = 0; j < service.subcategories.length; j += 1) {
        if (!service.subcategories[j].name.trim()) {
          return `${service.name}: subcategory #${j + 1} needs a name.`;
        }
      }

      for (let j = 0; j < service.questions.length; j += 1) {
        const question = service.questions[j];
        if (!question.question.trim()) {
          return `${service.name}: question #${j + 1} needs a prompt.`;
        }
        if (
          question.type === "SELECT" &&
          question.options.filter((option) => option.trim()).length === 0
        ) {
          return `${service.name}: question #${j + 1} needs at least one option.`;
        }
      }
    }

    return null;
  };

  const persistServices = async (tradeId: string) => {
    for (let i = 0; i < services.length; i += 1) {
      const service = services[i];
      const saved = await createOrUpdateServiceApi({
        id: service.id,
        tradeId,
        name: service.name.trim(),
        slug: service.slug.trim() || slugify(service.name),
        description: service.description?.trim() || undefined,
        active: service.active,
        position: i + 1,
        startingPriceKobo: service.startingPriceKobo,
      });

      const serviceId = saved.id || service.id;
      if (!serviceId) {
        throw new Error(`Could not save ${service.name}: the server returned no service id.`);
      }

      if (service.detailsUnavailable) {
        continue;
      }

      if (service.id || service.subcategories.length > 0) {
        await patchServiceSubcategoriesApi(
          serviceId,
          service.subcategories.map((sub, subIndex) => ({
            id: sub.id,
            name: sub.name.trim(),
            slug: sub.slug.trim() || slugify(sub.name),
            description: sub.description?.trim() || undefined,
            position: subIndex + 1,
            active: sub.active,
          }))
        );
      }

      if (service.id || service.questions.length > 0) {
        await patchServiceQuestionsApi(
          serviceId,
          service.questions.map((question, questionIndex) => ({
            id: question.id,
            question: question.question.trim(),
            type: question.type,
            options:
              question.type === "SELECT"
                ? question.options.map((option) => option.trim()).filter(Boolean)
                : [],
            required: question.required,
            position: questionIndex + 1,
            active: question.active,
          }))
        );
      }
    }

    // Removing a service deactivates it instead of deleting history.
    for (const service of removedServices) {
      if (!service.id) continue;
      await createOrUpdateServiceApi({
        id: service.id,
        tradeId,
        name: service.name,
        slug: service.slug,
        description: service.description,
        active: false,
        position: service.position,
        startingPriceKobo: service.startingPriceKobo,
      });
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    const validationError = validate();
    if (validationError) {
      toast.error(validationError);
      return;
    }

    setIsSubmitting(true);
    try {
      let tradeId = trade?.id;

      if (tradeId) {
        await createOrUpdateTradeApi({
          id: tradeId,
          name: tradeName.trim(),
          category: "Home & Construction",
          active: status === "Active",
          warrantyDays,
          verificationRequirements: selectedRequirements,
        });
      } else {
        const created = await createOrUpdateTradeApi({
          name: tradeName.trim(),
          category: "Home & Construction",
          active: status === "Active",
          warrantyDays,
          verificationRequirements: selectedRequirements,
        });
        tradeId = created.id;
      }

      if (!tradeId) {
        throw new Error("The server returned no trade id.");
      }

      await persistServices(tradeId);

      toast.success(
        `Trade ${tradeName.trim()} ${isEdit ? "updated" : "created"} successfully.`
      );
      onSave();
      onClose();
    } catch (err: unknown) {
      const msg =
        err instanceof Error ? err.message : "Failed to save trade configuration.";
      toast.error(msg);
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 backdrop-blur-xs p-4 animate-in fade-in duration-200">
      <div className="w-full max-w-3xl max-h-[92vh] overflow-y-auto bg-white rounded-2xl shadow-2xl border border-neutral-200 p-6 space-y-4 animate-in zoom-in-95 duration-200">
        <div className="flex items-center justify-between border-b border-neutral-100 pb-3">
          <div>
            <h3 className="text-base font-extrabold text-[#001B40]">
              {isEdit ? `Edit ${trade?.name}` : "Create trade"}
            </h3>
            <p className="text-xs text-neutral-500 mt-0.5">
              Configure services, the subcategories customers pick from, and the extra questions
              they answer when posting a job.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="text-neutral-400 hover:text-neutral-700 text-sm p-1 rounded-md"
          >
            ✕
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4 text-xs">
          {/* Trade Name */}
          <div>
            <label className="block font-bold text-neutral-700 mb-1">
              Trade name <span className="text-red-500">*</span>
            </label>
            <input
              type="text"
              required
              value={tradeName}
              onChange={(e) => setTradeName(e.target.value)}
              placeholder="e.g. Plumbing or Solar installation"
              className="w-full p-2.5 rounded-xl border border-neutral-300 text-xs focus:outline-none focus:border-[#001B40]"
            />
          </div>

          {/* Services & questionnaires */}
          <div className="p-3.5 rounded-xl border border-neutral-200 bg-neutral-50/60 space-y-3">
            <div className="flex justify-between items-start gap-3">
              <div>
                <span className="font-bold text-neutral-800 text-xs">
                  Services, subcategories & questions
                </span>
                <p className="text-[11px] text-neutral-500 mt-0.5">
                  Customers choose a service first, then a subcategory. Additional questions appear
                  in Step 4 when a service has any configured.
                </p>
              </div>
              <span className="text-[10px] font-semibold text-neutral-500 bg-white px-2 py-0.5 rounded-md border border-neutral-200 whitespace-nowrap">
                {services.length} service{services.length === 1 ? "" : "s"}
              </span>
            </div>

            {services.length === 0 && (
              <div className="p-4 text-center text-[11px] text-neutral-500 bg-white rounded-xl border border-dashed border-neutral-300">
                No services yet. Add the first service customers can book under this trade.
              </div>
            )}

            <div className="space-y-2">
              {services.map((service, serviceIndex) => {
                const isExpanded = expandedServiceIndex === serviceIndex;
                const activeSubcategories = service.subcategories.filter((s) => s.active).length;
                const activeQuestions = service.questions.filter((q) => q.active).length;

                return (
                  <div
                    key={`${service.id ?? "new-service"}-${serviceIndex}`}
                    className="bg-white rounded-xl border border-neutral-200 shadow-2xs overflow-hidden"
                  >
                    <div className="flex items-center gap-2 p-2.5">
                      <span className="w-5 text-[10px] font-bold text-neutral-400 text-center shrink-0">
                        #{serviceIndex + 1}
                      </span>
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="font-semibold text-neutral-900 truncate">
                            {service.name || "Untitled service"}
                          </span>
                          <span
                            className={`px-1.5 py-0.5 rounded text-[9px] font-bold ${
                              service.active
                                ? "bg-emerald-100 text-emerald-800"
                                : "bg-neutral-200 text-neutral-600"
                            }`}
                          >
                            {service.active ? "Active" : "Inactive"}
                          </span>
                        </div>
                        <div className="text-[10px] text-neutral-500 mt-0.5 flex items-center gap-2 flex-wrap">
                          <span className="font-mono text-neutral-400">/{service.slug || "slug"}</span>
                          <span>·</span>
                          <span>
                            {activeSubcategories} subcategor{activeSubcategories === 1 ? "y" : "ies"}
                          </span>
                          <span>·</span>
                          <span>
                            {activeQuestions} question{activeQuestions === 1 ? "" : "s"}
                          </span>
                        </div>
                      </div>

                      <button
                        type="button"
                        onClick={() => setExpandedServiceIndex(isExpanded ? null : serviceIndex)}
                        className={`px-2.5 py-1 rounded-lg border text-[11px] font-bold cursor-pointer ${
                          isExpanded
                            ? "border-[#001B40] bg-[#001B40] text-white"
                            : "border-neutral-300 text-neutral-700 hover:bg-neutral-100"
                        }`}
                      >
                        {isExpanded ? "Close" : "Configure"}
                      </button>

                      <div className="flex items-center gap-0.5 shrink-0">
                        <button
                          type="button"
                          disabled={serviceIndex === 0}
                          onClick={() => handleMoveService(serviceIndex, "up")}
                          className="p-1 rounded text-neutral-500 hover:text-neutral-900 hover:bg-neutral-100 disabled:opacity-25 cursor-pointer disabled:cursor-not-allowed"
                          title="Move service up"
                        >
                          ▲
                        </button>
                        <button
                          type="button"
                          disabled={serviceIndex === services.length - 1}
                          onClick={() => handleMoveService(serviceIndex, "down")}
                          className="p-1 rounded text-neutral-500 hover:text-neutral-900 hover:bg-neutral-100 disabled:opacity-25 cursor-pointer disabled:cursor-not-allowed"
                          title="Move service down"
                        >
                          ▼
                        </button>
                        <button
                          type="button"
                          onClick={() => handleRemoveService(serviceIndex)}
                          className="p-1 rounded text-red-500 hover:text-red-700 hover:bg-red-50 cursor-pointer ml-0.5"
                          title="Deactivate and remove service"
                        >
                          ✕
                        </button>
                      </div>
                    </div>

                    {isExpanded && (
                      <div className="border-t border-neutral-100 p-3.5 space-y-4 bg-neutral-50/40">
                        {/* Service basics */}
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                          <div>
                            <label className="block font-bold text-neutral-700 mb-1">
                              Service name <span className="text-red-500">*</span>
                            </label>
                            <input
                              type="text"
                              value={service.name}
                              onChange={(e) => {
                                const nextName = e.target.value;
                                const slugFollowsName = service.slug === slugify(service.name);
                                updateService(serviceIndex, {
                                  name: nextName,
                                  slug:
                                    !service.id && slugFollowsName
                                      ? slugify(nextName)
                                      : service.slug,
                                });
                              }}
                              placeholder="e.g. Leak repair"
                              className="w-full p-2 rounded-lg border border-neutral-300 bg-white focus:outline-none focus:border-[#001B40]"
                            />
                          </div>
                          <div>
                            <label className="block font-bold text-neutral-700 mb-1">
                              Public slug
                            </label>
                            <input
                              type="text"
                              value={service.slug}
                              onChange={(e) =>
                                updateService(serviceIndex, {
                                  slug: e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, ""),
                                })
                              }
                              placeholder="leak-repair"
                              className="w-full p-2 rounded-lg border border-neutral-300 bg-white font-mono text-[11px] focus:outline-none focus:border-[#001B40]"
                            />
                          </div>
                          <div className="sm:col-span-2">
                            <label className="block font-bold text-neutral-700 mb-1">
                              Description
                            </label>
                            <input
                              type="text"
                              value={service.description || ""}
                              onChange={(e) =>
                                updateService(serviceIndex, { description: e.target.value })
                              }
                              placeholder="Short description shown to customers"
                              className="w-full p-2 rounded-lg border border-neutral-300 bg-white focus:outline-none focus:border-[#001B40]"
                            />
                          </div>
                          <label className="sm:col-span-2 flex items-center gap-2 cursor-pointer">
                            <input
                              type="checkbox"
                              checked={service.active}
                              onChange={(e) =>
                                updateService(serviceIndex, { active: e.target.checked })
                              }
                              className="rounded text-[#001B40]"
                            />
                            <span className="text-neutral-800 font-medium">
                              Service is visible to customers
                            </span>
                          </label>
                        </div>

                        {service.detailsUnavailable ? (
                          <div className="p-3 rounded-xl border border-amber-200 bg-amber-50 text-[11px] text-amber-800 leading-relaxed">
                            We couldn&apos;t load this service&apos;s subcategories and questions.
                            Close and reopen the editor before changing them — saving now leaves
                            those lists untouched.
                          </div>
                        ) : (
                          <>
                        {/* Subcategories */}
                        <div className="p-3 rounded-xl border border-neutral-200 bg-white space-y-2">
                          <div>
                            <span className="font-bold text-neutral-800">
                              Subcategories (Step 2 options)
                            </span>
                            <p className="text-[11px] text-neutral-500">
                              Re-order controls which options appear first. Removing one
                              deactivates it on the server.
                            </p>
                          </div>

                          {service.subcategories.length === 0 ? (
                            <p className="text-[11px] text-neutral-400 italic">
                              No subcategories. Customers will describe the task in their own words.
                            </p>
                          ) : (
                            <div className="space-y-1.5">
                              {service.subcategories.map((sub, subIndex) => (
                                <div
                                  key={`${sub.id ?? "new-sub"}-${subIndex}`}
                                  className="flex items-center gap-2 p-2 bg-neutral-50 rounded-lg border border-neutral-200"
                                >
                                  <span className="w-5 text-[10px] font-bold text-neutral-400 text-center shrink-0">
                                    #{subIndex + 1}
                                  </span>
                                  <div className="flex-1 min-w-0 grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                                    <input
                                      type="text"
                                      value={sub.name}
                                      onChange={(e) => {
                                        const nextName = e.target.value;
                                        const slugFollowsName = sub.slug === slugify(sub.name);
                                        updateSubcategory(serviceIndex, subIndex, {
                                          name: nextName,
                                          slug:
                                            !sub.id && slugFollowsName
                                              ? slugify(nextName)
                                              : sub.slug,
                                        });
                                      }}
                                      placeholder="Subcategory name"
                                      className="p-1.5 rounded-md border border-neutral-300 bg-white text-[11px] focus:outline-none focus:border-[#001B40]"
                                    />
                                    <input
                                      type="text"
                                      value={sub.slug}
                                      onChange={(e) =>
                                        updateSubcategory(serviceIndex, subIndex, {
                                          slug: e.target.value
                                            .toLowerCase()
                                            .replace(/[^a-z0-9-]/g, ""),
                                        })
                                      }
                                      placeholder="slug"
                                      className="p-1.5 rounded-md border border-neutral-300 bg-white font-mono text-[10px] focus:outline-none focus:border-[#001B40]"
                                    />
                                  </div>
                                  <label className="flex items-center gap-1 shrink-0 text-[10px] text-neutral-600">
                                    <input
                                      type="checkbox"
                                      checked={sub.active}
                                      onChange={(e) =>
                                        updateSubcategory(serviceIndex, subIndex, {
                                          active: e.target.checked,
                                        })
                                      }
                                      className="rounded text-[#001B40]"
                                    />
                                    Active
                                  </label>
                                  <div className="flex items-center gap-0.5 shrink-0">
                                    <button
                                      type="button"
                                      disabled={subIndex === 0}
                                      onClick={() =>
                                        handleMoveSubcategory(serviceIndex, subIndex, "up")
                                      }
                                      className="p-1 rounded text-neutral-500 hover:text-neutral-900 hover:bg-neutral-100 disabled:opacity-25 cursor-pointer disabled:cursor-not-allowed"
                                      title="Move up"
                                    >
                                      ▲
                                    </button>
                                    <button
                                      type="button"
                                      disabled={subIndex === service.subcategories.length - 1}
                                      onClick={() =>
                                        handleMoveSubcategory(serviceIndex, subIndex, "down")
                                      }
                                      className="p-1 rounded text-neutral-500 hover:text-neutral-900 hover:bg-neutral-100 disabled:opacity-25 cursor-pointer disabled:cursor-not-allowed"
                                      title="Move down"
                                    >
                                      ▼
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() =>
                                        handleRemoveSubcategory(serviceIndex, subIndex)
                                      }
                                      className="p-1 rounded text-red-500 hover:text-red-700 hover:bg-red-50 cursor-pointer"
                                      title="Remove subcategory"
                                    >
                                      ✕
                                    </button>
                                  </div>
                                </div>
                              ))}
                            </div>
                          )}

                          <InlineAdd
                            placeholder="Add subcategory..."
                            buttonLabel="+ Add"
                            onAdd={(name) => handleAddSubcategory(serviceIndex, name)}
                          />
                        </div>

                        {/* Questions */}
                        <div className="p-3 rounded-xl border border-neutral-200 bg-white space-y-2">
                          <div>
                            <span className="font-bold text-neutral-800">
                              Additional questions (Step 4)
                            </span>
                            <p className="text-[11px] text-neutral-500">
                              Ask only what is relevant to this service. The section is hidden when a
                              service has no questions.
                            </p>
                          </div>

                          {service.questions.length === 0 ? (
                            <p className="text-[11px] text-neutral-400 italic">
                              No additional questions configured.
                            </p>
                          ) : (
                            <div className="space-y-2">
                              {service.questions.map((question, questionIndex) => (
                                <div
                                  key={`${question.id ?? "new-question"}-${questionIndex}`}
                                  className="p-2.5 bg-neutral-50 rounded-lg border border-neutral-200 space-y-2"
                                >
                                  <div className="flex items-start gap-2">
                                    <span className="w-5 text-[10px] font-bold text-neutral-400 text-center mt-2 shrink-0">
                                      #{questionIndex + 1}
                                    </span>
                                    <input
                                      type="text"
                                      value={question.question}
                                      onChange={(e) =>
                                        updateQuestion(serviceIndex, questionIndex, {
                                          question: e.target.value,
                                        })
                                      }
                                      placeholder="e.g. Is the leak currently active?"
                                      className="flex-1 p-1.5 rounded-md border border-neutral-300 bg-white text-[11px] focus:outline-none focus:border-[#001B40]"
                                    />
                                    <div className="flex items-center gap-0.5 shrink-0">
                                      <button
                                        type="button"
                                        disabled={questionIndex === 0}
                                        onClick={() =>
                                          handleMoveQuestion(serviceIndex, questionIndex, "up")
                                        }
                                        className="p-1 rounded text-neutral-500 hover:text-neutral-900 hover:bg-neutral-100 disabled:opacity-25 cursor-pointer disabled:cursor-not-allowed"
                                        title="Move up"
                                      >
                                        ▲
                                      </button>
                                      <button
                                        type="button"
                                        disabled={
                                          questionIndex === service.questions.length - 1
                                        }
                                        onClick={() =>
                                          handleMoveQuestion(serviceIndex, questionIndex, "down")
                                        }
                                        className="p-1 rounded text-neutral-500 hover:text-neutral-900 hover:bg-neutral-100 disabled:opacity-25 cursor-pointer disabled:cursor-not-allowed"
                                        title="Move down"
                                      >
                                        ▼
                                      </button>
                                      <button
                                        type="button"
                                        onClick={() =>
                                          handleRemoveQuestion(serviceIndex, questionIndex)
                                        }
                                        className="p-1 rounded text-red-500 hover:text-red-700 hover:bg-red-50 cursor-pointer"
                                        title="Remove question"
                                      >
                                        ✕
                                      </button>
                                    </div>
                                  </div>

                                  <div className="flex items-center gap-3 flex-wrap pl-7">
                                    <label className="flex items-center gap-1.5">
                                      <span className="text-[10px] font-bold text-neutral-500 uppercase">
                                        Type
                                      </span>
                                      <select
                                        value={question.type}
                                        onChange={(e) =>
                                          updateQuestion(serviceIndex, questionIndex, {
                                            type: e.target.value as AdminQuestionType,
                                          })
                                        }
                                        className="p-1.5 rounded-md border border-neutral-300 bg-white text-[11px] focus:outline-none focus:border-[#001B40]"
                                      >
                                        {(Object.keys(QUESTION_TYPE_LABELS) as AdminQuestionType[]).map(
                                          (type) => (
                                            <option key={type} value={type}>
                                              {QUESTION_TYPE_LABELS[type]}
                                            </option>
                                          )
                                        )}
                                      </select>
                                    </label>

                                    <label className="flex items-center gap-1.5 cursor-pointer">
                                      <input
                                        type="checkbox"
                                        checked={question.required}
                                        onChange={(e) =>
                                          updateQuestion(serviceIndex, questionIndex, {
                                            required: e.target.checked,
                                          })
                                        }
                                        className="rounded text-[#001B40]"
                                      />
                                      <span className="text-[11px] text-neutral-700 font-medium">
                                        Required
                                      </span>
                                    </label>

                                    <label className="flex items-center gap-1.5 cursor-pointer">
                                      <input
                                        type="checkbox"
                                        checked={question.active}
                                        onChange={(e) =>
                                          updateQuestion(serviceIndex, questionIndex, {
                                            active: e.target.checked,
                                          })
                                        }
                                        className="rounded text-[#001B40]"
                                      />
                                      <span className="text-[11px] text-neutral-700 font-medium">
                                        Active
                                      </span>
                                    </label>
                                  </div>

                                  {question.type === "SELECT" && (
                                    <div className="pl-7">
                                      <label className="block text-[10px] font-bold text-neutral-500 uppercase mb-1">
                                        Options (comma separated)
                                      </label>
                                      <input
                                        type="text"
                                        value={question.options.join(", ")}
                                        onChange={(e) =>
                                          updateQuestion(serviceIndex, questionIndex, {
                                            options: e.target.value.split(","),
                                          })
                                        }
                                        placeholder="Yes, No, Not sure"
                                        className="w-full p-1.5 rounded-md border border-neutral-300 bg-white text-[11px] focus:outline-none focus:border-[#001B40]"
                                      />
                                    </div>
                                  )}
                                </div>
                              ))}
                            </div>
                          )}

                          <button
                            type="button"
                            onClick={() => handleAddQuestion(serviceIndex)}
                            className="px-3 py-1.5 rounded-lg bg-neutral-100 hover:bg-neutral-200 text-neutral-800 font-bold border border-neutral-300 text-[11px] cursor-pointer"
                          >
                            + Add question
                          </button>
                        </div>
                          </>
                        )}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>

            <InlineAdd
              placeholder="Add a service customers can book..."
              buttonLabel="+ Add service"
              onAdd={(name) => {
                setServices((prev) => [...prev, makeService(name, prev.length + 1)]);
                setExpandedServiceIndex(services.length);
              }}
            />
          </div>

          {/* Trade Warranty & Coverage Timers */}
          <div className="p-3.5 rounded-xl border border-blue-100 bg-blue-50/40 space-y-2">
            <div className="flex justify-between items-center">
              <div>
                <label className="block font-bold text-neutral-800">
                  Trade Defect Warranty & Escrow Sign-off Window
                </label>
                <p className="text-[11px] text-neutral-500">
                  Standard period after customer delivery before auto-disbursing funds or closing
                  dispute rights.
                </p>
              </div>
              <span className="font-extrabold text-[#001B40] text-sm bg-white px-2.5 py-1 rounded-lg border border-blue-200 shadow-2xs">
                {warrantyDays} days
              </span>
            </div>
            <select
              value={warrantyDays}
              onChange={(e) => setWarrantyDays(Number(e.target.value))}
              className="w-full p-2.5 rounded-xl border border-neutral-300 text-xs bg-white focus:outline-none focus:border-[#001B40]"
            >
              <option value={3}>3 Days — Minor Repairs, Cleaning, Quick Maintenance</option>
              <option value={7}>7 Days — Plumbing, Basic Mechanical, Locksmith</option>
              <option value={14}>14 Days — Electrical, Painting, Interior Fixtures</option>
              <option value={30}>30 Days — Structural Carpentry, Masonry, Welding</option>
              <option value={60}>60 Days — Solar Inverters, Generator Overhauls</option>
              <option value={90}>90 Days — Commercial Installations & Civil Works</option>
            </select>
          </div>

          {/* Commission Override & Status Grid */}
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block font-bold text-neutral-700 mb-1">Commission override</label>
              <select
                value={commissionOverride}
                onChange={(e) => setCommissionOverride(e.target.value)}
                className="w-full p-2.5 rounded-xl border border-neutral-300 text-xs bg-white focus:outline-none focus:border-[#001B40]"
              >
                <option value="Standard 10%">Standard 10%</option>
                <option value="8% Promotional">8% Promotional</option>
                <option value="7% High Value">7% High Value</option>
                <option value="5% Volume Partner">5% Volume Partner</option>
                <option value="12% High Risk">12% High Risk</option>
              </select>
            </div>

            <div>
              <label className="block font-bold text-neutral-700 mb-1">Status</label>
              <select
                value={status}
                onChange={(e) => setStatus(e.target.value as "Active" | "Inactive")}
                className="w-full p-2.5 rounded-xl border border-neutral-300 text-xs bg-white focus:outline-none focus:border-[#001B40]"
              >
                <option value="Active">Active</option>
                <option value="Inactive">Inactive</option>
              </select>
            </div>
          </div>

          {/* Verification Requirements Checkboxes */}
          <div>
            <div className="flex justify-between items-center mb-1.5">
              <label className="font-bold text-neutral-700">Verification requirements</label>
              <span className="text-[10px] text-neutral-400">
                Required before worker can be verified
              </span>
            </div>
            <div className="p-3 rounded-xl border border-neutral-200 bg-neutral-50/50 space-y-2">
              {[
                "NIN slip",
                "Trade test certificate",
                "Guarantor form",
                "Police clearance report",
                "Workshop photo proof",
                "Electrical licence",
              ].map((req) => {
                const checked = selectedRequirements.includes(req);
                return (
                  <label key={req} className="flex items-center gap-2 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={() => toggleRequirement(req)}
                      className="rounded text-[#001B40]"
                    />
                    <span className="text-neutral-800 font-medium">{req}</span>
                  </label>
                );
              })}
            </div>
          </div>

          {/* Actions */}
          <div className="flex items-center justify-end gap-2 pt-2 border-t border-neutral-100">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-xl border border-neutral-300 text-xs font-bold text-neutral-700 hover:bg-neutral-100 cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isSubmitting}
              className="px-5 py-2 rounded-xl bg-[#001B40] text-white text-xs font-bold hover:bg-[#074292] shadow-xs cursor-pointer disabled:opacity-50"
            >
              {isSubmitting ? "Saving..." : isEdit ? "Save changes" : "Create trade"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

interface InlineAddProps {
  placeholder: string;
  buttonLabel: string;
  onAdd: (value: string) => void;
  value?: string;
  onValueChange?: (value: string) => void;
}

function InlineAdd({
  placeholder,
  buttonLabel,
  onAdd,
  value,
  onValueChange,
}: InlineAddProps) {
  const [internalValue, setInternalValue] = useState("");
  const currentValue = value ?? internalValue;
  const setValue = onValueChange ?? setInternalValue;

  const submit = () => {
    if (!currentValue.trim()) return;
    onAdd(currentValue.trim());
    setValue("");
  };

  return (
    <div className="flex gap-2 pt-1">
      <input
        type="text"
        value={currentValue}
        onChange={(e) => setValue(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === "Enter") {
            e.preventDefault();
            submit();
          }
        }}
        placeholder={placeholder}
        className="flex-1 p-2 rounded-lg border border-neutral-300 text-xs bg-white focus:outline-none focus:border-[#001B40]"
      />
      <button
        type="button"
        onClick={submit}
        className="px-3 py-2 bg-neutral-100 hover:bg-neutral-200 text-neutral-800 font-bold rounded-lg border border-neutral-300 text-xs cursor-pointer whitespace-nowrap"
      >
        {buttonLabel}
      </button>
    </div>
  );
}
