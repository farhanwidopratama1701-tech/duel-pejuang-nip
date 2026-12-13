---
name: cpns-question-bank
description: Build, expand, audit, and integrate original CPNS/CASN practice questions for the 17 Ruang Belajar modules. Use when increasing the bank toward 3,000 playable questions per module, creating source-grounded batches, or reviewing question quality and coverage.
---

# CPNS Question Bank Builder

## Goal

Help expand the 17 active study modules toward 3,000 playable questions each (51,000 total), without padding counts with duplicates, invalid keys, unsupported legal claims, or content copied from unlicensed banks. Report actual progress and gaps; never claim the target is complete until the repository data and module counts prove it.

Generated questions are original practice material, not official BKN questions. Do not claim that AI-assisted content was human-authored or independently verified unless that is demonstrably true.

## Before authoring

1. Read `lib/studyCatalog.ts`, `lib/studyMaterials.ts`, `lib/types.ts`, `lib/server/questionBank.ts`, and `scripts/validate-questions.mjs`. Check relevant tests before changing data.
2. Read `data/questions.json` and `data/extraTracks.json` to determine current playable counts, IDs, category balance, answer formats, and existing coverage. Compute module counts from the actual bank, not from an old report or a remembered snapshot.
3. Check `git status --short`. Preserve unrelated and pre-existing changes. Do not rewrite, sort, or regenerate a whole bank just to append a batch.
4. Build a coverage plan for the selected module: subtopics, learning objectives, item forms, and difficulty. Prefer distinct tested knowledge over repeated stems with swapped names or numbers.

## Target modules and storage

Count the three SKD modules from playable questions in `data/questions.json`:

- `twk` — `kategori: "TWK"`
- `tiu` — `kategori: "TIU"`
- `tkp` — `kategori: "TKP"`

Count the other 14 modules by exact `moduleSlug` in `data/extraTracks.json`:

- `pppk-manajerial`, `pppk-sosiokultural`, `pppk-wawancara`
- `pppk-teknis-pendidikan`, `pppk-teknis-kesehatan`, `pppk-teknis-administrasi`
- `skb-psikotes`, `skb-matstat`, `skb-komputer`, `skb-hayat`, `skb-sosbud`
- `stan-tpa`, `stan-tbi`, `stis-math`

Only count questions accepted by `isPlayableQuestion` and shown by `countQuestionsForCard`. Never count material summaries, unplayable legacy entries, duplicate IDs, or generated drafts.

## Batch scheduling toward the target

Keep the target at 3,000 per module unless the user explicitly changes it. Do not silently replace the 51,000 total target with a smaller bank-wide number.

At the start of each continuation:

1. Recompute the accepted count and remaining gap for all 17 modules.
2. Select an underfilled module with the fewest accepted questions. Break ties by choosing the module that has gone the longest without a batch.
3. Author and validate one batch of 10–25 items for that module, then recompute all counts before selecting the next module. If the sources support fewer acceptable items, import fewer and record the reason.
4. Rotate through low-count modules before adding another batch to a better-stocked module. Never let a module's lead in accepted questions grow just to make the grand total rise faster.
5. Continue until every module reaches 3,000 accepted, playable items, or report exactly which modules remain short and why. A batch that fails validation contributes zero to the target.

## Source and factual standards

- For current laws, regulations, official exam rules, health guidance, and technical standards, consult primary public sources and record the precise document/version, section or page, and access date in a batch review ledger. Confirm that the source is current before using it.
- If an answer cannot be supported by a reliable source, do not invent a fact or a citation. Mark the planned coverage gap and continue with supported topics.
- A public repository, app, or PDF is not automatically licensed for republication. Do not import its question wording or explanations without clear permission. Facts from a source should be turned into newly written prompts and explanations, not copied question text.
- Existing records without provenance are not evidence that their content is official, licensed, or non-AI.
- For each draft, retain an internal review record linking its stable question ID to its source(s), source version/date, topic, and review status. Keep provenance outside the runtime question object unless the app schema is deliberately extended.

## Authoring workflow

1. Choose one module and a bounded batch, normally 10–25 items. State the module's starting count, target, and subtopic quotas before writing.
2. Draft questions from the approved coverage plan. Give each item one clear task, one defensible answer, plausible distinct distractors, and an explanation that teaches the relevant reasoning and addresses likely mistakes.
3. Solve every item from the stem alone without looking at its supplied key. Recalculate numeric answers and verify every legal, historical, scientific, and technical claim against its source. If the correct answer is ambiguous, revise or reject the item.
4. Check for exact and near-duplicates across both banks. Also check for repeated fact-testing, answer cues, implausible distractors, accidental source copying, empty options, inconsistent terminology, and unbalanced difficulty.
5. Assign IDs that cannot collide with either bank. Shuffle answer positions where appropriate; do not let answer-letter balance override correctness.
6. Preserve each module's scoring contract:
   - Standard items use five non-empty options `A`–`E`, a matching `jawaban`, a substantive `pembahasan`, and `tkpScores: null` when not a scored TKP item.
   - `pppk-manajerial`, `pppk-sosiokultural`, and `pppk-wawancara` use `scoreScale: "1-4"`, four non-empty options `A`–`D`, an empty `E`, and unique scores 1–4 in `tkpScores`. The `jawaban` must be the highest-scoring option.
   - Keep `examTrack` and `moduleSlug` consistent with the catalog. Do not put module-specific items in the core SKD pool or vice versa.
7. Append only reviewed items to the correct JSON bank. Update directly affected exact-count tests and add focused assertions if a new behavior or scoring case is introduced.

## Validation and delivery

From the project root, run:

```text
node scripts/validate-questions.mjs --strict
node scripts/dedupe-and-sort-questions.mjs
npm test -- __tests__/learningAudit.test.ts __tests__/multiTrack.test.ts __tests__/studyCatalog.test.ts
```

The dedupe command is audit-only unless `--write` is explicitly supplied; do not use `--write` to silently remove or reorder existing user data. Fix every new error before calling the batch ready. If Node.js or a required tool is unavailable, state that clearly and use only checks that can actually be run; never report an unrun test as passing.

After validation, report:

- the number of accepted new questions by module (not draft count);
- the new actual count and remaining gap to 3,000 for each affected module;
- the source and review status, including unresolved facts or coverage gaps;
- exact validation commands that passed or could not run.

Do not inflate progress with templates that merely change names, dates, amounts, or option order. When source coverage or review capacity is the bottleneck, say so plainly and continue with another well-supported batch rather than weakening the quality gate.
