import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { orpc } from "../lib/api";
export function useApiKeys() {
  const qc = useQueryClient();
  const refresh = () => qc.invalidateQueries({ queryKey: orpc.apiKeyManagement.list.key() });
  return {
    list: useQuery(orpc.apiKeyManagement.list.queryOptions({ retry: false })),
    create: useMutation(orpc.apiKeyManagement.create.mutationOptions({ onSuccess: refresh })),
    revoke: useMutation(orpc.apiKeyManagement.revoke.mutationOptions({ onSuccess: refresh })),
  };
}
export const usePrivateChat = () => useMutation(orpc.gestionChat.ask.mutationOptions());
export function useGmail() {
  const qc = useQueryClient();
  const refresh = () => qc.invalidateQueries({ queryKey: orpc.mailIntegration.status.key() });
  return {
    status: useQuery(orpc.mailIntegration.status.queryOptions({ retry: false })),
    start: useMutation(orpc.mailIntegration.start.mutationOptions()),
    finish: useMutation(orpc.mailIntegration.finish.mutationOptions({ onSuccess: refresh })),
    list: useMutation(orpc.mailIntegration.list.mutationOptions()),
    analyze: useMutation(orpc.mailIntegration.analyze.mutationOptions()),
    disconnect: useMutation(orpc.mailIntegration.disconnect.mutationOptions({ onSuccess: refresh })),
  };
}
