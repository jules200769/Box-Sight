import { useQuery } from '@tanstack/react-query';
import { api } from '../api';

// Query key
export const statsKeys = {
  all: ['stats'] as const,
};

// Get user stats
export function useStats() {
  return useQuery({
    queryKey: statsKeys.all,
    queryFn: api.getStats,
  });
}
