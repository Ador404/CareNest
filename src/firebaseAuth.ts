import { initializeApp } from 'firebase/app';
import {
  getAuth,
  getRedirectResult,
  GoogleAuthProvider,
  onAuthStateChanged,
  signInWithPopup,
  signInWithRedirect,
  type User,
  type UserCredential,
} from 'firebase/auth';
import defaultFirebaseConfig from '../firebase-applet-config.json';

export const SCOPES = [
  'https://www.googleapis.com/auth/userinfo.email',
  'https://www.googleapis.com/auth/userinfo.profile',
];

const envConfig = import.meta.env as Record<string, string | undefined>;
const overriddenProjectId = envConfig.VITE_FIREBASE_PROJECT_ID;
const resolvedDatabaseId = envConfig.VITE_FIREBASE_FIRESTORE_DATABASE_ID
  ? envConfig.VITE_FIREBASE_FIRESTORE_DATABASE_ID
  : overriddenProjectId && overriddenProjectId !== defaultFirebaseConfig.projectId
    ? '(default)'
    : defaultFirebaseConfig.firestoreDatabaseId;

export const firebaseConfig = {
  ...defaultFirebaseConfig,
  ...(envConfig.VITE_FIREBASE_API_KEY ? { apiKey: envConfig.VITE_FIREBASE_API_KEY } : {}),
  ...(envConfig.VITE_FIREBASE_AUTH_DOMAIN
    ? { authDomain: envConfig.VITE_FIREBASE_AUTH_DOMAIN }
    : {}),
  ...(overriddenProjectId ? { projectId: overriddenProjectId } : {}),
  ...(resolvedDatabaseId ? { firestoreDatabaseId: resolvedDatabaseId } : {}),
  ...(envConfig.VITE_FIREBASE_STORAGE_BUCKET
    ? { storageBucket: envConfig.VITE_FIREBASE_STORAGE_BUCKET }
    : {}),
  ...(envConfig.VITE_FIREBASE_MESSAGING_SENDER_ID
    ? { messagingSenderId: envConfig.VITE_FIREBASE_MESSAGING_SENDER_ID }
    : {}),
  ...(envConfig.VITE_FIREBASE_APP_ID ? { appId: envConfig.VITE_FIREBASE_APP_ID } : {}),
};

export const app = initializeApp(firebaseConfig);
export const auth = getAuth(app);

const provider = new GoogleAuthProvider();
for (const scope of SCOPES) {
  provider.addScope(scope);
}
provider.setCustomParameters({
  prompt: 'select_account',
});

let isSigningIn = false;
let cachedAccessToken: string | null = null;
let cachedFirebaseIdToken: string | null = null;

export function isInAppBrowser(): boolean {
  if (typeof navigator === 'undefined') return false;
  const ua = navigator.userAgent || '';
  return /FBAN|FBAV|FB_IAB|Orca-Android|Messenger|Instagram|WhatsApp|Line\/|MicroMessenger|Snapchat|Twitter|LinkedInApp|ByteLocale|musical_ly|TikTok|\bwv\b/i.test(
    ua
  );
}

export function isMobileDevice(): boolean {
  if (typeof navigator === 'undefined') return false;
  return /Android|webOS|iPhone|iPad|iPod|BlackBerry|IEMobile|Opera Mini/i.test(
    navigator.userAgent || ''
  );
}

export function isEmbeddedIframe(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    return window.self !== window.top;
  } catch {
    return true;
  }
}

async function extractGoogleResult(result: UserCredential): Promise<GoogleAuthResult> {
  const credential = GoogleAuthProvider.credentialFromResult(result);
  const firebaseIdToken = await result.user.getIdToken();
  const accessToken = credential?.accessToken || undefined;

  if (!accessToken && !firebaseIdToken) {
    throw new Error('Could not obtain a verified Google credential. Please try again.');
  }

  const email = result.user.email || '';
  if (!email) {
    throw new Error('No email address returned by Google account.');
  }

  cachedAccessToken = accessToken ?? null;
  cachedFirebaseIdToken = firebaseIdToken;

  return {
    user: result.user,
    accessToken,
    firebaseIdToken,
    email,
    displayName: result.user.displayName || email.split('@')[0],
    photoUrl: result.user.photoURL || undefined,
  };
}

async function isDomainAuthorizedLive(host: string): Promise<boolean> {
  if (!host || !firebaseConfig.apiKey) return false;
  try {
    const res = await fetch(
      `https://identitytoolkit.googleapis.com/v1/projects?key=${encodeURIComponent(firebaseConfig.apiKey)}`
    );
    if (!res.ok) return false;
    const data = (await res.json()) as { authorizedDomains?: string[] };
    const domains = data.authorizedDomains || [];
    const lowerHost = host.toLowerCase();
    return domains.some((d) => {
      const lowerDomain = d.toLowerCase();
      return lowerHost === lowerDomain || lowerHost.endsWith(`.${lowerDomain}`);
    });
  } catch {
    return false;
  }
}

