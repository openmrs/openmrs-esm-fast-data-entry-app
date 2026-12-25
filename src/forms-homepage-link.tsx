import React from 'react';
import { BrowserRouter } from 'react-router-dom';
import { DashboardExtension } from '@openmrs/esm-framework';

export default function FormsHomepageLink() {
  return (
    <BrowserRouter>
      <DashboardExtension basePath={window.spaBase} path="forms" title="fastDataEntry" />
    </BrowserRouter>
  );
}
