import React from 'react';
import { useTranslation } from 'react-i18next';
import { ConfigurableLink } from '@openmrs/esm-framework';

export default function FormsHomepageLink() {
  const { t } = useTranslation();

  return (
    <ConfigurableLink className="cds--side-nav__link" to="${openmrsSpaBase}/forms">
      {t('fastDataEntry', 'Fast Data Entry')}
    </ConfigurableLink>
  );
}
