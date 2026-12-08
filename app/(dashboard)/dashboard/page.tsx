"use client";

import React, { Suspense, useEffect } from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "@/lib/stores/auth-store";
import CustomerHomeView from "@/features/dashboard/components/CustomerHomeView";
import ArtisanHomeView from "@/features/dashboard/components/ArtisanHomeView";
import { BluefixxLoader } from "@/components/ui/BluefixxLoader";

function DashboardHomeContent() {
  const router = useRouter();
  const { user, activeRole, setActiveRole } = useAuth();

  useEffect(() => {
    const userObj = user as any;
    const roleStr = String(userObj?.role || "").toLowerCase();
    const rolesArr = Array.isArray(userObj?.roles)
      ? userObj.roles.map((r: any) => String(r).toLowerCase())
      : [];
    if (roleStr === "admin" || rolesArr.includes("admin")) {
      router.replace("/ops");
    }
  }, [user, router]);

  return (
    <>
      {activeRole === "customer" && <CustomerHomeView />}

      {activeRole === "artisan" && (
        <ArtisanHomeView onSwitchToCustomer={() => setActiveRole("customer")} />
      )}
    </>
  );
}

export default function DashboardHomePage() {
  return (
    <Suspense fallback={<BluefixxLoader />}>
      <DashboardHomeContent />
    </Suspense>
  );
}
