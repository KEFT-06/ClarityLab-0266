import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { orpc } from "../lib/api";
export const useForecast = (id: string) =>
  useQuery(
    orpc.gestionAnalysis.forecast.queryOptions({ input: { id }, enabled: !!id, staleTime: 60_000 }),
  );
export const useAlerts = () => useQuery(orpc.gestionAnalysis.alerts.queryOptions());
export function useReviewAlert() {
  const cache = useQueryClient();
  return useMutation(
    orpc.gestionAnalysis.review.mutationOptions({
      onSuccess: () => cache.invalidateQueries({ queryKey: orpc.gestionAnalysis.key() }),
    }),
  );
}
