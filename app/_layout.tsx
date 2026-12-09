// Polyfills required by @solana/web3.js on React Native / Hermes. These
// must be imported before anything from @solana/web3.js runs.
import "react-native-get-random-values";
import { Buffer } from "buffer";
// @ts-expect-error — globalThis polyfill assignment in RN
if (typeof globalThis.Buffer === "undefined") globalThis.Buffer = Buffer;

import "../global.css";
import { Stack } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { GestureHandlerRootView } from "react-native-gesture-handler";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { CommandPalette } from "../components/workspace/CommandPalette";
import { RightPanel } from "../components/right-panel/RightPanel";

const queryClient = new QueryClient();

export default function RootLayout() {
  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <QueryClientProvider client={queryClient}>
        <StatusBar style="light" />
        <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: "#0A0A0F" } }}>
          <Stack.Screen name="(drawer)" />
        </Stack>
        <CommandPalette />
        <RightPanel />
      </QueryClientProvider>
    </GestureHandlerRootView>
  );
}
