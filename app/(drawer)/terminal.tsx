import { View } from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useOpenDrawer } from "../../hooks/useOpenDrawer";
import { TopBar } from "../../components/layout/TopBar";
import { Terminal } from "../../components/solana/Terminal";

export default function TerminalScreen() {
  const insets = useSafeAreaInsets();
  const openDrawer = useOpenDrawer();
  return (
    <LinearGradient colors={["#0F0F1A", "#0A0A0F", "#1A0A2E"]} style={{ flex: 1 }}>
      <TopBar
        subtitle="Build Solana mobile apps from the terminal."
        showSearch={false}
        showCredits={false}
        onMenuPress={openDrawer}
      />
      <View style={{ flex: 1, paddingBottom: insets.bottom }}>
        <Terminal />
      </View>
    </LinearGradient>
  );
}
