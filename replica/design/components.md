# Lamha visual system components

Names follow the recon component list. Tokens come from `tokens.css`. Every component is RTL by default; "start" means right, "end" means left.

## Top nav

- variants: app header, auth header, supervisor header
- sizes: 56px mobile, 60px desktop
- states: default, active tab, compact
- tokens: `bg` surface, `text` ink, `border` bottom only on scrolling pages, blur on compact mobile
- a11y: real `<nav>`, current page `aria-current`, skip link before it
- used on: S05 to S09

## Request card

- variants: student, driver, supervisor gate
- states: default, filled, error, loading
- tokens: `bg` surface, `shadow-card`, radius `lg`, padding 16 to 24, canvas behind it
- a11y: `<section aria-labelledby>`, errors announced inline
- used on: S05, S06, S09

## Location row

- variants: pickup, dropoff
- states: empty, filled, focused, searching, error
- tokens: surface muted fill, 8px radius, 44px min height, muted dot connector, input border only on focus
- a11y: real `<input>` with Arabic label, combobox role when suggestions are open
- used on: S01, S02, S05

## Suggestion menu

- variants: recent, set on map, change city, Photon result
- states: collapsed, open, selected
- tokens: surface, shadow pop, radius lg, 8px vertical padding
- a11y: `role=listbox`, `aria-selected`, keyboard up/down and Enter
- used on: S02, S05

## Chip

- variants: time, rider, quick location, role, status
- states: default, pressed, disabled
- tokens: surface muted, radius pill, 12px horizontal and 8px vertical padding, caption 3
- a11y: real `<button>` with `aria-pressed` for toggles
- used on: S05, S06, S09

## Primary button

- variants: search, continue, confirm, sign in
- sizes: md 48px, sm 38px
- states: default, hover, active 0.98 scale, focus ring, disabled, loading
- tokens: `bg accent`, `text on-accent`, radius md, button md
- a11y: label stays visible while loading, `aria-busy` on the button
- used on: all screens

## Map canvas

- variants: OSM/Leaflet display, point-picking mode, focus overlay, Waze/Google external links
- states: idle, point focused, live driver, reverse geocoding, load error
- tokens: canvas behind, surface controls, focus ring on controls
- a11y: every map control has an Arabic `aria-label`, picker instructions are live text
- used on: S01, S03, S05

## Ride or driver card

- variants: compact, expanded, selected
- states: default, hover, selected, unavailable
- tokens: surface, border, radius lg, 16px padding, success for online and available
- a11y: card title is a link or heading, actions are real buttons with distinct labels
- used on: S05

## Modal

- variants: ride details, review booking, confirmation
- states: open, reviewing, confirming, error
- tokens: surface, radius xl, shadow pop, scrim at 40% accent opacity
- a11y: `role=dialog`, `aria-modal`, focus trap, Escape closes, focus returns to trigger
- used on: S05

## Thread and message bubble

- variants: own, other, granted admin view
- states: read, unread, empty, sending
- tokens: own bubble accent with on-accent text, other bubble surface muted, radius lg with a squared tail corner
- a11y: time is a `<time>` element, composer label is explicit, empty state explains how to start
- used on: S07, S09

## Toast

- variants: success, error, info
- states: visible, exiting
- tokens: accent surface for info, success or danger icon, radius md, shadow pop
- a11y: `role=status` or `role=alert`, disappears after a fixed delay
- used on: all screens
