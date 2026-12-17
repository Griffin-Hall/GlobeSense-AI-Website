import { RouterProvider } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { router } from './routes';
import { ClerkProvider } from '@clerk/clerk-react';
import { dark } from '@clerk/themes';
import { CompareProvider } from '@/hooks/useCompareDestinations';
import { CLERK_PUBLISHABLE_KEY } from '@/lib/auth';

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 5 * 60 * 1000,
      retry: 1,
      refetchOnWindowFocus: false,
    },
  },
});

export function App() {
  const app = (
    <QueryClientProvider client={queryClient}>
      <CompareProvider>
        <RouterProvider router={router} />
      </CompareProvider>
    </QueryClientProvider>
  );

  if (!CLERK_PUBLISHABLE_KEY) return app;

  return (
    <ClerkProvider
      publishableKey={CLERK_PUBLISHABLE_KEY}
      afterSignOutUrl={import.meta.env.BASE_URL}
      appearance={{ baseTheme: dark, variables: { colorPrimary: '#2f8dff' } }}
    >
      {app}
    </ClerkProvider>
  );
}
