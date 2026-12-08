"use client";

import React, { Suspense, useEffect } from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "@/lib/stores/auth-store";
import ArtisanHomeView from "@/features/dashboard/components/ArtisanHomeView";
import { BluefixxLoader } from "@/components/ui/BluefixxLoader";

function ArtisanPageContent() {
  const router = useRouter();
  const { setActiveRole } = useAuth();

  useEffect(() => {
    setActiveRole("artisan");
  }, [setActiveRole]);

  return (
    <ArtisanHomeView
      onSwitchToCustomer={() => {
        setActiveRole("customer");
        router.push("/dashboard");
      }}
    />
  );
}

export default function ArtisanPage() {
  return (
    <Suspense fallback={<BluefixxLoader />}>
      <ArtisanPageContent />
    </Suspense>
  );
}
