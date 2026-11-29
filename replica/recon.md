# Recon map: Uber mobile ride request (visual pattern) → Lamha (mobile web)

Scope: the public mobile web "Get a ride" request screen and its immediate location picker pattern, applied as one visual system to every Lamha screen. Platform: mobile web first, responsive desktop. Date: 2026-11-29.

For: لمحة، a university carpool app for Palestinian students, drivers and a separate supervisor console. The clone keeps Lamha data and flows and reuses only the observed interaction pattern, not Uber's brand assets.

## Sources

| # | source | URL | notes |
| --- | --- | --- | --- |
| 1 | public mobile ride request page (user supplied) | https://m.uber.com/go/home?marketing_vistor_id=9c1d535c-5ae8-4901-8321-d479ccb61af9&uclick_id=0311effe-dfda-4818-b639-f9e6937e061b | Read only in the user's browser. No login, no network capture, no source bundle read. |
| 2 | reference screenshot | captured in the user's browser during review | Read visually only; not stored in the repository or production bundle. |
| 3 | existing Lamha public app | https://orabi20266.github.io/lamha/ | The product whose flows are being reskinned. |

Observed at 1000×700: white body, centered 872px header, light gray `#ECECEC` main canvas, a 310px wide left request card, `#111111` text, pill shaped header links, 8px radius dark primary button, 999px radius gray chips.

## Core loop

A rider enters a pickup point and a destination, confirms "now", searches, then chooses and confirms a ride. In Lamha the same loop ends with a university verified driver and an in-app booking.

## Screens

| ID | screen | route / how to reach | purpose | key components | states seen |
| --- | --- | --- | --- | --- | --- |
| S01 | Ride request home | `/go/home` in source; `/` in Lamha | Enter the trip and search | header, heading, pickup row, dropoff row, time chip, rider chip, primary Search button | filled form with empty inputs, desktop centered card on gray canvas |
| S02 | Location search | Tap pickup or dropoff field | Find a place or put a pin | combobox, suggestion menu "Set location on map", "Search in a different city" | menu open with three options |
| S03 | Map picker | "Set location on map" | Drop a precise pin | interactive map, recenter, GPS, confirm | inferred from menu option, not opened further |
| S04 | Ride results | Search button | Compare available rides | ride cards, price, ETA, select | inferred from core loop, not opened without login |
| S05 | Lamha student panel | `/` | Same loop with university verification | request card, quick locations, GPS, OSM picker, driver cards, booking modal | student signed in, route filled, drivers listed, booking modal open |
| S06 | Lamha driver panel | `/` after driver sign in | See requests and trip status | status chip, request card, active trip card | driver signed in, online/offline |
| S07 | Messages | `/messages` | Private conversation thread | conversation list, message bubble, composer | empty and filled threads |
| S08 | Auth | `/auth` | Student or driver sign in and OTP | role tabs, email or phone input, OTP input | role selected, code entered |
| S09 | Supervisor console | `/supervisor-console` | Separate admin review gate | code input, document list, granted thread list | locked and unlocked |

## Flows

```
F01 Rider requests a university ride
    S01 -> S02 -> S03 -> S05 -> booking confirmation
    happy path clicks: 5
    edge: pickup missing, destination missing, no nearby driver, outside university warning

F02 Rider sets a precise point
    S02 -> S03 -> S01
    happy path clicks: 3
    edge: GPS denied, offline tiles, reverse geocode fails

F03 Driver takes a request
    S06 -> S05 -> S07
    happy path clicks: 4
    edge: booking taken while reviewing, driver offline, trip ended without rating

F04 Supervisor reviews a granted conversation
    S09 -> S07
    happy path clicks: 3
    edge: wrong code, no grant, document preview unavailable on static host
```

## Components

| component | variants | states | used on |
| --- | --- | --- | --- |
| Top nav | logo, Ride, Rent style tabs, action pills, auth pills | default, active, compact mobile | all screens |
| Request card | default, filled | default, focus, error, loading | S01, S05, S06 |
| Location row | pickup, dropoff | empty, filled, focused, searching | S01, S02, S05 |
| Suggestion menu | recent, set on map, change city | collapsed, open, selected | S02 |
| Chip | time, rider, quick location, role | default, pressed, disabled | S01, S05, S06, S09 |
| Primary button | Search, Confirm booking, Continue | default, hover, active, focus, disabled, loading | all screens |
| Map canvas | OSM/Leaflet display with marker layer | idle, focused point, live driver, picking, loading | S01, S03, S05 |
| Ride / driver card | compact, expanded, selected | default, hover, selected, unavailable | S04, S05 |
| Modal | booking details, review, confirmation | open, reviewing, confirming, error | S05 |
| Thread / message bubble | own, other, granted admin view | read, unread, empty | S07, S09 |
| Toast | success, error, info | visible, exiting | all screens |

## Inferred data model

```
Rider  id, full_name, university_email, student_number, card_url, role
        evidence: S08 form, S05 verification, Lamha schema.sql
        confidence: high

Location  id, label, lat, lng, source (preset | gps | map | search)
          evidence: S01 rows, S02 menu, S03 picker, S05 quick locations
          confidence: high

Booking  id, rider_id, driver_id, pickup, destination, price, distance_km,
         status (requested | accepted | in_trip | completed | cancelled), created_at
         evidence: S04 results, S05 booking modal, Lamha schema.sql
         confidence: high

Message  id, booking_id, sender_id, body, created_at, admin_access_granted
         evidence: S07 thread, S09 granted view, Lamha schema.sql
         confidence: high

RideOption  id, driver_id, eta_minutes, price, vehicle, conditions
            evidence: S04 inferred from ride results pattern, S05 driver cards
            confidence: medium
```

Relationships: Rider 1-n Booking, Booking 1-n Message, Booking n-1 Driver, Driver 1-n RideOption.

## Feature matrix

See `features.csv`. Must: 10, should: 5, could: 3, skip: 4.

## Out of scope (cannot or should not be cloned)

- Uber wordmark, logo, UberMove font, photos, illustrations and exact copy. They stay Uber's.
- Uber's driver network, live supply, pricing engine, insurance, payments and promotions.
- Login or account creation on the source page. The page was read as a guest only.
- Any private API, bundle source or non public endpoint.
- Static GitHub Pages limitations: signed document previews still need the Node route.

## Size

Screens 9, flows 4, entities 5. Hard parts: one coherent design system over four role surfaces, preserving all existing booking and verification logic, Arabic RTL mirroring of a Latin LTR layout, keeping the no key map stack working. Size: M.
