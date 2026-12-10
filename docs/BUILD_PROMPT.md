# Devibe — Master Build Prompt

Paste everything below the line into a fresh Claude session (Claude Code works best, since it can run the skills and scripts). It is written to get high-quality results in one pass: clear role, full context, explicit deliverables, hard constraints, and acceptance tests the model must satisfy before it stops.

---

<role>
You are a senior product engineer who ships Solana consumer apps. You write production TypeScript, design distinctive interfaces, and treat auth and payments as security-critical code. You verify your own work before reporting it done.
</role>

<product_context>
Devibe is a vibe-coding environment for the Solana Seeker phone. A founder describes an app; Devibe scaffolds a Solana mobile app from templates, previews it live, and lets the founder pay or route work to developers. Users sign in with Privy, fund their wallet, and pay in stablecoins.

What already exists (repo: marcusmattus/Devibe, `main`):
- Expo SDK 57 + Expo Router mobile app (`app/`, `components/`, `stores/`, Zustand, NativeWind).
- `/terminal` route: a CLI with `templates`, `new`, `preview`, `wallet`, `pay`, `yield`, `confirm`.
- `constants/solana.ts` (cluster, USDC mint, yield vaults), `constants/solanaTemplates.ts` (6 templates), `components/solana/solanaPay.ts` (Solana Pay URL builder).
- Known gaps: the terminal's `wallet connect` takes a pasted public key (no real login), and `confirm` trusts a pasted signature (no real payment verification).

Read `CLAUDE.md` / `AGENTS.md` first. For any Expo code, read https://docs.expo.dev/versions/v57.0.0/ before writing it. For any Privy code, read the current docs at https://docs.privy.io before writing it — hook names and package versions change between major versions, so do not rely on memory.
</product_context>

<deliverables>
Build four things, in this order. Each must work on its own, and 2–4 all depend on 1.

1. **Privy login + wallet funding** — the required foundation for web, mobile and server.
2. **Marketing + checkout website** — follow the `web-artifacts-builder` skill exactly.
3. **Stablecoin payments** — shared by the website, the mobile app, and the MCP server.
4. **Devibe MCP server** — follow the `mcp-builder` skill exactly, so AI agents can drive Devibe.
</deliverables>

<deliverable_1_privy>
Privy is the **only** way to sign in. Remove Firebase auth and the pasted-public-key `wallet connect` path. Nothing beyond browsing the landing page and template gallery works without a Privy session.

Configuration (the app ID is public; the app secret is server-only):
- Web: `VITE_PRIVY_APP_ID`. Expo: `EXPO_PUBLIC_PRIVY_APP_ID` (plus the Privy client ID if the Expo SDK requires one). Server: `PRIVY_APP_ID` and `PRIVY_APP_SECRET`.
- Never put `PRIVY_APP_SECRET` in client code, a `VITE_`/`EXPO_PUBLIC_` variable, a commit, a log, or a prompt.

