import React from 'react';
import { BrowserRouter, useLocation } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { ConfigurableLink } from '@openmrs/esm-framework';

function FormsHomepageLinkContent() {
  const { t } = useTranslation();
  const { pathname } = useLocation();
  const isActive = pathname.split('/').includes('forms');

  return (
    <ConfigurableLink
      aria-current={isActive ? 'page' : undefined}
      className={isActive ? 'cds--side-nav__link active-left-nav-link' : 'cds--side-nav__link'}
      to="${openmrsSpaBase}/forms"
    >
      {t('fastDataEntry', 'Fast Data Entry')}
    </ConfigurableLink>
  );
}

export default function FormsHomepageLink() {
  return (
    <BrowserRouter>
      <FormsHomepageLinkContent />
    </BrowserRouter>
  );
}
