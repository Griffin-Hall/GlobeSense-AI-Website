import { useQuery } from '@tanstack/react-query';
import type { ApiResponse, DestinationSummary } from '@voyage-matcher/shared';
import { api } from '@/lib/api';
import { DestinationCard } from './DestinationCard';
import { Skeleton } from '@/components/ui';

/** "If you like this, try…" picks based on shared vibes, climate and cost. */
export function SimilarDestinations({ destinationId, city }: { destinationId: string; city: string }) {
  const { data, isLoading } = useQuery({
    queryKey: ['destination', destinationId, 'similar'],
    queryFn: async () =>
      (await api.get<ApiResponse<DestinationSummary[]>>(`/api/destinations/${destinationId}/similar`)).data,
  });

  if (!isLoading && !data?.length) return null;

  return (
    <section>
      <h2 className="mb-4 font-display text-xl font-semibold text-white">If you like {city}, try…</h2>
      <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
        {isLoading
          ? [0, 1].map((i) => <Skeleton key={i} className="h-64 rounded-2xl" />)
          : data!.map((destination, index) => (
              <DestinationCard key={destination.id} destination={destination} index={index} />
            ))}
      </div>
    </section>
  );
}
