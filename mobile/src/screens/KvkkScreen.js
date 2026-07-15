import { ScrollView, StyleSheet, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Button } from "../components/ui";
import { COLORS } from "../config";
import { markKvkkRead } from "../utils/kvkk";

const SECTIONS = [
  {
    title: "Veri Sorumlusu",
    body: "Ocakta Platformu\nE-posta: kvkk@simdiocakta.com\nAdres: İstanbul, Türkiye",
  },
  {
    title: "Hesap ve doğrulama",
    body:
      "Görünen ad, kullanıcı adı, e-posta ve/veya telefon, hash’lenmiş şifre, Google giriş kimliği (tercih edilirse), doğrulama durumu, kısa süreli doğrulama/şifre sıfırlama kodları, KVKK kabul tarihi, hesap oluşturma tarihi.",
  },
  {
    title: "Profil",
    body: "Biyografi, profil görseli/avatar, banner rengi.",
  },
  {
    title: "İçerik ve etkileşim",
    body:
      "Tarifleriniz (metin, görsel, malzemeler, adımlar, süre, bütçe, kalori tahmini, gizlilik), beğeni/kaydet/pişirdim/puanlama, takip, engelleme, şikayet kayıtları, uygulama içi bildirimler.",
  },
  {
    title: "Listeler ve tercihler",
    body:
      "Alışveriş listesi, dolap (pantry) malzemeleri, son aramalar (kapatılabilir), bildirim/arama ayarları.",
  },
  {
    title: "Mutfak asistanı",
    body:
      "Asistana yazdığınız mesajlar ve yanıtlar; AI sağlayıcıya (Groq/Gemini) yalnızca yanıt üretmek için iletilir.",
  },
  {
    title: "Cihazda tutulanlar",
    body:
      "Oturum jetonu, beğeni/takip önbelleği, geçici sohbet geçmişi. Pişirme hatırlatmaları yalnızca cihaz üzerindedir; sunucuya push token kaydedilmez.",
  },
  {
    title: "Toplanmayan veriler",
    body: "Konum (GPS), video, reklam takip çerezleri ve kalıcı IP arşivi tutulmaz.",
  },
  {
    title: "Aktarım",
    body:
      "Google (giriş), SMTP (e-posta), Groq/Gemini (asistan/AI), barındırma altyapısı ve yasal merciler. Reklam ağlarıyla paylaşılmaz.",
  },
  {
    title: "Haklarınız",
    body:
      "KVKK md. 11 kapsamında bilgi alma, düzeltme, silme ve itiraz. Başvuru: kvkk@simdiocakta.com",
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
          Bu metin, Ocakta’da fiilen tutulan ve kullanılan kişisel verilerinizi açıklar. Listede
          olmayan veriler (konum, video vb.) toplanmaz.
        </Text>

        {SECTIONS.map((s) => (
          <View key={s.title} style={styles.section}>
            <Text style={styles.sectionTitle}>{s.title}</Text>
            <Text style={styles.body}>{s.body}</Text>
          </View>
        ))}

        <Text style={styles.updated}>Son güncelleme: 08.07.2026</Text>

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
