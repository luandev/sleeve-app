## Outcome

Describe the concrete problem and resulting listener behavior. Link the story and owning documentation.

Closes #

## Verification

Record the checks appropriate to this change, exact artifact/device evidence where relevant, and any remaining limitations. Distinguish unit tests, browser journeys, native bundle compilation and physical-device results.

## Release impact

Explain playback/session compatibility, data/config migrations, provider/permission changes and rollback needs when affected. Update the owning document instead of copying rules from [AGENTS.md](../AGENTS.md).

## Diagram and documentation

Include the feature's actual Mermaid diagram directly below, replacing the example. Keep it synchronized with the committed owning diagram and link that document. Show the relevant success and failure paths; describe proposed behavior explicitly. Every feature requires a diagram before implementation and in final documentation.

```mermaid
flowchart LR
  A[User action or input] --> B[Changed behavior]
  B --> C[Result]
  B --> D[Failure or fallback]
```

Owning documentation: <!-- link -->
Change record: <!-- link to .changes/*.json -->

<!-- Optional. Add one line such as "Sleeve preview: playback, settings" to request extra coverage. Choices are browse, context, playback, settings and reference. At most two clips per run. -->
