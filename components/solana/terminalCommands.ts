// Terminal command handler. Parses a line, dispatches to the right action,
// and returns a list of output lines. Each line can carry a style that the
// Terminal renderer maps to a color (info / ok / warn / err / dim).
//
// Design choice: keep commands ergonomic (short verbs, autocomplete-ready)
// and keep *every* command side-effect-pure *except* through the stores
// and callbacks the terminal passes in. That way the UI stays a thin shell
// around this file, and the commands are trivially testable.

import type { useSolanaStore } from "../../stores/solanaStore";
import { SOLANA_TEMPLATES, findTemplate } from "../../constants/solanaTemplates";
import {
  apyPctFromBps,
  CLUSTER,
  DEVIBE_RECEIVER,
  explorerAddressUrl,
  YIELD_VAULTS,
} from "../../constants/solana";
import { buildUsdcSolanaPayUrl } from "./solanaPay";

export type LineKind = "info" | "ok" | "warn" | "err" | "dim" | "cmd";

export interface TerminalLine {
  kind: LineKind;
  text: string;
  /** Optional link target — used by UI to render a tappable row. */
  href?: string;
  /** Optional Solana Pay payload — UI handles with the OS wallet. */
  payUrl?: string;
}

export interface CommandContext {
  store: ReturnType<typeof useSolanaStore.getState>;
  // The store itself is a snapshot; pass the "live" version too so handlers
  // can call its actions.
  storeActions: ReturnType<typeof useSolanaStore.getState>;
}

type Handler = (args: string[], ctx: CommandContext) => Promise<TerminalLine[]> | TerminalLine[];

// --- small helpers --------------------------------------------------------

const line = (kind: LineKind, text: string, extra: Partial<TerminalLine> = {}): TerminalLine => ({
  kind,
  text,
  ...extra,
});
const info = (t: string) => line("info", t);
const ok = (t: string) => line("ok", t);
const warn = (t: string) => line("warn", t);
const err = (t: string) => line("err", t);
const dim = (t: string) => line("dim", t);

// --- commands -------------------------------------------------------------

