import { useRouter } from "expo-router";
import { useState } from "react";
import { ScrollView, StyleSheet, Switch, View } from "react-native";

import { Button } from "@/components/button";
import { TextLink } from "@/components/controls";
import { SubScreenHeader } from "@/components/sub-screen-header";
import { ThemedInput } from "@/components/themed-input";
import { ThemedText } from "@/components/themed-text";
import { useSwaboga } from "@/hooks/use-swaboga-store";
import { useAppTheme } from "@/hooks/use-theme-mode";
import { useToast } from "@/hooks/use-toast";
import { sendTestMealNotification } from "@/services/meal-reminders";
import type { MealReminderSchedule, ReminderSlotId } from "@/types/nutrition";
import { triggerSelectionHaptic, triggerSuccessHaptic } from "@/utils/haptics";
import { formatReminderTime, parseTimeText } from "@/utils/reminders";

export function RemindersScreen() {
  const router = useRouter();
  const { palette } = useAppTheme();
  const { showToast } = useToast();
  const {
    reminderSettings,
    todayReminderItems,
    updateReminderSettings,
  } = useSwaboga();

  const [busy, setBusy] = useState(false);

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

  const handleTimeChange = (id: ReminderSlotId, hour: number, minute: number) => {
    const target = reminderSettings.schedules.find((slot) => slot.id === id);
    if (!target || (target.hour === hour && target.minute === minute)) return;
    const schedules = reminderSettings.schedules.map((slot) =>
      slot.id === id ? { ...slot, hour, minute } : slot
    );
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

  return (
    <View style={[styles.root, { backgroundColor: palette.bg }]}>
      <SubScreenHeader title="Pengingat makan" />
      <ScrollView
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={styles.container}
      >
        <View style={[styles.master, { backgroundColor: palette.panel }]}>
          <ThemedText variant="headline">Semua pengingat</ThemedText>
          <ReminderSwitch
            label="Semua pengingat"
            disabled={busy}
            value={reminderSettings.enabled}
            onChange={handleMasterToggle}
          />
        </View>
        <View style={{ opacity: reminderSettings.enabled ? 1 : 0.6 }}>
          {todayReminderItems.map(({ schedule, isDueNow, isCompletedToday }) => (
            <ReminderRow
              key={schedule.id}
              schedule={schedule}
              status={
                isCompletedToday
                  ? "Sudah dicatat"
                  : !schedule.enabled
                    ? "Mati"
                    : isDueNow
                      ? "Belum dicatat"
                      : "Terjadwal"
              }
              disabled={busy}
              onToggle={(next) => handleSlotToggle(schedule.id, next)}
              onChangeTime={(hour, minute) =>
                handleTimeChange(schedule.id, hour, minute)
              }
              onLog={
                isCompletedToday || !schedule.enabled || !isDueNow
                  ? undefined
                  : () => {
                      if (schedule.mealType) {
                        router.push({
                          pathname: "/add-food",
                          params: { meal: schedule.mealType },
                        });
                      } else {
                        router.push("/");
                      }
                    }
              }
            />
          ))}
        </View>
        <Button
          title="Kirim notifikasi uji coba"
          variant="secondary"
          loading={busy}
          onPress={() => void handleTestNotification()}
        />
      </ScrollView>
    </View>
  );
}

function ReminderSwitch({
  label,
  value,
  disabled,
  onChange,
}: {
  label: string;
  value: boolean;
  disabled: boolean;
  onChange: (next: boolean) => void;
}) {
  const { isDark, palette } = useAppTheme();
  return (
    <Switch
      accessibilityLabel={label}
      disabled={disabled}
      value={value}
      onValueChange={onChange}
      trackColor={{ false: palette.logged, true: palette.accent }}
      thumbColor={isDark && value ? palette.onTint : "#FFFFFF"}
    />
  );
}

function ReminderRow({
  schedule,
  status,
  disabled,
  onToggle,
  onChangeTime,
  onLog,
}: {
  schedule: MealReminderSchedule;
  status: string;
  disabled: boolean;
  onToggle: (next: boolean) => void;
  onChangeTime: (hour: number, minute: number) => void;
  onLog?: () => void;
}) {
  const { palette } = useAppTheme();
  const savedTime = formatReminderTime(schedule.hour, schedule.minute);
  // Null shows the saved time until the user starts typing.
  const [draft, setDraft] = useState<string | null>(null);

  const commit = () => {
    if (draft === null) return;
    const next = parseTimeText(draft, schedule.hour, schedule.minute);
    setDraft(null);
    onChangeTime(next.hour, next.minute);
  };

  return (
    <View style={[styles.row, { borderBottomColor: palette.separator }]}>
      <View style={styles.flexOne}>
        <ThemedText variant="headline">{schedule.label}</ThemedText>
        <ThemedText variant="caption">{status}</ThemedText>
        {onLog ? (
          <TextLink
            title="Catat"
            accessibilityLabel={`Catat ${schedule.label}`}
            onPress={onLog}
            style={styles.logLink}
          />
        ) : null}
      </View>
      <ThemedInput
        accessibilityLabel={`Jam ${schedule.label}`}
        keyboardType="number-pad"
        maxLength={5}
        selectTextOnFocus
        value={draft ?? savedTime}
        onChangeText={setDraft}
        onBlur={commit}
        onSubmitEditing={commit}
        style={[
          styles.time,
          {
            backgroundColor: palette.surface,
            borderColor: palette.inputBorder,
          },
        ]}
      />
      <ReminderSwitch
        label={`Pengingat ${schedule.label}`}
        disabled={disabled}
        value={schedule.enabled}
        onChange={onToggle}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
  },
  flexOne: {
    flex: 1,
  },
  container: {
    paddingTop: 8,
    paddingHorizontal: 20,
    paddingBottom: 32,
    gap: 14,
  },
  master: {
    minHeight: 64,
    paddingHorizontal: 16,
    borderRadius: 22,
    borderCurve: "continuous",
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  row: {
    minHeight: 92,
    paddingVertical: 10,
    borderBottomWidth: 1,
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
  },
  logLink: {
    minHeight: 32,
  },
  time: {
    width: 82,
    height: 48,
    borderWidth: 1.5,
    borderRadius: 14,
    borderCurve: "continuous",
    fontSize: 17,
    fontWeight: "700",
    textAlign: "center",
  },
});
