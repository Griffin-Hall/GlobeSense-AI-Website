import { useAuth } from '@clerk/clerk-react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type {
  ApiResponse,
  DestinationCosts,
  DestinationSafety,
  DestinationTag,
  Destination,
  SavedMatch,
  UpdatePreferencesRequest,
  UserPreferences,
} from '@voyage-matcher/shared';
import { api } from '@/lib/api';

// These hooks call Clerk's useAuth, so only use them when authEnabled (inside ClerkProvider).

export interface SavedMatchWithDestination extends SavedMatch {
  destination: Destination & {
    tags: DestinationTag[];
    costs: DestinationCosts | null;
    safety: DestinationSafety | null;
  };
}

export interface SearchHistoryEntry {
  id: string;
  query: string;
  resultsCount: number;
  createdAt: string;
}

const SAVED_KEY = ['account', 'saved-matches'];
const PREFS_KEY = ['account', 'preferences'];
const HISTORY_KEY = ['account', 'history'];

export function useSavedMatches() {
  const { isSignedIn } = useAuth();
  return useQuery({
    queryKey: SAVED_KEY,
    queryFn: async () => (await api.get<ApiResponse<SavedMatchWithDestination[]>>('/api/matches')).data,
    enabled: !!isSignedIn,
    staleTime: 30_000,
  });
}

export function useSaveMatch() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (body: { destinationId: string; searchQuery: string; matchScore: number }) =>
      api.post<ApiResponse<SavedMatch>>('/api/matches/save', body),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: SAVED_KEY }),
  });
}

export function useDeleteMatch() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => api.delete<ApiResponse<null>>(`/api/matches/${id}`),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: SAVED_KEY }),
  });
}

export function usePreferences() {
  const { isSignedIn } = useAuth();
  return useQuery({
    queryKey: PREFS_KEY,
    queryFn: async () => (await api.get<ApiResponse<UserPreferences | null>>('/api/preferences')).data,
    enabled: !!isSignedIn,
  });
}

export function useUpdatePreferences() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (body: UpdatePreferencesRequest) =>
      api.put<ApiResponse<UserPreferences>>('/api/preferences', body),
    onSuccess: (res) => queryClient.setQueryData(PREFS_KEY, res.data),
  });
}

export function useSearchHistory() {
  const { isSignedIn } = useAuth();
  return useQuery({
    queryKey: HISTORY_KEY,
    queryFn: async () =>
      (await api.get<ApiResponse<SearchHistoryEntry[]>>('/api/preferences/history')).data,
    enabled: !!isSignedIn,
    staleTime: 0,
  });
}