async function formatFirebaseAuthError(error: unknown): Promise<Error> {
  const firebaseErr = error as { code?: string; message?: string };
  const host = typeof window !== 'undefined' ? window.location.hostname : '';

  if (firebaseErr?.code === 'auth/popup-closed-by-user') {
    return new Error('Google sign-in popup was closed before completing verification.');
  }
  if (firebaseErr?.code === 'auth/cancelled-popup-request') {
    return new Error('A Google sign-in popup was already open. Please try again.');
  }
  if (firebaseErr?.code === 'auth/popup-blocked') {
    return new Error(
      'Popup was blocked by your browser. Please allow popups for CareNest or use full-page Gmail redirect.'
    );
  }
  if (firebaseErr?.code === 'auth/unauthorized-domain') {
    const isNowAuthorized = await isDomainAuthorizedLive(host);
    if (isNowAuthorized) {
      return new Error(
        `Domain "${host}" is now authorized in Firebase, but this open tab cached an earlier check. Please refresh the page once and click Verify Gmail again.`
      );
    }
    return new Error(
      `Domain "${host}" is not authorized for Google Sign-In in Firebase Authentication. Add "${host}" under Firebase Console → Authentication → Settings → Authorized domains (or use the CareNest Shared App URL).`
    );
  }
  return new Error(firebaseErr?.message || 'Google sign-in failed. Please try again.');
}

export const initAuth = (
  onAuthSuccess?: (user: User, token: string) => void,
  onAuthFailure?: () => void
) => {
  return onAuthStateChanged(auth, (user: User | null) => {
    if (user) {
      if (cachedAccessToken) {
        if (onAuthSuccess) onAuthSuccess(user, cachedAccessToken);
      } else if (!isSigningIn) {
        cachedAccessToken = null;
        cachedFirebaseIdToken = null;
        if (onAuthFailure) onAuthFailure();
      }
    } else {
      cachedAccessToken = null;
      cachedFirebaseIdToken = null;
      if (onAuthFailure) onAuthFailure();
    }
  });
};

export interface GoogleAuthResult {
  user: User;
  accessToken?: string;
  firebaseIdToken: string;
  email: string;
  displayName: string;
  photoUrl?: string;
}

export async function startGoogleRedirectSignIn(): Promise<void> {
  if (isEmbeddedIframe()) {
    throw new Error(
      'Full-page redirect is not available inside an embedded preview frame. Please open the app link directly in Chrome or Safari.'
    );
  }
  try {
    isSigningIn = true;
    await signInWithRedirect(auth, provider);
  } catch (error: unknown) {
    isSigningIn = false;
    throw await formatFirebaseAuthError(error);
  }
}

export async function consumeGoogleRedirectResult(): Promise<GoogleAuthResult | null> {
  try {
    const result = await getRedirectResult(auth);
    if (!result) return null;
    return await extractGoogleResult(result);
  } catch (error: unknown) {
    throw await formatFirebaseAuthError(error);
  }
}

export const googleSignIn = async (options?: {
  allowRedirectFallback?: boolean;
  onBeforeRedirect?: () => void;
}): Promise<GoogleAuthResult | null> => {
  if (isSigningIn) {
    throw new Error('Google sign-in is already open. Please finish or close the popup window.');
  }

  try {
    isSigningIn = true;
    const result = await signInWithPopup(auth, provider);
    return await extractGoogleResult(result);
  } catch (error: unknown) {
    const firebaseErr = error as { code?: string };
    const shouldRedirectFallback =
      options?.allowRedirectFallback !== false &&
      !isEmbeddedIframe() &&
      (firebaseErr?.code === 'auth/popup-blocked' ||
        firebaseErr?.code === 'auth/operation-not-supported-in-this-environment' ||
        (isMobileDevice() && firebaseErr?.code === 'auth/internal-error'));

    if (shouldRedirectFallback) {
      options?.onBeforeRedirect?.();
      await signInWithRedirect(auth, provider);
      return null;
    }

    throw await formatFirebaseAuthError(error);
  } finally {
    isSigningIn = false;
  }
};

export const getFreshVerifiedTokens = async (): Promise<{
  accessToken?: string;
  firebaseIdToken?: string;
}> => {
  let idToken = cachedFirebaseIdToken || undefined;
  if (auth.currentUser) {
    try {
      idToken = await auth.currentUser.getIdToken();
      cachedFirebaseIdToken = idToken;
    } catch {
      // Keep cached token if refresh fails
    }
  }
  return {
    accessToken: cachedAccessToken || undefined,
    firebaseIdToken: idToken,
  };
};

export const getAccessToken = async (): Promise<string | null> => {
  return cachedAccessToken;
};

export const logoutFirebase = async () => {
  cachedAccessToken = null;
  cachedFirebaseIdToken = null;
  await auth.signOut();
};
