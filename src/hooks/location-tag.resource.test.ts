import { act, renderHook, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { openmrsFetch } from '@openmrs/esm-framework';
import { useHsuIdIdentifier } from './location-tag.resource';

const identifierUrl =
  '/ws/rest/v1/patient/patient-123/identifier?v=custom:(identifierType:(uuid),location:(uuid,display))';

const identifiers = (locationUuid: string) => ({
  data: {
    results: [
      { identifierType: { uuid: 'other-type' }, location: { uuid: 'other-location' } },
      { identifierType: { uuid: 'type-123' }, location: { uuid: locationUuid } },
    ],
  },
});

const renderLookup = (patientUuid: string | null) =>
  renderHook(({ patientUuid }) => useHsuIdIdentifier(patientUuid, 'type-123'), { initialProps: { patientUuid } });

afterEach(() => {
  vi.mocked(openmrsFetch).mockReset();
});

describe('useHsuIdIdentifier', () => {
  it('returns the identifier of the given type', async () => {
    vi.mocked(openmrsFetch).mockResolvedValue(identifiers('patient-location') as never);

    const { result } = renderLookup('patient-123');

    expect(result.current.isLoading).toBe(true);
    await waitFor(() => expect(result.current.isLoading).toBe(false));
    expect(result.current.hsuIdentifier?.location?.uuid).toBe('patient-location');
    expect(openmrsFetch).toHaveBeenCalledWith(identifierUrl);
  });

  it('makes no request and is not loading without a patient', () => {
    const { result } = renderLookup(null);

    expect(openmrsFetch).not.toHaveBeenCalled();
    expect(result.current.isLoading).toBe(false);
  });

  it('reports a failed lookup', async () => {
    vi.mocked(openmrsFetch).mockRejectedValue(new Error('Network error'));

    const { result } = renderLookup('patient-123');

    await waitFor(() => expect(result.current.isError).toBeTruthy());
    expect(result.current.isLoading).toBe(false);
    expect(result.current.hsuIdentifier).toBeUndefined();
  });

  it('looks the patient up again when they are selected again', async () => {
    vi.mocked(openmrsFetch)
      .mockResolvedValueOnce(identifiers('first-location') as never)
      .mockResolvedValueOnce(identifiers('second-location') as never);
    const { result, rerender } = renderLookup('patient-123');
    await waitFor(() => expect(result.current.hsuIdentifier?.location?.uuid).toBe('first-location'));

    rerender({ patientUuid: null });
    rerender({ patientUuid: 'patient-123' });

    expect(result.current.isLoading).toBe(true);
    expect(result.current.hsuIdentifier).toBeUndefined();
    await waitFor(() => expect(result.current.hsuIdentifier?.location?.uuid).toBe('second-location'));
    expect(openmrsFetch).toHaveBeenCalledTimes(2);
  });

  it("does not return the previous patient's result when the selection changes to another patient", async () => {
    vi.mocked(openmrsFetch)
      .mockResolvedValueOnce(identifiers('first-location') as never)
      .mockImplementationOnce(() => new Promise(() => undefined) as never);
    const renders: Array<string> = [];
    const { result, rerender } = renderHook(
      ({ patientUuid }) => {
        const lookup = useHsuIdIdentifier(patientUuid, 'type-123');
        renders.push(`${patientUuid}:${lookup.isLoading ? 'loading' : lookup.hsuIdentifier?.location?.uuid}`);
        return lookup;
      },
      { initialProps: { patientUuid: 'patient-123' } },
    );
    await waitFor(() => expect(result.current.hsuIdentifier?.location?.uuid).toBe('first-location'));

    rerender({ patientUuid: 'patient-456' });

    expect(renders).toContain('patient-456:loading');
    expect(renders).not.toContain('patient-456:first-location');
  });

  it('ignores the result of a lookup for a patient no longer selected', async () => {
    let rejectAbandoned: (reason: unknown) => void;
    vi.mocked(openmrsFetch)
      .mockImplementationOnce(() => new Promise((_resolve, reject) => (rejectAbandoned = reject)) as never)
      .mockImplementationOnce(() => new Promise(() => undefined) as never)
      .mockImplementationOnce(() => new Promise(() => undefined) as never);
    const { result, rerender } = renderLookup('patient-123');

    rerender({ patientUuid: 'patient-456' });
    rerender({ patientUuid: 'patient-123' });
    await act(async () => {
      rejectAbandoned(new Error('Network error'));
      await Promise.resolve();
    });

    expect(result.current.isError).toBeUndefined();
    expect(result.current.isLoading).toBe(true);
  });

  it('reports a lookup whose response has no body as failed', async () => {
    vi.mocked(openmrsFetch).mockResolvedValue({ data: null } as never);

    const { result } = renderLookup('patient-123');

    await waitFor(() => expect(result.current.isError).toBeTruthy());
    expect(result.current.isLoading).toBe(false);
  });
});
