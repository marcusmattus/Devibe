import { useCallback, useEffect, useRef, useState } from "react";
import {
  View,
  Text,
  TextInput,
  ScrollView,
  TouchableOpacity,
  Linking,
  Platform,
} from "react-native";
import { useSolanaStore } from "../../stores/solanaStore";
import { runCommand, isClearCommand, commandNames, type TerminalLine } from "./terminalCommands";
import { colors } from "../../constants/theme";

// A line that lives in the scrollback. Either the echo of the user's command
// line or a line produced by a command handler.
interface ScrollbackEntry {
  id: string;
  line: TerminalLine;
}

const KIND_COLORS: Record<TerminalLine["kind"], string> = {
  info: colors.text,
  ok:   colors.green,
  warn: colors.orange,
  err:  colors.red,
  dim:  colors.textMuted,
  cmd:  colors.blueNeon,
};

const PROMPT = "devibe$";

const BANNER: TerminalLine[] = [
  { kind: "info", text: "Devibe · Solana Seeker build terminal" },
  { kind: "dim",  text: "Type `help` to see every command. Free templates are included." },
  { kind: "dim",  text: "" },
];

let _lineId = 0;
const nextId = () => `l_${(_lineId++).toString(36)}_${Date.now().toString(36).slice(-4)}`;

