"use client";

import React from "react";
import { OpsFinanceView } from "@/features/admin/components/OpsFinanceView";
import { BluefixxLoader } from "@/components/ui/BluefixxLoader";

export default function OpsFinancePage() {
  return (
    <React.Suspense fallback={<BluefixxLoader />}>
      <OpsFinanceView />
    </React.Suspense>
  );
}
