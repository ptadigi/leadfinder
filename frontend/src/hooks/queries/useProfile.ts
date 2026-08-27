import { useQuery } from '@tanstack/react-query';
import { getProfile } from '../../api/profile';
import { useAuth } from '../../contexts/AuthContext';

export function useProfile() {
  const { user } = useAuth();
  return useQuery({
    queryKey: ['profile', user?.id],
    queryFn: () => getProfile(user!.id),
    enabled: !!user?.id,
    staleTime: 60_000,
  });
}
