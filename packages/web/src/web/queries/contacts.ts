import { useMutation, useQuery } from "@tanstack/react-query";
import { orpc } from "../lib/api";
export const useContactsAnalyze = () => useMutation(orpc.contacts.analyze.mutationOptions());
export const useContactsInfo = () => useQuery(orpc.contacts.info.queryOptions());
