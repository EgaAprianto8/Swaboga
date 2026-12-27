import React, {
  createContext,
  use,
  useCallback,
  useEffect,
  useMemo,
  useState,
} from "react";
import { AppState } from "react-native";

import { useSwaboga } from "@/hooks/use-swaboga-store";
import {
  backUpNow,
  CLOUD_BACKUP_SUPPORTED,
  type CloudBackupState,
  isOfflineError,
  readCloudBackupState,
} from "@/services/cloud-backup";

interface CloudBackupContextValue extends CloudBackupState {
  /** Why the last automatic backup was refused. Being offline does not count. */
  problem: string | null;
  /** Runs a backup action, then shows its result everywhere. */
  run: <T>(action: () => Promise<T>) => Promise<T>;
}

const CloudBackupContext = createContext<CloudBackupContextValue | null>(null);

export function CloudBackupProvider({
  children,
}: {
  children: React.ReactNode;
}) {
  const { status } = useSwaboga();
  const [state, setState] = useState<CloudBackupState>({
    email: null,
    linked: false,
    lastBackupAt: null,
  });

  const [problem, setProblem] = useState<string | null>(null);

  const run = useCallback(async <T,>(action: () => Promise<T>) => {
    try {
      const result = await action();
      setProblem(null);
      return result;
    } finally {
      // A failed action can also change the state, such as a session that ended.
      setState(await readCloudBackupState());
    }
  }, []);

  // Saves when the app opens and when it is left. Only changed parts are sent.
  useEffect(() => {
    if (!CLOUD_BACKUP_SUPPORTED || status !== "ready") return;
    const backUpIfLinked = () => {
      run(async () => {
        const { linked } = await readCloudBackupState();
        if (linked) await backUpNow();
      }).catch((err) => {
        // Offline: the next opening or closing tries again.
        if (isOfflineError(err)) return;
        setProblem(err instanceof Error ? err.message : "Cadangan gagal.");
      });
    };
    backUpIfLinked();
    const sub = AppState.addEventListener("change", (next) => {
      if (next !== "inactive") backUpIfLinked();
    });
    return () => sub.remove();
  }, [run, status]);

  const value = useMemo(() => ({ ...state, problem, run }), [problem, run, state]);
  return <CloudBackupContext value={value}>{children}</CloudBackupContext>;
}

export function useCloudBackup(): CloudBackupContextValue {
  const ctx = use(CloudBackupContext);
  if (!ctx) {
    throw new Error(
      "useCloudBackup harus dipanggil di dalam CloudBackupProvider."
    );
  }
  return ctx;
}
