import * as Device from "expo-device";
import * as Notifications from "expo-notifications";
import { Platform } from "react-native";

import type { ReminderSettings } from "@/types/nutrition";
import { formatReminderTime } from "@/utils/reminders";

const ANDROID_REMINDER_CHANNEL_ID = "meal-reminders";
const SWABOGA_TAG_KEY = "swabogaReminderId";

let foregroundHandlerConfigured = false;

/**
 * Configures foreground notification behavior once on native Android/iOS so
 * local reminders appear cleanly even while Swaboga is open.
 */
export function ensureNotificationHandlerConfigured(): void {
  if (Platform.OS === "web" || foregroundHandlerConfigured) return;
  foregroundHandlerConfigured = true;
  Notifications.setNotificationHandler({
    handleNotification: async () => ({
      shouldPlaySound: true,
      shouldSetBadge: false,
      shouldShowBanner: true,
      shouldShowList: true,
    }),
  });
}

export type PermissionSummary = "granted" | "denied" | "undetermined" | "web-unsupported";

export async function getReminderPermissionStatus(): Promise<PermissionSummary> {
  if (Platform.OS === "web") {
    if (typeof window === "undefined" || !("Notification" in window)) {
      return "web-unsupported";
    }
    const perm = window.Notification.permission;
    return perm === "granted"
      ? "granted"
      : perm === "denied"
        ? "denied"
        : "undetermined";
  }

  const { status } = await Notifications.getPermissionsAsync();
  if (status === "granted") return "granted";
  if (status === "denied") return "denied";
  return "undetermined";
}

async function ensureNativePermissionAndChannel(): Promise<boolean> {
  ensureNotificationHandlerConfigured();

  const { status: existingStatus } = await Notifications.getPermissionsAsync();
  let finalStatus = existingStatus;
  if (existingStatus !== "granted") {
    const { status } = await Notifications.requestPermissionsAsync({
      ios: {
        allowAlert: true,
        allowBadge: false,
        allowSound: true,
      },
    });
    finalStatus = status;
  }

  if (finalStatus !== "granted") {
    return false;
  }

  if (Platform.OS === "android") {
    await Notifications.setNotificationChannelAsync(ANDROID_REMINDER_CHANNEL_ID, {
      name: "Pengingat Jadwal Makan",
      description: "Pengingat harian Sarapan, Makan Siang, Makan Malam, dan Hidrasi.",
      importance: Notifications.AndroidImportance.HIGH,
      vibrationPattern: [0, 200, 150, 200],
      lightColor: "#22C55E",
    });
  }

  return true;
}

async function cancelExistingSwabogaReminders(): Promise<void> {
  const scheduled = await Notifications.getAllScheduledNotificationsAsync();
  const managed = scheduled.filter(
    (entry) =>
      entry.content.data &&
      typeof entry.content.data[SWABOGA_TAG_KEY] === "string"
  );
  await Promise.all(
    managed.map((entry) =>
      Notifications.cancelScheduledNotificationAsync(entry.identifier)
    )
  );
}

export interface SyncReminderResult {
  scheduledCount: number;
  permissionStatus: PermissionSummary;
  message: string;
}

/**
 * Syncs daily repeating local notifications onto the user's phone (Android/iOS,
 * supported in both Expo Go and native builds). Web persists settings & renders
 * in-app reminders gracefully without throwing.
 */
