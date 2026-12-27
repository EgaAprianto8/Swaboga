import * as Crypto from "expo-crypto";
import * as SecureStore from "expo-secure-store";
import { Platform } from "react-native";

import { exportTables, getSwabogaRepository, importTables } from "@/db/repository";
import {
  createFirebaseClient,
  FirebaseError,
  type FirebaseTokens,
} from "@/services/firebase";
import { FIREBASE_CONFIG } from "@/services/firebase-config";
import { forgetGoogleAccount, pickGoogleAccount } from "@/services/google-account";
import { syncDeviceMealReminders } from "@/services/meal-reminders";
import {
  createBackupEngine,
  type BackupLink,
  type RemoteBackup,
} from "@/utils/backup-engine";
import {
  parseReminderSettings,
  REMINDER_SETTINGS_STORAGE_KEY,
} from "@/utils/reminders";

const SESSION_KEY = "kaloop_google_session";
const DEVICE_KEY = "kaloop_device_id";
const LINK_KEY = "kaloop_cloud_backup";

/** Sign-in is set up for the Android app only. */
export const CLOUD_BACKUP_SUPPORTED =
  Platform.OS === "android" && FIREBASE_CONFIG !== null;

interface Session {
  uid: string;
  email: string;
  refreshToken: string;
}

export interface CloudBackupState {
  email: string | null;
  /** False until the user has chosen what to do with an existing backup. */
  linked: boolean;
  lastBackupAt: number | null;
}

const client = FIREBASE_CONFIG ? createFirebaseClient(FIREBASE_CONFIG) : null;
let tokens: FirebaseTokens | null = null;

function requireClient() {
  if (!client) throw new Error("Cadangan belum disiapkan di versi ini.");
  return client;
}

async function readSession(): Promise<Session | null> {
  const raw = await SecureStore.getItemAsync(SESSION_KEY);
  return raw ? (JSON.parse(raw) as Session) : null;
}

async function getDeviceId(): Promise<string> {
  const saved = await SecureStore.getItemAsync(DEVICE_KEY);
  if (saved) return saved;
  const created = Crypto.randomUUID();
  await SecureStore.setItemAsync(DEVICE_KEY, created);
  return created;
}

async function readLink(): Promise<BackupLink | null> {
  const repository = await getSwabogaRepository();
  const raw = await repository.getSetting(LINK_KEY);
  return raw ? (JSON.parse(raw) as BackupLink) : null;
}

async function writeLink(link: BackupLink | null): Promise<void> {
  const repository = await getSwabogaRepository();
  await repository.setSetting(LINK_KEY, JSON.stringify(link));
}

export function isOfflineError(error: unknown): boolean {
  return error instanceof FirebaseError && error.kind === "network";
}

async function clearSession(): Promise<void> {
  tokens = null;
  await SecureStore.deleteItemAsync(SESSION_KEY);
}

async function getAccess(): Promise<{ uid: string; idToken: string }> {
  const session = await readSession();
  if (!session) throw new FirebaseError("signed-out", "Masuk lagi dengan Google.");
  if (!tokens || tokens.uid !== session.uid || tokens.expiresAt <= Date.now()) {
    try {
      tokens = await requireClient().refresh(session.refreshToken);
    } catch (error) {
      if (error instanceof FirebaseError && error.kind === "signed-out") {
        await clearSession();
      }
      throw error;
    }
    if (tokens.refreshToken !== session.refreshToken) {
      await SecureStore.setItemAsync(
        SESSION_KEY,
        JSON.stringify({ ...session, refreshToken: tokens.refreshToken })
      );
    }
  }
  return { uid: tokens.uid, idToken: tokens.idToken };
}

const engine = createBackupEngine({
  async list() {
    const { uid, idToken } = await getAccess();
    return requireClient().listDocuments(uid, idToken);
  },
  async commit(changes) {
    const { uid, idToken } = await getAccess();
    return requireClient().commit(uid, idToken, changes);
  },
  isConflict: (error) =>
    error instanceof FirebaseError && error.kind === "conflict",
  exportTables,
  importTables,
  readLink,
  writeLink,
  getDeviceId,
  now: () => Date.now(),
});

export async function readCloudBackupState(): Promise<CloudBackupState> {
  const [session, link] = await Promise.all([readSession(), readLink()]);
  const linked = Boolean(session && link?.uid === session.uid && link.linked);
  return {
    email: session?.email ?? null,
    linked,
    lastBackupAt: linked ? (link?.lastBackupAt ?? null) : null,
  };
}

async function openGoogleSession(): Promise<Session | null> {
  const { webClientId } = FIREBASE_CONFIG ?? {};
  if (!webClientId) throw new Error("Cadangan belum disiapkan di versi ini.");
  const account = await pickGoogleAccount(webClientId);
  if (!account) return null;
  const next = await requireClient().signInWithGoogle(
    account.idToken,
    account.rawNonce
  );
  tokens = next;
  return { uid: next.uid, email: account.email, refreshToken: next.refreshToken };
}

/** Resolves to false when the user closes Google's sheet. */
export async function signIn(): Promise<boolean> {
  const session = await openGoogleSession();
  if (!session) return false;
  await SecureStore.setItemAsync(SESSION_KEY, JSON.stringify(session));
  await engine.link(session.uid);
  return true;
}

export const findBackup = (): Promise<RemoteBackup | null> => engine.find();
export const replaceBackup = (seen: RemoteBackup | null): Promise<void> =>
  engine.replace(seen);
export const backUpNow = (): Promise<boolean> => engine.backUp();

export async function restoreBackup(): Promise<void> {
  await engine.restore();
  const repository = await getSwabogaRepository();
  const reminders = await repository.getSetting(REMINDER_SETTINGS_STORAGE_KEY);
  // Android keeps its own schedule, which still has the old times.
  await syncDeviceMealReminders(parseReminderSettings(reminders)).catch(() => {});
}

/** The backup stays in the account. */
export async function signOut(): Promise<void> {
  await clearSession();
  await writeLink(null);
  await forgetGoogleAccount();
}

/**
 * Removes the backup and the Kaloop account. Google asks for the account again,
 * because Firebase deletes an account only right after sign-in.
 */
export async function deleteCloudAccount(): Promise<boolean> {
  const current = await readSession();
  const confirmed = await openGoogleSession();
  if (!confirmed) return false;
  if (confirmed.uid !== current?.uid) {
    tokens = null;
    throw new Error("Pilih akun Google yang sama untuk menghapusnya.");
  }
  await engine.removeAll();
  const { idToken } = await getAccess();
  await requireClient().deleteAccount(idToken);
  await signOut();
  return true;
}
