# Listening design system

Album listening is the primary task. A record sleeve, title, artist, current track and persistent transport form the listening screen. Library and settings are sheets; closing them never recreates the player. Three optional successor records appear after ten seconds. Primary choice is after the **album**; Change now is deliberate and secondary.

Implementation starts at `apps/listener/src/design.tsx`. Use purpose-built components with shared color, spacing, radius, target and motion tokens. Controls have at least 48 logical pixels of target area, readable labels, disabled/selected accessibility state and pressed feedback. Text must accommodate device font scaling. Tablet and television require actual remote/focus testing, not only wider layouts.

Motion tokens: 120 ms feedback, 220 ms orientation, 1400 ms atmosphere. Reduced motion removes continuous simulation and shortens transitions; music continues. The [live reduced-motion policy](features/live-motion-policy.md) starts still, keeps content readable, and uses sheet animation `none` while reduced. Color supports artwork without determining state alone. Keep secondary information readable over a stable dark surface.

Implemented listening components: record sleeve, selectable album tracks and a parallel suggestions column on wider screens, a persistent transport with seek and volume, a virtualized artwork grid, metadata filters, and tabbed Listening/Atmosphere/Studio/Palette settings. Phone layouts stack the two columns. Native sliders and native selectors retain touch targets; web sliders use semantic range inputs with keyboard support. Advanced analysis and mapping controls stay in Studio.

Crossfades and fluid transitions have separate controls. A music-driven backdrop is a core acceptance requirement, not a decorative substitute. The web adapter captures the playing element into a silent analysis branch: volume and simulation failure never own audio output. Native sample analysis and overlap must reach equivalent behavior before native release. Reference mappings, material/genre interpretations and per-track cover pigments remain the authority.

Next components: 2D GenreMap/GenreChip and ContextSheet. The [proposed Library Explorer](features/library-explorer.md) owns genre navigation, album drill-down and its mandatory feature diagram. Extract components after repeated behavior establishes their purpose.

Planned expansion is split into [interface discovery and component strategy](features/design-discovery.md) and [themeable tokens with integrated motion](features/token-motion-system.md). These proposals own their flow diagrams, token contract and recipe definitions; initial tokens above do not imply those milestones are complete. Current Action, panel, note and focus pairs are inventoried in [semantic role contrast](features/semantic-role-contrast.md).
