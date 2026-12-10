// Payment flow helpers — build Solana Pay URLs so any mobile wallet can
// fulfill the transfer. This sidesteps the need for a dev build with
// Mobile Wallet Adapter (which we'll layer in later as a strictly better
// path when a Seeker / Phantom wallet is already connected).
//
// Solana Pay URL spec:
//   solana:<recipient>?amount=<decimal>&spl-token=<mint>&label=...&message=...&memo=...
//
// Flow:
//   1. User taps "Pay with wallet" → device opens the Solana Pay URL.
//   2. Mobile wallet (Phantom, Solflare, Backpack, Seeker) opens, prefills
//      the transfer, and the user signs there.
//   3. User returns to Devibe and pastes the tx signature OR we poll by
//      `reference` on-chain (follow-up).
//
// For yield deposits we point the URL at a vault's deposit account. A real
// integration would invoke the vault's `deposit` instruction instead of a
// plain SPL transfer, but Solana Pay is the correct UX seam either way.

import { Keypair } from "@solana/web3.js";
import bs58 from "bs58";
import { CLUSTER, USDC_MINT } from "../../constants/solana";

export interface SolanaPayOpts {
  recipient: string;        // base58 pubkey
  amountUsdc: number;       // decimal USDC amount
  label?: string;           // appears in wallet
  message?: string;         // longer explanation
  memo?: string;            // on-chain memo (ascii)
  withReference?: boolean;  // generate a one-time reference for later lookup
}

export interface SolanaPayResult {
  url: string;
  reference?: string;       // base58 pubkey — unique per request for polling
}

export function buildUsdcSolanaPayUrl(opts: SolanaPayOpts): SolanaPayResult {
  const params = new URLSearchParams();
  params.set("amount", opts.amountUsdc.toString());
  params.set("spl-token", USDC_MINT[CLUSTER]);
  if (opts.label) params.set("label", opts.label);
  if (opts.message) params.set("message", opts.message);
  if (opts.memo) params.set("memo", opts.memo);

  let reference: string | undefined;
  if (opts.withReference) {
    // A Solana Pay `reference` is any pubkey — we mint a throwaway one
    // whose private key we discard. We only ever use the public side to
    // correlate the resulting tx with this intent.
    const kp = Keypair.generate();
    reference = kp.publicKey.toBase58();
    params.set("reference", reference);
  }

  const url = `solana:${opts.recipient}?${params.toString()}`;
  return { url, reference };
}

// For browsers / wallets that don't register the `solana:` scheme, we
// also hand off to Phantom's universal link as a fallback. This uses
// Phantom's own protocol and *will* require the user to be in Phantom
// mobile; it doesn't go through a generic wallet.
export function phantomDeeplinkFallback(solanaPayUrl: string): string {
  const encoded = encodeURIComponent(solanaPayUrl);
  return `https://phantom.app/ul/v1/signAndSendTransaction?link=${encoded}`;
}

export function isValidBase58(s: string, minLen = 32): boolean {
  if (!s || s.length < minLen) return false;
  try {
    const decoded = bs58.decode(s);
    return decoded.length === 32 || decoded.length === 64;
  } catch {
    return false;
  }
}
