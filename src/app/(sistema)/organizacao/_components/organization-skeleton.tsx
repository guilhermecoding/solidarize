import { Separator } from "@/components/ui/separator";
import { Skeleton } from "@/components/ui/skeleton";

/**
 * Esqueleto de carregamento da página da organização.
 */
export function OrganizationSkeleton() {
    return (
        <div className="flex flex-col gap-6">
            <div className="flex items-start justify-between gap-4">
                <div className="flex items-center gap-4">
                    <Skeleton className="size-14 rounded-2xl" />
                    <div className="flex flex-col gap-2">
                        <Skeleton className="h-9 w-56 rounded-lg" />
                        <Skeleton className="h-4 w-36 rounded-md" />
                    </div>
                </div>
                <Skeleton className="size-10 rounded-full" />
            </div>
            <Separator />
            <div className="flex flex-col gap-5">
                {Array.from({ length: 3 }, (_, index) => (
                    <div key={index} className="flex flex-col gap-1.5">
                        <Skeleton className="h-4 w-32 rounded-md" />
                        <Skeleton className="h-5 w-64 rounded-md" />
                    </div>
                ))}
            </div>
        </div>
    );
}
