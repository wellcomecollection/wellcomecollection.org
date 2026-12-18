import {
  GetServerSidePropsContext,
  GetServerSidePropsResult,
  NextPageContext,
} from 'next';

export type AppErrorProps = Required<Pick<NextPageContext, 'err'>>;

export const appError = (
  context: GetServerSidePropsContext,
  statusCode: number,
  message: string
): GetServerSidePropsResult<AppErrorProps> => {
  context.res.statusCode = statusCode;

  // Pages set a cache time before fetching their data, and _error.tsx's
  // no-store never runs for an appError, so without this CloudFront would keep
  // the error for the page's whole cache time
  if (statusCode >= 500) {
    context.res.setHeader('Cache-Control', 'no-store');
  }
  return {
    props: {
      err: { name: 'Error', statusCode, message },
    },
  };
};
