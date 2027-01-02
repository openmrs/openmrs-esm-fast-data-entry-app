import React from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, fireEvent, render, screen } from '@testing-library/react';
import { useDebounce } from '@openmrs/esm-framework';
import CompactGroupSearch from './CompactGroupSearch';
import { useSearchCohortInfinite } from '../../hooks/useSearchEndpoint';

vi.mock('../../hooks/useSearchEndpoint', () => ({ useSearchCohortInfinite: vi.fn() }));

const mockUseDebounce = vi.mocked(useDebounce);
const mockUseSearchCohortInfinite = vi.mocked(useSearchCohortInfinite);

// the framework mock returns the value right away, so use a real delay here
const useDelayedValue = <T,>(value: T, delay = 300): T => {
  const [delayedValue, setDelayedValue] = React.useState(value);
  React.useEffect(() => {
    const timeout = setTimeout(() => setDelayedValue(value), delay);
    return () => clearTimeout(timeout);
  }, [value, delay]);
  return delayedValue;
};

const requestedTerms = () => [
  ...new Set(
    mockUseSearchCohortInfinite.mock.calls.filter(([{ searching }]) => searching).map(([{ searchTerm }]) => searchTerm),
  ),
];

describe('CompactGroupSearch', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    mockUseDebounce.mockImplementation(useDelayedValue);
    mockUseSearchCohortInfinite.mockReturnValue({ isLoading: true, data: null } as never);
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  const type = (value: string) => fireEvent.change(screen.getByRole('searchbox'), { target: { value } });

  it('searches once the user stops typing, not on every key press', () => {
    render(<CompactGroupSearch />);

    ['g', 'gr', 'gro', 'group'].forEach(type);
    expect(screen.getByRole('searchbox')).toHaveValue('group');
    expect(requestedTerms()).toEqual([]);

    act(() => vi.advanceTimersByTime(300));
    expect(requestedTerms()).toEqual(['group']);
  });

  it('does not keep the results of the previous search while the user is typing', () => {
    render(<CompactGroupSearch />);

    type('group');
    act(() => vi.advanceTimersByTime(300));
    type('groups');

    expect(mockUseSearchCohortInfinite).toHaveBeenLastCalledWith(expect.objectContaining({ searching: false }));
  });
});
