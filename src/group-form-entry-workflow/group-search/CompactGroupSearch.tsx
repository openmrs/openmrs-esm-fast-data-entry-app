import React, { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Button, Search } from '@carbon/react';
import { useDebounce } from '@openmrs/esm-framework';
import GroupSearch from './GroupSearch';
import { type GroupType } from '../../context/GroupFormWorkflowContext';
import styles from './compact-group-search.scss';

interface CompactGroupSearchProps {
  selectGroupAction?: (group: GroupType) => void;
}

const CompactGroupSearch: React.FC<CompactGroupSearchProps> = ({ selectGroupAction }) => {
  const { t } = useTranslation();
  const [query, setQuery] = useState('');
  const debouncedQuery = useDebounce(query);
  // while the user is still typing there is nothing to search for yet, so show the loading state
  const searchTerm = debouncedQuery === query ? query : '';
  const [dropdownShown, setDropdownShown] = useState(false);

  const onGroupSelect = (group) => {
    selectGroupAction(group);
    setDropdownShown(false);
    setQuery('');
  };

  const handleSearchChange = (e) => {
    setQuery(e);
    if (e.length) {
      setDropdownShown(true);
    } else {
      setDropdownShown(false);
    }
  };

  return (
    <div className={styles.patientSearchBar}>
      <div className={styles.searchArea}>
        <Search
          className={styles.patientSearchInput}
          closeButtonLabelText={t('clearSearch', 'Clear')}
          labelText=""
          onChange={(event) => {
            handleSearchChange(event.target.value);
          }}
          onClear={() => undefined}
          placeholder={t('searchForGroup', 'Search for a group by name')}
          size="sm"
          value={query}
        />
        <Button kind="secondary" size="sm">
          {t('search', 'Search')}
        </Button>
      </div>
      {dropdownShown && (
        <div className={styles.floatingSearchResultsContainer}>
          <GroupSearch query={searchTerm} selectGroupAction={onGroupSelect} />
        </div>
      )}
    </div>
  );
};

export default CompactGroupSearch;