export function Terminal() {
  const [input, setInput] = useState("");
  const [history, setHistory] = useState<string[]>([]);
  const [historyIdx, setHistoryIdx] = useState<number | null>(null);
  const [entries, setEntries] = useState<ScrollbackEntry[]>(
    BANNER.map((l) => ({ id: nextId(), line: l })),
  );
  const scrollRef = useRef<ScrollView>(null);

  // The store snapshot used for read; we also need actions, which we grab
  // fresh via getState() each command so handlers see post-mutation state.
  const _snapshot = useSolanaStore();

  const append = useCallback((lines: TerminalLine[]) => {
    if (lines.length === 0) return;
    setEntries((prev) => [...prev, ...lines.map((l) => ({ id: nextId(), line: l }))]);
  }, []);

  const scrollToBottom = () => {
    // defer so content size has updated
    requestAnimationFrame(() => scrollRef.current?.scrollToEnd({ animated: true }));
  };

  const submit = useCallback(
    async (raw: string) => {
      const text = raw.trim();
      if (!text) return;

      // Echo the typed command.
      append([{ kind: "cmd", text: `${PROMPT} ${text}` }]);
      setHistory((h) => [text, ...h].slice(0, 100));
      setHistoryIdx(null);

      if (isClearCommand(text)) {
        setEntries([]);
        return;
      }

      const live = useSolanaStore.getState();
      const output = await runCommand(text, { store: live, storeActions: live });
      append(output);
      scrollToBottom();
    },
    [append],
  );

  // Autoscroll when new entries arrive.
  useEffect(() => {
    scrollToBottom();
  }, [entries.length]);

  const onSubmitEditing = () => {
    const text = input;
    setInput("");
    void submit(text);
  };

  // Up/Down browse history (web only — RN TextInput doesn't expose keydown
  // for arrows on native; mobile users have taps + tab completions).
  const onKeyPress = (e: { nativeEvent: { key: string } }) => {
    if (Platform.OS !== "web") return;
    const key = e.nativeEvent.key;
    if (key === "ArrowUp") {
      const next = historyIdx === null ? 0 : Math.min(history.length - 1, historyIdx + 1);
      if (history[next]) {
        setInput(history[next]);
        setHistoryIdx(next);
      }
    } else if (key === "ArrowDown") {
      if (historyIdx === null) return;
      const next = historyIdx - 1;
      if (next < 0) {
        setInput("");
        setHistoryIdx(null);
      } else {
        setInput(history[next] ?? "");
        setHistoryIdx(next);
      }
    } else if (key === "Tab") {
      // naive single-prefix completion
      const prefix = input.split(/\s+/)[0];
      const match = commandNames.filter((c) => c.startsWith(prefix));
      if (match.length === 1 && match[0] !== prefix) {
        setInput(match[0] + " ");
      } else if (match.length > 1) {
        append([{ kind: "dim", text: match.join("  ") }]);
      }
    }
  };

  const openHref = async (href?: string) => {
    if (!href) return;
    try {
      const canOpen = await Linking.canOpenURL(href);
      if (!canOpen && Platform.OS === "web") {
        // On web, canOpenURL returns false for https; just open.
        window.open(href, "_blank", "noopener");
        return;
      }
      await Linking.openURL(href);
    } catch {
      /* swallow — not actionable to the user mid-terminal */
    }
  };

  const quickChips = ["help", "templates", "wallet", "yield list", "about"];

  return (
    <View style={{ flex: 1, backgroundColor: "#07070C" }}>
      <ScrollView
        ref={scrollRef}
        style={{ flex: 1 }}
        contentContainerStyle={{ padding: 16, paddingBottom: 24 }}
        keyboardShouldPersistTaps="handled"
      >
        {entries.map(({ id, line }) =>
          line.payUrl ? (
            <TouchableOpacity
              key={id}
              onPress={() => openHref(line.payUrl)}
              accessibilityRole="link"
              accessibilityLabel="Open in wallet"
            >
              <Text style={styles.payLine}>{line.text}</Text>
              <Text style={styles.payUrl} numberOfLines={1}>
                {line.payUrl}
              </Text>
            </TouchableOpacity>
          ) : line.href ? (
            <TouchableOpacity key={id} onPress={() => openHref(line.href)}>
              <Text style={[styles.row, { color: KIND_COLORS[line.kind], textDecorationLine: "underline" }]}>{line.text}</Text>
            </TouchableOpacity>
          ) : (
            <Text key={id} style={[styles.row, { color: KIND_COLORS[line.kind] }]}>
              {line.text || " "}
            </Text>
          ),
        )}
      </ScrollView>

      {/* quick-chip row above the composer — mobile-friendly command discovery */}
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        style={{ maxHeight: 40, paddingHorizontal: 12 }}
        contentContainerStyle={{ gap: 8, alignItems: "center" }}
      >
        {quickChips.map((c) => (
          <TouchableOpacity
            key={c}
            onPress={() => setInput(c)}
            style={{
              paddingHorizontal: 10,
              paddingVertical: 6,
              borderRadius: 999,
              backgroundColor: colors.card,
              borderWidth: 1,
              borderColor: colors.border,
            }}
          >
            <Text style={{ color: colors.textSecondary, fontSize: 11, fontFamily: "Menlo" }}>{c}</Text>
          </TouchableOpacity>
        ))}
      </ScrollView>

      {/* composer */}
      <View
        style={{
          flexDirection: "row",
          alignItems: "center",
          paddingHorizontal: 12,
          paddingVertical: 10,
          borderTopWidth: 1,
          borderTopColor: colors.border,
          backgroundColor: "#0A0A12",
          gap: 8,
        }}
      >
        <Text style={{ color: colors.purple, fontFamily: "Menlo", fontSize: 13 }}>{PROMPT}</Text>
        <TextInput
          value={input}
          onChangeText={setInput}
          onSubmitEditing={onSubmitEditing}
          onKeyPress={onKeyPress}
          autoCapitalize="none"
          autoCorrect={false}
          placeholder="help"
          placeholderTextColor={colors.textMuted}
          style={{
            flex: 1,
            color: colors.text,
            fontFamily: "Menlo",
            fontSize: 13,
            paddingVertical: 4,
          }}
          returnKeyType="send"
          blurOnSubmit={false}
        />
      </View>
    </View>
  );
}

const styles = {
  row: {
    fontFamily: "Menlo" as const,
    fontSize: 12,
    lineHeight: 18,
  },
  payLine: {
    fontFamily: "Menlo" as const,
    fontSize: 12,
    lineHeight: 18,
    color: colors.purple,
    fontWeight: "600" as const,
  },
  payUrl: {
    fontFamily: "Menlo" as const,
    fontSize: 10,
    lineHeight: 14,
    color: colors.blueNeon,
    textDecorationLine: "underline" as const,
    marginLeft: 16,
  },
};
