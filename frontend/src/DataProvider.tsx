import { MutationCache, QueryCache, QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { type ReactNode, useState } from 'react';
import { ApiError } from './shared/http';

type Props = { onSessionExpired: () => void; children: ReactNode };

// Created again for each login, so one user never sees data loaded for another.
export function DataProvider({ onSessionExpired, children }: Props) {
  const [client] = useState(() => {
    const onError = (error: Error) => {
      if (error instanceof ApiError && error.status === 401) {
        onSessionExpired();
      }
    };
    return new QueryClient({
      queryCache: new QueryCache({ onError }),
      mutationCache: new MutationCache({ onError }),
      defaultOptions: {
        // 'always': the API can run on this computer, so it must work without internet too.
        queries: { networkMode: 'always', retry: false },
        mutations: { networkMode: 'always' },
      },
    });
  });

  return <QueryClientProvider client={client}>{children}</QueryClientProvider>;
}
