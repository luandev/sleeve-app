# UI/UX review and prototype brief · 19 December 2026

**Proposed decisions for milestone 9.** [#40](https://github.com/luandev/sleeve-app/issues/40) owns the component and state inventory. The consolidated inventory is [component and state inventory](component-inventory.md). [#62](https://github.com/luandev/sleeve-app/issues/62) owns one integrated prototype. [#41](https://github.com/luandev/sleeve-app/issues/41) owns validation. [#38](https://github.com/luandev/sleeve-app/issues/38) and [#39](https://github.com/luandev/sleeve-app/issues/39) remain closed decisions. Do not open a parallel UI epic. This is a source review and usability plan. No listener test or device observation is claimed.

### Where listeners can get stuck

| Evidence on main 0458057 | Risk to test | Prototype change |
| --- | --- | --- |
| ListeningRoom shows a header library action and an empty-state call to explore albums. | Two entry points may compete when nothing is playing. | One unmistakable primary action, Browse records. Keep the persistent library entry reachable after selection. Offer local audio where supported. |
| Library selection calls the player. The recommendation area separately offers After album and Play now. | A listener inspecting similar editions could replace a queue by mistake. | Keep an explicit Play album action and separate Details. Use Play next album with a clear replace-next explanation if needed. Keep Auto trail lower priority than an explicit selection. |
| Recommendations appear after ten seconds. | Inserting results could displace focused controls. | Keep a stable region and explain the connection. No forced navigation. Preserve the listener’s explicit next choice. |
| Transport exposes inline volume at width 850 and above. Settings also contains volume. | The most urgent adjustment may take extra navigation on phones. | Test one quick level control beside transport on compact screens, with supported advanced settings one layer deeper. |
| PR [#68](https://github.com/luandev/sleeve-app/issues/68) adds a sleeve button. PR [#66](https://github.com/luandev/sleeve-app/issues/66) proposes grouped artist cards. | A separate modal for every task would scatter the record, library and transport. | Use one inline card region. Reserve a focused overlay for zoom, source detail or precision editing. Retain a grid and keyboard path. |
| Search and filter state live inside the Library component. | Unmounting a sheet can erase a search or lose the originating row. | Give the screen a session snapshot of query, filters, sort, view, expanded artist, item key and offset. Restore by stable key with a visible fallback. |

### Interaction map

```mermaid
flowchart TD
  Start[No selection or returning listener] --> Library[Browse or search]
  Library --> Compare[Inspect record and edition]
  Compare -->|Back| Library
  Compare -->|Explicit play| Room[Listening room with persistent controls]
  Room --> Cards[Browse or pin record information]
  Cards --> Detail[Inspect image, source or credit]
  Detail -->|Dismiss and restore focus| Cards
  Cards --> Room
  Room --> Level[Quick level and Listening controls]
  Level -->|Back| Room
  Room -->|Queue next album| Next[Confirm next choice without interrupting current record]
  Next --> Room
  Room -->|Interrupted| Recovery[Retry, pause or next with explanation]
  Recovery -->|Only if intent still active| Room
  Room -->|Browse with music playing| Library
```

### Screen composition to prototype

| Context | Always reachable | Secondary access | Failure or return path |
| --- | --- | --- | --- |
| Compact phone | Current record strip, one card, card picker and bottom transport with quick volume | Track list and next record below or via named action. Keep controls above keyboard and safe area. | Back closes zoom, then detail, then sheet. Preserve card and scroll. |
| Tablet and desktop | Record and cards beside the track list, with persistent transport | Recommendations in remaining space. Search and filters stay visible while browsing. | Escape closes only the top layer. Restore the exact invoker or closest stable alternative. |
| Remote and TV | Large focus indicator, named card arrows and predictable player row | Explicit activation for seek mode, no hover-only controls, list/grid alternative to map. | Back exits adjustment before leaving the panel. No wrap from volume into a destructive action. |
| Large text or narrow landscape | Let labels wrap, simplify to one column, retain Play/Pause and track identity | Scroll secondary metadata. Reflow before clipping. | Focused controls remain visible above sticky transport. Test actual text scaling. |

**Compact example, top to bottom**

```text
Library                 Listening
Now playing · Artist — Track
[ Album cover, title and short summary ]
Previous card    Album 1/6    Next card
Choose card     Pin      Start rotation
3 of 5 ready · Checking credits
Tracks                         Up next
Previous song   Pause   Next song   Level
Elapsed ───────── seek ─────── Remaining
```

Labels illustrate hierarchy, not a fixed number of columns. Split actions into rows before shrinking touch targets. Use Album as the initial card. Test the manual default against optional rotation without changing the underlying evidence. A pinned type persists locally and updates for the playing subject. When the user reads a track-specific detail, keep its subject named if the queue moves. Never describe the previous song as current.

### State and ownership matrix

| Surface | Reads / emits | Pending, missing and interrupted behavior |
| --- | --- | --- |
| RecordStage and Album | Current album, current track, card type / inspect or pin | Show local metadata immediately. Missing art uses a quiet fallback. Reject stale updates. |
| Transport and TrackRow | Player generation, position, selected queue entry / explicit play, seek, pause | Distinguish loading, buffering, paused, interrupted, unsupported and failed. Hold position. Never auto-retry after explicit pause. |
| Library and FilterBar | Session query, result scope, selection / inspect, play, queue | Distinguish empty collection, partial search, no matches and lost connection. Preserve results and offer Clear filters or Retry as appropriate. |
| Artwork, Info and Summary | Subject, scope, sources / inspect, return, report mismatch | Label uncertain edition. Restricted assets offer a permitted source. Separate no evidence from service outage. |
| Lyrics and Files | Current recording, transport time, selected part / follow, read or inspect | No auto-scroll while reading. Distinguish untimed, instrumental, unknown quality and unavailable output. |
| Listening and Studio | Capability, level, units, draft / apply, cancel, reset | Retain focus and previous value. Describe unavailable features. No fabricated EQ or device capability. |
| Suggestions | Candidate and metadata explanation / play now or replace queued successor | Fewer than three eligible results are valid. Never silently repeat an artist to fill a layout. |

### Handoff and research

1. **[#84](https://github.com/luandev/sleeve-app/issues/84) and [#85](https://github.com/luandev/sleeve-app/issues/85)** supply listening and card flows. The first-record and return map is [listening return paths](listening-return-paths.md). The six-card matrix is [album card states](album-card-states.md). **[#86](https://github.com/luandev/sleeve-app/issues/86) and [#87](https://github.com/luandev/sleeve-app/issues/87)** cover search and controls. The search journey is [library search journey](library-search-journey.md). The volume and recovery wireframes are [volume and recovery wireframes](volume-recovery-wireframes.md). Attach a happy path, a recovery path, focus order, spoken labels and state owner to each. Prototype from fixtures while providers and permissions are pending.
2. **[#62](https://github.com/luandev/sleeve-app/issues/62)** assembles the smallest interactive path. Keep the real transport boundary or an explicit test double. Test phone and keyboard layouts before motion. Use [#83](https://github.com/luandev/sleeve-app/issues/83) fixtures, no production dependency on the gallery. The resettable walkthroughs are the [listening prototype](listening-prototype.md).
3. **[#88](https://github.com/luandev/sleeve-app/issues/88) under [#41](https://github.com/luandev/sleeve-app/issues/41)** tests tasks without naming the button to click. Alternate the order of rotation variants with comparable albums. Log observation, consequence, severity, proposed change, owner and retest. Record the input method and assistance. Do not report a preference as evidence of task completion.
4. **Decision rule.** An inadvertent track change, lost queue, inaccessible essential action, misleading evidence or inability to dismiss blocks handoff for that flow. Fix and retest it. Document minor copy or spacing findings separately. Hand off a confirmed interaction, a fallback, example props and a regression test to [#14](https://github.com/luandev/sleeve-app/issues/14) and [#75](https://github.com/luandev/sleeve-app/issues/75). Keep audio controls in [#47](https://github.com/luandev/sleeve-app/issues/47) and library implementation in [#28](https://github.com/luandev/sleeve-app/issues/28).

[Moderated usability testing guidance](https://www.gov.uk/service-manual/user-research/using-moderated-usability-testing) informs task selection. [WAI modal guidance](https://www.w3.org/WAI/ARIA/apg/patterns/dialog-modal/) informs return focus. [Slider guidance](https://www.w3.org/WAI/ARIA/apg/patterns/slider/) motivates explicit adjustment alternatives and testing touch assistive technology. [Carousel guidance](https://www.w3.org/WAI/ARIA/apg/patterns/carousel/) informs stop and restart behavior. Validate equivalent platform semantics on native devices.
