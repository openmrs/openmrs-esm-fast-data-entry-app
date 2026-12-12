import React from 'react';
import { render } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { DashboardExtension } from '@openmrs/esm-framework';
import FormsHomepageLink from './forms-homepage-link';

vi.mock('@openmrs/esm-framework', async (importOriginal) => ({
  ...(await importOriginal()),
  DashboardExtension: vi.fn(() => null),
}));

const mockDashboardExtension = vi.mocked(DashboardExtension);

describe('FormsHomepageLink', () => {
  const originalSpaBase = window.spaBase;

  beforeEach(() => {
    window.spaBase = '/openmrs/spa';
  });

  afterEach(() => {
    window.spaBase = originalSpaBase;
  });

  it('renders a homepage nav link to the Fast Data Entry forms page', () => {
    render(<FormsHomepageLink />);

    expect(mockDashboardExtension.mock.calls[0][0]).toEqual({
      basePath: '/openmrs/spa',
      path: 'forms',
      title: 'fastDataEntry',
    });
  });
});
