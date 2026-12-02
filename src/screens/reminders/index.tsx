import { useRouter } from "expo-router";
import { useEffect, useState } from "react";
import {
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  TextInput,
  View,
} from "react-native";

import { Button } from "@/components/button";
import { PlatformIcon } from "@/components/platform-icon";
import { SubScreenHeader } from "@/components/sub-screen-header";
import { NotificationVisualCard } from "@/components/swaboga-widget-preview";
import { ThemedText } from "@/components/themed-text";
import { useSwaboga } from "@/hooks/use-swaboga-store";
import { useAppTheme } from "@/hooks/use-theme-mode";
import { useToast } from "@/hooks/use-toast";
import { sendTestMealNotification } from "@/services/meal-reminders";
import { radius, spacing } from "@/theme";
import type { MealReminderSchedule, ReminderSlotId } from "@/types/nutrition";
import { triggerSelectionHaptic, triggerSuccessHaptic } from "@/utils/haptics";
import { parseManualHourMinute } from "@/utils/reminders";

export function RemindersScreen() {
  const router = useRouter();
  const { palette } = useAppTheme();
  const { showToast } = useToast();
  const {
    reminderSettings,
    todayReminderItems,
    widgetSnapshot,
    updateReminderSettings,
  } = useSwaboga();

  const [busy, setBusy] = useState(false);
  const [selectedNotifSlotId, setSelectedNotifSlotId] =
    useState<ReminderSlotId>("lunch");

  const applyReminderChange = async (
    nextSettings: typeof reminderSettings,
    requestPermission = false
  ) => {
    setBusy(true);
    try {
      const result = await updateReminderSettings(
        nextSettings,
        requestPermission
      );
      showToast(result.message, "info");
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : "Gagal memperbarui pengingat.",
        "error"
      );
    } finally {
      setBusy(false);
    }
  };

  const handleMasterToggle = (enabled: boolean) => {
    triggerSelectionHaptic();
    void applyReminderChange({ ...reminderSettings, enabled }, enabled);
  };

  const handleSlotToggle = (id: ReminderSlotId, enabled: boolean) => {
    triggerSelectionHaptic();
    const schedules = reminderSettings.schedules.map((slot) =>
      slot.id === id ? { ...slot, enabled } : slot
    );
    void applyReminderChange(
      {
        enabled: enabled ? true : reminderSettings.enabled,
        schedules,
      },
      enabled
    );
  };

  const handleCommitManualTime = (
    id: ReminderSlotId,
    hourRaw: string,
    minuteRaw: string
  ) => {
    const target = reminderSettings.schedules.find((s) => s.id === id);
    if (!target) return;
    const nextTime = parseManualHourMinute(
      hourRaw,
      minuteRaw,
      target.hour,
      target.minute
    );
    if (nextTime.hour === target.hour && nextTime.minute === target.minute) {
      return;
    }
    const schedules = reminderSettings.schedules.map((slot) =>
      slot.id === id
        ? { ...slot, hour: nextTime.hour, minute: nextTime.minute }
        : slot
    );
    triggerSelectionHaptic();
    void applyReminderChange(
      { ...reminderSettings, schedules },
      reminderSettings.enabled
    );
  };

  const handleTestNotification = async () => {
    setBusy(true);
    try {
      const msg = await sendTestMealNotification();
      triggerSuccessHaptic();
      showToast(msg, "success");
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : "Gagal mengirim notifikasi.",
        "error"
      );
    } finally {
      setBusy(false);
    }
  };

  const activePreviewSchedule =
    reminderSettings.schedules.find((s) => s.id === selectedNotifSlotId) ??
    reminderSettings.schedules[0];

  return (
    <View style={[styles.screenRoot, { backgroundColor: palette.bg }]}>
      <SubScreenHeader
        title="Pengingat Makan"
        subtitle="Pratinjau notifikasi & jadwal harian"
      />

      <ScrollView
        keyboardShouldPersistTaps="handled"
        style={styles.flexOne}
        contentContainerStyle={styles.container}
      >
        <View
          style={[
            styles.card,
            {
              backgroundColor: palette.surface,
              borderColor: palette.border,
            },
          ]}
        >
          <View style={styles.rowBetween}>
            <ThemedText variant="headline">Pengingat Makan & Air</ThemedText>
            <Switch
              accessibilityLabel="Aktifkan semua pengingat jadwal makan"
              disabled={busy}
              value={reminderSettings.enabled}
              onValueChange={handleMasterToggle}
              trackColor={{ false: palette.track, true: palette.accent }}
              thumbColor={palette.surface}
            />
          </View>

          <View style={styles.chipWrap}>
            {reminderSettings.schedules.map((slot) => {
              const active = selectedNotifSlotId === slot.id;
              return (
                <Pressable
                  key={slot.id}
                  onPress={() => {
                    triggerSelectionHaptic();
                    setSelectedNotifSlotId(slot.id);
                  }}
                  style={[
                    styles.filterChip,
                    {
                      backgroundColor: active
                        ? palette.surfaceElevated
                        : palette.bg,
                      borderColor: active ? palette.text : palette.border,
                    },
                  ]}
                >
                  <ThemedText
                    variant="caption"
                    style={{
                      color: active ? palette.text : palette.textMuted,
                      fontWeight: active ? "700" : "500",
                    }}
                  >
                    {slot.label}
                  </ThemedText>
                </Pressable>
              );
            })}
          </View>

          <NotificationVisualCard
            schedule={activePreviewSchedule}
            snapshot={widgetSnapshot}
          />

          <View style={styles.slotList}>
            {todayReminderItems.map(({ schedule, isDueNow, isCompletedToday }) => {
              const statusText = isCompletedToday
                ? "Sudah dicatat"
                : isDueNow
                  ? "Belum dicatat"
                  : "Terjadwal";

              return (
                <ReminderScheduleRow
                  key={schedule.id}
                  schedule={schedule}
                  statusText={statusText}
                  isCompletedToday={isCompletedToday}
                  disabled={busy}
                  onToggle={(next) => handleSlotToggle(schedule.id, next)}
                  onCommitTime={(h, m) =>
                    handleCommitManualTime(schedule.id, h, m)
                  }
                  onQuickLog={() => {
                    triggerSelectionHaptic();
                    if (schedule.mealType) {
                      router.push({
                        pathname: "/add-food",
                        params: { meal: schedule.mealType },
                      });
                    } else {
                      router.push("/");
                    }
                  }}
                />
              );
            })}
          </View>

          <Button
            title="Kirim Notif Uji Coba"
            variant="secondary"
            loading={busy}
            onPress={() => void handleTestNotification()}
          />
        </View>
      </ScrollView>
    </View>
  );
}

