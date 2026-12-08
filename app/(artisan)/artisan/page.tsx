"use client";

import React, { Suspense } from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "@/lib/stores/auth-store";
import ArtisanHomeView from "@/features/dashboard/components/ArtisanHomeView";
import { BluefixxLoader } from "@/components/ui/BluefixxLoader";

function ArtisanPageContent() {
  const router = useRouter();
  const { setActiveRole } = useAuth();

  // The active role is resolved from the role cookie in middleware/layouts.
  // Do not force it here: doing so would overwrite a just-completed switch
  // (e.g. Artisan -> Customer) if this route is briefly rendered from cache.

  return (
    <ArtisanHomeView
      onSwitchToCustomer={() => {
        setActiveRole("customer");
        if (typeof window !== "undefined") {
          window.location.assign("/dashboard");
        } else {
          router.push("/dashboard");
        }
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
