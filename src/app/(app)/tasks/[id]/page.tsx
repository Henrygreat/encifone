import { WorkPage } from "@/components/operations/work-page";

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  return <WorkPage kind="tasks" id={(await params).id} />;
}
