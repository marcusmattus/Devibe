// Solana mobile app templates bundled with the Devibe CLI terminal.
// Each template is a minimal, runnable Expo + Solana Mobile starter that
// the `new` command scaffolds into local state and `preview` renders.
//
// These are *declarative* previews — the actual code is read from files
// in the user's dev build when they run it. In this session they exist
// as structured data so the terminal can list, scaffold, and preview
// them without touching disk.

export type TemplateCategory = "wallet" | "defi" | "social" | "nft" | "utility" | "ai";

export interface TemplateScreen {
  name: string;
  summary: string;
}

export interface SolanaTemplate {
  id: string;
  name: string;
  slug: string;
  category: TemplateCategory;
  blurb: string;
  features: string[];
  screens: TemplateScreen[];
  usesSeedVault: boolean;    // true → opts into Seeker Seed Vault
  usesMWA: boolean;          // Mobile Wallet Adapter
  free: boolean;             // true = bundled in free tier
}

export const SOLANA_TEMPLATES: SolanaTemplate[] = [
  {
    id: "wallet-starter",
    name: "Wallet Starter",
    slug: "wallet-starter",
    category: "wallet",
    blurb: "Minimal wallet UI: balance, send SOL, send SPL token. Mobile Wallet Adapter + Seed Vault ready.",
    features: ["Connect via MWA", "Seeker Seed Vault signing", "Send SOL / SPL", "Transaction history"],
    screens: [
      { name: "Home", summary: "Balances + quick actions" },
      { name: "Send", summary: "Recipient, amount, token picker" },
      { name: "Receive", summary: "QR code + address copy" },
      { name: "History", summary: "Confirmed transactions" },
    ],
    usesSeedVault: true,
    usesMWA: true,
    free: true,
  },
  {
    id: "memecoin-tracker",
    name: "Memecoin Tracker",
    slug: "memecoin-tracker",
    category: "defi",
    blurb: "Watchlist of SPL tokens with price, 24h change, and Jupiter-powered quick-swap.",
    features: ["Jupiter quote + swap", "Price charts", "Watchlist persistence", "Push on 10% moves"],
    screens: [
      { name: "Watchlist", summary: "Pinned tokens, sortable" },
      { name: "Token detail", summary: "Chart, supply, swap button" },
      { name: "Swap", summary: "Jupiter route, slippage, sign" },
    ],
    usesSeedVault: true,
    usesMWA: true,
    free: true,
  },
  {
    id: "nft-gallery",
    name: "NFT Gallery",
    slug: "nft-gallery",
    category: "nft",
    blurb: "Browse your Metaplex cNFTs + full NFTs. Transfer, list on Tensor, view attributes.",
    features: ["cNFT + regular", "Tensor list button", "Attribute search", "Collection groups"],
    screens: [
      { name: "Gallery", summary: "Grid of owned NFTs" },
      { name: "NFT detail", summary: "Image, attributes, actions" },
      { name: "Transfer", summary: "Send to another wallet" },
    ],
    usesSeedVault: true,
    usesMWA: true,
    free: true,
  },
  {
    id: "defi-dashboard",
    name: "DeFi Dashboard",
    slug: "defi-dashboard",
    category: "defi",
    blurb: "Aggregate positions across Kamino, Drift, Jupiter, MarginFi. Rebalance, claim, compound.",
    features: ["Position aggregation", "APY tiles", "One-tap rebalance", "Claim rewards"],
    screens: [
      { name: "Overview", summary: "TVL + P&L across protocols" },
      { name: "Positions", summary: "Per-protocol rows" },
      { name: "Rebalance", summary: "Target allocations" },
    ],
    usesSeedVault: true,
    usesMWA: true,
    free: false,
  },
  {
    id: "social-feed",
    name: "Social Feed",
    slug: "social-feed",
    category: "social",
    blurb: "Wallet-native social app on Dialect / Blinks. Tip creators in USDC, follow wallets.",
    features: ["Blinks rendering", "USDC tips", "Follow by wallet", "Push notifications"],
    screens: [
      { name: "Feed", summary: "Timeline of Blinks" },
      { name: "Profile", summary: "Wallet-tied profile" },
      { name: "Tip", summary: "USDC → creator wallet" },
    ],
    usesSeedVault: true,
    usesMWA: true,
    free: true,
  },
  {
    id: "ai-agent",
    name: "AI Wallet Agent",
    slug: "ai-agent",
    category: "ai",
    blurb: "On-device Claude-powered agent that suggests swaps, deposits, and sends — you co-sign.",
    features: ["Streaming suggestions", "User co-signs every action", "Policy limits", "Dry-run preview"],
    screens: [
      { name: "Chat", summary: "Assistant conversation" },
      { name: "Policy", summary: "Spending + risk limits" },
      { name: "Approvals", summary: "Pending agent actions" },
    ],
    usesSeedVault: true,
    usesMWA: true,
    free: false,
  },
];

export const findTemplate = (idOrSlug: string): SolanaTemplate | undefined =>
  SOLANA_TEMPLATES.find((t) => t.id === idOrSlug || t.slug === idOrSlug);
