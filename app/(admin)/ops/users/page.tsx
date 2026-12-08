"use client";

import React from "react";
import { OpsUsersView } from "@/features/admin/components/OpsUsersView";
import { BluefixxLoader } from "@/components/ui/BluefixxLoader";

export default function OpsUsersPage() {
  return (
    <React.Suspense fallback={<BluefixxLoader />}>
      <OpsUsersView />
    </React.Suspense>
  );
}
