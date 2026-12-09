// Solana wallet + builder state. No private keys are ever stored — the
// user signs transactions in their own wallet via Mobile Wallet Adapter on
// native (dev build required) or a deep-link handoff (Expo Go / web).
//
// `address` is just the public key string; it comes from either:
//   - MWA `authorize` (native, dev build)
//   - a pasted address from the terminal (`wallet connect <pubkey>`)
//   - a deep-link return from Phantom on Expo Go

import { create } from "zustand";
import { Connection, PublicKey, LAMPORTS_PER_SOL } from "@solana/web3.js";
import {
  getAssociatedTokenAddress,
  getAccount,
  TokenAccountNotFoundError,
  TokenInvalidAccountOwnerError,
} from "@solana/spl-token";
import { CLUSTER, RPC_URL, USDC_MINT, type SolanaCluster } from "../constants/solana";
import { findTemplate, type SolanaTemplate } from "../constants/solanaTemplates";

export interface ScaffoldedApp {
  id: string;
  name: string;
  template: SolanaTemplate;
  createdAt: number;
}

export interface PaymentRecord {
  id: string;
  kind: "subscription" | "yield-deposit" | "scaffold-fee";
  amountUsdc: number;
  recipient: string;
  signature?: string;
  deeplinkUrl?: string;
  status: "pending" | "submitted" | "confirmed" | "failed";
  createdAt: number;
}

interface SolanaState {
  cluster: SolanaCluster;
  address: string | null;
  solBalance: number | null;       // in SOL (not lamports)
  usdcBalance: number | null;      // in USDC (6 decimals divided)
  scaffolded: ScaffoldedApp[];
  payments: PaymentRecord[];
  connecting: boolean;
  refreshing: boolean;

  getConnection: () => Connection;
  connectWallet: (pubkey: string) => Promise<{ ok: boolean; error?: string }>;
  disconnect: () => void;
  refreshBalances: () => Promise<void>;
  scaffold: (templateId: string, name?: string) => ScaffoldedApp | null;
  removeScaffold: (id: string) => void;
  addPayment: (p: Omit<PaymentRecord, "id" | "createdAt">) => PaymentRecord;
  markPayment: (id: string, patch: Partial<PaymentRecord>) => void;
}

let _conn: Connection | null = null;
let _cluster: SolanaCluster | null = null;
function getConn(cluster: SolanaCluster): Connection {
  if (_conn && _cluster === cluster) return _conn;
  _conn = new Connection(RPC_URL[cluster], "confirmed");
  _cluster = cluster;
  return _conn;
}

function isValidPubkey(s: string): boolean {
  try {
    new PublicKey(s);
    return true;
  } catch {
    return false;
  }
}

export const useSolanaStore = create<SolanaState>((set, get) => ({
  cluster: CLUSTER,
  address: null,
  solBalance: null,
  usdcBalance: null,
  scaffolded: [],
  payments: [],
  connecting: false,
  refreshing: false,

  getConnection: () => getConn(get().cluster),

  connectWallet: async (pubkey) => {
    const trimmed = pubkey.trim();
    if (!isValidPubkey(trimmed)) return { ok: false, error: "Invalid base58 public key" };
    set({ connecting: true });
    try {
      set({ address: trimmed });
      await get().refreshBalances();
      return { ok: true };
    } catch (err) {
      return { ok: false, error: (err as Error).message };
    } finally {
      set({ connecting: false });
    }
  },

  disconnect: () => set({ address: null, solBalance: null, usdcBalance: null }),

  refreshBalances: async () => {
    const { address, cluster } = get();
    if (!address) return;
    set({ refreshing: true });
    try {
      const conn = getConn(cluster);
      const owner = new PublicKey(address);
      const lamports = await conn.getBalance(owner);
      let usdc: number | null = 0;
      try {
        const mint = new PublicKey(USDC_MINT[cluster]);
        const ata = await getAssociatedTokenAddress(mint, owner);
        const acct = await getAccount(conn, ata);
        // USDC = 6 decimals
        usdc = Number(acct.amount) / 1_000_000;
      } catch (err) {
        if (err instanceof TokenAccountNotFoundError || err instanceof TokenInvalidAccountOwnerError) {
          usdc = 0;
        } else {
          usdc = null;
        }
      }
      set({ solBalance: lamports / LAMPORTS_PER_SOL, usdcBalance: usdc });
    } finally {
      set({ refreshing: false });
    }
  },

  scaffold: (templateId, name) => {
    const tmpl = findTemplate(templateId);
    if (!tmpl) return null;
    const app: ScaffoldedApp = {
      id: `app_${Date.now().toString(36)}`,
      name: name?.trim() || `${tmpl.name} Mobile`,
      template: tmpl,
      createdAt: Date.now(),
    };
    set((s) => ({ scaffolded: [app, ...s.scaffolded] }));
    return app;
  },

  removeScaffold: (id) => set((s) => ({ scaffolded: s.scaffolded.filter((a) => a.id !== id) })),

  addPayment: (p) => {
    const rec: PaymentRecord = { ...p, id: `pay_${Date.now().toString(36)}`, createdAt: Date.now() };
    set((s) => ({ payments: [rec, ...s.payments] }));
    return rec;
  },

  markPayment: (id, patch) =>
    set((s) => ({ payments: s.payments.map((p) => (p.id === id ? { ...p, ...patch } : p)) })),
}));

export { isValidPubkey };
