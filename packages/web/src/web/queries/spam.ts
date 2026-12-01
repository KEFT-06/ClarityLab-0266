import { useMutation, useQuery } from "@tanstack/react-query";
import { orpc } from "../lib/api";
export const useModelInfo = () => useQuery(orpc.spam.info.queryOptions());
export const useAnalyze = () => useMutation(orpc.spam.analyze.mutationOptions());
export const useBatch = () => useMutation(orpc.spam.batch.mutationOptions());
