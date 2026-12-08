import React, { Suspense } from "react";
import { OpsCategoriesView } from "@/features/admin/components/OpsCategoriesView";
import { BluefixxLoader } from "@/components/ui/BluefixxLoader";

export const metadata = {
  title: "Trades & Categories · Bluefixx Operations",
  description: "Platform trade taxonomy, commission overrides, and verification requirements.",
};

export default function OpsCategoriesPage() {
  return (
    <Suspense fallback={<BluefixxLoader />}>
      <OpsCategoriesView />
    </Suspense>
  );
}
