import React from 'react';
import { render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import FormsHomepageLink from './forms-homepage-link';

describe('FormsHomepageLink', () => {
  const originalGetOpenmrsSpaBase = window.getOpenmrsSpaBase;

  beforeEach(() => {
    window.getOpenmrsSpaBase = () => '/openmrs/spa/';
    window.history.pushState({}, '', '/openmrs/spa/home');
  });

  afterEach(() => {
    window.getOpenmrsSpaBase = originalGetOpenmrsSpaBase;
    window.history.pushState({}, '', '/');
  });

  it('renders a homepage nav link to the Fast Data Entry forms page', () => {
    render(<FormsHomepageLink />);

    const link = screen.getByRole('link', { name: 'Fast Data Entry' });
    expect(link).toBeInTheDocument();
    expect(link).toHaveAttribute('href', '/openmrs/spa/forms');
    expect(link).toHaveClass('cds--side-nav__link');
    expect(link).not.toHaveClass('active-left-nav-link');
    expect(link).not.toHaveAttribute('aria-current');
  });

  it('highlights the link when on the Fast Data Entry forms page', () => {
    window.history.pushState({}, '', '/openmrs/spa/forms');

    render(<FormsHomepageLink />);

    const link = screen.getByRole('link', { name: 'Fast Data Entry' });
    expect(link).toHaveClass('cds--side-nav__link', 'active-left-nav-link');
    expect(link).toHaveAttribute('aria-current', 'page');
  });
});
