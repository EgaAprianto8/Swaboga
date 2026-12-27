import {
  type BackupTables,
  diffBackup,
  hashParts,
  joinBackup,
  MAIN_PART,
  readMainPart,
  splitBackup,
} from "./backup";

/** What this phone knows about the backup in the account. */
export interface BackupLink {
  uid: string;
  deviceId: string;
  /** False until the user has chosen what to do with an existing backup. */
  linked: boolean;
  /** Version of the main part that this phone last saw, null when none exists. */
  revision: string | null;
  hashes: Record<string, string>;
  lastBackupAt: number | null;
}

export interface RemoteBackup {
  /** Also names the version, so that one can be replaced and no other. */
  savedAt: string;
}

interface RemotePart {
  id: string;
  payload: string;
  updateTime: string;
}

interface BackupEngineDeps {
  list: () => Promise<RemotePart[]>;
  /** Saves all changes or none, and resolves to the new version. */
  commit: (changes: {
    upload: Record<string, string>;
    remove: string[];
    guard?: { id: string; updateTime: string | null };
  }) => Promise<string>;
  isConflict: (error: unknown) => boolean;
  exportTables: () => Promise<BackupTables>;
  importTables: (tables: BackupTables) => Promise<void>;
  readLink: () => Promise<BackupLink | null>;
  writeLink: (link: BackupLink) => Promise<void>;
  /** Stays the same on this phone and is never copied to another one. */
  getDeviceId: () => Promise<string>;
  now: () => number;
}

export function createBackupEngine(deps: BackupEngineDeps) {
  // One job at a time, so a backup never runs in the middle of a restore.
  let queue: Promise<unknown> = Promise.resolve();
  const inOrder = <T>(job: () => Promise<T>): Promise<T> => {
    const result = queue.then(job, job);
    queue = result.catch(() => {});
    return result;
  };

  const requireLink = async (): Promise<BackupLink> => {
    const link = await deps.readLink();
    if (!link) throw new Error("Masuk dengan Google dulu.");
    return link;
  };

  const findMain = (parts: RemotePart[]) =>
    parts.find((part) => part.id === MAIN_PART) ?? null;

  /**
   * Makes the account hold exactly this phone's data. Refused when the backup
   * there is not the one named by `expected`.
   */
  const uploadAll = async (
    link: BackupLink,
    remote: RemotePart[],
    expected: string | null
  ): Promise<void> => {
    const parts = splitBackup(await deps.exportTables(), link.deviceId);
    const revision = await deps.commit({
      upload: parts,
      remove: remote.map((part) => part.id).filter((id) => !(id in parts)),
      guard: { id: MAIN_PART, updateTime: expected },
    });
    await deps.writeLink({
      ...link,
      linked: true,
      revision,
      hashes: hashParts(parts),
      lastBackupAt: deps.now(),
    });
  };

  return {
    /** Starts using an account. An existing backup waits for the user's choice. */
    link: (uid: string) =>
      inOrder(async () => {
        const previous = await deps.readLink();
        const deviceId = await deps.getDeviceId();
        const isSameLink =
          previous?.uid === uid && previous.deviceId === deviceId;
        if (isSameLink && previous.linked) return;
        const link: BackupLink = {
          uid,
          deviceId,
          linked: false,
          revision: null,
          hashes: {},
          lastBackupAt: null,
        };
        await deps.writeLink(link);
        const remote = await deps.list();
        if (!findMain(remote)) await uploadAll(link, remote, null);
      }),

    find: () =>
      inOrder(async (): Promise<RemoteBackup | null> => {
        const main = findMain(await deps.list());
        return main ? { savedAt: main.updateTime } : null;
      }),

    /** Resolves to false when there was nothing new to save. */
    backUp: () =>
      inOrder(async () => {
        const link = await requireLink();
        if (!link.linked) return false;
        const parts = splitBackup(await deps.exportTables(), link.deviceId);
        const changes = diffBackup(parts, link.hashes);
        if (!changes) {
          await deps.writeLink({ ...link, lastBackupAt: deps.now() });
          return false;
        }
        try {
          const revision = await deps.commit({
            ...changes,
            guard: { id: MAIN_PART, updateTime: link.revision },
          });
          await deps.writeLink({
            ...link,
            revision,
            hashes: hashParts(parts),
            lastBackupAt: deps.now(),
          });
        } catch (error) {
          if (!deps.isConflict(error)) throw error;
          const remote = await deps.list();
          const main = findMain(remote);
          if (main && readMainPart(main.payload).deviceId === link.deviceId) {
            // An earlier upload arrived but its answer was lost.
            await uploadAll(link, remote, main.updateTime);
          } else {
            // Another phone saved its data, so the user has to choose again.
            await deps.writeLink({ ...link, linked: false });
            throw error;
          }
        }
        return true;
      }),

    /** Replaces the backup that the user saw, or none, with this phone's data. */
    replace: (seen: RemoteBackup | null) =>
      inOrder(async () =>
        uploadAll(await requireLink(), await deps.list(), seen?.savedAt ?? null)
      ),

    /** Replaces this phone's data with the account's backup. */
    restore: () =>
      inOrder(async () => {
        const link = await requireLink();
        const remote = await deps.list();
        const main = findMain(remote);
        if (!main) throw new Error("Belum ada cadangan di akun ini.");
        const parts = Object.fromEntries(
          remote.map((part) => [part.id, part.payload])
        );
        await deps.importTables(joinBackup(parts));
        await deps.writeLink({
          ...link,
          linked: true,
          revision: main.updateTime,
          hashes: hashParts(parts),
          lastBackupAt: Date.parse(main.updateTime),
        });
      }),

    removeAll: () =>
      inOrder(async () => {
        const link = await requireLink();
        await deps.writeLink({ ...link, linked: false });
        const remote = await deps.list();
        if (remote.length > 0) {
          await deps.commit({
            upload: {},
            remove: remote.map((part) => part.id),
          });
        }
      }),
  };
}
