import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { client, orpc } from "../lib/api";
export const useDocuments = () => useQuery(orpc.gestionDocuments.list.queryOptions());
export const useDocument = (id: string) =>
  useQuery(orpc.gestionDocuments.detail.queryOptions({ input: { id } }));
export const useDocumentSearch = () => useMutation(orpc.gestionDocuments.search.mutationOptions());
export const useOriginal = () => useMutation(orpc.gestionDocuments.original.mutationOptions());
export function useImportDocument() {
  const cache = useQueryClient();
  return useMutation({
    mutationFn: async (file: File) => {
      if (!file.size || file.size > 240000) throw Error("Taille maximale : 240 Ko.");
      const buffer = new Uint8Array(await file.arrayBuffer());
      let binary = "";
      for (const byte of buffer) binary += String.fromCharCode(byte);
      return client.gestionDocuments.import({
        name: file.name,
        bytes: btoa(binary),
        synthetic: true,
      });
    },
    onSuccess: () => cache.invalidateQueries({ queryKey: orpc.gestionDocuments.key() }),
  });
}
export function useCorrectDocument() {
  const cache = useQueryClient();
  return useMutation(
    orpc.gestionDocuments.correct.mutationOptions({
      onSuccess: () => cache.invalidateQueries({ queryKey: orpc.gestionDocuments.key() }),
    }),
  );
}
