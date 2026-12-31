import { initializeApp, getApps, getApp } from 'firebase/app';
import {
  getAuth,
  GoogleAuthProvider,
  signInWithPopup,
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
  sendPasswordResetEmail,
  sendEmailVerification,
  updateProfile,
  updatePassword,
  reauthenticateWithCredential,
  EmailAuthProvider,
  signOut,
  type User,
} from 'firebase/auth';
import {
  getFirestore,
  doc,
  getDoc,
  setDoc,
  getDocFromServer,
  serverTimestamp,
} from 'firebase/firestore';
import firebaseConfig from '../../firebase-applet-config.json';

const app = getApps().length ? getApp() : initializeApp(firebaseConfig);

// Always bind to the named Firestore database ID from firebase-applet-config.json
export const db =
  firebaseConfig.firestoreDatabaseId && firebaseConfig.firestoreDatabaseId !== '(default)'
    ? getFirestore(app, firebaseConfig.firestoreDatabaseId)
    : getFirestore(app);

export const auth = getAuth(app);
export const googleProvider = new GoogleAuthProvider();
googleProvider.setCustomParameters({ prompt: 'select_account' });

export type AppUser = User;

export const ADMIN_EMAILS = [
  'nextraai.team@gmail.com',
  'codewrites.kpdev@gmail.com',
  'roohanidard@gmail.com',
  'codewrite.kpdev@gmail.com',
];

export function isUserAdmin(email?: string | null, emailVerified?: boolean): boolean {
  if (!email) return false;
  if (emailVerified === false) return false;
  return ADMIN_EMAILS.includes(email.trim().toLowerCase());
}

export function isUserEmailVerified(user?: User | null): boolean {
  return Boolean(user?.emailVerified);
}

export function isEmailPasswordUser(user?: User | null): boolean {
  if (!user) return false;
  return user.providerData?.some((p) => p.providerId === 'password') ?? false;
}

export function getUserDisplayName(user?: User | null): string {
  if (!user) return '';
  return user.displayName || user.email?.split('@')[0] || '';
}

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  };
}

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null,
): never {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
      tenantId: auth.currentUser?.tenantId,
      providerInfo:
        auth.currentUser?.providerData?.map((provider) => ({
          providerId: provider.providerId,
          email: provider.email,
        })) || [],
    },
    operationType,
    path,
  };
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

export async function testFirestoreConnection(): Promise<void> {
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
  } catch (error) {
    if (error instanceof Error && error.message.includes('the client is offline')) {
      console.error('Please check your Firebase configuration.');
    }
  }
}

export async function getAccessToken(user?: User | null): Promise<string | null> {
  const active = user ?? auth.currentUser;
  if (!active) return null;
  try {
    return await active.getIdToken();
  } catch {
    return null;
  }
}

export function formatAuthError(error: unknown): string {
  const code =
    typeof error === 'object' && error !== null && 'code' in error
      ? String((error as { code?: unknown }).code || '')
      : '';
  const msg = error instanceof Error ? error.message : String(error || '');
  const lower = `${code} ${msg}`.toLowerCase();

  if (lower.includes('popup-closed-by-user')) {
    return 'Sign-in popup was closed before completing. Please try again or use Email & Password.';
  }
  if (lower.includes('popup-blocked')) {
    return 'Browser blocked the Google sign-in popup. Allow popups for this site or use Email & Password.';
  }
  if (lower.includes('unauthorized-domain')) {
    return 'This domain is not yet authorized in Firebase Auth. Please add it under Authentication → Settings → Authorized domains.';
  }
  if (lower.includes('operation-not-allowed')) {
    return 'This sign-in method is disabled in Firebase Console. Enable it under Authentication → Sign-in method.';
  }
  if (lower.includes('invalid-credential') || lower.includes('wrong-password') || lower.includes('user-not-found')) {
    return 'Invalid email address or password. Please check your details and try again.';
  }
  if (lower.includes('email-already-in-use')) {
    return 'An account already exists with this email. Please sign in instead.';
  }
  if (lower.includes('weak-password')) {
    return 'Please choose a stronger password (at least 6–8 characters).';
  }
  if (lower.includes('invalid-email')) {
    return 'Please enter a valid email address.';
  }
  if (lower.includes('too-many-requests')) {
    return 'Too many attempts. Please wait a minute and try again.';
  }
  if (lower.includes('requires-recent-login')) {
    return 'Please sign out and sign in again before changing your password.';
  }
  if (lower.includes('network-request-failed')) {
    return 'Network error while connecting to Firebase. Please check your internet connection.';
  }
  return msg || 'Authentication failed. Please try again.';
}

