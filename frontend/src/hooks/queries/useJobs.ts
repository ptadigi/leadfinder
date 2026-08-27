import { useQuery } from '@tanstack/react-query';
import { getJobs } from '../../api/jobs';

export function useJobs(limit = 50) {
  return useQuery({
    queryKey: ['jobs', limit],
    queryFn: () => getJobs(limit),
    refetchInterval: 3000,
  });
}
