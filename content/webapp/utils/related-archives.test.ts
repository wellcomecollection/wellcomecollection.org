import {
  getRelatedArchivesQueryIds,
  rankRelatedArchives,
} from './related-archives';

type TestWork = Parameters<typeof getRelatedArchivesQueryIds>[0];

const contributor = (id: string | undefined, primary = false) =>
  ({
    agent: { id, label: `Agent ${id}`, type: 'Person' },
    roles: [],
    type: 'Contributor',
    primary,
  }) as TestWork['contributors'][number];

const subject = (id: string | undefined) =>
  ({
    id,
    label: `Subject ${id}`,
    concepts: [],
    type: 'Subject',
  }) as TestWork['subjects'][number];

const work = ({
  id,
  contributorIds = [],
  subjectIds = [],
}: {
  id: string;
  contributorIds?: string[];
  subjectIds?: string[];
}): TestWork => ({
  id,
  contributors: contributorIds.map(contributorId => contributor(contributorId)),
  subjects: subjectIds.map(subject),
});

const rank = (works: TestWork[], limit?: number) =>
  rankRelatedArchives({
    currentWorkId: 'current',
    contributorId: 'person',
    subjectIds: ['s1', 's2', 's3'],
    works,
    limit,
  }).map(w => w.id);

describe('getRelatedArchivesQueryIds', () => {
  it('uses the primary contributor', () => {
    expect(
      getRelatedArchivesQueryIds({
        id: 'current',
        contributors: [contributor('first'), contributor('main', true)],
        subjects: [],
      }).contributorId
    ).toBe('main');
  });

  it('falls back to the first contributor when none is primary', () => {
    expect(
      getRelatedArchivesQueryIds({
        id: 'current',
        contributors: [contributor('first'), contributor('second')],
        subjects: [],
      }).contributorId
    ).toBe('first');
  });

  it('skips a primary contributor without an ID for one that has one', () => {
    expect(
      getRelatedArchivesQueryIds({
        id: 'current',
        contributors: [contributor(undefined, true), contributor('linked')],
        subjects: [],
      }).contributorId
    ).toBe('linked');
  });

  it('leaves out subjects without an ID', () => {
    expect(
      getRelatedArchivesQueryIds({
        id: 'current',
        contributors: [],
        subjects: [subject('s1'), subject(undefined), subject('s2')],
      })
    ).toEqual({ contributorId: undefined, subjectIds: ['s1', 's2'] });
  });
});

describe('rankRelatedArchives', () => {
  it('lists contributor and subject, then contributor only, then subject only', () => {
    expect(
      rank([
        work({ id: 'subject-only', subjectIds: ['s1'] }),
        work({ id: 'contributor-only', contributorIds: ['person'] }),
        work({ id: 'both', contributorIds: ['person'], subjectIds: ['s2'] }),
      ])
    ).toEqual(['both', 'contributor-only', 'subject-only']);
  });

  it('puts the archives sharing the most subjects first within a group', () => {
    expect(
      rank([
        work({ id: 'one', subjectIds: ['s1'] }),
        work({ id: 'three', subjectIds: ['s1', 's2', 's3'] }),
        work({ id: 'two', subjectIds: ['s2', 's3', 'other'] }),
      ])
    ).toEqual(['three', 'two', 'one']);
  });

  it('keeps the incoming order for ties', () => {
    expect(
      rank([
        work({ id: 'a', subjectIds: ['s1'] }),
        work({ id: 'b', subjectIds: ['s2'] }),
        work({ id: 'c', subjectIds: ['s3'] }),
      ])
    ).toEqual(['a', 'b', 'c']);
  });

  it('leaves out the current collection and duplicates', () => {
    expect(
      rank([
        work({ id: 'current', contributorIds: ['person'] }),
        work({ id: 'a', contributorIds: ['person'], subjectIds: ['s1'] }),
        work({ id: 'a', contributorIds: ['person'], subjectIds: ['s1'] }),
      ])
    ).toEqual(['a']);
  });

  it('leaves out archives that share nothing', () => {
    expect(
      rank([work({ id: 'unrelated', contributorIds: ['someone-else'] })])
    ).toEqual([]);
  });

  it('cuts the list to the limit after ranking', () => {
    expect(
      rank(
        [
          work({ id: 'subject-only', subjectIds: ['s1'] }),
          work({ id: 'both', contributorIds: ['person'], subjectIds: ['s1'] }),
        ],
        1
      )
    ).toEqual(['both']);
  });

  it('never matches on contributor when the collection has none', () => {
    expect(
      rankRelatedArchives({
        currentWorkId: 'current',
        subjectIds: ['s1'],
        works: [work({ id: 'a', subjectIds: ['s1'] })],
      }).map(w => w.id)
    ).toEqual(['a']);
  });
});
