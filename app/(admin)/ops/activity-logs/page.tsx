import React, { Suspense } from "react";
import { OpsActivityLogsView } from "@/features/admin/components/OpsActivityLogsView";
import { BluefixxLoader } from "@/components/ui/BluefixxLoader";

export const metadata = {
  title: "Activity Logs & Audit Trail · Bluefixx Operations",
  description: "Immutable audit trail of administrator decisions, financial releases, and governance actions.",
};

export default function OpsActivityLogsPage() {
  return (
    <Suspense fallback={<BluefixxLoader />}>
      <OpsActivityLogsView />
    </Suspense>
  );
}