function ReminderScheduleRow({
  schedule,
  statusText,
  isCompletedToday,
  disabled,
  onToggle,
  onCommitTime,
  onQuickLog,
}: {
  schedule: MealReminderSchedule;
  statusText: string;
  isCompletedToday: boolean;
  disabled: boolean;
  onToggle: (next: boolean) => void;
  onCommitTime: (hourRaw: string, minuteRaw: string) => void;
  onQuickLog: () => void;
}) {
  const { palette } = useAppTheme();
  const [hourText, setHourText] = useState(
    String(schedule.hour).padStart(2, "0")
  );
  const [minuteText, setMinuteText] = useState(
    String(schedule.minute).padStart(2, "0")
  );

  useEffect(() => {
    setHourText(String(schedule.hour).padStart(2, "0"));
    setMinuteText(String(schedule.minute).padStart(2, "0"));
  }, [schedule.hour, schedule.minute]);

  const handleSubmitOrBlur = () => {
    const normalized = parseManualHourMinute(
      hourText,
      minuteText,
      schedule.hour,
      schedule.minute
    );
    setHourText(String(normalized.hour).padStart(2, "0"));
    setMinuteText(String(normalized.minute).padStart(2, "0"));
    onCommitTime(String(normalized.hour), String(normalized.minute));
  };

  return (
    <View
      style={[
        styles.slotRow,
        {
          backgroundColor: palette.surfaceElevated,
          borderColor: palette.border,
        },
      ]}
    >
      <View style={styles.slotLeft}>
        <View style={styles.slotTitleLine}>
          <ThemedText variant="subhead" style={{ fontWeight: "700" }}>
            {schedule.label}
          </ThemedText>
          <ThemedText
            variant="caption"
            style={{
              color: isCompletedToday ? palette.accentText : palette.textSubtle,
              fontWeight: "600",
            }}
          >
            · {statusText}
          </ThemedText>
        </View>

        <View style={styles.manualTimeRow}>
          <TextInput
            accessibilityLabel={`Jam pengingat ${schedule.label}`}
            value={hourText}
            onChangeText={(txt) =>
              setHourText(txt.replace(/\D/g, "").slice(0, 2))
            }
            onBlur={handleSubmitOrBlur}
            onSubmitEditing={handleSubmitOrBlur}
            keyboardType="number-pad"
            maxLength={2}
            textAlignVertical="center"
            style={[
              styles.timeInput,
              {
                backgroundColor: palette.surface,
                borderColor: palette.border,
                color: palette.text,
              },
            ]}
          />
          <ThemedText variant="headline" style={styles.tabularNum}>
            :
          </ThemedText>
          <TextInput
            accessibilityLabel={`Menit pengingat ${schedule.label}`}
            value={minuteText}
            onChangeText={(txt) =>
              setMinuteText(txt.replace(/\D/g, "").slice(0, 2))
            }
            onBlur={handleSubmitOrBlur}
            onSubmitEditing={handleSubmitOrBlur}
            keyboardType="number-pad"
            maxLength={2}
            textAlignVertical="center"
            style={[
              styles.timeInput,
              {
                backgroundColor: palette.surface,
                borderColor: palette.border,
                color: palette.text,
              },
            ]}
          />
          {!isCompletedToday ? (
            <Pressable
              accessibilityLabel={`Catat ${schedule.label}`}
              onPress={onQuickLog}
              style={({ pressed }) => [
                styles.quickActionLink,
                {
                  backgroundColor: palette.surface,
                  borderColor: palette.border,
                },
                pressed && styles.pressed,
              ]}
            >
              <ThemedText
                variant="caption"
                style={{ color: palette.textMuted, fontWeight: "600" }}
              >
                Isi
              </ThemedText>
              <PlatformIcon
                sf="chevron.right"
                material="chevron-right"
                size={14}
                color={palette.textMuted}
              />
            </Pressable>
          ) : null}
        </View>
      </View>

      <Switch
        accessibilityLabel={`Aktifkan pengingat ${schedule.label}`}
        disabled={disabled}
        value={schedule.enabled}
        onValueChange={onToggle}
        trackColor={{ false: palette.track, true: palette.accent }}
        thumbColor={palette.surface}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  screenRoot: {
    flex: 1,
  },
  flexOne: {
    flex: 1,
  },
  container: {
    padding: spacing.md,
    gap: spacing.md,
    paddingBottom: spacing.xl,
  },
  card: {
    borderRadius: radius.lg,
    borderCurve: "continuous",
    borderWidth: 1,
    padding: spacing.md,
    gap: spacing.sm + 4,
  },
  rowBetween: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: spacing.sm,
  },
  chipWrap: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: spacing.xs + 2,
  },
  filterChip: {
    paddingHorizontal: spacing.sm + 2,
    paddingVertical: 6,
    borderRadius: radius.full,
    borderWidth: 1,
  },
  slotList: {
    gap: spacing.sm,
  },
  slotRow: {
    borderRadius: radius.md,
    borderCurve: "continuous",
    borderWidth: 1,
    padding: spacing.sm + 2,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: spacing.sm,
  },
  slotLeft: {
    flex: 1,
    gap: spacing.xs + 2,
  },
  slotTitleLine: {
    flexDirection: "row",
    alignItems: "center",
    flexWrap: "wrap",
    gap: 6,
  },
  manualTimeRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },
  timeInput: {
    width: 52,
    height: 42,
    paddingVertical: 0,
    paddingHorizontal: 0,
    borderRadius: radius.sm,
    borderWidth: 1,
    textAlign: "center",
    textAlignVertical: "center",
    includeFontPadding: false,
    fontSize: 16,
    lineHeight: 20,
    fontWeight: "700",
    fontVariant: ["tabular-nums"],
  },
  quickActionLink: {
    flexDirection: "row",
    alignItems: "center",
    gap: 2,
    marginLeft: spacing.xs,
    paddingHorizontal: spacing.sm,
    paddingVertical: 5,
    borderRadius: radius.sm,
    borderWidth: 1,
  },
  tabularNum: {
    fontVariant: ["tabular-nums"],
  },
  pressed: {
    opacity: 0.72,
  },
});
