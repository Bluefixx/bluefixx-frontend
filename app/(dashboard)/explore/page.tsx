import React, { Suspense } from "react";
import BrowseServicesView from "@/features/dashboard/components/BrowseServicesView";
import { BluefixxLoader } from "@/components/ui/BluefixxLoader";

export const metadata = {
  title: "Explore & Browse Services | BlueFixx Marketplace",
  description: "Browse 29 services across 5 categories with verified artisans in your area.",
};

export default function ExplorePage() {
  return (
    <Suspense fallback={<BluefixxLoader />}>
      <BrowseServicesView />
    </Suspense>
  );
}
