import { Metadata } from "next";
import { OpsDisputeDetailView } from "@/features/admin/components/OpsDisputeDetailView";

interface PageProps {
  params: Promise<{ id: string }>;
}

export const metadata: Metadata = {
  title: "Dispute Arbitration | Operations Console",
  description: "Operations Console case workstation for dispute arbitration.",
};

export default async function OpsDisputeDetailPage({ params }: PageProps) {
  const resolved = await params;
  const id = resolved?.id || "";

  return <OpsDisputeDetailView caseId={id} />;
}
