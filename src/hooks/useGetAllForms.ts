import { useMemo } from 'react';
import { restBaseUrl, useOpenmrsFetchAll, userHasAccess, useSession } from '@openmrs/esm-framework';

interface Form {
  uuid: string;
  name: string;
  display?: string;
  published: boolean;
  encounterType?: { editPrivilege?: { display: string } };
}

const customFormRepresentation =
  '(uuid,name,display,encounterType:(uuid,name,viewPrivilege,editPrivilege),version,published,retired,resources:(uuid,name,dataType,valueReference))';

const formEncounterUrl = `${restBaseUrl}/form?v=custom:${customFormRepresentation}`;
const formEncounterUrlPoc = `${restBaseUrl}/form?v=custom:${customFormRepresentation}&q=poc`;

export function useGetAllForms() {
  const session = useSession();
  const showHtmlFormEntryForms = true;
  const url = showHtmlFormEntryForms ? formEncounterUrl : formEncounterUrlPoc;
  // The server returns forms in pages (50 per page by default), so a single request can miss some.
  const { data, isLoading, error } = useOpenmrsFetchAll<Form>(url);

  const forms = useMemo(
    () =>
      data?.filter(
        (form) =>
          // forms should be published
          form.published &&
          // forms should not be component forms
          !/component/i.test(form.name) &&
          // user should have privileges to edit forms
          Boolean(userHasAccess(form.encounterType?.editPrivilege?.display, session?.user)),
      ),
    [data, session?.user],
  );

  return { forms, isLoading, error };
}

export default useGetAllForms;
