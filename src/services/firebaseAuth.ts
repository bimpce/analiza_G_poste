import { initializeApp } from 'firebase/app';
import {
  getAuth,
  signInWithPopup,
  GoogleAuthProvider,
  onAuthStateChanged,
  type User,
} from 'firebase/auth';
import firebaseConfig from '../../firebase-applet-config.json';

// Minimum required Google Workspace scope (least privilege: metadata headers & labels only, no email body)
export const SCOPES = ['https://www.googleapis.com/auth/gmail.metadata'];

const app = initializeApp(firebaseConfig);
const auth = getAuth(app);

const provider = new GoogleAuthProvider();
for (const scope of SCOPES) {
  provider.addScope(scope);
}

// Guard flag to avoid clearing auth state while popup sign-in is in progress
let isSigningIn = false;

// Strictly in-memory OAuth access token cache (never written to localStorage or sessionStorage)
let cachedAccessToken: string | null = null;

export const initAuth = (
  onAuthSuccess?: (user: User, token: string) => void,
  onAuthFailure?: () => void
) => {
  return onAuthStateChanged(auth, (user: User | null) => {
    if (user) {
      if (cachedAccessToken) {
        onAuthSuccess?.(user, cachedAccessToken);
      } else if (!isSigningIn) {
        cachedAccessToken = null;
        onAuthFailure?.();
      }
    } else {
      cachedAccessToken = null;
      onAuthFailure?.();
    }
  });
};

export const googleSignIn = async (options?: {
  promptSelectAccount?: boolean;
}): Promise<{ user: User; accessToken: string }> => {
  try {
    isSigningIn = true;
    const signInProvider = new GoogleAuthProvider();
    for (const scope of SCOPES) {
      signInProvider.addScope(scope);
    }
    if (options?.promptSelectAccount) {
      signInProvider.setCustomParameters({ prompt: 'select_account' });
    }

    const result = await signInWithPopup(auth, signInProvider);
    const credential = GoogleAuthProvider.credentialFromResult(result);
    if (!credential?.accessToken) {
      throw new Error(
        'Dostopnega žetona za Gmail ni bilo mogoče pridobiti. Poskusi se ponovno prijaviti in potrdi dovoljenje za Gmail.'
      );
    }

    cachedAccessToken = credential.accessToken;
    return { user: result.user, accessToken: cachedAccessToken };
  } finally {
    isSigningIn = false;
  }
};

export const getAccessToken = (): string | null => {
  return cachedAccessToken;
};

export const clearAccessToken = (): void => {
  cachedAccessToken = null;
};

export const logout = async (): Promise<void> => {
  cachedAccessToken = null;
  await auth.signOut();
};

export type { User };
