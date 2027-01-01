# Three-Minute Demo Storyboard — The Third Prescription

## Demo objective

Show the problem of fragmented medication information, demonstrate how the prototype consolidates a complete medication stack, and explain how adding a third prescription triggers a fresh full-stack evaluation.

**Target length:** 3 minutes maximum  
**Demo data:** Synthetic only  
**Important:** Use only implemented and tested features. Use a synthetic rule with clearly labeled test values unless the clinical rule and its evidence have been reviewed and approved by qualified experts. Never present demo output as medical advice.

## Before recording

- Prepare a clean demo account and synthetic patient profile.
- Confirm that every medication entry is labeled with its source and status.
- Prepare three synthetic prescription sources.
- Confirm the extraction output and manually verify the displayed medication details.
- Confirm that the rule engine uses deterministic, versioned test rules.
- Confirm that the evidence panel shows the rule identifier, version, calculation, source, and limitations.
- Test the entire flow once from start to finish.
- Hide API keys, personal information, browser notifications, and unrelated desktop content.
- Keep a backup screen recording in case the live demo fails.

## Timed storyboard

### 0:00–0:20 — Introduce the problem

**Show:** The product dashboard.

**Say:**
“Medication information can be scattered across different clinics, prescriptions, and patient-reported medicines. Looking at each prescription separately may not reveal the complete picture. The Third Prescription brings those fragments together so the combined medication stack can be reviewed.”

**Keep in mind:** Do not claim that the prototype detects every medication risk.

### 0:20–0:50 — Show fragmented sources

**Show:** Prescription Intake with the first and second synthetic sources.

**Action:**
1. Open the prepared synthetic prescription source.
2. Show the extracted medication fields.
3. Point out the source and any uncertain fields.
4. Confirm the entries only if the demo workflow supports confirmation.

**Say:**
“These entries come from separate synthetic sources. We preserve where each entry came from instead of treating the extracted text as automatically verified.”

### 0:50–1:30 — Consolidate the medication stack

**Show:** Medication Stack.

**Action:**
1. Show the first two source groups.
2. Highlight normalized medication names and their source references.
3. Point out active, historical, OTC, or uncertain status labels where implemented.
4. Briefly show how duplicate or ambiguous names are handled.

**Say:**
“The system consolidates the information into one source-aware stack. Normalization helps identify matching ingredients, while uncertain matches remain visible for confirmation.”

### 1:30–2:15 — The Third Prescription Alert

**Show:** Add the third synthetic prescription, then open Compound Risk Analysis or the Stack Timeline.

**Action:**
1. Add the third source.
2. Show that the full stack is re-evaluated.
3. Highlight the newly surfaced demonstration finding.
4. Show the relevant calculation and the exact rule identifier and version.

**Say:**
“This is the key idea behind The Third Prescription. The third source changes the combined picture, so the system evaluates the complete stack again—not just the newest prescription or an isolated pair. Here, a configured demonstration rule surfaces a finding that can now be reviewed.”

**Safety requirement:** Do not invent a real-world threshold or claim a clinical interaction. Use only a test rule that is clearly labeled and documented.

### 2:15–2:45 — Evidence and uncertainty

**Show:** Evidence Explorer and, if implemented, the Clinician Review Report.

**Action:**
1. Open the finding's evidence.
2. Show the source, rule version, calculation, and limitations.
3. Show an uncertain or incomplete field if the demo supports it.
4. Point out that missing information is not silently treated as safe.

**Say:**
“Every finding should be traceable to its rule and supporting evidence. If information is incomplete or ambiguous, the system asks for confirmation or reports insufficient information instead of making up an answer.”

### 2:45–3:00 — Close with impact and boundaries

**Show:** Final dashboard or review summary.

**Say:**
“Our goal is to make fragmented medication information easier to consolidate and review. This prototype is informational only. It does not prescribe, recommend medication changes, or replace a qualified healthcare professional.”

End on the product name: **The Third Prescription**.

## Suggested recording checklist

- [ ] Total duration is no more than 3 minutes.
- [ ] The opening explains the fragmentation problem quickly.
- [ ] All patient and prescription data are synthetic.
- [ ] The third-source action is visible.
- [ ] The full-stack re-evaluation is visible.
- [ ] The finding links to its rule and evidence.
- [ ] Uncertainty is shown honestly.
- [ ] No unverified clinical claim is spoken or displayed.
- [ ] No secrets or real personal information appear.
- [ ] The closing safety boundary is clear.

## If the live demo fails

Use a pre-recorded walkthrough of the same tested synthetic flow. Do not fabricate a successful result or show a mock finding as if it came from the working application. Clearly label any static prototype screens.

## Final reminder

A clear, honest demonstration of one complete workflow is stronger than rushing through many unfinished features. Keep the focus on the fragmented sources, the complete stack, the third-prescription re-evaluation, and explainable evidence.
