import { Metadata } from "next";
import { OpsUserDetailView } from "@/features/admin/components/OpsUserDetailView";

interface PageProps {
  params: Promise<{ id: string }>;
}

export const metadata: Metadata = {
  title: "User Profile | Operations Console",
  description: "Operations Console user 360 profile.",
};

export default async function OpsUserDetailPage({ params }: PageProps) {
  const resolved = await params;
  const id = resolved?.id || "";

  return <OpsUserDetailView userId={id} />;
}
