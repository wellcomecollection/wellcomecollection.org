import { useRouter } from 'next/router';
import {
  createContext,
  FunctionComponent,
  PropsWithChildren,
  useContext,
  useState,
} from 'react';

import { LinkProps } from '@weco/common/model/link-props';
import { ApiToolbarLink } from '@weco/common/views/components/ApiToolbar';

const defaultLink = {
  href: {
    pathname: '/search/works',
  },
  as: {
    pathname: '/search/works',
  },
};

type Props = {
  link: LinkProps;
  setLink: (link: LinkProps) => void;
  isFromImageSearch: boolean;
  extraApiToolbarLinks: ApiToolbarLink[];
  setExtraApiToolbarLinks: (toolbarLinks: ApiToolbarLink[]) => void;
};

const SearchContext = createContext<Props>({
  link: defaultLink,
  setLink: link => link,
  isFromImageSearch: false,
  extraApiToolbarLinks: [],
  setExtraApiToolbarLinks: () => null,
});

export function useSearchContext(): Props {
  const contextState = useContext(SearchContext);
  return contextState;
}

export const SearchContextProvider: FunctionComponent<PropsWithChildren> = ({
  children,
}) => {
  const router = useRouter();
  const [searchLink, setSearchLink] = useState<LinkProps>(defaultLink);
  const [extraApiToolbarLinks, setExtraApiToolbarLinks] = useState<
    ApiToolbarLink[]
  >([]);

  const [path] = router.asPath.split(/[?#]/);
  const [paths, setPaths] = useState<{
    current: string;
    previous?: string;
  }>({ current: path });
  if (path !== paths.current) {
    setPaths({ current: path, previous: paths.current });
  }

  return (
    <SearchContext.Provider
      value={{
        link: searchLink,
        setLink: link => {
          setSearchLink(link);
        },
        isFromImageSearch: paths.previous === '/search/images',
        extraApiToolbarLinks,
        setExtraApiToolbarLinks,
      }}
    >
      {children}
    </SearchContext.Provider>
  );
};
