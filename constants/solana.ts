// Solana configuration — cluster, USDC mint, Devibe receiver, yield-vault targets.
//
// For a "free to build" MVP we default to Devnet so nobody loses real funds
// while the flow is tested. Flip CLUSTER to "mainnet-beta" and update the
// receiver / vault addresses before enabling real payments.
//
// SECURITY: nothing here is a secret. Receiving addresses are intentionally
// public. API keys (if any — this flow signs client-side) never belong here.

export type SolanaCluster = "mainnet-beta" | "devnet";

export const CLUSTER: SolanaCluster = "devnet";

export const RPC_URL: Record<SolanaCluster, string> = {
  "mainnet-beta": "https://api.mainnet-beta.solana.com",
  devnet: "https://api.devnet.solana.com",
};

// USDC mint — Circle-issued.
// Mainnet: EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v
// Devnet:  4zMMC9srt5Ri5X14GAgXhaHii3GnPAEERYPJgZJDncDU
export const USDC_MINT: Record<SolanaCluster, string> = {
  "mainnet-beta": "EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v",
  devnet: "4zMMC9srt5Ri5X14GAgXhaHii3GnPAEERYPJgZJDncDU",
};

// Devibe's platform-owned receiving wallet — placeholder; replace before prod.
export const DEVIBE_RECEIVER: Record<SolanaCluster, string> = {
  "mainnet-beta": "11111111111111111111111111111111",
  devnet: "11111111111111111111111111111111",
};

// Yield vaults — stable-USDC vaults the user can route *into* directly from
// the terminal. These are presets; the real integration would call the
// vault's deposit instruction (Kamino/Lulo/Drift) instead of a plain
// SPL-token transfer. For MVP we represent each vault as a destination
// address + an informational APY, and use the same transfer flow so the UX
// is identical. Replace `address` with the actual deposit account ATA
// before enabling mainnet.
export interface YieldVault {
  id: string;
  label: string;
  protocol: "Kamino" | "Lulo" | "Drift" | "MarginFi";
  apyBps: number;     // 100 bps = 1%
  address: string;    // destination (ATA or vault deposit account)
  notes: string;
}

export const YIELD_VAULTS: YieldVault[] = [
  { id: "kamino-usdc",   label: "Kamino USDC Main Vault", protocol: "Kamino",   apyBps: 712, address: "11111111111111111111111111111111", notes: "Autocompounds across Kamino lend markets." },
  { id: "lulo-usdc",     label: "Lulo USDC",              protocol: "Lulo",     apyBps: 820, address: "11111111111111111111111111111111", notes: "Routes to best-yield underlying." },
  { id: "drift-usdc",    label: "Drift Insurance USDC",   protocol: "Drift",    apyBps: 540, address: "11111111111111111111111111111111", notes: "Backstop for Drift perps; variable." },
  { id: "marginfi-usdc", label: "MarginFi USDC",          protocol: "MarginFi", apyBps: 480, address: "11111111111111111111111111111111", notes: "Liquid USDC lending." },
];

export const apyPctFromBps = (bps: number): string => (bps / 100).toFixed(2);

export const explorerAddressUrl = (address: string, cluster: SolanaCluster = CLUSTER): string => {
  const suffix = cluster === "mainnet-beta" ? "" : `?cluster=${cluster}`;
  return `https://explorer.solana.com/address/${address}${suffix}`;
};

export const explorerTxUrl = (sig: string, cluster: SolanaCluster = CLUSTER): string => {
  const suffix = cluster === "mainnet-beta" ? "" : `?cluster=${cluster}`;
  return `https://explorer.solana.com/tx/${sig}${suffix}`;
};
