"use client";

import React, { Suspense } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { TalentEditProfileView } from "@/features/dashboard/components/talent/TalentEditProfileView";
import { BluefixxLoader } from "@/components/ui/BluefixxLoader";

function TalentEditProfileContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const isOnboarding = searchParams.get("onboarding") === "1";

  return (
    <TalentEditProfileView
      isOnboarding={isOnboarding}
      onBack={() => router.push(isOnboarding ? "/talent/home" : "/talent/settings")}
      onSaveSuccess={() => router.push(isOnboarding ? "/talent/home" : "/talent/settings")}
    />
  );
}

export default function TalentEditProfilePage() {
  return (
    <Suspense fallback={<BluefixxLoader />}>
      <TalentEditProfileContent />
    </Suspense>
  );
}
