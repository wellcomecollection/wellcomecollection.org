import { NextPage } from 'next';

import { getServerData } from '@weco/common/server-data';
import { serialiseProps } from '@weco/common/utils/json';
import {
  ServerSideProps,
  ServerSidePropsOrAppError,
} from '@weco/common/views/pages/_app';
import PausedPage, { PauseReason } from '@weco/identity/views/pages/paused';

type Props = ServerSideProps & { reason: PauseReason };

const Page: NextPage<Props> = props => {
  return <PausedPage {...props} />;
};

export const getServerSideProps: ServerSidePropsOrAppError<
  Props
> = async context => {
  const serverData = await getServerData(context);
  const { disableLogin, disableSignup } = serverData.toggles.featureFlags;

  // A login pause covers sign-up too, so it takes precedence
  const reason: PauseReason | undefined = disableLogin
    ? 'login'
    : disableSignup
      ? 'signup'
      : undefined;

  // Once the pause is over, send anyone who lands here to their account
  if (!reason) {
    return { redirect: { destination: '/', permanent: false } };
  }

  return {
    props: serialiseProps<Props>({
      serverData,
      reason,
    }),
  };
};

export default Page;
