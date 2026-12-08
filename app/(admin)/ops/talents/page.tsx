import React, { Suspense } from "react";
import { OpsTalentsView } from "@/features/admin/components/OpsTalentsView";
import { BluefixxLoader } from "@/components/ui/BluefixxLoader";

export const metadata = {
  title: "Talents & Apprenticeship · Bluefixx Operations",
  description: "Apprenticeship pipeline, programmes, master artisans, payments and certifications.",
};

export default function OpsTalentsPage() {
  return (
    <Suspense fallback={<BluefixxLoader />}>
      <OpsTalentsView />
    </Suspense>
  );
}
