import React from 'react';
import { render, screen } from '@testing-library/react';
import { useTranslation } from 'react-i18next';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import FormsHomepageLink from './forms-homepage-link';
import routes from './routes.json';

describe('FormsHomepageLink', () => {
  const originalGetOpenmrsSpaBase = window.getOpenmrsSpaBase;

  beforeEach(() => {
    window.getOpenmrsSpaBase = () => '/openmrs/spa/';
  });

  afterEach(() => {
    window.getOpenmrsSpaBase = originalGetOpenmrsSpaBase;
  });

  it('renders a homepage nav link to the Fast Data Entry forms page', () => {
    render(<FormsHomepageLink />);

    const link = screen.getByRole('link', { name: 'Fast Data Entry' });
    expect(link).toBeInTheDocument();
    expect(link).toHaveAttribute('href', '/openmrs/spa/forms');
    expect(link).toHaveClass('cds--side-nav__link');
  });

  it('uses a translatable label', () => {
    const translation = useTranslation() as unknown as { t: (key: string, defaultValue?: string) => string };
    const tSpy = vi.spyOn(translation, 't').mockReturnValueOnce('Saisie rapide de données');

    render(<FormsHomepageLink />);

    expect(tSpy).toHaveBeenCalledWith('fastDataEntry', 'Fast Data Entry');
    expect(screen.getByRole('link', { name: 'Saisie rapide de données' })).toBeInTheDocument();
  });

  it('registers the homepage nav extension while keeping the app menu link', () => {
    expect(routes.extensions).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          name: 'forms-homepage-link',
          slot: 'homepage-dashboard-slot',
          component: 'formsHomepageLink',
        }),
        expect.objectContaining({
          name: 'forms-app-link',
          slot: 'app-menu-slot',
          component: 'formsAppMenuLink',
        }),
      ]),
    );
  });
});
