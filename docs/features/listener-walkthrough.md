# Listener walkthrough preparation

Preparation for [#88](https://github.com/luandev/sleeve-app/issues/88), feeding [#41](https://github.com/luandev/sleeve-app/issues/41). This is a proposed study protocol; no participant outcomes or product validation are claimed.

```mermaid
flowchart TD
  Setup[Build local synthetic listener and record revision] --> Preflight{Task available and fixture verified?}
  Preflight -->|No| Pending[Mark task not runnable and identify prerequisite]
  Preflight -->|Yes| Prompt[Give neutral prompt and observe without coaching]
  Prompt --> Record[Record result, assistance and consequences]
  Record --> Decision{Blocking finding?}
  Decision -->|Yes| Fix[Link decision and retest same prompt on new revision]
  Decision -->|No| Handoff[Hand off qualified findings to interaction review]
  Fix --> Handoff
  Pending --> Handoff
```

## Prepare the session

The [#62 model](listening-prototype.md) is a scripted state machine, not a participant-facing interface. Do not present a successful model test as a listener observation. The local Expo web build is a separate, incomplete interaction surface. It uses generated tones, fictional covers and records, and the synthetic credits in `e2e/credits.json`; it is not a private library. The original browser reference is a different surface and is not a substitute for the Expo observations.

From a clean checkout at the revision to be reviewed, run `npm --prefix apps/listener ci`, then `npm run app:web` and `node e2e/walkthrough-server.mjs`. Open the printed loopback Expo address in a fresh private browser session. Keep the terminal running and stop it with Ctrl+C afterward. The launcher sets its own synthetic provider and fixture paths; never supply a personal server or library. Start a fresh private session between participants so persisted preferences do not carry over. Confirm the 2024 Magnetic Fields edition, the 30-second synthetic tone and the sample producer credit load before inviting a participant. Note the exact commit, fixture revision, browser, viewport, input method and whether reduced motion is active. A web export is not an Android install or physical-device proof.

For facilitator preflight only, type `fault on` in the launcher's terminal to make synthetic track 202 unavailable; `fault off` restores it and `status` reports the switch. Enable it before choosing the 2024 edition so prefetch cannot hide the fault. These commands affect only this local fixture and do not control a real library. Clear the fault and restart the session after each rehearsal. The [interruption task](#tasks-and-completion-rules) remains held until recovery is verified.

Explain that the participant is testing the interface, not being tested; participation is voluntary, and they may stop or take a break. Obtain permission before observing. Do not request names, account credentials, private library details or recordings. Use a locally assigned session code only; store notes outside the repository. Publish only a sanitized aggregate or decision, never private recordings or raw identifiable notes.

## Tasks and completion rules

Read only the quoted prompt to the participant. Use the completion column as a private observer rule, not coaching. Start with the participant's chosen supported input method; a separate keyboard or assistive-technology session needs its own evidence. Between tasks, restore the stated starting state without explaining the control. Ask the participant to describe what they expect before activating a control. Record a wrong action or unintended playback even if the final goal succeeds.

| ID and start | Neutral participant prompt | Observer completion rule | Availability |
| --- | --- | --- | --- |
| A · empty room | “Find the 2024 edition of Magnetic Fields by Juniper Relay and start it.” | The 2024 edition is selected and its first track advances after intentional activation; record any earlier unintended play. | Synthetic Expo surface; preflight before session. |
| B · A playing | “While the music continues, find who produced this record and where that information came from. Return to the room.” | Participant identifies Mia North and Synthetic liner notes as a suggested, edition-unconfirmed source, then returns without an unintended transport command. Note if they understand the uncertainty. | Synthetic credit only; not real edition verification. |
| C · A playing | “Make the music quieter, then return to the record.” | Participant changes the level and returns, with the same selection and no unintended stop. Record whether they can find the control. | Expo settings or wide transport; synthetic tone, not a device-volume measurement. |
| D · A playing | “Show only the record for a moment, then return to what you were doing.” | Chrome is hidden, a deliberate exit restores the room, and playback is not unintentionally toggled. For keyboard input, record the exit and focus destination separately. | Current immersive chrome only; vinyl and adaptive fluid are not established by this task. |
| E · A playing | “Look for another record without replacing the one that is playing.” | Participant can inspect a different record without changing playback and understands when Play is intentional. | **Not runnable as specified** until the preview interaction is available; current library selection starts playback. Do not count a substitute as a pass. |
| F · stack | “Find another kind of information while continuing to scroll through this one.” | The intended card is selected without a mistaken page scroll, and playback continues. | **Not runnable** until the peeking stack and gesture alternatives exist. |
| G · liner | “Look through the pictures, enlarge one, and return to the page.” | Paging and zoom are distinguishable; the same page and focus return after dismissal. | **Not runnable** until the liner artwork and zoom flow exists. |
| H · missing lyrics | “Keep the words easy to find for the next record, even if they are unavailable here.” | Pin persists by destination; missing lyrics are named and never presented as another record's words. | **Not runnable** until pinning and missing-lyrics states exist. |
| I · interruption | “The music has stopped unexpectedly. Continue in the way you prefer, then return to browsing.” | Record the chosen recovery, explicit pause intent, playback result and return path; never count automatic recovery as an intentional action. | **Held for preflight**: the controlled synthetic fault is available, but recovery did not resume the failed track in the local check below. |
| J · reading variants | “Read the next piece of information, then decide when to move on.” | Compare manual and optional timed browsing using the same task and comparable records; record success, assistance and unintended transitions independently from preference. | **Not runnable** until both variants and equivalent fixtures exist. Alternate order AB/BA across successive sessions; do not claim counterbalancing from one session. |

Before each session, a facilitator should rehearse available tasks on the exact build and record any task that cannot start as **not runnable**, with a reason. Do not improvise a simulated success or merge a different surface's evidence into the result. Use the same prompt and a fresh starting state for each retest.

## Observation sheet

Copy this blank template outside the repository for each session. Do not include identifying details or raw quotations in a public issue or PR.

```text
Session code:                 Consent to observe: yes / no
Revision and fixture:         Date or relative order:
Surface, viewport, input:     Reduced motion: on / off / unknown
Order for J: AB / BA / not runnable
Task ID:                      Outcome: independent / assisted / failed / not runnable / stopped
Observed action and consequence (sanitized):
Assistance: none / neutral repeat / hint / intervention; when:
Wrong action, focus loss, or unintended audio change: yes / no / not observed; consequence:
Source confidence where relevant: participant's own assessment, without identifiers
Severity: blocking / minor / unclassified; rationale:
Decision and linked issue:    Owner role, not personal identity:
Retest revision and same prompt: outcome / pending; remaining platform limits:
```

Treat unintended track change, lost queue, inaccessible essential action, misleading source scope or inability to dismiss as blocking for that flow. Record failed and assisted outcomes even when the participant eventually succeeds. A neutral repeat restates the prompt; a hint or intervention is assistance and cannot be recorded as independent success. If a task is unavailable, distinguish that setup gap from participant failure. Keep owner feedback, facilitator heuristic review, automated browser checks and observed participant results separate. Retest each blocking finding with the same task and record the revision and observed outcome before handing it to #41. Leave unobserved keyboard, remote, screen-reader, Android and other physical-device paths pending.

## Current status

At base revision `69db6a3` plus this preparation, the local automated preflight selected the 2024 synthetic record with track 202 faulted, advanced from track 201, observed the playback error, cleared the fault and pressed Play. The expected result was track 202 advancing; the preceding synthetic track 201 was still the advancing output, and 202 did not advance within 15 seconds. This is a browser setup observation, not a participant outcome. Reproduce and resolve it before task I; do not assume it applies to native playback.

The protocol and local launcher prepare a partial session. No participant has been observed, no task result has been recorded, and the unavailable redesign interactions still need suitable test surfaces. [#88](https://github.com/luandev/sleeve-app/issues/88) and [#41](https://github.com/luandev/sleeve-app/issues/41) remain open until their evidence gates are met.