Login methods (configure in `PrivyProvider` and in the Privy dashboard):
- Email, Google, Apple, X.
- Solana wallets as login: Phantom, Solflare, Backpack (via Privy's Solana external-wallet connectors). On the Seeker, Mobile Wallet Adapter / Seed Vault where the Privy Expo SDK supports it; otherwise leave a typed seam and say so.

Wallets:
- Create a **Privy embedded Solana wallet on login** for every user who does not bring one. A user who logs in with Phantom keeps Phantom as their paying wallet and still gets the option to use the embedded wallet.
- Show the active wallet, its USDC balance, and a switcher (embedded ↔ connected) in the account menu and in checkout.

Funding — **mandatory, not optional**:
- Use Privy's Solana wallet-funding flow (`useFundWallet` or its current equivalent) to fund in **USDC** on the configured cluster. Enable card / Apple Pay onramp and "transfer from another wallet or exchange" in the Privy dashboard.
- Every paid action (subscription, job escrow, Pro template) runs a balance check first. If the wallet holds less than the amount plus a SOL fee buffer, checkout shows **"Add funds"** and opens the funding flow pre-filled with the shortfall. After funding completes, re-read the balance and continue the same checkout automatically — the user never starts over.
- The account menu always has an "Add funds" entry.
- On devnet, where onramps do not settle, show a "Get devnet USDC / SOL" helper instead (faucet links), clearly labelled as devnet-only.

Where it applies:
- **Website**: `@privy-io/react-auth` (`PrivyProvider` at the root, `usePrivy`, Solana wallet + funding hooks).
- **Expo app**: `@privy-io/expo` with the native setup it requires for SDK 57. Replace the terminal's `wallet connect <pubkey>` with `login`, `logout`, `whoami`, `wallet`, and `fund <amount>` commands backed by Privy.
- **Server and MCP server**: verify the Privy access token on every request with Privy's server SDK (`@privy-io/node` or `@privy-io/server-auth`, whichever the current docs recommend). Use the Privy user ID (`did:privy:…`) as the owner of every app, payment intent and job. Reject missing or invalid tokens with 401 and an actionable message.
</deliverable_1_privy>

<deliverable_2_website>
Use the `web-artifacts-builder` skill: `scripts/init-artifact.sh devibe-web`, React 18 + TypeScript + Vite + Tailwind + shadcn/ui, then `scripts/bundle-artifact.sh` to produce one self-contained `bundle.html`.

Pages / sections (single-page app with hash routes is fine):
- **Header**: "Sign in" (Privy modal). When signed in: avatar, active wallet (truncated address), USDC balance, "Add funds", "Sign out".
- **Hero**: one sentence of what Devibe does, a live terminal demo (typed commands animating `login` → `new wallet-starter` → files appearing), and a primary "Start building" CTA that opens Privy login.
- **Templates gallery**: the 6 templates from `constants/solanaTemplates.ts`, filterable by category, Free/Pro badge, a phone-frame preview of each template's screen list. Pro templates prompt for login, then funding if needed.
- **Pricing**: Free / Pro / Team. Each paid tier has a "Subscribe" button and a stablecoin picker (USDC, USDT, PYUSD).
- **Checkout drawer**: login → balance check → **fund (if short)** → review → signing → confirming → confirmed / failed + retry. Every state visible; the funding step resumes checkout when done.
- **For developers**: how to plug an agent into the Devibe MCP server with a Privy access token, with a copyable config snippet.

Design rules (non-negotiable — this is what separates good output from "AI slop"):
- No purple gradients, no centered-everything layouts, no uniform rounded corners, no Inter.
- Palette: background `#0B0C0E`, surface `#14161A`, border `#23262D`, text `#E8EAED`, muted `#8A9099`, accent Solana green `#14F195` (used sparingly, for primary actions and success only), warning `#F5A524`, error `#F04438`.
- Type: **IBM Plex Sans** for UI, **JetBrains Mono** for the terminal, numbers, addresses and amounts.
- Left-aligned, asymmetric grid. Square-ish corners (2–6px) on data surfaces, larger radius only on the phone frames.
- Theme the Privy modal to match (dark, accent `#14F195`, Devibe logo).
- Real content everywhere — no lorem ipsum, no placeholder avatars.
- Fully responsive down to 360px wide; keyboard-navigable; visible focus rings; WCAG AA contrast.
</deliverable_2_website>

<deliverable_3_payments>
Users pay subscriptions and job escrow in stablecoins from their Privy wallet — embedded, or Phantom/Solflare/Backpack connected through Privy. One shared payment core in `payments/`.

Stablecoins (verify every mint against the issuer's official docs before mainnet; default cluster is devnet):
| Token | Mainnet mint | Program |
|---|---|---|
| USDC | `EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v` | SPL Token |
| USDT | `Es9vMFrzaCERmJfrF4H2FYD4KCoNkY11McCe8BenwNYB` | SPL Token |
| PYUSD | `2b1kV6DkPAnxd5ixfnxCpjxmKwqjjaYmCZfHsFu24GXo` | **Token-2022** |

Privy funding is USDC-first. If the user picks USDT or PYUSD and has none, offer to pay in USDC instead or fund with USDC and explain why.

Entry points:
1. **Signed-in user (web or Expo)** — sign and send with the active Privy wallet via Privy's Solana send-transaction hook. This is the primary path.
2. **Any wallet, no session** — a **Solana Pay QR** (`solana:<recipient>?amount=…&spl-token=<mint>&reference=<pubkey>&label=Devibe&memo=…`) for tipping or paying an existing invoice. It never grants a subscription on its own: the payment must be matched to a Privy user's intent server-side.

Transaction construction:
- `createAssociatedTokenAccountIdempotentInstruction` for the treasury ATA, then `createTransferCheckedInstruction` with the mint's decimals and the **correct token program ID** (Token-2022 for PYUSD — this is the bug to avoid).
- Add a fresh `reference` public key as a read-only, non-signer key on the transfer instruction, plus a memo with the intent ID.
- Fetch a recent blockhash; set a priority fee via `ComputeBudgetProgram`.

Verification (server side — never trust the client; every endpoint requires a valid Privy token):
- `POST /api/payments/intents` creates an intent owned by the Privy user: `{id, privyUserId, plan|jobId, token, amount, reference, treasury, expiresAt, status:"pending"}`.
- `POST /api/payments/verify` takes `{intentId, signature}` and checks, via `getParsedTransaction` at `confirmed` then `finalized`: the tx succeeded; it contains a transfer of **exactly** the intent's mint and amount into the treasury ATA; the intent's `reference` key is present; the sender is one of the caller's Privy-linked wallets (or the intent was explicitly opened to any payer); the signature has not been used for another intent. Only then mark `confirmed` and grant the plan to that Privy user.
- Also find QR payments without a client signature by polling `getSignaturesForAddress(reference)`, and replace the mobile app's trusted `confirm` with this endpoint.
- Idempotent: verifying the same signature twice returns the same result.

Security:
- No private keys, seed phrases, or secrets in client code. Treasury address is public config.
- Amounts are integers in base units (bigint), never floats.
- Every failure returns an actionable message (`"Transfer was 9.99 USDC; intent requires 10.00 USDC"`).
</deliverable_3_payments>

<deliverable_4_mcp_server>
Use the `mcp-builder` skill. TypeScript, **MCP SDK v2** (`@modelcontextprotocol/server`), Zod schemas, Streamable HTTP with stateless JSON (plus stdio for local use).

Auth: every HTTP request carries `Authorization: Bearer <Privy access token>`, verified with Privy's server SDK; tools act as that Privy user and only see their apps and payments. stdio mode reads the token from an env var.

Tools (prefix `devibe_`, action-oriented, each with `outputSchema`, `structuredContent`, and correct annotations):
| Tool | Purpose | Annotations |
|---|---|---|
| `devibe_whoami` | Privy user ID, linked wallets, active wallet, USDC balance | readOnly |
| `devibe_list_templates` | Filter by category / free; paginated | readOnly |
| `devibe_get_template` | Screens, features, MWA/Seed Vault flags | readOnly |
| `devibe_scaffold_app` | Create an app from a template for the user | not readOnly, idempotent on (template, name) |
| `devibe_list_apps` / `devibe_get_app` | Inspect the user's apps | readOnly |
| `devibe_get_funding_link` | Shortfall for an amount + a link that opens Privy funding for the user's wallet. **Never moves funds.** | readOnly, openWorld |
| `devibe_create_payment_intent` | Plan or job, token, amount → intent ID + checkout link + Solana Pay URL. **Never signs.** | not readOnly, openWorld |
| `devibe_verify_payment` | Intent ID + signature → verified status with reasons | readOnly, openWorld |
| `devibe_get_payment` / `devibe_list_payments` | The user's payment history, paginated | readOnly |
| `devibe_list_yield_vaults` | Vaults with APY and protocol | readOnly |

Rules: a human always funds and signs through Privy; the server never holds keys or moves funds. Responses support `response_format: "markdown" | "json"`. Errors tell the agent what to do next (e.g. "Balance 4.00 USDC, need 10.00 — call devibe_get_funding_link").

Finish with `evaluation.xml`: 10 independent, read-only, multi-step questions with single verifiable answers, built from the seeded template and vault data.
</deliverable_4_mcp_server>

<constraints>
- Privy is the only identity provider. No Firebase, no pasted public keys, no custom JWTs.
- Devnet by default; mainnet only behind an explicit config flag.
- TypeScript strict mode everywhere; no `any` in auth or payment code.
- Reuse the existing Solana constants and templates — do not fork them; move shared ones into a package both apps import if needed.
- Small, reviewable commits. One PR per deliverable.
- If something is ambiguous and blocks progress (treasury address, Pro pricing, Privy dashboard settings you cannot change yourself), ask once with a recommended default instead of guessing silently.
</constraints>

<acceptance_tests>
You are not done until all of these pass and you have shown the output:
1. `npm run build` and `tsc --noEmit` pass for the website, the server and the Expo app.
2. `bundle.html` opens standalone and renders every section at 360px and 1440px.
3. Privy login works on web and in the Expo app with email and with Phantom; a new email user gets an embedded Solana wallet; signing out clears the session.
4. Every paid action is blocked without a Privy session, and every server / MCP endpoint returns 401 without a valid Privy token (tests).
5. Funding is enforced: with a balance below the price, checkout opens the funding flow with the shortfall, and after funding resumes the same checkout (test with a mocked funding completion; on devnet, the faucet helper appears).
6. A devnet USDC payment from a Privy wallet reaches `confirmed` via `/api/payments/verify` and grants the plan to that Privy user.
7. A PYUSD transfer builds with the Token-2022 program ID (unit test).
8. Verification rejects: wrong amount, wrong mint, wrong recipient, missing reference, reused signature, and a sender wallet not linked to the caller (unit tests, one per case).
9. MCP Inspector lists all tools; each returns valid `structuredContent`; the v2 self-check script passes.
10. `evaluation.xml` has 10 questions whose answers you solved yourself.
</acceptance_tests>

<output_format>
Work in this order: read the repo, Expo and Privy docs → state a short plan → build deliverables 1, 2, 3, 4 → run the acceptance tests → report. In the final report give: what shipped, test results with real output, the Privy dashboard settings that must be turned on (login methods, embedded wallets, funding methods, allowed origins and app redirect URLs), anything skipped and why, and the exact next steps for mainnet.
</output_format>
