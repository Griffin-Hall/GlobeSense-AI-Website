/**
 * Accounts are optional: sign-in appears only when a Clerk publishable key is set at build time.
 * Without it the site works exactly as before, just without saved trips.
 */
export const CLERK_PUBLISHABLE_KEY = import.meta.env.VITE_CLERK_PUBLISHABLE_KEY as string | undefined;

export const authEnabled = !!CLERK_PUBLISHABLE_KEY;

interface ClerkGlobal {
  session?: { getToken: () => Promise<string | null> } | null;
}

/** Authorization header for the signed-in user's session, or nothing when signed out. */
export async function getAuthHeaders(): Promise<Record<string, string>> {
  if (!authEnabled) return {};
  const clerk = (window as unknown as { Clerk?: ClerkGlobal }).Clerk;
  const token = await clerk?.session?.getToken().catch(() => null);
  return token ? { Authorization: `Bearer ${token}` } : {};
}
