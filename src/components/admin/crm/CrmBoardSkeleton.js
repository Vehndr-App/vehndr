import { CRM_STAGES } from "../../../constants/crm";

export default function CrmBoardSkeleton() {
  return (
    <div className="flex gap-3 overflow-x-auto pb-4" aria-hidden>
      {CRM_STAGES.map((stage) => (
        <div
          key={stage.id}
          className="flex min-w-[260px] max-w-[280px] flex-col rounded-[18px] border border-black/8 bg-white/40 p-2 animate-pulse"
        >
          <div className="mb-3 flex justify-between px-1">
            <div className="h-3 w-20 rounded bg-black/10" />
            <div className="h-5 w-8 rounded-full bg-black/10" />
          </div>
          <div className="space-y-2">
            <SkeletonCard />
            <SkeletonCard />
          </div>
        </div>
      ))}
    </div>
  );
}

function SkeletonCard() {
  return <div className="h-24 rounded-[14px] bg-black/5" />;
}