async function ensureUserProfileDoc(user: User, displayNameOverride?: string): Promise<void> {
  try {
    const userRef = doc(db, 'users', user.uid);
    const snap = await getDoc(userRef);
    const displayName = (displayNameOverride || user.displayName || user.email?.split('@')[0] || 'Client').trim().slice(0, 120);
    const email = (user.email || '').trim().slice(0, 160);
    if (!snap.exists()) {
      await setDoc(userRef, {
        uid: user.uid,
        displayName: displayName || 'Client',
        email: email || 'user@example.com',
        ...(user.photoURL && user.photoURL.length <= 400000 ? { photoUrl: user.photoURL } : {}),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
  } catch (err) {
    // Non-blocking: profile sync must never break login
    console.warn('[auth] profile bootstrap warning:', err);
  }
}

export async function signInWithGoogle(): Promise<{ user: User | null; error: string | null }> {
  try {
    const cred = await signInWithPopup(auth, googleProvider);
    await ensureUserProfileDoc(cred.user);
    return { user: cred.user, error: null };
  } catch (error) {
    return { user: null, error: formatAuthError(error) };
  }
}

export async function signInWithEmail(
  email: string,
  password: string,
): Promise<{ user: User | null; error: string | null }> {
  try {
    const cred = await signInWithEmailAndPassword(auth, email.trim(), password);
    await ensureUserProfileDoc(cred.user);
    return { user: cred.user, error: null };
  } catch (error) {
    return { user: null, error: formatAuthError(error) };
  }
}

export async function signUpWithEmail(opts: {
  email: string;
  password: string;
  displayName?: string;
}): Promise<{ user: User | null; needsVerification?: boolean; error: string | null }> {
  try {
    const cred = await createUserWithEmailAndPassword(auth, opts.email.trim(), opts.password);
    const cleanName = (opts.displayName || '').trim().slice(0, 120);
    if (cleanName) {
      await updateProfile(cred.user, { displayName: cleanName }).catch(() => {});
    }
    await ensureUserProfileDoc(cred.user, cleanName);
    await sendEmailVerification(cred.user).catch(() => {});
    return { user: cred.user, needsVerification: !cred.user.emailVerified, error: null };
  } catch (error) {
    return { user: null, error: formatAuthError(error) };
  }
}

export async function sendResetPasswordEmail(email: string): Promise<{ ok: boolean; error: string | null }> {
  try {
    await sendPasswordResetEmail(auth, email.trim());
    return { ok: true, error: null };
  } catch (error) {
    return { ok: false, error: formatAuthError(error) };
  }
}

export async function changeCurrentUserPassword(
  currentPassword: string,
  newPassword: string,
): Promise<{ ok: boolean; error: string | null }> {
  const user = auth.currentUser;
  if (!user || !user.email) {
    return { ok: false, error: 'Please sign in first before changing your password.' };
  }
  try {
    const credential = EmailAuthProvider.credential(user.email, currentPassword);
    await reauthenticateWithCredential(user, credential);
    await updatePassword(user, newPassword);
    return { ok: true, error: null };
  } catch (error) {
    return { ok: false, error: formatAuthError(error) };
  }
}

export async function signOutUser(): Promise<void> {
  await signOut(auth);
}
