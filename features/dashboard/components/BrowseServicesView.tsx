"use client";

import React, { useState, useMemo, useEffect } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { getServicesApi } from "@/lib/api/customer";
import { TradeCategory } from "@/types/customer";

interface ServiceItem {
  id: string;
  name: string;
  categoryId: string;
  categoryName: string;
  startingPrice: number;
  description: string;
}

export default function BrowseServicesView() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const initialCategory = searchParams.get("category") || "all";
  const initialQuery = searchParams.get("q") || "";

  const [activeCategoryId, setActiveCategoryId] = useState<string>(initialCategory);
  const [searchTerm, setSearchTerm] = useState<string>(initialQuery);
  const [apiCategories, setApiCategories] = useState<TradeCategory[]>([]);
  const [isLoading, setIsLoading] = useState<boolean>(true);

  useEffect(() => {
    let mounted = true;
    setIsLoading(true);
    getServicesApi()
      .then((data) => {
        if (mounted && Array.isArray(data)) {
          setApiCategories(data);
        }
      })
      .catch((err) => {
        console.debug("Services endpoint error:", err);
      })
      .finally(() => {
        if (mounted) {
          setIsLoading(false);
        }
      });

    return () => {
      mounted = false;
    };
  }, []);

  // Compute all available services dynamically from API
  const allServices = useMemo<ServiceItem[]>(() => {
    if (apiCategories.length > 0) {
      const flattened: ServiceItem[] = [];
      apiCategories.forEach((cat) => {
        if (cat.services) {
          cat.services.forEach((s) => {
            flattened.push({
              id: s.id,
              name: s.name,
              categoryId: cat.id,
              categoryName: cat.name,
              startingPrice: s.startingPrice ? parseInt(s.startingPrice.replace(/[^0-9]/g, ""), 10) || 12000 : 15000,
              description: `Professional ${s.name.toLowerCase()} service by verified artisans.`,
            });
          });
        }
      });
      return flattened;
    }
    return [];
  }, [apiCategories]);

  // Filter services by category and search
  const filteredServices = useMemo(() => {
    return allServices.filter((service) => {
      const matchesCategory =
        activeCategoryId === "all" || service.categoryId === activeCategoryId;
      const matchesSearch =
        !searchTerm.trim() ||
        service.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
        service.description.toLowerCase().includes(searchTerm.toLowerCase());
      return matchesCategory && matchesSearch;
    });
  }, [allServices, activeCategoryId, searchTerm]);

  // Dynamic category list (all + categories with real counts)
  const categoriesList = useMemo(() => {
    if (apiCategories.length > 0) {
      return [
        { id: "all", name: "All categories", count: allServices.length },
        ...apiCategories.map((c) => ({
          id: c.id,
          name: c.name,
          count: c.services?.length || 0,
        })),
      ];
    }
    return [{ id: "all", name: "All categories", count: 0 }];
  }, [apiCategories, allServices]);

  // Group filtered services by category
  const groupedCategories = useMemo(() => {
    const map = new Map<string, { category: { id: string; name: string }; items: ServiceItem[] }>();

    const categoriesToGroup = apiCategories.map((c) => ({ id: c.id, name: c.name }));

    categoriesToGroup.forEach((cat) => {
      const items = filteredServices.filter((s) => s.categoryId === cat.id);
      if (items.length > 0) {
        map.set(cat.id, { category: cat, items });
      }
    });

    return Array.from(map.values());
  }, [filteredServices, apiCategories]);

  const handleSelectService = (service: ServiceItem) => {
    router.push(`/post-job?serviceId=${service.id}`);
  };

  return (
    <div className="space-y-6 pb-16 max-w-7xl mx-auto">
      {/* Breadcrumb Header */}
      <div>
        <nav className="flex items-center gap-1.5 text-xs text-neutral-400 mb-1">
          <span>Explore</span>
          <span>/</span>
          <span className="text-neutral-700 font-medium">All categories</span>
        </nav>
        <h1 className="font-heading font-bold text-2xl sm:text-3xl text-[#0F1115] tracking-tight">
          Browse services
        </h1>
        <p className="font-sans text-xs sm:text-sm text-neutral-500 mt-1">
          {isLoading ? (
            <span
              aria-label="Loading available services"
              className="inline-block h-3.5 w-64 max-w-full rounded bg-neutral-200 animate-pulse align-middle"
            />
          ) : (
            `${allServices.length} services · ${apiCategories.length} categories. Find the right professional for the job.`
          )}
        </p>
      </div>

      {/* Search Bar with Category Filter */}
      <div className="bg-white rounded-2xl p-2 border border-neutral-200/80 shadow-2xs flex flex-col sm:flex-row items-center gap-2">
        <div className="relative flex-1 w-full">
          <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-neutral-400 pointer-events-none">
            <svg className="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <circle cx="11" cy="11" r="8" />
              <line x1="21" y1="21" x2="16.65" y2="16.65" />
            </svg>
          </span>
          <input
            type="text"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            placeholder="Search for a service or job"
            className="w-full bg-transparent pl-10 pr-4 py-2.5 text-xs sm:text-sm text-neutral-900 placeholder:text-neutral-400 focus:outline-none"
          />
        </div>

        <div className="h-6 w-px bg-neutral-200 hidden sm:block" />

        <div className="relative w-full sm:w-auto">
          <select
            value={activeCategoryId}
            onChange={(e) => setActiveCategoryId(e.target.value)}
            className="w-full sm:w-48 bg-transparent py-2 pl-3 pr-8 text-xs sm:text-sm text-neutral-700 font-medium focus:outline-none cursor-pointer appearance-none"
          >
            {categoriesList.map((cat) => (
              <option key={cat.id} value={cat.id}>
                {cat.name} ({cat.count})
              </option>
            ))}
          </select>
          <span className="absolute right-3 top-1/2 -translate-y-1/2 text-neutral-400 pointer-events-none">
            <svg className="w-3.5 h-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <polyline points="6 9 12 15 18 9" />
            </svg>
          </span>
        </div>
      </div>

      {/* Main 2-Column Content: Categories Filter (Left) & Services Grid (Right) */}
      <div className="grid grid-cols-1 lg:grid-cols-4 gap-6">
        {/* Left Column: Category Pills & Not Sure Where to Start Card */}
        <div className="space-y-4">
          <div className="bg-white rounded-2xl p-3 border border-neutral-200/80 shadow-2xs space-y-1">
            <span className="font-sans font-bold text-[11px] tracking-wider text-neutral-400 uppercase px-3 py-1.5 block">
              CATEGORIES
            </span>
            {isLoading ? (
              <div className="space-y-2 p-2">
                {[1, 2, 3, 4, 5].map((i) => (
                  <div key={i} className="h-9 bg-neutral-100 animate-pulse rounded-xl" />
                ))}
              </div>
            ) : (
              categoriesList.map((cat) => {
                const isSelected = activeCategoryId === cat.id;
                return (
                  <button
                    key={cat.id}
                    type="button"
                    onClick={() => setActiveCategoryId(cat.id)}
                    className={`w-full flex items-center justify-between px-3.5 py-2.5 rounded-xl text-xs sm:text-sm transition-all cursor-pointer ${
                      isSelected
                        ? "bg-blue-50/80 font-bold text-[#001B40]"
                        : "text-neutral-600 hover:text-neutral-900 hover:bg-neutral-50 font-medium"
                    }`}
                  >
                    <span className="truncate">{cat.name}</span>
                    <span
                      className={`text-xs ml-2 ${
                        isSelected ? "text-[#001B40] font-bold" : "text-neutral-400"
                      }`}
                    >
                      {cat.count}
                    </span>
                  </button>
                );
              })
            )}
          </div>

          {/* Not Sure Where to Start CTA Card */}
          <div className="bg-white rounded-2xl p-5 border border-neutral-200/80 shadow-2xs space-y-3">
            <h4 className="font-heading font-bold text-sm sm:text-base text-[#0F1115]">
              Not sure where to start?
            </h4>
            <p className="font-sans text-xs text-neutral-500 leading-relaxed">
              Describe your problem and let matched artisans send you a quote.
            </p>
            <Link
              href="/post-job"
              className="w-full inline-flex items-center justify-center py-2.5 rounded-xl bg-[#001B40] hover:bg-[#052F5F] text-white font-sans font-semibold text-xs sm:text-sm transition-all shadow-xs"
            >
              Post a job
            </Link>
          </div>
        </div>

        {/* Right Column: Grouped Category Services Cards */}
        <div className="lg:col-span-3 space-y-8">
          {isLoading ? (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {[1, 2, 3, 4, 5, 6].map((i) => (
                <div key={i} className="bg-white rounded-2xl p-5 border border-neutral-200/80 space-y-3 animate-pulse">
                  <div className="h-5 bg-neutral-200 rounded w-1/2" />
                  <div className="h-4 bg-neutral-100 rounded w-3/4" />
                  <div className="h-4 bg-neutral-100 rounded w-1/3 pt-3" />
                </div>
              ))}
            </div>
          ) : groupedCategories.length === 0 ? (
            <div className="bg-white rounded-2xl p-12 text-center border border-neutral-200/80">
              <p className="text-sm font-semibold text-neutral-800">No services found</p>
              <p className="text-xs text-neutral-500 mt-1">
                {searchTerm || activeCategoryId !== "all"
                  ? "Try searching for something else or clearing your category filter."
                  : "No services are currently published. Check back soon!"}
              </p>
              {(searchTerm || activeCategoryId !== "all") && (
                <button
                  onClick={() => {
                    setSearchTerm("");
                    setActiveCategoryId("all");
                  }}
                  className="mt-4 px-4 py-2 rounded-xl bg-[#001B40] text-white text-xs font-semibold"
                >
                  Reset filters
                </button>
              )}
            </div>
          ) : (
            groupedCategories.map(({ category, items }) => (
              <div key={category.id} className="space-y-3.5">
                {/* Category Header */}
                <div className="flex items-center justify-between pb-1">
                  <div>
                    <h3 className="font-heading font-bold text-base sm:text-lg text-[#0F1115] flex items-center gap-2">
                      <span>{category.name}</span>
                    </h3>
                  </div>
                  <span className="text-xs text-neutral-400 font-medium">
                    {items.length} services
                  </span>
                </div>

                {/* 2-Column Services Grid */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
                  {items.map((service) => (
                    <div
                      key={service.id}
                      onClick={() => handleSelectService(service)}
                      className="bg-white rounded-2xl p-4 sm:p-5 border border-neutral-200/80 hover:border-[#001B40] hover:shadow-md transition-all cursor-pointer flex flex-col justify-between group"
                    >
                      <div className="flex items-start justify-between gap-3">
                        <div>
                          <h4 className="font-sans font-bold text-sm sm:text-base text-[#0F1115] group-hover:text-[#001B40] transition-colors">
                            {service.name}
                          </h4>
                          <p className="font-sans text-xs text-neutral-500 mt-1 leading-relaxed">
                            {service.description}
                          </p>
                        </div>

                        <div className="text-right shrink-0">
                          <span className="text-[11px] text-neutral-400 block">from</span>
                          <span className="font-sans font-bold text-xs sm:text-sm text-[#0F1115]">
                            ₦{service.startingPrice.toLocaleString()}
                          </span>
                        </div>
                      </div>

                      <div className="mt-4 pt-3 border-t border-neutral-100 flex items-center justify-between text-xs text-neutral-500">
                        <span className="font-medium text-blue-600 group-hover:underline">
                          Request quote / Book →
                        </span>
                        <span className="text-[11px] text-neutral-400">Verified artisans</span>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
}
