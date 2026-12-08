"use client";

import React from "react";
import { OpsWorkerVerificationsView } from "@/features/admin/components/OpsWorkerVerificationsView";
import { BluefixxLoader } from "@/components/ui/BluefixxLoader";

export default function OpsVerificationsPage() {
  return (
    <React.Suspense fallback={<BluefixxLoader />}>
      <OpsWorkerVerificationsView />
    </React.Suspense>
  );
}
