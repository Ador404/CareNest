import { initializeApp } from 'firebase/app';
import {
  getAuth,
  GoogleAuthProvider,
  onAuthStateChanged,
  signInWithPopup,
  type User,
} from 'firebase/auth';
import firebaseConfig from '../firebase-applet-config.json';

export const SCOPES = [
  'https://www.googleapis.com/auth/userinfo.email',
  'https://www.googleapis.com/auth/userinfo.profile',
];

const app = initializeApp(firebaseConfig);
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

export const googleSignIn = async (): Promise<GoogleAuthResult> => {
  if (isSigningIn) {
    throw new Error('Google sign-in is already open. Please finish or close the popup window.');
  }

  try {
    isSigningIn = true;
    const result = await signInWithPopup(auth, provider);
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
  } catch (error: unknown) {
    const firebaseErr = error as { code?: string; message?: string };
    if (firebaseErr?.code === 'auth/popup-closed-by-user') {
      throw new Error('Google sign-in popup was closed before completing verification.');
    }
    if (firebaseErr?.code === 'auth/cancelled-popup-request') {
      throw new Error('A Google sign-in popup was already open. Please click Verify Gmail again.');
    }
    if (firebaseErr?.code === 'auth/popup-blocked') {
      throw new Error(
        'Popup was blocked by your browser. Please allow popups for CareNest and click Verify Gmail again.'
      );
    }
    if (firebaseErr?.code === 'auth/unauthorized-domain') {
      throw new Error(
        'This domain is not authorized for Google Sign-In. Please open the app from its CareNest URL.'
      );
    }
    throw new Error(firebaseErr?.message || 'Google sign-in failed. Please try again.');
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
