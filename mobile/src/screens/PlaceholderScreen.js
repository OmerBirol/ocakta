import { EmptyState } from "../components/ui";

export default function PlaceholderScreen({ route }) {
  const label = route?.params?.label || route?.name || "Bu bölüm";
  return (
    <EmptyState
      emoji="🚧"
      title={`${label} yakında`}
      subtitle="Bu ekran bir sonraki adımda hazırlanacak."
    />
  );
}
