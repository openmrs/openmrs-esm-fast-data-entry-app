import React from 'react';
import { act, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  fetchCurrentPatient,
  openmrsFetch,
  showModal,
  showSnackbar,
  useConfig,
  useSession,
} from '@openmrs/esm-framework';
import AddGroupModal from './add-group.modal';

vi.mock('@openmrs/esm-framework', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@openmrs/esm-framework')>()),
  ExtensionSlot: ({ state }) => (
    <>
      <button onClick={() => state.selectPatientAction('patient-123')}>Select Patient</button>
      <button onClick={() => state.selectPatientAction('patient-456')}>Select Other Patient</button>
    </>
  ),
  fetchCurrentPatient: vi.fn(),
}));

const configure = (options: Record<string, boolean>) => {
  vi.mocked(useConfig).mockReturnValue({ ...options, patientLocationIdentifierTypeUuid: 'type-123' });
  vi.mocked(useSession).mockReturnValue({ sessionLocation: { uuid: 'clinic' } } as ReturnType<typeof useSession>);
};

const renderModal = () => render(<AddGroupModal close={vi.fn()} onSave={vi.fn()} />);

const selectPatient = () => userEvent.click(screen.getByRole('button', { name: 'Select Patient' }));

const selectOtherPatient = () => userEvent.click(screen.getByRole('button', { name: 'Select Other Patient' }));

const settle = () =>
  act(async () => {
    await Promise.resolve();
  });

beforeEach(() => {
  vi.mocked(fetchCurrentPatient).mockResolvedValue({
    name: [{ given: ['Peter'], family: 'Opio' }],
  });
});

afterEach(() => {
  vi.mocked(openmrsFetch).mockReset();
  vi.mocked(showModal).mockReset();
});

describe('group modal - identifier lookups with the real hook', () => {
  it('waits for a new lookup after a failed one under enforcement, and adds the patient when it succeeds', async () => {
    configure({ enforcePatientListLocationMatch: true });
    let resolveRetry: (value: unknown) => void;
    vi.mocked(openmrsFetch)
      .mockRejectedValueOnce(new Error('Network error'))
      .mockImplementationOnce(() => new Promise((resolve) => (resolveRetry = resolve)) as never);
    renderModal();

    await selectPatient();
    await waitFor(() => expect(showSnackbar).toHaveBeenCalledTimes(1));

    await selectPatient();
    await settle();
    expect(showSnackbar).toHaveBeenCalledTimes(1);
    expect(fetchCurrentPatient).not.toHaveBeenCalled();

    resolveRetry({ data: { results: [] } });
    await waitFor(() => expect(fetchCurrentPatient).toHaveBeenCalledWith('patient-123'));
    expect(await screen.findByText('1 Patients in group')).toBeInTheDocument();
    expect(showSnackbar).toHaveBeenCalledTimes(1);
  });

  it('looks the patient up again when they are picked again after a successful lookup', async () => {
    configure({ patientLocationMismatchCheck: true });
    const onCloses: Array<() => void> = [];
    vi.mocked(showModal).mockImplementation((_name, _props, onClose) => {
      onCloses.push(onClose);
      return vi.fn();
    });
    let resolveFresh: (value: unknown) => void;
    vi.mocked(openmrsFetch)
      .mockResolvedValueOnce({
        data: {
          results: [{ identifierType: { uuid: 'type-123' }, location: { uuid: 'other-clinic', display: 'Other' } }],
        },
      } as never)
      .mockImplementationOnce(() => new Promise((resolve) => (resolveFresh = resolve)) as never);
    renderModal();

    await selectPatient();
    await waitFor(() => expect(showModal).toHaveBeenCalledTimes(1));
    await act(async () => {
      onCloses[0]();
      await Promise.resolve();
    });

    await selectPatient();
    await settle();
    expect(showModal).toHaveBeenCalledTimes(1);
    expect(fetchCurrentPatient).not.toHaveBeenCalled();

    resolveFresh({ data: { results: [{ identifierType: { uuid: 'type-123' }, location: { uuid: 'clinic' } }] } });
    await waitFor(() => expect(fetchCurrentPatient).toHaveBeenCalledWith('patient-123'));
    expect(showModal).toHaveBeenCalledTimes(1);
  });

  it.each([
    ['enforcement', { enforcePatientListLocationMatch: true }],
    ['the mismatch check', { patientLocationMismatchCheck: true }],
  ])('does not reuse a failed lookup the user moved away from, under %s', async (_mode, options) => {
    configure(options);
    let rejectAbandoned: (reason: unknown) => void;
    let resolveFresh: (value: unknown) => void;
    vi.mocked(openmrsFetch)
      .mockImplementationOnce(() => new Promise((_resolve, reject) => (rejectAbandoned = reject)) as never)
      .mockImplementationOnce(() => new Promise(() => undefined) as never)
      .mockImplementationOnce(() => new Promise((resolve) => (resolveFresh = resolve)) as never);
    renderModal();

    await selectPatient();
    await selectOtherPatient();
    rejectAbandoned(new Error('Network error'));
    await settle();

    await selectPatient();
    await settle();
    expect(showSnackbar).not.toHaveBeenCalled();
    expect(fetchCurrentPatient).not.toHaveBeenCalled();

    resolveFresh({ data: { results: [] } });
    await waitFor(() => expect(fetchCurrentPatient).toHaveBeenCalledWith('patient-123'));
    expect(showSnackbar).not.toHaveBeenCalled();
  });
});
