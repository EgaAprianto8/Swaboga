import { useRouter } from "expo-router";

import { NoticeRow } from "@/components/notice-row";
import { useSwaboga } from "@/hooks/use-swaboga-store";
import { describeReview } from "@/utils/target-review";

/** Says on Beranda that the weight does not follow the forecast. */
export function ReviewNotice() {
  const router = useRouter();
  const { profile, targetReview, showReviewNotice, dismissReviewNotice } =
    useSwaboga();
  if (!profile || !targetReview || !showReviewNotice) return null;

  return (
    <NoticeRow
      icon="chart"
      text={describeReview(profile.goal, targetReview)}
      closeLabel="Tutup kabar evaluasi target"
      onPress={() => router.push("/target-review")}
      onClose={() => void dismissReviewNotice()}
    />
  );
}
