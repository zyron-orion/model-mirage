# ModelMirage UI direction

Reading this as: a dark intelligence lab for AI model verification.
Charcoal surfaces, violet-to-blue neon accents, green for success, with
3D motion (spinning glass cube, mouse tilt on hero/verdict cards). Persian
RTL is the default locale; numbers use Latin digits in both locales.
Concept-B features live on the main app: dashboard bento, evidence gauge,
live probe terminal, sparklines, provider filter chips, probe chips,
timeout slider, and claimed-vs-observed comparison.

## Visual system

- **Surfaces:** charcoal-navy background (`#0b0e1a`) with glassy dark cards
  (`#12172b`, subtle top highlight), indigo borders (`#242e52`), 16px radii.
- **Ink & accent:** near-white text (`#eef1fb`), violet-blue gradient primary
  buttons (`#8b5cff` to `#3e9bff`), neon cyan (`#22d3ee`) as the third stop
  for the gauge, top family bar, sparklines, avatars, and focus rings.
- **Focal cards:** the hero banner and verdict card go deeper black-navy
  (`#070a16`) with violet/blue radial glow and a soft neon outer shadow.
- **Status color:** green (ok / consistent), amber (partial / testing), red
  (error / mismatch), always paired with text so color is never the only signal.
- **Typography:** Shabnam is the bundled Persian sans (default locale, RTL);
  English uses a system sans stack with serif display headings (Copernicus /
  Georgia fallback, echoing Claude). Geist Mono is reserved for endpoints,
  model names, scores, latency, and raw evidence.
- **Tables:** OpenRouter models/activity style — compact 0.9rem rows, muted
  uppercase headers, hover row highlight, mono identifiers, pill statuses.
- **Motion:** 3D hover tilts on cards, a spinning glass cube, mouse-tilt
  hero/verdict cards with layered depth, an animated probability bar, and
  a pulsing local-status dot. All non-essential motion stops under
  `prefers-reduced-motion`.

## Layout

- Desktop: a 92px dark icon rail (violet gradient logo, icon nav with tiny
  labels and count badges, compact session status at the bottom), a sticky
  blurred topbar whose title follows the current page, then exactly one
  page at a time, starting with the dashboard bento:
  - **Providers:** slim dark hero with run CTA, then provider cards in a
    two-column grid with icon-only reorder actions and two-column field rows.
  - **Run test:** one centered card (suite, timeout, rounds, guardrails, run).
  - **Results:** KPI strip (only after a run), verdict, evidence, scores and
    tables at full width; session/recent-runs/security cards form a strip at
    the bottom of this page instead of a competing third column.
  - **Updates:** one centered card.
  Finishing a run switches automatically to Results.
- Narrow screens: sidebar collapses to a horizontal nav, hero and workspace
  stack, KPIs reflow to 2 columns, tables scroll horizontally.

## Accessibility commitments

- Visible labels for every field; native buttons and inputs.
- Visible focus indicator (violet outline, ≥3:1 contrast).
- Text contrast at least 4.5:1 for normal text on light surfaces.
- Empty, loading, and error states each carry a next action.
- Minimum 44px touch targets where the layout allows.
