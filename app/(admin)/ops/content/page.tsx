import React, { Suspense } from "react";
import { OpsContentView } from "@/features/admin/components/OpsContentView";
import { BluefixxLoader } from "@/components/ui/BluefixxLoader";

export const metadata = {
  title: "Content & Copy Management · Bluefixx Operations",
  description: "Manage public FAQs, testimonials, and platform broadcast announcements.",
};

export default function OpsContentPage() {
  return (
    <Suspense fallback={<BluefixxLoader />}>
      <OpsContentView />
    </Suspense>
  );
}
