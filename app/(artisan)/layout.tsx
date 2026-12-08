"use client";

import React, { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import DashboardSidebar from "@/features/dashboard/components/DashboardSidebar";
import DashboardHeader from "@/features/dashboard/components/DashboardHeader";
import UserRoleSwitcherModal from "@/features/dashboard/components/UserRoleSwitcherModal";
import { BluefixxLoader } from "@/components/ui/BluefixxLoader";
import { useAuth } from "@/lib/stores/auth-store";

interface ArtisanDashboardLayoutProps {
  children: React.ReactNode;
}

export default function ArtisanDashboardLayout({
  children,
}: ArtisanDashboardLayoutProps) {
  const { user, isLoading } = useAuth();
  const isAuthenticated = Boolean(user);
  const router = useRouter();
  const [isRoleSwitcherOpen, setIsRoleSwitcherOpen] = useState(false);
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);

  useEffect(() => {
    if (!isLoading && !isAuthenticated) {
      router.replace("/login");
    }
  }, [isAuthenticated, isLoading, router]);

  if (isLoading || !isAuthenticated) {
    return <BluefixxLoader fullScreen />;
  }

  return (
    <div className="min-h-screen bg-[#FBFBFC] flex flex-row font-sans text-neutral-900">
      {/* Sidebar Navigation */}
      <React.Suspense fallback={<aside className="hidden lg:block shrink-0 w-64 bg-white border-r border-neutral-100 min-h-screen" />}>
        <DashboardSidebar
          isOpen={isMobileMenuOpen}
          onClose={() => setIsMobileMenuOpen(false)}
          onOpenRoleSwitcher={() => setIsRoleSwitcherOpen(true)}
        />
      </React.Suspense>

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col min-w-0">
        <DashboardHeader
          onOpenMobileMenu={() => setIsMobileMenuOpen(true)}
          onOpenRoleSwitcher={() => setIsRoleSwitcherOpen(true)}
        />

        <main className="flex-1 p-4 sm:p-6 lg:p-8 overflow-y-auto">
          <React.Suspense fallback={<BluefixxLoader />}>
            {children}
          </React.Suspense>
        </main>
      </div>

      <UserRoleSwitcherModal
        isOpen={isRoleSwitcherOpen}
        onClose={() => setIsRoleSwitcherOpen(false)}
      />
    </div>
  );
}
