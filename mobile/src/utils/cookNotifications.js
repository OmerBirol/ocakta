import { Platform } from "react-native";
import * as Notifications from "expo-notifications";
import { parseStepMinutes } from "./stepTimer";

export const COOK_REVIEW_ID = "cook-review-reminder";
export const COOK_STEP_PREFIX = "cook-step-";

let configured = false;

Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowBanner: true,
    shouldShowList: true,
    shouldPlaySound: true,
    shouldSetBadge: false,
  }),
});

export { parseStepMinutes };

export async function ensureCookSetup() {
  if (configured) return true;

  const settings = await Notifications.getPermissionsAsync();
  let granted = settings.granted;
  if (!granted) {
    const req = await Notifications.requestPermissionsAsync();
    granted = req.granted;
  }
  if (!granted) return false;

  if (Platform.OS === "android") {
    await Notifications.setNotificationChannelAsync("cook", {
      name: "Pişirme modu",
      importance: Notifications.AndroidImportance.HIGH,
      sound: "default",
      vibrationPattern: [0, 80, 120, 80],
    });
  }

  configured = true;
  return true;
}

export async function scheduleStepReminder({ stepIndex, totalSteps, title, minutes }) {
  const secs = Math.max(60, Math.round(Number(minutes) * 60));
  const id = `${COOK_STEP_PREFIX}${stepIndex}`;
  await cancelStepReminder(stepIndex);

  const nextStep = stepIndex + 2;
  const body =
    totalSteps > stepIndex + 1
      ? `"${title}" — Adım ${stepIndex + 1} süresi doldu. Adım ${nextStep}'e geçebilirsin!`
      : `"${title}" — Son adımın süresi doldu, artık servis zamanı!`;

  await Notifications.scheduleNotificationAsync({
    identifier: id,
    content: {
      title: "Sonraki adıma geç! 👩‍🍳",
      body,
      sound: true,
      data: { type: "cook-step", stepIndex, recipeTitle: title },
    },
    trigger: {
      type: Notifications.SchedulableTriggerInputTypes.TIME_INTERVAL,
      seconds: secs,
      channelId: Platform.OS === "android" ? "cook" : undefined,
    },
  });
}

export async function cancelStepReminder(stepIndex) {
  try {
    await Notifications.cancelScheduledNotificationAsync(`${COOK_STEP_PREFIX}${stepIndex}`);
  } catch {
    // zaten yok
  }
}

export async function cancelAllStepReminders() {
  try {
    const scheduled = await Notifications.getAllScheduledNotificationsAsync();
    await Promise.all(
      scheduled
        .filter((n) => String(n.identifier).startsWith(COOK_STEP_PREFIX))
        .map((n) => Notifications.cancelScheduledNotificationAsync(n.identifier))
    );
  } catch {
    // ignore
  }
}

export async function scheduleReviewReminder({ recipeId, title, minutes }) {
  const seconds = Math.max(60, Math.round(Number(minutes) * 60));
  await cancelReviewReminder();
  await Notifications.scheduleNotificationAsync({
    identifier: COOK_REVIEW_ID,
    content: {
      title: "Yemeğin nasıl oldu? 😋",
      body: title
        ? `"${title}" tarifini değerlendir, puan ve yorum bırak!`
        : "Pişirdiğin tarifi değerlendir, puan ve yorum bırak!",
      sound: true,
      data: { type: "cook-review", recipeId: recipeId || null },
    },
    trigger: {
      type: Notifications.SchedulableTriggerInputTypes.TIME_INTERVAL,
      seconds,
      channelId: Platform.OS === "android" ? "cook" : undefined,
    },
  });
}

export async function cancelReviewReminder() {
  try {
    await Notifications.cancelScheduledNotificationAsync(COOK_REVIEW_ID);
  } catch {
    // zaten yok
  }
}
