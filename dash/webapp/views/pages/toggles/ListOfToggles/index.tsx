import { Dispatch, FunctionComponent, SetStateAction } from 'react';

import { PublishedBetaTest } from '@weco/toggles';

import { BetaContext } from '../toggles.BetaStatusLine';
import Group from '../toggles.Group';
import { FeatureFlag, ToggleStates } from '../toggles.helpers';
import { ToggleList } from '../toggles.styles';
import { DigitalTeamSubgroup } from '../utils/filterToggles';
import Subgroup from './ListOfToggles.Subgroup';
import Toggle from './ListOfToggles.Toggle';

type ListOfTogglesProps = {
  title: string;
  anchorId: string;
  description: string;
  emptyMessage?: string;
  onReset: () => void;
  /** Reset only covers the flags that match, so the button says so */
  isSearching: boolean;
  featureFlags: FeatureFlag[];
  /** Lists the flags under these, in place of one list of `featureFlags` */
  subgroups?: {
    groups: DigitalTeamSubgroup[];
    isOpen: (id: string) => boolean;
    onToggle: (id: string) => void;
  };
  betaTests: PublishedBetaTest[];
  betaContext: BetaContext;
  toggleStates: ToggleStates;
  setToggleStates: Dispatch<SetStateAction<ToggleStates>>;
};

const ListOfToggles: FunctionComponent<ListOfTogglesProps> = ({
  title,
  anchorId,
  description,
  emptyMessage,
  onReset,
  isSearching,
  featureFlags,
  subgroups,
  betaTests,
  betaContext,
  toggleStates,
  setToggleStates,
}) => {
  const isOverridden = (flag: FeatureFlag) =>
    toggleStates[flag.id] !== flag.defaultValue;
  const hasOverrides = featureFlags.some(isOverridden);

  const renderList = (flags: FeatureFlag[], titleLevel?: 'h4' | 'h5') => (
    <ToggleList role="list">
      {flags.map(toggle => (
        <Toggle
          key={toggle.id}
          toggle={toggle}
          betaTests={betaTests}
          betaContext={betaContext}
          toggleStates={toggleStates}
          setToggleStates={setToggleStates}
          titleLevel={titleLevel}
        />
      ))}
    </ToggleList>
  );

  return (
    <Group
      id={anchorId}
      title={title}
      description={description}
      isEmpty={featureFlags.length === 0}
      emptyMessage={emptyMessage}
      reset={
        hasOverrides
          ? {
              label: isSearching
                ? 'Reset matching to defaults'
                : 'Reset to defaults',
              ariaLabel: isSearching
                ? `Reset the flags matching your search to defaults for ${title}`
                : `Reset to defaults for ${title}`,
              onClick: onReset,
            }
          : undefined
      }
    >
      {subgroups
        ? subgroups.groups.map(group => (
            <Subgroup
              key={group.id}
              id={`${anchorId}-${group.id}`}
              title={group.title}
              count={group.featureFlags.length}
              changedCount={group.featureFlags.filter(isOverridden).length}
              isOpen={subgroups.isOpen(group.id)}
              onToggle={() => subgroups.onToggle(group.id)}
            >
              {renderList(group.featureFlags, 'h5')}
            </Subgroup>
          ))
        : renderList(featureFlags)}
    </Group>
  );
};

export default ListOfToggles;
