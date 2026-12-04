import { useEffect, useState } from 'react';
import { openmrsFetch, restBaseUrl } from '@openmrs/esm-framework';

const identifierRepresentation = 'custom:(identifierType:(uuid),location:(uuid,display))';

interface LocatedIdentifier {
  identifierType: { uuid: string };
  location?: { uuid: string; display?: string };
}

interface IdentifierLookup {
  patientUuid: string;
  identifiers?: Array<LocatedIdentifier>;
  error?: Error;
}

export function useHsuIdIdentifier(patientUuid: string | null, identifierTypeUuid: string) {
  const [lookup, setLookup] = useState<IdentifierLookup | null>(null);

  useEffect(() => {
    if (!patientUuid) {
      return;
    }
    let cancelled = false;
    openmrsFetch<{ results: Array<LocatedIdentifier> }>(
      `${restBaseUrl}/patient/${patientUuid}/identifier?v=${identifierRepresentation}`,
    )
      .then((response) => {
        if (!cancelled) {
          setLookup({ patientUuid, identifiers: response.data.results });
        }
      })
      .catch((error: Error) => {
        if (!cancelled) {
          setLookup({ patientUuid, error });
        }
      });
    return () => {
      cancelled = true;
      setLookup(null);
    };
  }, [patientUuid]);

  // Cleanup clears lookup after this render, so it can still be the previous patient's.
  const current = patientUuid && lookup?.patientUuid === patientUuid ? lookup : null;

  return {
    hsuIdentifier: current?.identifiers?.find((id) => id.identifierType.uuid === identifierTypeUuid),
    isLoading: !!patientUuid && !current,
    isError: current?.error,
  };
}
