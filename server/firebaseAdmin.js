import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { initializeApp, getApps, getApp, cert } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';
import { getFirestore, FieldValue } from 'firebase-admin/firestore';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

function loadAppletConfig() {
  try {
    const cfgPath = path.resolve(__dirname, '..', 'firebase-applet-config.json');
    if (fs.existsSync(cfgPath)) {
      return JSON.parse(fs.readFileSync(cfgPath, 'utf8'));
    }
  } catch {
    // ignore missing config
  }
  return {};
}

const appletConfig = loadAppletConfig();

function parseServiceAccountFromEnv() {
  const raw = process.env.FIREBASE_SERVICE_ACCOUNT_JSON?.trim();
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw);
    if (parsed && typeof parsed === 'object' && parsed.private_key && parsed.client_email) {
      return {
        ...parsed,
        private_key: String(parsed.private_key).replace(/\\n/g, '\n'),
      };
    }
  } catch (err) {
    console.error('[firebaseAdmin] Invalid FIREBASE_SERVICE_ACCOUNT_JSON:', err instanceof Error ? err.message : err);
  }
  return null;
}

export function getConfiguredDatabaseId() {
  const envDb = process.env.FIREBASE_DATABASE_ID?.trim();
  if (envDb) return envDb;
  if (appletConfig.firestoreDatabaseId && appletConfig.firestoreDatabaseId !== '(default)') {
    return String(appletConfig.firestoreDatabaseId);
  }
  return '';
}

export function isFirebaseAdminConfigured() {
  return Boolean(parseServiceAccountFromEnv());
}

export function isDatabaseIdConfigured() {
  return Boolean(getConfiguredDatabaseId());
}

let cachedAdminApp = null;
let cachedAdminAuth = null;
let cachedAdminDb = null;

function ensureAdminApp() {
  if (cachedAdminApp) return cachedAdminApp;
  const serviceAccount = parseServiceAccountFromEnv();
  if (!serviceAccount) {
    throw new Error('FIREBASE_SERVICE_ACCOUNT_JSON is not configured on the server.');
  }
  const existing = getApps().find((a) => a.name === 'nextra-admin');
  if (existing) {
    cachedAdminApp = existing;
  } else {
    cachedAdminApp = initializeApp(
      {
        credential: cert(serviceAccount),
        projectId: serviceAccount.project_id || appletConfig.projectId || undefined,
      },
      'nextra-admin',
    );
  }
  return cachedAdminApp;
}

export function getAdminAuth() {
  if (!cachedAdminAuth) {
    cachedAdminAuth = getAuth(ensureAdminApp());
  }
  return cachedAdminAuth;
}

export function getAdminDb() {
  if (!cachedAdminDb) {
    const app = ensureAdminApp();
    const databaseId = getConfiguredDatabaseId();
    cachedAdminDb =
      databaseId && databaseId !== '(default)'
        ? getFirestore(app, databaseId)
        : getFirestore(app);
  }
  return cachedAdminDb;
}

export { FieldValue };

/**
 * Verifies a Firebase ID token from an Authorization: Bearer <token> header.
 * Uses Admin SDK when configured, otherwise safely falls back to Firebase Identity Toolkit REST lookup
 * using only the public client apiKey from firebase-applet-config.json.
 */
export async function verifyFirebaseBearerToken(authHeader) {
  const match = /^Bearer\s+(.+)$/i.exec(String(authHeader || ''));
  if (!match) return null;
  const idToken = match[1].trim();
  if (!idToken || idToken.length < 20) return null;

  if (isFirebaseAdminConfigured()) {
    try {
      const decoded = await getAdminAuth().verifyIdToken(idToken);
      if (!decoded?.email) return null;
      return {
        uid: decoded.uid,
        email: String(decoded.email).trim().toLowerCase(),
        emailVerified: Boolean(decoded.email_verified),
      };
    } catch {
      return null;
    }
  }

  // Fallback for preview/environments without service account JSON: verify via public Identity Toolkit REST API
  const apiKey = appletConfig.apiKey;
  if (!apiKey) return null;
  try {
    const resp = await fetch(`https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=${encodeURIComponent(apiKey)}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ idToken }),
    });
    if (!resp.ok) return null;
    const data = await resp.json();
    const user = data?.users?.[0];
    if (!user?.email) return null;
    return {
      uid: String(user.localId || ''),
      email: String(user.email).trim().toLowerCase(),
      emailVerified: Boolean(user.emailVerified),
    };
  } catch {
    return null;
  }
}

export function getPublicProjectInfo() {
  return {
    projectId: appletConfig.projectId || '',
    databaseId: getConfiguredDatabaseId() || '(default)',
  };
}
