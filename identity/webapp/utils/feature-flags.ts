import { getCachedToggles } from '@weco/common/server-data';
import {
  Context,
  getTogglesFromContext,
} from '@weco/common/server-data/toggles';

// Resolved as pages resolve them, so cookie overrides work outside getServerSideProps too
export const isFeatureFlagOn = async (
  req: Context['req'],
  id: string
): Promise<boolean> => {
  const togglesResp = await getCachedToggles();
  const { featureFlags } = getTogglesFromContext(togglesResp, { req });
  return Boolean(featureFlags[id]);
};
