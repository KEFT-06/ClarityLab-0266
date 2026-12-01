import { useMutation, useQuery } from "@tanstack/react-query";
import { orpc } from "../lib/api";
export const useNewsAnalyze = () => useMutation(orpc.news.analyze.mutationOptions());
export const useNewsBatch = () => useMutation(orpc.news.batch.mutationOptions());
export const useNewsInfo = () => useQuery(orpc.news.info.queryOptions());
