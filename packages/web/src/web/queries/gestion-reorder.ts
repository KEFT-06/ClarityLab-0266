import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { orpc } from "../lib/api";
export const useProposals = () => useQuery(orpc.gestionReorder.list.queryOptions());
export function useReorderDraft() {
  const cache = useQueryClient();
  return useMutation(
    orpc.gestionReorder.draft.mutationOptions({
      onSuccess: () => cache.invalidateQueries({ queryKey: orpc.gestionReorder.key() }),
    }),
  );
}
export function useEditProposal() {
  const cache = useQueryClient();
  return useMutation(
    orpc.gestionReorder.edit.mutationOptions({
      onSuccess: () => cache.invalidateQueries({ queryKey: orpc.gestionReorder.key() }),
    }),
  );
}
export function useApproveProposal() {
  const cache = useQueryClient();
  return useMutation(
    orpc.gestionReorder.approve.mutationOptions({
      onSuccess: () => cache.invalidateQueries({ queryKey: orpc.gestionReorder.key() }),
    }),
  );
}
