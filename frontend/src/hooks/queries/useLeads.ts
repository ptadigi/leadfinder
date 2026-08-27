import { useQuery } from '@tanstack/react-query';
import { getLeads, type LeadsParams } from '../../api/leads';

export function useLeads(params: LeadsParams = {}) {
  return useQuery({
    queryKey: ['leads', params],
    queryFn: () => getLeads(params),
    staleTime: 30_000,
  });
}
