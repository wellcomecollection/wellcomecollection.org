import { NextPage } from 'next';

import { getServerData } from '@weco/common/server-data';
import { serialiseProps } from '@weco/common/utils/json';
import {
  ServerSideProps,
  ServerSidePropsOrAppError,
} from '@weco/common/views/pages/_app';
import SignupPausedPage from '@weco/identity/views/pages/signup-paused';

const Page: NextPage = props => {
  return <SignupPausedPage {...props} />;
};

export const getServerSideProps: ServerSidePropsOrAppError<
  ServerSideProps
> = async context => {
  const serverData = await getServerData(context);

  // Once sign-up is back, send anyone who lands here on to it
  if (!serverData.toggles.featureFlags.disableSignup) {
    return {
      redirect: { destination: '/api/auth/signup', permanent: false },
    };
  }

  return {
    props: serialiseProps<ServerSideProps>({
      serverData,
    }),
  };
};

export default Page;
