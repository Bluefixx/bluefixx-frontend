import React, { Suspense } from "react";
import PostJobWizard from "@/features/dashboard/components/PostJobWizard";
import { BluefixxLoader } from "@/components/ui/BluefixxLoader";

export const instant = false;

export const metadata = {
  title: "Post a Job | BlueFixx Marketplace",
  description: "Post a job in simple guided steps to get matched with verified artisans.",
};

export default function PostJobPage() {
  return (
    <Suspense fallback={<BluefixxLoader />}>
      <PostJobWizard />
    </Suspense>
  );
}
