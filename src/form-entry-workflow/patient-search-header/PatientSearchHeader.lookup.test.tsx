import React from 'react';
import { act, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { openmrsFetch, showModal, showSnackbar, useConfig, useSession } from '@openmrs/esm-framework';
import FormWorkflowContext from '../../context/FormWorkflowContext';
import PatientSearchHeader from './PatientSearchHeader';

vi.mock('../../form-name/FormName', () => ({
  default: () => null,
}));

vi.mock('react-router-dom', () => ({
  Link: ({ children }) => <div>{children}</div>,
}));

vi.mock('@openmrs/esm-framework', () => ({
  openmrsFetch: vi.fn(),
  restBaseUrl: '/ws/rest/v1',
  showModal: vi.fn(() => vi.fn()),
  ExtensionSlot: ({ state }) => (
    <>
      <button data-testid="mock-search-select" onClick={() => state.selectPatientAction('patient-123')}>
        Select Patient
      </button>
      <button data-testid="mock-search-select-other" onClick={() => state.selectPatientAction('patient-456')}>
        Select Other Patient
      </button>
    </>
  ),
  interpolateUrl: vi.fn((url) => url),
  navigate: vi.fn(),
  showSnackbar: vi.fn(),
  useConfig: vi.fn(),
  useSession: vi.fn(),
}));

const otherLocationIdentifier = {
  data: {
    results: [{ identifierType: { uuid: 'type-123' }, location: { uuid: 'loc-other', display: 'Remote Clinic' } }],
  },
};

const configure = (options: Record<string, boolean>) => {
  vi.mocked(useConfig).mockReturnValue({ ...options, patientLocationIdentifierTypeUuid: 'type-123' });
  vi.mocked(useSession).mockReturnValue({ sessionLocation: { uuid: 'loc-session' } } as ReturnType<typeof useSession>);
};

const renderHeader = (addPatient: () => void) =>
  render(
    <FormWorkflowContext.Provider
      value={{ addPatient, workflowState: 'NEW_PATIENT', activeFormUuid: 'form-123' } as never}
    >
      <PatientSearchHeader />
    </FormWorkflowContext.Provider>,
  );

const selectPatient = () => userEvent.click(screen.getByTestId('mock-search-select'));

const selectOtherPatient = () => userEvent.click(screen.getByTestId('mock-search-select-other'));

const settle = () =>
  act(async () => {
    await Promise.resolve();
  });

afterEach(() => {
  vi.mocked(openmrsFetch).mockReset();
  vi.mocked(showModal).mockImplementation(() => vi.fn());
});

describe('PatientSearchHeader - identifier lookups with the real hook', () => {
  it('waits for a new lookup after a failed one under enforcement, and adds the patient when it succeeds', async () => {
    configure({ enforcePatientListLocationMatch: true });
    let resolveRetry: (value: unknown) => void;
    vi.mocked(openmrsFetch)
      .mockRejectedValueOnce(new Error('Network error'))
      .mockImplementationOnce(() => new Promise((resolve) => (resolveRetry = resolve)) as never);
    const addPatient = vi.fn();
    renderHeader(addPatient);

    await selectPatient();
    await waitFor(() => expect(showSnackbar).toHaveBeenCalledTimes(1));

    await selectPatient();
    await settle();
    expect(showSnackbar).toHaveBeenCalledTimes(1);
    expect(addPatient).not.toHaveBeenCalled();

    resolveRetry({ data: { results: [] } });
    await waitFor(() => expect(addPatient).toHaveBeenCalledWith('patient-123'));
    expect(showSnackbar).toHaveBeenCalledTimes(1);
  });

  it('checks the location of a new lookup after a failed one when only the mismatch check is on', async () => {
    configure({ patientLocationMismatchCheck: true });
    let resolveRetry: (value: unknown) => void;
    vi.mocked(openmrsFetch)
      .mockRejectedValueOnce(new Error('Network error'))
      .mockImplementationOnce(() => new Promise((resolve) => (resolveRetry = resolve)) as never);
    const addPatient = vi.fn();
    renderHeader(addPatient);

    await selectPatient();
    await waitFor(() => expect(addPatient).toHaveBeenCalledTimes(1));

    await selectPatient();
    await settle();
    expect(addPatient).toHaveBeenCalledTimes(1);

    resolveRetry(otherLocationIdentifier);
    await waitFor(() => expect(showModal).toHaveBeenCalled());
    expect(showModal).toHaveBeenCalledWith(
      'fde-patient-location-mismatch-modal',
      expect.objectContaining({ hsuLocation: { uuid: 'loc-other', display: 'Remote Clinic' } }),
      expect.any(Function),
    );
    expect(addPatient).toHaveBeenCalledTimes(1);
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
      .mockResolvedValueOnce(otherLocationIdentifier as never)
      .mockImplementationOnce(() => new Promise((resolve) => (resolveFresh = resolve)) as never);
    const addPatient = vi.fn();
    renderHeader(addPatient);

    await selectPatient();
    await waitFor(() => expect(showModal).toHaveBeenCalledTimes(1));
    await act(async () => {
      onCloses[0]();
      await Promise.resolve();
    });

    await selectPatient();
    await settle();
    expect(showModal).toHaveBeenCalledTimes(1);
    expect(addPatient).not.toHaveBeenCalled();

    resolveFresh({
      data: { results: [{ identifierType: { uuid: 'type-123' }, location: { uuid: 'loc-session' } }] },
    });
    await waitFor(() => expect(addPatient).toHaveBeenCalledWith('patient-123'));
    expect(showModal).toHaveBeenCalledTimes(1);
  });

  it.each([
    ['enforcement', { enforcePatientListLocationMatch: true }, showSnackbar, showModal],
    ['the mismatch check', { patientLocationMismatchCheck: true }, showModal, showSnackbar],
  ])('does not reuse a failed lookup the user moved away from, under %s', async (_mode, options, shown, notShown) => {
    configure(options);
    let rejectAbandoned: (reason: unknown) => void;
    let resolveFresh: (value: unknown) => void;
    vi.mocked(openmrsFetch)
      .mockImplementationOnce(() => new Promise((_resolve, reject) => (rejectAbandoned = reject)) as never)
      .mockImplementationOnce(() => new Promise(() => undefined) as never)
      .mockImplementationOnce(() => new Promise((resolve) => (resolveFresh = resolve)) as never);
    const addPatient = vi.fn();
    renderHeader(addPatient);

    await selectPatient();
    await selectOtherPatient();
    rejectAbandoned(new Error('Network error'));
    await settle();

    await selectPatient();
    await settle();
    expect(showSnackbar).not.toHaveBeenCalled();
    expect(addPatient).not.toHaveBeenCalled();

    resolveFresh(otherLocationIdentifier);
    await waitFor(() => expect(shown).toHaveBeenCalledTimes(1));
    expect(notShown).not.toHaveBeenCalled();
    expect(addPatient).not.toHaveBeenCalled();
  });
});
