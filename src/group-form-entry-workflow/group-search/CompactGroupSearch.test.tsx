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
    vi.stubGlobal(
      'IntersectionObserver',
      vi.fn(function () {
        return { observe: vi.fn(), disconnect: vi.fn() };
      }),
    );
    Element.prototype.scrollIntoView = vi.fn();
    mockUseDebounce.mockImplementation(useDelayedValue);
    mockUseSearchCohortInfinite.mockReturnValue({ isLoading: true, data: null } as never);
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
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

  it('does not let the user select a group from the previous search while typing', () => {
    const selectGroupAction = vi.fn();
    mockUseSearchCohortInfinite.mockImplementation(
      ({ searching }) =>
        (searching
          ? { isLoading: false, data: [{ uuid: 'group-uuid', name: 'Mothers', cohortMembers: [] }], totalResults: 1 }
          : { isLoading: true, data: null }) as never,
    );
    render(<CompactGroupSearch selectGroupAction={selectGroupAction} />);

    type('moth');
    act(() => vi.advanceTimersByTime(300));
    expect(screen.getByText('Mothers')).toBeInTheDocument();

    type('mothe');
    expect(screen.queryByText('Mothers')).not.toBeInTheDocument();
    fireEvent.keyDown(window, { key: 'Enter' });
    fireEvent.keyUp(window, { key: 'Enter' });
    expect(selectGroupAction).not.toHaveBeenCalled();

    act(() => vi.advanceTimersByTime(300));
    fireEvent.keyDown(window, { key: 'Enter' });
    expect(selectGroupAction).toHaveBeenCalledTimes(1);
  });
});
