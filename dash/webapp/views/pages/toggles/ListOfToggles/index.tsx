import { Dispatch, FunctionComponent, SetStateAction } from 'react';

import { PublishedBetaTest } from '@weco/toggles';

import { BetaContext } from '../toggles.BetaStatusLine';
import Group from '../toggles.Group';
import { FeatureFlag, ToggleStates } from '../toggles.helpers';
import { ToggleList } from '../toggles.styles';
import Toggle from './ListOfToggles.Toggle';

type ListOfTogglesProps = {
  title: string;
  anchorId: string;
  description: string;
  emptyMessage?: string;
  onReset: () => void;
  featureFlags: FeatureFlag[];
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
  featureFlags,
  betaTests,
  betaContext,
  toggleStates,
  setToggleStates,
}) => {
  const hasOverrides = featureFlags.some(
    flag => toggleStates[flag.id] !== flag.defaultValue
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
              label: 'Reset to defaults',
              ariaLabel: `Reset to defaults for ${title}`,
              onClick: onReset,
            }
          : undefined
      }
    >
      <ToggleList role="list">
        {featureFlags.map(toggle => (
          <Toggle
            key={toggle.id}
            toggle={toggle}
            betaTests={betaTests}
            betaContext={betaContext}
            toggleStates={toggleStates}
            setToggleStates={setToggleStates}
          />
        ))}
      </ToggleList>
    </Group>
  );
};

export default ListOfToggles;
