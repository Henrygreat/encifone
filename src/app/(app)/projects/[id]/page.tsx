import { WorkPage } from "@/components/operations/work-page";

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  return <WorkPage kind="projects" id={(await params).id} />;
}
