import { NextPage } from 'next';

import { signupPaused } from '@weco/common/data/microcopy';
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

const SignupPausedPage: NextPage = () => {
  return (
    <IdentityPageLayout title="Library membership sign-up paused">
      <ContaineredLayout gridSizes={gridSize10()}>
        <Space $v={{ size: 'xl', properties: ['margin-top'] }}>
          <Container>
            <Wrapper>
              <SectionHeading as="h1">
                Library membership sign-up is paused
              </SectionHeading>
              <p>{signupPaused}</p>
              <p>
                If you already have a library account, you can still{' '}
                <a href="/account/api/auth/login">sign in</a>.
              </p>
              <p>
                If you have any questions, contact Library Enquiries at{' '}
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

export default SignupPausedPage;
