import React, { Suspense } from "react";
import { OpsReviewsView } from "@/features/admin/components/OpsReviewsView";
import { BluefixxLoader } from "@/components/ui/BluefixxLoader";

export const metadata = {
  title: "Reviews and Ratings · Bluefixx Operations",
  description: "Moderation workspace for marketplace reviews and reputation signals.",
};

export default function OpsReviewsPage() {
  return (
    <Suspense fallback={<BluefixxLoader />}>
      <OpsReviewsView />
    </Suspense>
  );
}
