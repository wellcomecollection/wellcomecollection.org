import { Work } from '@weco/content/services/wellcome/catalogue/types';

export const RELATED_ARCHIVES_LIMIT = 24;

type RankableWork = Pick<Work, 'id' | 'contributors' | 'subjects'>;

// Leaves out subjects and contributors without an ID (not linked to a
// concept), because the related archives queries match on concept IDs
export function getRelatedArchivesQueryIds(work: RankableWork): {
  contributorId?: string;
  subjectIds: string[];
} {
  const identifiedContributors = work.contributors.filter(
    contributor => contributor.agent.id
  );
  const contributor =
    identifiedContributors.find(contributor => contributor.primary) ??
    identifiedContributors[0];

  return {
    contributorId: contributor?.agent.id,
    subjectIds: work.subjects
      .map(subject => subject.id)
      .filter((id): id is string => !!id),
  };
}

// Contributor and subject, then contributor only, then subject only; most
// shared subjects first within each. Drops duplicates and the current work
export function rankRelatedArchives<T extends RankableWork>({
  currentWorkId,
  contributorId,
  subjectIds,
  works,
  limit = RELATED_ARCHIVES_LIMIT,
}: {
  currentWorkId: string;
  contributorId?: string;
  subjectIds: string[];
  works: T[];
  limit?: number;
}): T[] {
  const subjectIdSet = new Set(subjectIds);
  const seenIds = new Set([currentWorkId]);

  const scored = works.flatMap(work => {
    if (seenIds.has(work.id)) return [];
    seenIds.add(work.id);

    const sharesContributor =
      !!contributorId &&
      work.contributors.some(
        contributor => contributor.agent.id === contributorId
      );
    const sharedSubjectCount = work.subjects.filter(
      subject => subject.id && subjectIdSet.has(subject.id)
    ).length;

    if (!sharesContributor && sharedSubjectCount === 0) return [];

    const group = sharesContributor ? (sharedSubjectCount > 0 ? 0 : 1) : 2;

    return [{ work, group, sharedSubjectCount }];
  });

  return scored
    .sort(
      (a, b) => a.group - b.group || b.sharedSubjectCount - a.sharedSubjectCount
    )
    .slice(0, limit)
    .map(({ work }) => work);
}
