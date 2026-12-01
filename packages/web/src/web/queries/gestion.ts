import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { orpc } from "../lib/api";
export const useGestionOverview = () =>
  useQuery(orpc.gestion.overview.queryOptions({ staleTime: 30_000 }));
export const useInventory = () => useQuery(orpc.gestion.inventory.queryOptions());
export const useProduct = (id: string) =>
  useQuery(orpc.gestion.product.queryOptions({ input: { id }, enabled: Boolean(id) }));
export const useAudit = () => useQuery(orpc.gestion.audit.queryOptions());
export function useCurrency() {
  const cache = useQueryClient();
  return useMutation(
    orpc.gestion.currency.mutationOptions({
      onSuccess: () => cache.invalidateQueries({ queryKey: orpc.gestion.key() }),
    }),
  );
}