export async function syncDeviceMealReminders(
  settings: ReminderSettings,
  requestPermissionIfNeeded = false
): Promise<SyncReminderResult> {
  if (Platform.OS === "web") {
    let permissionStatus = await getReminderPermissionStatus();
    if (
      requestPermissionIfNeeded &&
      settings.enabled &&
      typeof window !== "undefined" &&
      "Notification" in window &&
      window.Notification.permission === "default"
    ) {
      const requested = await window.Notification.requestPermission();
      permissionStatus = requested === "granted" ? "granted" : "denied";
    }
    const activeCount = settings.enabled
      ? settings.schedules.filter((s) => s.enabled).length
      : 0;
    return {
      scheduledCount: activeCount,
      permissionStatus,
      message: settings.enabled
        ? `Pengingat aktif (${activeCount} jadwal). Jadwal alarm harian berjalan penuh di aplikasi HP Android/iOS.`
        : "Pengingat harian dimatikan.",
    };
  }

  await cancelExistingSwabogaReminders();

  if (!settings.enabled) {
    return {
      scheduledCount: 0,
      permissionStatus: await getReminderPermissionStatus(),
      message: "Semua jadwal notifikasi harian dimatikan.",
    };
  }

  const permitted = requestPermissionIfNeeded
    ? await ensureNativePermissionAndChannel()
    : (await Notifications.getPermissionsAsync()).status === "granted";

  if (!permitted) {
    return {
      scheduledCount: 0,
      permissionStatus: await getReminderPermissionStatus(),
      message: "Izin notifikasi HP belum diizinkan.",
    };
  }

  const activeSlots = settings.schedules.filter((s) => s.enabled);
  for (const slot of activeSlots) {
    await Notifications.scheduleNotificationAsync({
      content: {
        title: `Waktunya ${slot.label}`,
        body: slot.description,
        sound: true,
        data: {
          [SWABOGA_TAG_KEY]: slot.id,
          route: slot.mealType ? "/add-food" : "/",
          mealType: slot.mealType ?? null,
        },
      },
      trigger: {
        type: Notifications.SchedulableTriggerInputTypes.DAILY,
        hour: slot.hour,
        minute: slot.minute,
        ...(Platform.OS === "android"
          ? { channelId: ANDROID_REMINDER_CHANNEL_ID }
          : {}),
      },
    });
  }

  const suffix = Device.isDevice
    ? ""
    : " (Gunakan HP fisik untuk uji alarm latar belakang Android/iOS.)";

  return {
    scheduledCount: activeSlots.length,
    permissionStatus: "granted",
    message:
      activeSlots.length > 0
        ? `${activeSlots.length} pengingat harian aktif di HP (${activeSlots
            .map((s) => `${s.label} ${formatReminderTime(s.hour, s.minute)}`)
            .join(", ")}).${suffix}`
        : "Pilih minimal 1 jadwal makan untuk mengaktifkan notifikasi.",
  };
}

/**
 * Triggers a 2-second test reminder on HP (or browser Notification on Web)
 * so the user can immediately verify alerts without waiting for meal time.
 */
export async function sendTestMealNotification(): Promise<string> {
  if (Platform.OS === "web") {
    if (typeof window !== "undefined" && "Notification" in window) {
      let permission = window.Notification.permission;
      if (permission === "default") {
        permission = await window.Notification.requestPermission();
      }
      if (permission === "granted") {
        new window.Notification("Pengingat Kaloop", {
          body: "Saatnya mencatat asupan makan agar catatan mingguan tidak terputus!",
        });
        return "Notifikasi uji coba dikirim ke browser Anda.";
      }
    }
    return "Izin notifikasi browser belum aktif — pengingat tetap terlihat di Lonceng Kaloop.";
  }

  const ok = await ensureNativePermissionAndChannel();
  if (!ok) {
    throw new Error("Izin notifikasi belum diaktifkan di pengaturan HP.");
  }

  await Notifications.scheduleNotificationAsync({
    content: {
      title: "Pengingat Makan · Kaloop",
      body: "Contoh pengingat aktif! Ketuk untuk langsung mencatat makanan.",
      sound: true,
      data: {
        [SWABOGA_TAG_KEY]: "test",
        route: "/add-food",
      },
    },
    trigger: {
      type: Notifications.SchedulableTriggerInputTypes.TIME_INTERVAL,
      seconds: 2,
      ...(Platform.OS === "android"
        ? { channelId: ANDROID_REMINDER_CHANNEL_ID }
        : {}),
    },
  });

  return "Notifikasi uji coba akan muncul di HP dalam 2 detik.";
}
