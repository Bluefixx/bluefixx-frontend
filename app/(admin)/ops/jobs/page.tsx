"use client";

import React from "react";
import { OpsJobsView } from "@/features/admin/components/OpsJobsView";
import { BluefixxLoader } from "@/components/ui/BluefixxLoader";

export default function OpsJobsPage() {
  return (
    <React.Suspense fallback={<BluefixxLoader />}>
      <OpsJobsView />
    </React.Suspense>
  );
}
