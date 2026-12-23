import { useTodayKey } from "@/hooks/use-current-time";
import { useSwaboga } from "@/hooks/use-swaboga-store";
import type { MealType } from "@/types/nutrition";
import { formatDisplayDate } from "@/utils/date";
import { MEAL_OPTIONS } from "@/utils/nutrition";

/**
 * Names where a food is about to be logged, such as "camilan". The day is added
 * when it is not today, so nothing lands on another date unnoticed.
 */
export function useLogTarget(mealType: MealType): string {
  const { selectedDate } = useSwaboga();
  const todayKey = useTodayKey();
  const meal =
    MEAL_OPTIONS.find((option) => option.value === mealType)?.label ?? "catatan";
  const label = meal.toLowerCase();
  return selectedDate === todayKey
    ? label
    : `${label}, ${formatDisplayDate(selectedDate, todayKey)}`;
}
