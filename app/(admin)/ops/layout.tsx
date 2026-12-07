"use client";

import React, { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { OpsSidebar } from "@/features/admin/components/OpsSidebar";
import { OpsHeader } from "@/features/admin/components/OpsHeader";
import { useAuth } from "@/lib/stores/auth-store";

export default function OpsLayout({ children }: { children: React.ReactNode }) {
  const { user, isLoading } = useAuth();
  const isAuthenticated = Boolean(user);
  const router = useRouter();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const isAdmin =
    (user?.role as string | null) === "ADMIN" ||
    Boolean((user as { roles?: string[] } | null)?.roles?.includes("ADMIN"));

  useEffect(() => {
    if (!isLoading && !isAuthenticated) {
      router.replace("/login");
    }
  }, [isAuthenticated, isLoading, router]);

  if (isLoading || !isAuthenticated) {
    return (
      <div className="min-h-screen bg-[#F8FAFC] flex items-center justify-center text-xs text-neutral-400">
        Verifying admin session...
      </div>
    );
  }

  if (!isAdmin) {
    return (
      <div className="min-h-screen bg-[#F8FAFC] flex flex-col items-center justify-center p-6 text-center">
        <h1 className="text-lg font-bold text-neutral-900">403 — Access Restricted</h1>
        <p className="text-xs text-neutral-500 mt-1">
          Administrator privileges are required to access Operations.
        </p>
        <button
          type="button"
          onClick={() => router.replace("/dashboard")}
          className="mt-4 px-4 py-2 rounded-xl bg-[#001B40] text-white text-xs font-semibold"
        >
          Return to Dashboard
        </button>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#F8FAFC] flex">
      {/* Desktop Sidebar */}
      <div className="hidden md:block">
        <React.Suspense fallback={<div className="w-64 bg-white border-r border-neutral-200" />}>
          <OpsSidebar />
        </React.Suspense>
      </div>

      {/* Mobile Drawer Sidebar */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 flex md:hidden">
          <div
            className="fixed inset-0 bg-black/40 backdrop-blur-2xs"
            onClick={() => setMobileMenuOpen(false)}
          />
          <div className="relative z-10">
            <React.Suspense fallback={<div className="w-64 bg-white" />}>
              <OpsSidebar onCloseMobile={() => setMobileMenuOpen(false)} />
            </React.Suspense>
          </div>
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col min-w-0">
        <OpsHeader onOpenMobileMenu={() => setMobileMenuOpen(true)} />
        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-7xl w-full mx-auto">
          <React.Suspense fallback={<div className="p-6 text-xs text-neutral-400">Loading...</div>}>
            {children}
          </React.Suspense>
        </main>
      </div>
    </div>
  );
}
