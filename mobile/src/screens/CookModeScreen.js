import { useCallback, useEffect, useState } from "react";
import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useKeepAwake } from "expo-keep-awake";
import { Ionicons } from "@expo/vector-icons";
import { COLORS } from "../config";
import {
  cancelAllStepReminders,
  cancelStepReminder,
  ensureCookSetup,
  parseStepMinutes,
  scheduleReviewReminder,
  scheduleStepReminder,
} from "../utils/cookNotifications";

function clampReviewMinutes(totalMinutes) {
  const base = Number(totalMinutes) > 0 ? Number(totalMinutes) : 15;
  return Math.max(5, Math.min(180, Math.round(base)));
}

export default function CookModeScreen({ navigation, route }) {
  useKeepAwake();

  const title = route.params?.title || "Tarif";
  const steps = Array.isArray(route.params?.steps) ? route.params.steps : [];
  const recipeId = route.params?.recipeId || null;
  const totalMinutes = route.params?.totalMinutes || 0;
  const total = steps.length;

  const [index, setIndex] = useState(0);
  const [stepTimerMins, setStepTimerMins] = useState(null);
  const [notifReady, setNotifReady] = useState(false);

  useEffect(() => {
    let active = true;
    (async () => {
      const ok = await ensureCookSetup();
      if (active) setNotifReady(ok);
    })();
    return () => {
      active = false;
      cancelAllStepReminders();
    };
  }, []);

  useEffect(() => {
    let active = true;
    (async () => {
      if (!notifReady || !steps[index]) {
        setStepTimerMins(null);
        return;
      }
      const mins = parseStepMinutes(steps[index]);
      setStepTimerMins(mins);
      if (mins) {
        await scheduleStepReminder({
          stepIndex: index,
          totalSteps: total,
          title,
          minutes: mins,
        });
      } else {
        await cancelStepReminder(index);
      }
    })();
    return () => {
      active = false;
      cancelStepReminder(index);
    };
  }, [index, notifReady, steps, title, total]);

  const goTo = useCallback((next) => {
    setIndex(Math.max(0, Math.min(total - 1, next)));
  }, [total]);

  const finish = useCallback(async () => {
    await cancelAllStepReminders();
    const ok = await ensureCookSetup();
    if (ok) {
      await scheduleReviewReminder({
        recipeId,
        title,
        minutes: clampReviewMinutes(totalMinutes),
      });
    }
    navigation.goBack();
  }, [navigation, recipeId, title, totalMinutes]);

  if (total === 0) {
    return (
      <SafeAreaView style={styles.container}>
        <View style={styles.empty}>
          <Text style={styles.emptyText}>Bu tarifte adım bulunmuyor.</Text>
          <Pressable style={styles.navBtn} onPress={() => navigation.goBack()}>
            <Text style={styles.navBtnText}>Geri dön</Text>
          </Pressable>
        </View>
      </SafeAreaView>
    );
  }

  const isLast = index === total - 1;
  const progress = ((index + 1) / total) * 100;

  return (
    <SafeAreaView style={styles.container} edges={["top", "bottom"]}>
      <View style={styles.header}>
        <Pressable onPress={finish} hitSlop={10}>
          <Ionicons name="close" size={26} color={COLORS.text} />
        </Pressable>
        <Text style={styles.headerTitle} numberOfLines={1}>
          {title}
        </Text>
        <View style={{ width: 26 }} />
      </View>

      <View style={styles.progressTrack}>
        <View style={[styles.progressFill, { width: `${progress}%` }]} />
      </View>
      <Text style={styles.counter}>
        Adım {index + 1} / {total}
      </Text>

      <ScrollView contentContainerStyle={styles.stepWrap}>
        <Text style={styles.stepNumber}>{index + 1}</Text>
        <Text style={styles.stepText}>{steps[index]}</Text>
      </ScrollView>

      {notifReady && stepTimerMins ? (
        <View style={styles.reminderNote}>
          <Ionicons name="notifications-outline" size={18} color={COLORS.primary} />
          <Text style={styles.reminderText}>
            {stepTimerMins} dk sonra bildirim gelecek — başka uygulamadayken de sonraki adımı hatırlatırız.
          </Text>
        </View>
      ) : notifReady === false ? (
        <View style={styles.reminderNote}>
          <Ionicons name="notifications-off-outline" size={18} color={COLORS.muted} />
          <Text style={styles.reminderText}>
            Adım hatırlatması için bildirim izni ver.
          </Text>
        </View>
      ) : null}

      <View style={styles.nav}>
        <Pressable
          style={[styles.navBtn, styles.navBtnOutline, index === 0 && styles.navBtnDisabled]}
          onPress={() => goTo(index - 1)}
          disabled={index === 0}
        >
          <Ionicons name="chevron-back" size={20} color={COLORS.primary} />
          <Text style={styles.navBtnOutlineText}>Önceki</Text>
        </Pressable>
        {isLast ? (
          <Pressable style={[styles.navBtn, styles.navBtnPrimary]} onPress={finish}>
            <Text style={styles.navBtnText}>Bitir</Text>
            <Ionicons name="checkmark" size={20} color="#fff" />
          </Pressable>
        ) : (
          <Pressable style={[styles.navBtn, styles.navBtnPrimary]} onPress={() => goTo(index + 1)}>
            <Text style={styles.navBtnText}>Sonraki</Text>
            <Ionicons name="chevron-forward" size={20} color="#fff" />
          </Pressable>
        )}
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.background },
  empty: { flex: 1, alignItems: "center", justifyContent: "center", padding: 20, gap: 16 },
  emptyText: { fontSize: 16, color: COLORS.muted },
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 16,
    paddingVertical: 12,
  },
  headerTitle: { flex: 1, textAlign: "center", fontSize: 16, fontWeight: "700", color: COLORS.text },
  progressTrack: {
    height: 6,
    backgroundColor: COLORS.border,
    borderRadius: 3,
    marginHorizontal: 20,
    overflow: "hidden",
  },
  progressFill: { height: "100%", backgroundColor: COLORS.primary, borderRadius: 3 },
  counter: { textAlign: "center", color: COLORS.muted, fontWeight: "600", marginTop: 8 },
  stepWrap: { flexGrow: 1, justifyContent: "center", padding: 28, gap: 18 },
  stepNumber: {
    fontSize: 56,
    fontWeight: "800",
    color: COLORS.primarySoft,
    textAlign: "center",
  },
  stepText: { fontSize: 24, lineHeight: 36, color: COLORS.text, textAlign: "center", fontWeight: "600" },
  reminderNote: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    backgroundColor: COLORS.primarySoft,
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 10,
    marginHorizontal: 20,
    marginBottom: 12,
  },
  reminderText: { flex: 1, fontSize: 13, color: COLORS.text },
  nav: { flexDirection: "row", gap: 12, paddingHorizontal: 20, paddingBottom: 8 },
  navBtn: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    paddingVertical: 16,
    borderRadius: 14,
  },
  navBtnPrimary: { backgroundColor: COLORS.primary },
  navBtnOutline: { backgroundColor: COLORS.card, borderWidth: 1, borderColor: COLORS.primary },
  navBtnDisabled: { opacity: 0.4 },
  navBtnText: { color: "#fff", fontSize: 16, fontWeight: "700" },
  navBtnOutlineText: { color: COLORS.primary, fontSize: 16, fontWeight: "700" },
});
