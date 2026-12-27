import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { SWRConfig } from 'swr';
import { render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { openmrsFetch, useConfig, useOpenmrsFetchAll, userHasAccess, useSession } from '@openmrs/esm-framework';
import FormsPage from './FormsPage';

const mockOpenmrsFetch = vi.mocked(openmrsFetch);
const mockUseConfig = vi.mocked(useConfig);
const mockUseOpenmrsFetchAll = vi.mocked(useOpenmrsFetchAll);
const mockUserHasAccess = vi.mocked(userHasAccess);
const mockUseSession = vi.mocked(useSession);

// The framework mock wraps the real hook, which would otherwise call the real `openmrsFetch`.
const realUseOpenmrsFetchAll = mockUseOpenmrsFetchAll.getMockImplementation();

// The `webservices.rest.maxResultsDefault` value of a new server.
const serverPageSize = 50;

const createForm = (number: number, overrides = {}) => ({
  uuid: `form-${number}`,
  name: `Form ${number}`,
  display: `Form ${number}`,
  published: true,
  encounterType: { editPrivilege: { display: 'Edit Encounters' } },
  ...overrides,
});

const createForms = (count: number) => Array.from({ length: count }, (_, index) => createForm(index + 1));

/** Answers `/form` requests one page at a time, like the REST module does. */
const serveForms = (forms: Array<ReturnType<typeof createForm>>, failingStartIndex?: number) => {
  mockOpenmrsFetch.mockImplementation((path) => {
    const url = new URL(path, window.location.origin);
    const startIndex = Number(url.searchParams.get('startIndex') ?? 0);
    if (startIndex === failingStartIndex) {
      return Promise.reject(new Error('Server responded with 500'));
    }

    const nextIndex = startIndex + serverPageSize;
    const links = [];
    if (nextIndex < forms.length) {
      url.searchParams.set('startIndex', String(nextIndex));
      links.push({ rel: 'next', uri: url.toString() });
    }
    return Promise.resolve({ data: { results: forms.slice(startIndex, nextIndex), links } } as never);
  });
};

const renderFormsPage = () =>
  render(
    <SWRConfig value={{ provider: () => new Map(), dedupingInterval: 0, shouldRetryOnError: false }}>
      <MemoryRouter>
        <FormsPage />
      </MemoryRouter>
    </SWRConfig>,
  );

describe('FormsPage', () => {
  beforeEach(() => {
    // Carbon's tabs need it and jsdom does not have it.
    vi.stubGlobal(
      'matchMedia',
      vi.fn(() => ({ matches: false, addEventListener: vi.fn(), removeEventListener: vi.fn() })),
    );
    mockUseOpenmrsFetchAll.mockImplementation((url, options) =>
      realUseOpenmrsFetchAll(url, { ...options, fetcher: mockOpenmrsFetch }),
    );
    mockUseSession.mockReturnValue({ user: { uuid: 'user-1' } } as never);
    mockUserHasAccess.mockImplementation((privilege) => privilege === 'Edit Encounters');
    mockUseConfig.mockReturnValue({
      formCategories: [{ name: 'Triage', forms: [{ formUUID: 'form-2' }, { formUUID: 'form-55' }] }],
      formCategoriesToShow: ['Triage'],
    });
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('lists the forms of every page the server returns', async () => {
    serveForms(createForms(120));

    renderFormsPage();

    expect(await screen.findByText('All Forms (120)')).toBeInTheDocument();
    expect(screen.getAllByText('Form 120').length).toBeGreaterThan(0);
    expect(mockOpenmrsFetch).toHaveBeenCalledTimes(3);
  });

  it('shows a form of a category that is not on the first page', async () => {
    serveForms(createForms(60));

    renderFormsPage();

    expect(await screen.findByText('Triage (2)')).toBeInTheDocument();
    expect(screen.getAllByText('Form 55').length).toBeGreaterThan(0);
  });

  it('hides unpublished forms, component forms and forms the user cannot edit on every page', async () => {
    serveForms([
      ...createForms(60),
      createForm(61, { published: false }),
      createForm(62, { name: 'Vitals component', display: 'Vitals component' }),
      createForm(63, { encounterType: { editPrivilege: { display: 'Edit HIV Encounters' } } }),
    ]);

    renderFormsPage();

    expect(await screen.findByText('All Forms (60)')).toBeInTheDocument();
    expect(screen.queryByText('Form 61')).not.toBeInTheDocument();
    expect(screen.queryByText('Vitals component')).not.toBeInTheDocument();
    expect(screen.queryByText('Form 63')).not.toBeInTheDocument();
  });

  it('shows an error instead of an incomplete list when a page cannot be loaded', async () => {
    serveForms(createForms(60), 50);

    renderFormsPage();

    expect((await screen.findAllByText('Error State')).length).toBeGreaterThan(0);
    expect(screen.queryByText('Form 1')).not.toBeInTheDocument();
  });
});
