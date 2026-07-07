import { ScrollView, StyleSheet, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Button } from "../components/ui";
import { COLORS } from "../config";
import { markKvkkRead } from "../utils/kvkk";

const SECTIONS = [
  {
    title: "Veri Sorumlusu",
    body: "Ocakta — Şimdi Ocakta Platformu\nE-posta: kvkk@simdiocakta.com\nAdres: İstanbul, Türkiye",
  },
  {
    title: "İşlenen Veriler",
    body:
      "Ad, e-posta, telefon, kullanıcı adı, şifre (hash), paylaşılan tarifler, yorumlar, beğeniler, takip bilgileri, profil fotoğrafı ve oturum güvenliği verileri.",
  },
  {
    title: "İşleme Amaçları",
    body:
      "Üyelik, kimlik doğrulama, tarif paylaşımı, kişiselleştirme, platform güvenliği, yasal yükümlülükler ve kullanıcı desteği.",
  },
  {
    title: "Haklarınız",
    body:
      "KVKK kapsamında bilgi talep etme, düzeltme, silme ve itiraz haklarına sahipsiniz. Başvuru: kvkk@simdiocakta.com",
  },
];

export default function KvkkScreen({ navigation }) {
  async function handleConfirm() {
    await markKvkkRead();
    navigation.goBack();
  }

  return (
    <SafeAreaView style={styles.container} edges={["bottom"]}>
      <ScrollView contentContainerStyle={styles.scroll}>
        <Text style={styles.title}>KVKK Aydınlatma Metni</Text>
        <Text style={styles.intro}>
          Bu metin, Şimdi Ocakta platformu kapsamında kişisel verilerinizin işlenmesi hakkında sizi
          bilgilendirmek amacıyla hazırlanmıştır.
        </Text>

        {SECTIONS.map((s) => (
          <View key={s.title} style={styles.section}>
            <Text style={styles.sectionTitle}>{s.title}</Text>
            <Text style={styles.body}>{s.body}</Text>
          </View>
        ))}

        <Text style={styles.updated}>Son güncelleme: 30.06.2026</Text>

        <Button title="Metni okudum, kayıt formuna dön" onPress={handleConfirm} style={{ marginTop: 24 }} />
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.background },
  scroll: { padding: 20, paddingBottom: 40 },
  title: { fontSize: 22, fontWeight: "800", color: COLORS.text, marginBottom: 8 },
  intro: { color: COLORS.muted, lineHeight: 22, marginBottom: 20 },
  section: { marginBottom: 18 },
  sectionTitle: { fontSize: 16, fontWeight: "700", color: COLORS.text, marginBottom: 6 },
  body: { color: COLORS.muted, lineHeight: 22, fontSize: 14 },
  updated: { color: COLORS.muted, fontSize: 12, marginTop: 8, fontStyle: "italic" },
});
