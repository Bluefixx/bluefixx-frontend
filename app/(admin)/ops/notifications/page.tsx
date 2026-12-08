import React, { Suspense } from "react";
import { OpsNotificationsView } from "@/features/admin/components/OpsNotificationsView";
import { BluefixxLoader } from "@/components/ui/BluefixxLoader";

export const metadata = {
  title: "Broadcast Notifications · Bluefixx Operations",
  description: "Mass communication console across in-app and email channels.",
};

export default function OpsNotificationsPage() {
  return (
    <Suspense fallback={<BluefixxLoader />}>
      <OpsNotificationsView />
    </Suspense>
  );
}
