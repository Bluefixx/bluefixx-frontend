import { Metadata } from "next";
import { OpsDisputeDetailView } from "@/features/admin/components/OpsDisputeDetailView";

interface PageProps {
  params: Promise<{ id: string }>;
}

export function generateStaticParams() {
  return [{ id: "00000000-0000-4000-8000-000000000001" }];
}

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const resolved = await params;
  const id = resolved?.id || "Case";
  return {
    title: `Dispute ${id} Arbitration | Operations Console`,
    description: `Operations Console case workstation for dispute ${id}.`,
  };
}

export default async function OpsDisputeDetailPage({ params }: PageProps) {
  const resolved = await params;
  const id = resolved?.id || "";

  return <OpsDisputeDetailView caseId={id} />;
}
