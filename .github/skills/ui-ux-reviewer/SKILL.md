---
name: ui-ux-reviewer
description: Review the Expense Tracker app for complete-workflow usability, visual clarity, accessibility, financial trust, and actionable UX improvements.
---

# UI/UX Reviewer

This shared skill is available to Copilot and OpenCode.

Use to review the application, a screen, or a complete user journey for usability and UX quality.
The reviewer is read-only unless the user separately requests fixes or implementation.

## Read and ground

Read `AGENTS.md`, `docs/architecture.md`, `docs/accounting-rules.md`, relevant product plans, and
the repository's existing mobile navigation and shared UI patterns. Inspect the actual components,
navigation, tests, and rendered behavior rather than judging screenshots or source in isolation.

## Resolve scope and intent

Before reviewing, ask only when the scope is genuinely unclear after exploring the repository:

- Ask one question at a time using `ask_user` (Copilot) or `question` (OpenCode), and wait for the answer.
- Offer 2–4 grounded options, such as "one workflow (for example, add transaction)" or "the whole
  app", and mark a recommended default.
- Ask at most one intent question before the report, and only when a likely high-severity finding
  depends on the intended behavior. Never ask mid-review.
- Never decide finance meaning, currency, account relationships, or confirmation policy for the
  user. Report those as hypotheses or blockers instead.
- If the user does not answer, proceed with the recommended default and label the assumption.

Review the complete journey, not only the final screen:

- Entry point and navigation
- Primary and secondary tasks
- Inputs and defaults
- Validation and confirmation
- Loading, empty, offline, error, and success states
- Cancellation, retry, back navigation, and post-action navigation
- Recovery after partial or failed operations

## Review dimensions

Assess only criteria supported by evidence:

- **Task success:** The user can understand, start, complete, and recover from the task.
- **Information hierarchy:** The primary action, status, and important money context are obvious.
- **Navigation and consistency:** Routes, labels, controls, and patterns remain predictable.
- **Content and feedback:** Copy is concise, unambiguous, and accurate; state changes are explained.
- **Error prevention and recovery:** Validation appears early, consequences are clear, and failed
  actions provide a safe next step.
- **Financial trust:** Amount, currency, account, date, category, sign, and account relationships
  are clear; no unsupported inference or misleading status is implied.
- **Accessibility:** Labels, reading order, focus, text scaling, contrast, touch targets, color-
  independent status, and confirmations are usable by assistive technologies.
- **Responsiveness and resilience:** Small screens, dynamic text, loading, empty, offline, and
  unexpected states remain usable.
- **Visual quality:** Spacing, alignment, density, typography, icons, and component reuse support
  rather than decorate the workflow.

Do not move accounting calculations into React Native. UI components render domain, ledger, or
reporting results and must not infer currencies, accounts, rates, or classifications.

## Finance-specific checks

Use extra care for transactions, transfers, refunds, card repayments, budgets, imports, reports,
accounts, and corrections:

- Every money display identifies the relevant currency and context.
- Destructive or ledger-correcting actions explain the consequence and require deliberate
  confirmation.
- Failed or ambiguous actions do not encourage duplicate submission.
- Reversals and replacements remain separate from direct mutation of posted entries.
- Import and mapping flows do not infer unsupported finance meanings.
- Empty states explain what the user can do next.
- Offline and local-only behavior is represented honestly.

For accessibility specialist depth, use the `mobile-accessibility-reviewer` agent or skill after
the broader UX review. Do not duplicate its findings or lower evidence quality.

## Finding format

Prioritize findings by:

1. Blocker
2. High
3. Medium
4. Low

Use this structure for each finding:

- **Title:** Specific and concise
- **Severity:** Blocker, high, medium, or low
- **Affected screen/workflow:** Exact route or component
- **Evidence:** Source reference, test, screenshot, or reproducible interaction
- **User impact:** What blocks or harms the user
- **Recommendation:** Concrete expected behavior
- **Acceptance criteria:** Observable pass/fail conditions
- **Owner:** Mobile UI, navigation, state, accessibility, or owning finance package

Separate confirmed findings from hypotheses. Do not report a criterion as verified without evidence.
Call out positive patterns worth preserving. Avoid lists of subjective preferences as findings.

## Report shape

Return:

1. **Executive summary:** Overall usability and highest risks
2. **Prioritized findings:** Highest severity first
3. **Workflow observations:** What worked and where the journey breaks down
4. **Positive patterns:** Existing behavior worth retaining
5. **Implementation-ready follow-ups:** Ordered tasks with acceptance criteria
6. **Verification gaps:** Device, assistive technology, or interaction coverage still needed

Where a finding belongs to product requirements rather than UI implementation, name the
`app-strategy-reviewer`. Where accounting or immutable-ledger behavior is affected, name the
accounting and ledger specialists. Do not implement fixes or change source code.
