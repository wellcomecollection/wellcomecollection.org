import { PublishedPhasedFlag } from '@weco/toggles';

import { FeatureFlag } from '../toggles.helpers';
import {
  featureFlagSiteLinks,
  phasedFlagSiteLinks,
} from './ListOfToggles.ShareLinks.helpers';

const featureFlag = (overrides: Partial<FeatureFlag>): FeatureFlag => ({
  id: 'someFlag',
  title: 'Some flag',
  description: '',
  defaultValue: false,
  type: 'experimental',
  ...overrides,
});

const phasedFlag = (
  overrides: Partial<PublishedPhasedFlag>
): PublishedPhasedFlag => ({
  id: 'somePhases',
  title: 'Some phases',
  description: '',
  type: 'experimental',
  phases: [
    { id: 'phase1', label: 'Phase 1', description: '' },
    { id: 'phase2', label: 'Phase 2', description: '' },
  ],
  defaultPhase: null,
  ...overrides,
});

describe('featureFlagSiteLinks', () => {
  it('turns a flag that is not public on, or resets it', () => {
    expect(featureFlagSiteLinks(featureFlag({}), false)).toEqual([
      {
        label: 'On',
        url: 'https://wellcomecollection.org/?toggle=someFlag',
        isSameAsPublic: false,
      },
      {
        label: 'Back to the public site',
        description: 'Undoes any of the links above straight away',
        url: 'https://wellcomecollection.org/?toggle=someFlag:reset',
        isSameAsPublic: false,
      },
    ]);
  });

  it('adds a link to the version without it once an experimental flag is public, and marks On as the public site', () => {
    const links = featureFlagSiteLinks(
      featureFlag({ defaultValue: true }),
      false
    );

    expect(links.map(link => [link.label, link.isSameAsPublic])).toEqual([
      ['On', true],
      ['Without it', false],
      ['Back to the public site', false],
    ]);
    expect(links[1].url).toBe(
      'https://wellcomecollection.org/?toggle=someFlag:off'
    );
  });

  it("doesn't mark On as the public site while a beta test is running on the flag", () => {
    const [on] = featureFlagSiteLinks(
      featureFlag({ defaultValue: true }),
      true
    );

    expect(on.isSameAsPublic).toBe(false);
  });

  it('has no links for a public flag that is not experimental', () => {
    expect(
      featureFlagSiteLinks(
        featureFlag({ defaultValue: true, type: 'permanent' }),
        false
      )
    ).toEqual([]);
  });

  it('links a stage flag to stage', () => {
    const [on] = featureFlagSiteLinks(featureFlag({ type: 'stage' }), false);

    expect(on.url).toBe(
      'https://www-stage.wellcomecollection.org/?toggle=someFlag'
    );
  });
});

describe('phasedFlagSiteLinks', () => {
  it('has a link per phase, and no Off, while nothing is public', () => {
    expect(
      phasedFlagSiteLinks(phasedFlag({}), false).map(link => link.url)
    ).toEqual([
      'https://wellcomecollection.org/?toggle=somePhases:phase1',
      'https://wellcomecollection.org/?toggle=somePhases:phase2',
      'https://wellcomecollection.org/?toggle=somePhases:reset',
    ]);
  });

  it('starts with Off once a phase is public, and marks the public phase', () => {
    const links = phasedFlagSiteLinks(
      phasedFlag({ defaultPhase: 'phase1' }),
      false
    );

    expect(links.map(link => [link.label, link.isSameAsPublic])).toEqual([
      ['Off', false],
      ['Phase 1', true],
      ['Phase 2', false],
      ['Back to the public site', false],
    ]);
    expect(links[0]).toMatchObject({
      url: 'https://wellcomecollection.org/?toggle=somePhases:off',
      description: 'The version from before Phase 1',
    });
  });

  it("doesn't mark the public phase while a beta test is running on the flag", () => {
    const links = phasedFlagSiteLinks(
      phasedFlag({ defaultPhase: 'phase1' }),
      true
    );

    expect(links.some(link => link.isSameAsPublic)).toBe(false);
  });

  it('links a stage flag to stage', () => {
    const [phase1] = phasedFlagSiteLinks(phasedFlag({ type: 'stage' }), false);

    expect(phase1.url).toBe(
      'https://www-stage.wellcomecollection.org/?toggle=somePhases:phase1'
    );
  });
});