const commands: Record<string, { summary: string; handler: Handler }> = {
  help: {
    summary: "Show every command and a one-liner.",
    handler: (_a, _c) => {
      const rows: TerminalLine[] = [
        info("Devibe · Solana Seeker build terminal"),
        dim(`cluster: ${CLUSTER}    (all commands run against this cluster)`),
        dim(""),
      ];
      for (const name of Object.keys(commands).sort()) {
        rows.push(line("cmd", `  ${name.padEnd(22)}${commands[name].summary}`));
      }
      rows.push(dim(""));
      rows.push(dim("Type `help <command>` for details, or just start typing."));
      return rows;
    },
  },

  clear: {
    summary: "Clear the terminal scrollback.",
    handler: () => [], // actual clearing happens in the terminal UI on this command name
  },

  templates: {
    summary: "List bundled Solana mobile app templates.",
    handler: () => {
      const rows: TerminalLine[] = [info(`${SOLANA_TEMPLATES.length} templates (${SOLANA_TEMPLATES.filter((t) => t.free).length} free):`)];
      for (const t of SOLANA_TEMPLATES) {
        const badge = t.free ? "free" : "pro ";
        rows.push(line("cmd", `  [${badge}]  ${t.slug.padEnd(20)} ${t.blurb}`));
      }
      rows.push(dim("Scaffold one: `new <slug> [name]`   Preview: `preview <slug>`"));
      return rows;
    },
  },

  new: {
    summary: "Scaffold a Solana mobile app from a template.",
    handler: (args, ctx) => {
      const [slug, ...nameParts] = args;
      if (!slug) return [err("Usage: new <slug> [name]"), dim("Run `templates` to list slugs.")];
      const tmpl = findTemplate(slug);
      if (!tmpl) return [err(`No template matching "${slug}". Try \`templates\`.`)];
      if (!tmpl.free) {
        if (!ctx.store.address) {
          return [
            warn(`"${tmpl.slug}" is a Pro template — connect a wallet first.`),
            dim("Run `wallet connect <pubkey>` or `wallet` for options."),
          ];
        }
      }
      const name = nameParts.join(" ").trim() || undefined;
      const app = ctx.storeActions.scaffold(tmpl.id, name);
      if (!app) return [err("Scaffold failed.")];
      return [
        ok(`✓ Scaffolded "${app.name}" from ${tmpl.slug}`),
        dim(`  ${tmpl.screens.length} screens · MWA ${tmpl.usesMWA ? "on" : "off"} · Seed Vault ${tmpl.usesSeedVault ? "on" : "off"}`),
        info(`Preview with: \`preview ${app.id}\`  ·  Deploy with: \`deploy ${app.id}\``),
      ];
    },
  },

  preview: {
    summary: "Show the screens/features of a scaffolded app or template.",
    handler: (args, ctx) => {
      const [target] = args;
      if (!target) return [err("Usage: preview <template-slug | app-id>")];
      const app = ctx.store.scaffolded.find((a) => a.id === target);
      const tmpl = app?.template ?? findTemplate(target);
      if (!tmpl) return [err(`Nothing to preview for "${target}".`)];
      const rows: TerminalLine[] = [
        info(`${app ? app.name : tmpl.name}   (${tmpl.category})`),
        dim(`  ${tmpl.blurb}`),
        line("cmd", `  Features:`),
        ...tmpl.features.map((f) => dim(`    · ${f}`)),
        line("cmd", `  Screens:`),
        ...tmpl.screens.map((s) => dim(`    · ${s.name.padEnd(14)} — ${s.summary}`)),
      ];
      return rows;
    },
  },

  apps: {
    summary: "List apps you've scaffolded in this session.",
    handler: (_a, ctx) => {
      const apps = ctx.store.scaffolded;
      if (apps.length === 0) return [dim("No apps scaffolded yet. Try `templates`, then `new <slug>`.")];
      return [
        info(`${apps.length} scaffolded:`),
        ...apps.map((a) => line("cmd", `  ${a.id}  ${a.name.padEnd(28)} ${a.template.slug}`)),
      ];
    },
  },

  deploy: {
    summary: "Build & deploy (stub) — for now emits a build plan.",
    handler: (args, ctx) => {
      const [id] = args;
      const app = ctx.store.scaffolded.find((a) => a.id === id);
      if (!app) return [err(`Unknown app id "${id}". See \`apps\`.`)];
      return [
        info(`Deploy plan for ${app.name}:`),
        dim("  1. `eas build --profile preview --platform android`"),
        dim("  2. QR install on Seeker via `eas build:run`"),
        dim("  3. `expo publish` for over-the-air updates"),
        warn("Deploy executor not wired up — this prints the plan only."),
      ];
    },
  },

  // ----- wallet ---------------------------------------------------------

  wallet: {
    summary: "Show wallet status, or run `wallet connect|disconnect|refresh`.",
    handler: async (args, ctx) => {
      const sub = args[0];
      if (!sub) {
        if (!ctx.store.address) {
          return [
            dim("No wallet connected."),
            info("Connect with: `wallet connect <base58-pubkey>`"),
            dim("On the Seeker the Mobile Wallet Adapter path lights up automatically (dev build only)."),
          ];
        }
        return [
          ok(`Connected: ${ctx.store.address}`),
          dim(`SOL:  ${ctx.store.solBalance?.toFixed(4) ?? "—"}    USDC: ${ctx.store.usdcBalance?.toFixed(2) ?? "—"}`),
          line("cmd", `  Explorer: ${explorerAddressUrl(ctx.store.address)}`, { href: explorerAddressUrl(ctx.store.address) }),
        ];
      }
      if (sub === "connect") {
        const pk = args[1];
        if (!pk) return [err("Usage: wallet connect <base58-pubkey>")];
        const r = await ctx.storeActions.connectWallet(pk);
        if (!r.ok) return [err(r.error ?? "Could not connect.")];
        const s = ctx.storeActions; // re-read after connect
        return [
          ok(`✓ Wallet connected: ${s.address}`),
          dim(`SOL: ${s.solBalance?.toFixed(4) ?? "—"}   USDC: ${s.usdcBalance?.toFixed(2) ?? "—"}`),
        ];
      }
      if (sub === "disconnect") {
        ctx.storeActions.disconnect();
        return [ok("Wallet disconnected.")];
      }
      if (sub === "refresh") {
        if (!ctx.store.address) return [warn("No wallet connected.")];
        await ctx.storeActions.refreshBalances();
        return [ok(`Refreshed. SOL: ${ctx.storeActions.solBalance?.toFixed(4) ?? "—"}   USDC: ${ctx.storeActions.usdcBalance?.toFixed(2) ?? "—"}`)];
      }
      return [err(`Unknown wallet command "${sub}". Try: connect | disconnect | refresh.`)];
    },
  },

  balance: {
    summary: "Shortcut for `wallet refresh`.",
    handler: (_a, ctx) => commands.wallet.handler(["refresh"], ctx),
  },

  // ----- payments & yield -------------------------------------------------

  pay: {
    summary: "Pay with USDC — opens your wallet via Solana Pay. `pay <amount>`",
    handler: (args, ctx) => {
      const amt = Number(args[0]);
      if (!Number.isFinite(amt) || amt <= 0) return [err("Usage: pay <amount in USDC>")];
      const { url } = buildUsdcSolanaPayUrl({
        recipient: DEVIBE_RECEIVER[CLUSTER],
        amountUsdc: amt,
        label: "Devibe subscription",
        message: `Devibe · ${amt} USDC`,
        memo: "devibe-sub",
        withReference: true,
      });
      const pay = ctx.storeActions.addPayment({
        kind: "subscription",
        amountUsdc: amt,
        recipient: DEVIBE_RECEIVER[CLUSTER],
        deeplinkUrl: url,
        status: "pending",
      });
      return [
        info(`Prepared ${amt} USDC subscription (id ${pay.id}).`),
        line("cmd", `  Tap to open your wallet and sign →`, { payUrl: url }),
        dim("After signing, paste the tx signature:  `confirm <id> <signature>`"),
      ];
    },
  },

  yield: {
    summary: "Yield vaults: `yield list` or `yield deposit <vault> <amount>`.",
    handler: (args, ctx) => {
      const sub = args[0];
      if (!sub || sub === "list") {
        return [
          info("Stable-USDC yield vaults:"),
          ...YIELD_VAULTS.map((v) =>
            line("cmd", `  ${v.id.padEnd(16)} ${apyPctFromBps(v.apyBps).padStart(5)}% APY  ${v.protocol.padEnd(9)} ${v.notes}`),
          ),
          dim("Deposit with: `yield deposit <vault-id> <amount>`"),
        ];
      }
      if (sub === "deposit") {
        const [, vid, amtS] = args;
        const vault = YIELD_VAULTS.find((v) => v.id === vid);
        const amt = Number(amtS);
        if (!vault) return [err(`No vault "${vid}". Run \`yield list\`.`)];
        if (!Number.isFinite(amt) || amt <= 0) return [err("Usage: yield deposit <vault-id> <amount>")];
        const { url } = buildUsdcSolanaPayUrl({
          recipient: vault.address,
          amountUsdc: amt,
          label: `Deposit → ${vault.label}`,
          message: `${amt} USDC · ${apyPctFromBps(vault.apyBps)}% APY`,
          memo: `devibe-yield-${vault.id}`,
          withReference: true,
        });
        const pay = ctx.storeActions.addPayment({
          kind: "yield-deposit",
          amountUsdc: amt,
          recipient: vault.address,
          deeplinkUrl: url,
          status: "pending",
        });
        return [
          info(`Prepared ${amt} USDC deposit to ${vault.label}.`),
          dim(`  APY ${apyPctFromBps(vault.apyBps)}% · payment id ${pay.id}`),
          line("cmd", `  Tap to open your wallet and sign →`, { payUrl: url }),
          dim("A real integration would call the vault's `deposit` ix; this uses Solana Pay for parity."),
        ];
      }
      return [err(`Unknown yield command "${sub}".`)];
    },
  },

  confirm: {
    summary: "Record the tx signature after signing: `confirm <payment-id> <signature>`",
    handler: (args, ctx) => {
      const [pid, sig] = args;
      if (!pid || !sig) return [err("Usage: confirm <payment-id> <signature>")];
      const pay = ctx.store.payments.find((p) => p.id === pid);
      if (!pay) return [err(`No payment "${pid}". See \`payments\`.`)];
      ctx.storeActions.markPayment(pid, { signature: sig, status: "submitted" });
      return [
        ok(`Payment ${pid} marked submitted.`),
        dim("TODO: on-chain verification (poll RPC for the receipt + Transfer log) → status: confirmed."),
      ];
    },
  },

  payments: {
    summary: "Show payments initiated in this session.",
    handler: (_a, ctx) => {
      const ps = ctx.store.payments;
      if (ps.length === 0) return [dim("No payments yet.")];
      return [
        info(`${ps.length} payments:`),
        ...ps.map((p) =>
          line("cmd", `  ${p.id}  ${p.kind.padEnd(14)} ${p.amountUsdc.toString().padStart(8)} USDC  ${p.status}  ${p.signature ?? ""}`),
        ),
      ];
    },
  },

  cluster: {
    summary: "Show the active cluster (devnet by default).",
    handler: (_a, ctx) => [info(`cluster: ${ctx.store.cluster}`)],
  },

  about: {
    summary: "What is this?",
    handler: () => [
      info("Devibe for Solana Seeker"),
      dim("Vibe-code production-ready Solana mobile apps from a single prompt."),
      dim("Pay and earn yield in USDC on-chain. Free templates for anyone."),
    ],
  },
};

export const commandNames = Object.keys(commands).sort();

export async function runCommand(raw: string, ctx: CommandContext): Promise<TerminalLine[]> {
  const trimmed = raw.trim();
  if (!trimmed) return [];
  // "help foo" → use foo's summary
  const parts = trimmed.split(/\s+/);
  const name = parts[0].toLowerCase();
  const args = parts.slice(1);

  if (name === "help" && args[0] && commands[args[0]]) {
    const target = commands[args[0]];
    return [info(`${args[0]}  —  ${target.summary}`)];
  }

  const cmd = commands[name];
  if (!cmd) {
    return [err(`Unknown command "${name}".`), dim("Type `help` to see what's available.")];
  }
  try {
    return await cmd.handler(args, ctx);
  } catch (e) {
    return [err(`${name}: ${(e as Error).message}`)];
  }
}

export const isClearCommand = (raw: string): boolean => raw.trim().toLowerCase() === "clear";
