import React from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { renderHook, waitFor } from '@testing-library/react';
import { SWRConfig } from 'swr';
import { openmrsFetch } from '@openmrs/esm-framework';
import { useSearchCohortInfinite } from './useSearchEndpoint';

const mockOpenmrsFetch = vi.mocked(openmrsFetch);
const parameters = { v: 'full' };

const wrapper = ({ children }: { children: React.ReactNode }) => (
  <SWRConfig value={{ provider: () => new Map() }}>{children}</SWRConfig>
);

describe('useSearchCohortInfinite', () => {
  beforeEach(() => {
    mockOpenmrsFetch.mockResolvedValue({ data: { results: [], links: [], totalCount: 0 } } as never);
  });

  it.each(['Mothers & Babies', 'Group #1', '100% adherence', 'A+ group'])(
    'sends the whole search term "%s" to the server',
    async (searchTerm) => {
      renderHook(() => useSearchCohortInfinite({ searchTerm, searching: true, parameters }), { wrapper });

      await waitFor(() => expect(mockOpenmrsFetch).toHaveBeenCalled());

      const url = new URL(mockOpenmrsFetch.mock.calls[0][0], 'http://localhost');
      expect(url.searchParams.get('q')).toBe(searchTerm);
      expect(url.searchParams.get('v')).toBe('full');
    },
  );
});
