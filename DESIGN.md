# ModelMirage UI direction

Reading this as: a local-first LLM fingerprinting console for technical analysts,
in a dark intelligence-lab language, dial **ENERGY 2 / RHYTHM 2 / MOTION 1**.
Persian RTL is the default locale; numbers use Latin digits in both locales.

## Where the identity comes from

The product answers one question: *is this endpoint really serving the model it
claims?* Everything on screen exists to make evidence inspectable, so the
interface treats measured values as the hero and decoration as the servant.
Violet and blue mark the two things worth a glance: the primary action and the
evidence trail. Green marks a verified claim. Nothing else is allowed a color.

- **Glow is a focal tool, not a texture.** Dashboard: the hero banner only.
  Results: the verdict card only. Every other surface is matte. This is why the
  eye lands on the hero and on the verdict instead of on a field of glow.
- **The gradient is reserved for the primary action** (`--grad-primary`). A
  gradient on every button would erase the difference between "run a
  fingerprint" and "export CSV".
- **Dark is the product's medium, not a trend.** Key handling, wire probes, and
  latency readings are the subject matter; the console is where that work
  happens. There is no light theme to toggle, and none is claimed.

## Visual system

- **Surfaces:** charcoal-navy ramp. `--bg #080a13` page, `--surface #10142a`
  panel, `--surface-2/3` for raised and selected states, `--surface-inset
  #0b0f20` for fields and logs. Borders do the elevation work; a single
  `--shadow-float` is kept for genuinely floating layers (search results).
- **Ink:** `--text #eef1fb`, `--text-2 #b6bfd8`, `--text-3 #8992b0`. The three
  levels are all AA or better on every surface they sit on (5.9:1 lowest).
- **Palette cap:** charcoal neutrals + violet `#8b5cff`, blue `#3e9bff`, green
  `#2fd27d`, with amber `#f5b544` and red `#ff6b6b` only as warning and error
  semantics. Five hues never compete for attention in one view.
- **Radius scale:** 18px page cards, 14px panels, 10px controls, 8px inline
  chips. Pills are reserved for status and filter chips, so a rounded shape
  still means "this is a state or a filter".
- **Status color is never alone.** Every state ships a label: verdict pills,
  `conn-chip`, `.status.ok/.error`, and the connection line under each provider.
- **Typography:** Shabnam for Persian (bundled, RTL default), the system sans
  stack for English, Geist Mono for machine data only: base URLs, model ids,
  probe ids, token counts, latencies, scores. Mono signals "verbatim value",
  not "technical aesthetic".

## Layout

Desktop: a 264px rail on the inline-start edge (right in Persian) with a brand
block, grouped destinations (`Workspace`, `System`), count badges, and a local
status foot. The rail collapses to a 76px icon rail at 1020px and becomes a
horizontal bar at 700px; the current page is marked by shape, weight, and color
so it survives icon-only.

Then a sticky single topbar: search and tools only. Page titles live inside the
page, where they belong, so nothing is stated twice.

- **Dashboard** has one job: say whether the last run can be trusted, then let
  you start the next one. Hero with the claimed endpoint and the primary action,
  quick actions, four real metrics, recent runs, verdict with evidence gauge,
  provider states, live probe log, and the security note.
- **Providers** is the configuration surface: filter chips with a live count,
  one card per endpoint, and a run strip at the bottom that states the request
  count before you commit.
- **Run test** is a single centered card, ordered the way the run happens:
  suite, probe chips, timeout, rounds, limits, run, live log, fallback check.
- **Results** leads with the verdict, then the evidence that produced it:
  family similarity, evidence lines, score breakdown, anti-spoofing findings,
  drift, comparison, and the raw execution table.
- **Updates** is one centered card: repository, version, dataset, scoring state,
  the check button, and an advanced override folded into `details`.

The results empty state is a real workflow: configure, run, review, with each
step linking to its page.

## Data honesty

Every number in the interface comes from a run in this browser. With no run,
values show `-` and say so; a sparkline appears only for a series that exists
(latency). No invented activity, no placeholder people, no delta percentages,
no "coming soon" controls. The live log is the real probe stream, and the
`session.log` header shows how many lines the current session holds.

## Accessibility

Visible labels for every field, native buttons and inputs, one `h1` per page
with `h2` panels and `h3` steps, landmarks (`rail` nav, `main`, `footer`),
`aria-current` on the active destination, `aria-live` on progress, keyboard
reachable search (`Ctrl K`) with `Escape` to close, visible focus ring on every
control, 38-40px control heights on desktop and 44px nav targets on narrow
screens, and all motion (tilt, gauge fill, transitions) disabled under
`prefers-reduced-motion`.
