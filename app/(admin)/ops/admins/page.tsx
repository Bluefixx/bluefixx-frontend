import React, { Suspense } from "react";
import { OpsAdminsView } from "@/features/admin/components/OpsAdminsView";
import { BluefixxLoader } from "@/components/ui/BluefixxLoader";

export const metadata = {
  title: "Administrators & Roles · Bluefixx Operations",
  description: "Manage admin console users, role assignments, and governance permissions.",
};

export default function OpsAdminsPage() {
  return (
    <Suspense fallback={<BluefixxLoader />}>
      <OpsAdminsView />
    </Suspense>
  );
}
