import { BentoCard, BentoGrid } from "@/components/bento/bento-grid";
import { Skeleton } from "@/components/ui/skeleton";

export default function LoadingGrowth() {
  return (
    <div className="space-y-5 p-4 sm:p-6" role="status">
      <span className="sr-only">Loading growth reporting</span>
      <Skeleton className="h-8 w-48" aria-hidden="true" />
      <BentoGrid>
        {[0, 1, 2].map((item) => <BentoCard key={item} colSpan={4}><Skeleton className="h-14 w-full" aria-hidden="true" /></BentoCard>)}
        <BentoCard colSpan={12}><Skeleton className="h-44 w-full" aria-hidden="true" /></BentoCard>
      </BentoGrid>
    </div>
  );
}
