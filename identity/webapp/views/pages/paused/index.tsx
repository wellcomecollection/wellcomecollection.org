import { NextPage } from 'next';

import { loginPaused, signupPaused } from '@weco/common/data/microcopy';
import {
  ContaineredLayout,
  gridSize10,
} from '@weco/common/views/components/Layout';
import Space from '@weco/common/views/components/styled/Space';
import {
  Container,
  SectionHeading,
  Wrapper,
} from '@weco/identity/views/components/styled/Layouts';
import IdentityPageLayout from '@weco/identity/views/layouts/IdentityPageLayout';

export type PauseReason = 'login' | 'signup';

const headings: Record<PauseReason, string> = {
  login: 'Library account sign-in is paused',
  signup: 'Library membership sign-up is paused',
};

const PausedPage: NextPage<{ reason: PauseReason }> = ({ reason }) => {
  return (
    <IdentityPageLayout title={headings[reason]}>
      <ContaineredLayout gridSizes={gridSize10()}>
        <Space $v={{ size: 'xl', properties: ['margin-top'] }}>
          <Container>
            <Wrapper>
              <SectionHeading as="h1">{headings[reason]}</SectionHeading>
              <p>{reason === 'login' ? loginPaused : signupPaused}</p>
              {reason === 'signup' && (
                <p>
                  If you already have a library account, you can still{' '}
                  <a href="/account/api/auth/login">sign in</a>.
                </p>
              )}
              <p>
                {reason === 'login'
                  ? 'If you want to order collection items to view in the next few days, please email Library Enquiries at '
                  : 'If you have any questions, contact Library Enquiries at '}
                <a href="mailto:library@wellcomecollection.org">
                  library@wellcomecollection.org
                </a>
                .
              </p>
            </Wrapper>
          </Container>
        </Space>
      </ContaineredLayout>
    </IdentityPageLayout>
  );
};

export default PausedPage;
