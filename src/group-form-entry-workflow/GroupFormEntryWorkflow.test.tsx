import React, { useEffect, useRef } from 'react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { act, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ExtensionSlot, getGlobalStore, showModal, useConfig, useSession } from '@openmrs/esm-framework';
import { fdeGroupWorkflowStorageName, fdeGroupWorkflowStorageVersion } from '../context/GroupFormWorkflowReducer';
import GroupFormEntryWorkflow from './GroupFormEntryWorkflow';

vi.mock('../form-name/FormName', () => ({ default: () => null }));

vi.mock('../hooks/useGetSystemSetting', () => ({
  default: () => ({ result: { data: { results: [{ value: 'visit-type-1' }] } } }),
}));

vi.mock('../hooks/useGetPatient', () => ({ default: (uuid: string) => (uuid ? { id: uuid } : null) }));

const mockSaveEncounter = vi.fn();

// Stands in for the form of the form entry app. Like the real one, it keeps the props it was mounted with.
const FormWidget = ({ state }) => {
  const props = useRef(state).current;

  useEffect(() => {
    const onFormAction = async (event: CustomEvent) => {
      if (event.detail.action !== 'onSubmit') {
        return;
      }
      const payload = { patient: props.patientUuid, obs: [{ concept: 'weight', value: 70 }] };
      props.handleEncounterCreate(payload);
      const encounter = await mockSaveEncounter(payload).catch(() => null);
      if (encounter) {
        props.handlePostResponse(encounter);
      }
    };
    window.addEventListener('ampath-form-action', onFormAction);
    return () => window.removeEventListener('ampath-form-action', onFormAction);
  }, [props]);

  return <div>Form of {props.patientUuid}</div>;
};

const renderWorkflow = () =>
  render(
    <MemoryRouter initialEntries={['/groupform/group-form']}>
      <Routes>
        <Route path="/groupform/:formUuid" element={<GroupFormEntryWorkflow />} />
      </Routes>
    </MemoryRouter>,
  );

const getLastModalProps = () => vi.mocked(showModal).mock.lastCall[1] as Record<string, () => void>;

const failToSaveAndCloseSession = async (user: ReturnType<typeof userEvent.setup>) => {
  mockSaveEncounter.mockRejectedValueOnce(new Error('Network error'));
  const { unmount } = renderWorkflow();
  await screen.findByText('Form of patient-a');
  await user.click(screen.getByRole('button', { name: 'Next patient' }));
  expect(mockSaveEncounter).toHaveBeenCalledTimes(1);

  // The first Cancel button is in the header and discards the session.
  await user.click(screen.getAllByRole('button', { name: 'Cancel' })[1]);
  expect(showModal).toHaveBeenLastCalledWith('fde-cancel-session-modal', expect.anything());
  act(() => getLastModalProps().onSaveAndClose());
  unmount();
};

describe('GroupFormEntryWorkflow', () => {
  beforeEach(() => {
    localStorage.clear();
    localStorage.setItem(
      `${fdeGroupWorkflowStorageName}:user-1`,
      JSON.stringify({
        _storageVersion: fdeGroupWorkflowStorageVersion,
        userUuid: 'user-1',
        activeFormUuid: 'group-form',
        forms: {
          'group-form': {
            workflowState: 'EDIT_FORM',
            groupUuid: 'group-1',
            groupName: 'Nutrition Cohort',
            groupMembers: ['patient-a', 'patient-b'],
            patientUuids: ['patient-a', 'patient-b'],
            activePatientUuid: 'patient-a',
            activeEncounterUuid: null,
            activeVisitUuid: null,
            activeSessionUuid: 'session-1',
            sessionMeta: { sessionName: 'April Session', sessionDate: '2026-04-15T00:00:00.000Z' },
            encounters: {},
            visits: {},
          },
        },
      }),
    );

    vi.mocked(ExtensionSlot).mockImplementation(({ name, state }) =>
      name === 'form-widget-slot' ? <FormWidget state={state} /> : null,
    );
    vi.mocked(useSession).mockReturnValue({
      user: { uuid: 'user-1' },
      sessionLocation: { uuid: 'location-1' },
    } as never);
    getGlobalStore('ampath-form-state').setState({ 'group-form': 'ready' });
    vi.mocked(useConfig).mockReturnValue({
      groupSessionConcepts: {
        sessionName: 'concept-session-name',
        cohortId: 'concept-cohort-id',
        cohortName: 'concept-cohort-name',
        sessionUuid: 'concept-session-uuid',
      },
    });
  });

  it('saves the visit and the session details when the session is resumed after a failed save', async () => {
    const user = userEvent.setup();
    await failToSaveAndCloseSession(user);

    mockSaveEncounter.mockResolvedValueOnce({ uuid: 'encounter-a' });
    renderWorkflow();
    await screen.findByText('Form of patient-a');
    await user.click(screen.getByRole('button', { name: 'Save & Complete' }));
    expect(showModal).toHaveBeenLastCalledWith('fde-complete-session-modal', expect.anything());
    act(() => getLastModalProps().onComplete());

    expect(mockSaveEncounter).toHaveBeenCalledTimes(2);
    const [failedPayload] = mockSaveEncounter.mock.calls[0];
    const [payload] = mockSaveEncounter.mock.calls[1];
    expect(payload.visit).toMatchObject({ patient: { uuid: 'patient-a' }, visitType: { uuid: 'visit-type-1' } });
    expect(payload.obs).toEqual(
      expect.arrayContaining([
        { concept: 'concept-session-name', value: 'April Session' },
        { concept: 'concept-cohort-id', value: 'group-1' },
        { concept: 'concept-cohort-name', value: 'Nutrition Cohort' },
        { concept: 'concept-session-uuid', value: 'session-1' },
      ]),
    );
    expect(payload.obs).toEqual(failedPayload.obs);
  });

  it('continues with the next patient when the session is resumed after a failed save', async () => {
    const user = userEvent.setup();
    await failToSaveAndCloseSession(user);

    mockSaveEncounter.mockResolvedValueOnce({ uuid: 'encounter-a' });
    renderWorkflow();
    await screen.findByText('Form of patient-a');
    await user.click(screen.getByRole('button', { name: 'Next patient' }));

    expect(await screen.findByText('Form of patient-b')).toBeInTheDocument();
    expect(mockSaveEncounter).toHaveBeenCalledTimes(2);
  });
});
