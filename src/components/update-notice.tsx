import { useRouter } from "expo-router";

import { NoticeRow } from "@/components/notice-row";
import { useAppUpdate } from "@/hooks/use-app-update";

/** Says on Beranda that a newer version can be downloaded. */
export function UpdateNotice() {
  const router = useRouter();
  const { available, showNotice, dismissNotice } = useAppUpdate();
  if (!available || !showNotice) return null;

  return (
    <NoticeRow
      icon="download"
      text={`Kaloop ${available.version} tersedia`}
      closeLabel="Tutup kabar versi baru"
      onPress={() => router.push("/app-update")}
      onClose={() => void dismissNotice()}
    />
  );
}
