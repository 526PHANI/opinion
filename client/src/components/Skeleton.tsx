export function Skeleton({ className }: { className?: string }) {
    return (
        <div className={`animate-pulse bg-[#222] rounded-md ${className}`} />
    );
}

export function TopicCardSkeleton() {
    return (
        <div className="p-6 bg-[#111] rounded-xl border border-[#222]">
            <div className="flex justify-between items-start mb-2">
                <Skeleton className="h-6 w-20 rounded-full" />
                <Skeleton className="h-4 w-24" />
            </div>
            <Skeleton className="h-8 w-3/4 mb-2" />
            <Skeleton className="h-4 w-full mb-1" />
            <Skeleton className="h-4 w-2/3 mb-4" />
            <Skeleton className="h-4 w-32" />
        </div>
    );
}
