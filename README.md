<div align="center">

# PayCheckpoint

### Check before you send. · টাকা পাঠানোর আগে যাচাই করুন।

**A bilingual (English/Bangla), local-first payment-safety prototype for Bangladesh mobile financial services (MFS) users.**

[![Live Demo](https://img.shields.io/badge/Live_Demo-paycheckpoint.pages.dev-0a7d5c?style=for-the-badge)](https://paycheckpoint.pages.dev)
[![Version](https://img.shields.io/badge/version-1.32.0-blue?style=for-the-badge)](package.json)
[![Tests](https://img.shields.io/badge/tests-280_passing-brightgreen?style=for-the-badge)](#build-and-test)
[![Node](https://img.shields.io/badge/Node-%E2%89%A520-339933?style=for-the-badge&logo=node.js&logoColor=white)](package.json)
[![Cloudflare Pages](https://img.shields.io/badge/Hosted_on-Cloudflare_Pages-F38020?style=for-the-badge&logo=cloudflare&logoColor=white)](https://paycheckpoint.pages.dev)

[![PayCheckpoint live site](https://image.thum.io/get/width/1200/https://paycheckpoint.pages.dev)](https://paycheckpoint.pages.dev)

**[▶ Open the live app](https://paycheckpoint.pages.dev)** · [Documentation index](docs/README.md) · [Run locally](#run-locally)

</div>

## What it does

PayCheckpoint gives you a separate place to pause before money moves:

- **Before payment** — record the recipient and amount you *intend* to pay, then compare them against the values you are about to enter in your wallet app. A single changed digit is flagged.
- **Suspicious message** — review a payment request or conversation locally for common scam patterns, in English or Bangla.
- **After payment** — if money has already left, organise your evidence into a Payment Incident Dossier with a share-safe brief and sensible next steps.
- **Evidence Map** — six sources (intent, instruction, entry, SMS, receipt, screenshot) compared side by side, each labelled by where it came from.
- **Receipt review** — OCR-assisted receipt-field checking with manual confirmation.
- **Optional AI Copilot** — a consent-gated, redacted narrative can be sent to Cloudflare Workers AI for a plan; a deterministic offline plan always works without it.

## Honest limitations — read this first

> [!WARNING]
> PayCheckpoint is a **synthetic-data prototype, not a production financial service.** It works *alongside* your wallet: it does not read, control, send, cancel, reverse, authenticate, or verify real wallet transactions. **Do not enter real SMS, personal identifiers, transaction references, PINs, or OTPs.**

- No real bKash/Nagad/provider integration is connected in the public build.
- Cloud AI evaluation (developer-run, 5 Nov 2026, 8 fictional scenarios): 7/8 English plans returned and passed all rated criteria; **0/4 Bangla plans returned (HTTP 502 on every attempt)**. Code-side causes were found and fixed after that run (a 900-token output cap that truncates Bangla JSON, a safety filter that rejected cautious Bangla uncertainty phrasing, and the configured model being retired by Cloudflare on 20 Nov 2026), and after redeployment a single synthetic Bangla smoke check returned a coherent Bangla plan (HTTP 200, 18 Dec 2026; the previously failing English mismatch case also returned a plan). That is a smoke check, not a re-evaluation — the full scenario set has not been re-run or re-rated; the offline bilingual plan returned 8/8. This is not an independent or blinded benchmark. See `qa-shots/copilot-evaluation/EVALUATION.md`.
- Redaction before any AI request is best-effort, not guaranteed anonymization.
- Detection is pattern-based guidance, not fraud proof. Always verify through your provider's official channels.

---

PayCheckpoint is a bilingual (English/Bangla), local-first **B2C prototype** for individuals using Bangladesh mobile financial services (MFS). Its core job is to give a consumer a separate place to record the recipient and amount they intend to pay, compare that intent with the values they are preparing to enter in their own wallet app, review suspicious payment requests, and organise evidence and next steps if a payment goes wrong. The product combines source-aware Checkpoint Intelligence, a six-source Evidence Map, local message/conversation review, receipt-field review, a Payment Incident Dossier and a share-safe brief. It works alongside a wallet; it does not read, control, send, cancel, reverse, authenticate or verify real wallet transactions. The current build is a synthetic-data prototype, not a production financial service: do not enter real SMS, personal identifiers, transaction references, PINs or OTPs.

Browse the [documentation index](docs/README.md) for architecture, deployment, integrations, evaluation records and historical implementation notes.

## Public application and production provenance

- Live application: https://paycheckpoint.pages.dev
- Live AI: an owner-supplied report dated 4 November 2026 records one successful synthetic Qwen3 Workers AI inference request. This is an integration smoke test, not an accuracy or fraud-detection benchmark. A developer-run bilingual evaluation dated 5 November 2026 (see `qa-shots/copilot-evaluation/EVALUATION.md`) tested the cloud Copilot on 8 fictional scenarios: 7 of 8 English plans returned and passed all five rated criteria; 0 of 4 Bangla plans returned (HTTP 502 on every attempt); the bilingual offline plan returned 8 of 8 English plans. The evaluation is developer-run, not independent or blinded, and is not an accuracy benchmark.
- After deploying the build-provenance update, inspect https://paycheckpoint.pages.dev/build-info.json. It should expose only the package identity, production branch and full source commit SHA. Compare the SHA with GitHub main before calling the latest source deployed.

## Run locally

Requirements: Node.js 20 or later. No npm dependencies are required.

```bash
npm run dev
```

Open `http://127.0.0.1:4173`. The local Node version keeps the deterministic offline plan available and makes **no hosted AI request**. Do not expect Cloud AI to be configured locally.

## Public demo: Cloudflare Pages + free Workers AI

The public AI option uses a Cloudflare Pages Function and the Workers AI binding named `AI`. It does **not** use Gemini, a Google API key, or a model-provider API key. The chosen model is `@cf/google/gemma-4-26b-a4b-it`. (The previous model, `@cf/qwen/qwen3-30b-a3b-fp8`, was retired by Cloudflare on 20 Nov 2026 and now returns HTTP 410; Gemma 4 26B A4B is one of Cloudflare's recommended replacements.)

1. Put the project in a Git repository you control and connect it to Cloudflare Pages.
2. Set the build command to `npm run build:pages` and the output directory to `dist`.
3. In the Pages project's **Settings → Functions → Bindings**, add a **Workers AI** binding named exactly `AI`.
4. Redeploy the project. The status endpoint should show Workers AI as configured.
5. After deployment, run `npm run qa:live-copilot -- --base-url https://your-public-pages-domain`. This makes one real inference request with a clearly synthetic case and consumes a small amount of Workers AI quota. It verifies the binding and output shape; never send real customer or payment data through this check. The automated tests mock the binding and do not prove your account/model call works.

Cloudflare currently documents a free daily Workers AI allocation of **10,000 Neurons**, resetting at 00:00 UTC. It is a quota, not unlimited use. When the free allocation is exhausted, requests can fail; PayCheckpoint must fall back to its private offline plan. Check the official pricing page before deployment because provider terms can change. No paid fallback is configured.

Cloudflare's current policy says standard stateless Workers AI inference content is not retained after processing and is not used to train models. This does **not** mean no data is processed: Cloudflare may retain operational metadata, and content can be stored if a stateful feature, application logging, caching, or a connected storage service is enabled. This project does not intentionally enable those stateful features for the Copilot request. Only a best-effort redacted narrative, local warning categories and categorical comparison states are sent, and only after explicit consent. Redaction is not guaranteed anonymization. Do not enter names, phone numbers, account details, payment references, raw SMS, PINs or OTPs. The separate SMS field and screenshot bytes are not sent by this Copilot route. Review the provider's current [data-usage policy](https://developers.cloudflare.com/workers-ai/platform/data-usage/) before deployment.

The free Workers AI allocation is a **daily quota, not unlimited inference**: 10,000 Neurons/day, resetting at 00:00 UTC. On the Free plan, requests can fail after the quota is exhausted; usage above the allowance requires the Paid plan and is billed at the currently documented rate. Some models have separate paid requirements. See [current pricing](https://developers.cloudflare.com/workers-ai/platform/pricing/) and the [Gemma 4 model page](https://developers.cloudflare.com/workers-ai/models/gemma-4-26b-a4b-it/). No paid fallback is configured in PayCheckpoint.

## Build and test

```bash
npm run check
npm test
npm run qa:browser
npm run qa:focus
npm run qa:benchmark-ui
npm run qa:pages-build
npm run qa:receipt-lens
npm run qa:first-time
npm run qa:responsive
npm run qa:served-origin
npm run qa:live-copilot -- --base-url https://your-public-pages-domain # only after deployment; sends one synthetic AI request
npm run generate:receipt-pilot
npm run qa:receipt-pilot
npm run qa:receipt-pilot-psm3
npm run qa:receipt-pilot-psm11
npm run qa:recovery
npm run qa:incident-dossier
npm run qa:share-brief
npm run qa:sequence
npm run qa:evidence-integrity
npm run qa:report-download
npm run qa:followup
npm run qa:independent-eval
npm run qa:release
npm run qa:sequence-evaluation
npm run qa:evaluation
npm run qa:ai-safety # deterministic bilingual AI response-safety guard matrix; not model accuracy
npm run build:pages
npm run qa:pages-build
```

`qa:release` runs the deterministic release matrix (source, unit/integration, synthetic regression, evaluation-status, Pages build/security). Run each focused browser command separately; browser process orchestration is intentionally not chained because Chromium child processes can stall in constrained environments.

`build:pages` creates a public static bundle in `dist/`; it copies only `index.html`, `assets/`, `js/`, `_headers` and a minimal public `build-info.json` containing the package version, Cloudflare branch and source commit SHA. The manifest makes production provenance inspectable at `/build-info.json` without exposing secrets. Cloudflare Pages discovers the root `functions/` directory separately. The Pages demo deliberately disables encrypted saved-case storage, all payment-provider connectivity, and the local synthetic provider lab. These remain available only in the local Node project where their documented prerequisites apply.

## Implemented workflows

- English/Bangla responsive consumer experience with three clear first-use routes: before payment, suspicious message, and after payment. The single-message coach is the default entry for message review; full conversation sequence review is optional progressive disclosure.
- Pre-payment recipient/amount comparison and screenshot-assisted manual review.
- Local heuristic single-message coach with visible warning reasons and uncertainty.
- Conversation Sequence Intelligence: local review of up to 30 explicitly labelled messages, identifies selected ordered tactic patterns across the same user-labelled “Other” party, warns on reversed timestamps, supports English/Bangla, and exports only aggregate pattern metadata (never transcript or excerpts). This is a transparent rule/sequence review, not a trained classifier or fraud verdict.
- Evidence Map with field-level source/provenance and stale-evidence handling.
- ReceiptLens: optional browser OCR for candidate extraction, user review and correction, plus a manual fallback. The OCR runtime/language data are fetched on first use; real OCR accuracy must be measured on labelled screenshots before making accuracy claims. ReceiptLens requires recipient/amount context to suggest values and avoids unlabelled numbers, sender lines and fee/balance labels when recognized. During an active run, users can cancel OCR; a new screenshot/case invalidates old work, and late results from cancelled runs are discarded. Cancellation during worker initialization is best-effort because Tesseract.js does not expose its internal download abort through the worker handle.
- Evidence-to-Action Copilot: deterministic private offline plan locally; optional Cloudflare Workers AI on a Pages deployment with an `AI` binding, explicit consent, input allowlists, best-effort redaction and strict output validation.
- Situation-specific Recovery Navigator with official provider/regulator guidance.
- Payment Incident Dossier with local call scripts, scenario-specific bilingual provider questions, information-readiness indicators, user-reported contact history, masked reference suffixes, and a CIPC formal-complaint preparation checklist. CIPC inquiries remain selectable before formal complaint prerequisites are complete.
- Call Preparation & Follow-up Intelligence: user-selected or provider-timeframe-as-reported follow-up plans, validated action/stage choices, user-reported timeline events, and privacy-minimised RFC 5545 calendar export. Plans stay in the current page only until exported; PayCheckpoint does not send reminders or monitor providers.
- Evidence timeline and structured recovery pack.
- Evidence Integrity Manifest: browser-local SHA-256 fingerprints for up to eight selected files (10 MiB each), duplicate detection, later byte comparison, validated JSON manifest import/export, and opt-in inclusion in the Share-Safe Brief. Hashes do not authenticate evidence or prove origin/time/transaction occurrence. Requires Web Crypto in a secure browser context (HTTPS or localhost).
- Share-safe incident brief with local preview, explicit sharing choices for call prompts/follow-ups, and browser Print/Save as PDF. Both new options default off.
- Local synthetic provider-contract lab and fail-closed bKash integration readiness checks in the Node version.

## First-time B2C journey (Step 14)

- The start screen presents exactly three consumer situations: check before sending, review a suspicious message, or get help after money has been sent. It explicitly says recovery examples use fictional confirmation messages only; users are told not to enter real SMS, identifiers or credentials.
- Message review has its own route; the single-message, local-only coach appears first and full conversation-sequence review is optional, collapsed progressive disclosure.
- The basic payment form separates intended details from the values the user is preparing to enter in their own wallet app. Seller-message parsing and screenshot/OCR review are optional advanced disclosures.
- Exact matches lead to a manual pre-confirmation checkpoint, never a simulated transfer. Users are asked to check the recipient/name, amount and fee inside the actual provider app. Optional attestations are marked user-reported.
- A mismatch correction changes only PayCheckpoint's local comparison values. A persistent warning explicitly says that the actual bKash/Nagad/Rocket app was not changed.
- Recovery SMS review now optionally captures the user's intended recipient and amount in English or Bangla, enabling receipt-versus-intent digit/amount comparison; missing post-payment entered values do not block recovery, while prevention still requires all four values.
- Incident jump-navigation links scroll to their sections inside the open incident workspace instead of returning to the landing page.
- English/Bangla first-time journey coverage includes the prototype/privacy FAQ, concise field hints, and readable mobile progress labels at seven widths (320–1440px); a separate responsive audit tests 10 screens × 7 widths. These are automated interface checks, not participant usability evidence.

## Latest release and submission pack (v1.32.0)

The v1.32.0 release adds a refreshed, depth-layered Evidence Map with clearer source states, tactile source cards, keyboard focus cues and a responsive field-investigation flow. The historic v1.27.2 release audit is retained in `docs/STEP15_RELEASE_AND_SUBMISSION_AUDIT.md`; its dated findings describe that earlier release, not the current source. The current v1.32.0 Checkpoint Intelligence and fail-closed preflight changes are recorded in `docs/STEP16_CHECKPOINT_INTELLIGENCE.md`. A 4 November owner-supplied production report records one successful synthetic Cloudflare Workers AI request and API failure-path checks; it was generated before the current v1.32.0 source. On 5 November 2026 the live deployment was independently verified: https://paycheckpoint.pages.dev/build-info.json reported commit `ebeae65` (version 1.32.0, branch main), matching the then-current GitHub main head, and a developer-run bilingual Copilot evaluation made 12 live calls against it (see `qa-shots/copilot-evaluation/EVALUATION.md`). Re-verify build-info parity after any further push before calling the live site current.

The final five-slide deck (`PayCheckpoint-YUNet-Deck-v2.pptx`) is in the owner's submission package — it was rebuilt from the deployed build and visually verified slide by slide — because the GitHub connector accepts text files only and cannot push the binary. The English speaker notes, production verification report and final submission checklist are in `submission/`; the draft deck still tracked there (`PayCheckpoint-AIgnite-Draft-5slides.pptx`) must NOT be submitted. The current source revision and validation history are available from the [GitHub main branch](https://github.com/Rubai106/PayCheckpoint/tree/main) and [GitHub Actions](https://github.com/Rubai106/PayCheckpoint/actions); use the latest run associated with the main-branch head when checking release readiness. The public app is https://paycheckpoint.pages.dev. Checkpoint Intelligence selects one source-aware next action after reconciliation; its guidance is deterministic and is not an AI fraud verdict. The exact organizer-provided sticker is committed at `assets/aignite-buildathon-sticker.webp` and rendered in the source navbar. Independent held-out OCR/conversation evaluation and participant usability testing remain NOT RUN.

## Competition alignment and judge readiness (checked 5 November 2026)

The current official Devpost page displays four weighted criteria totalling 50 marks: Problem & User Value (12), Solution & Innovation (12), AI & Technical Implementation (10), and User Experience & Product Readiness (16). The rules also mention Presentation and Pitch, but it is not a separate line in that weighted breakdown. See the [official event listing](https://yunet-aignite26.devpost.com/) and [rules](https://yunet-aignite26.devpost.com/rules).

A provisional source-and-evidence review estimates **39/50** (reviewer variation band approximately 37–42). This is not an organizer score, guaranteed result, or proof of a 45+ outcome. The full rationale, competitive positioning and evidence-led path toward 45+ are recorded in [the 5 November judge-readiness audit](docs/JUDGE_READINESS_AUDIT_2026-11-05.md).

Latest application-code merge on `main`: [`b21f592a133621186f1d99b3e1ba24b2d94b3cac`](https://github.com/Rubai106/PayCheckpoint/commit/b21f592a133621186f1d99b3e1ba24b2d94b3cac), via [PR #7](https://github.com/Rubai106/PayCheckpoint/pull/7). Its final source tree passed [GitHub Actions run #216](https://github.com/Rubai106/PayCheckpoint/actions/runs/42008374616) on PR head `4118b65bd4f1b2b9c685fc321c50de617c11c0b3` before squash merge: all seven stages passed. Subsequent commits in this update only synchronize documentation; read the live `main` ref before comparing deployment provenance. This validates repository source, not deployment; the live `/build-info.json` still needs to be compared with the then-current main SHA.

Submission status needs owner confirmation: the exact sticker is present in source, but production display is unverified; the repository contains a draft five-slide deck only; and the final Devpost submitted state has not been verified. Human usability and independent AI/OCR/conversation validation remain NOT RUN.
## ReceiptLens lifecycle reliability (Step 13)

- ReceiptLens now has an English/Bangla Cancel OCR control, idempotent worker termination, stale-run guards, and new-image/new-case invalidation. A cancelled run cannot overwrite a newer run. See `docs/STEP13_RECEIPTLENS_LIFECYCLE.md` for implementation, QA and the initialization-download limitation.

## ReceiptLens technical OCR pilot (Step 12)

- A separate 24-image, clearly watermarked synthetic pilot has now been run with the installed native Tesseract CLI 5.5.0 and `eng` / `ben` data. It includes 8 English, 8 Bangla and 8 mixed fixtures, with clean/degraded layout conditions.
- The best field-suggestion setting on this specific generated layout was PSM 6: 24/24 expected recipient candidates, 23/24 expected amount candidates, both fields in 23/24, zero sender-number leaks and one wrong amount candidate (`475.50` recognized as `47550`). The UI does not auto-correct that value.
- PSM 6 is pinned explicitly in the browser worker. The native CLI result is **not** Tesseract.js browser accuracy; browser-engine parity remains unestablished. Full-page transcription CER/WER was materially worse in PSM 6 than PSM 3, so PSM 6 is chosen only for the app's labelled field extraction task.
- Run `npm run generate:receipt-pilot` then `npm run qa:receipt-pilot` to reproduce PSM 6. `npm run qa:receipt-pilot-psm3` and `npm run qa:receipt-pilot-psm11` reproduce the comparison modes. These commands require Python 3 + Pillow and local Tesseract 5.x with `eng` and `ben`; they need no network, paid API or Google key.
- The independent OCR plan remains **NOT RUN**: no real provider screenshots, two-reviewer labels, adjudication or held-out browser-engine evaluation have been collected. The synthetic pilot is an engineering diagnostic, not market or production validation.

## AI response-safety validation

The Cloudflare Workers AI Copilot output passes through server-side validation before display. `npm run qa:ai-safety` runs a 31-case developer-authored English/Bangla matrix for unsafe instructions and protective warnings. It tests the response guard only—not model accuracy, factuality, or real-world safety. The latest 31/31 developer-authored guard cases passed in [GitHub Actions #41949838344](https://github.com/Rubai106/PayCheckpoint/actions/runs/41949838344); see the [case-level report](evaluation/ai-copilot/response-safety-latest.json) and [design limits](docs/AI_RESPONSE_SAFETY.md).

## Independent evaluation status (Step 11)

- `evaluation/independent/` contains a dual-review annotation protocol, fixed development/held-out planning templates, held-out-only metric runners for conversation rules and real OCR output, and an anonymous formative-usability summary tool.
- The templates are intentionally unfilled. Current independent evaluation status is **NOT RUN**: no stimuli have been curated/adjudicated, no real OCR screenshots have been scored, and no participant sessions have been conducted.
- Run `npm run qa:independent-eval` to generate explicit `NOT_RUN` reports until valid held-out data are supplied. The evaluator rejects cross-split duplicate hashes and requires blind dual review plus a distinct adjudicator.
- Do not describe the existing developer-authored 50-case and 17-case suites as independent evaluation.

## Important limitations

PayCheckpoint cannot authenticate SMS or screenshots, verify wallet ownership, query arbitrary personal MFS transfers, intercept/cancel/reverse/freeze a transaction, submit a complaint, or guarantee recovery. The evidence hash (where used) can show whether a file's bytes changed after hashing; it does not prove that the file was genuine or when it was originally created. All user-reported actions remain unverified unless backed by an actual authoritative source.

The Evidence Integrity Manifest keeps selected bytes local and stores only fingerprint metadata in page memory; JSON manifests are unsigned and hash matches prove byte equality only.

The hosted Pages demo has no encrypted case-storage backend or live payment-provider adapter. Do not present local synthetic tests as live provider tests. Human usability, real OCR accuracy, an independently labelled conversation benchmark, complete accessibility review, real calendar-app import verification and independent security review remain necessary before a production launch.

## Buildathon submission requirements

The exact organizer-provided “Built For Ostad Presents YUNet AIgnite Buildathon 2026” artwork is included as `assets/aignite-buildathon-sticker.webp` and displayed in the navbar in `main`. The landing page now includes the interactive Intent → Instruction → Entered Details payment stack, a live source comparison below the pre-send form, and a compact Bangladesh Bank problem-context strip. The public deployment still needs to be checked against the current source commit via `/build-info.json`; verify the navbar and main flow on clean desktop and mobile browsers after redeployment. The required presentation deck must contain no more than five slides.
