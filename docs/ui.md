# Frontend: the app shell and themes

`apps/web` is built on `packages/ui` (`@app/ui`), the app shell, components and
themes every app shares. It came from Pasta La Vista, the first app to use it
in full. Keep app-specific screens in `apps/web`; move something into
`packages/ui` once a second app would use it as is.

The stack is React 19, React Router, Tailwind CSS 4, Base UI for accessible
primitives (dialogs, menus) and zod for API responses.

## Themes

A theme is one CSS file in `packages/ui/themes/`, imported after Tailwind in
`apps/web/src/styles.css`:

```css
@import "tailwindcss";
@import "@app/ui/themes/saffron.css";
```

### Saffron

The first theme, from Pasta La Vista's design (December 2026).

- **Tones:** Paper (`#F3F1EE`) for light screens and Ink (`#17110E`) for dark
  ones. Each tab and overlay picks its tone; see [Tones](#tones).
- **Type:** Bricolage Grotesque for headlines, the wordmark, titles and buttons
  (`font-heading`); Inter for body text. Both are self-hosted, so nothing is
  fetched from outside the tailnet.
- **Palette:** `ink`, `paper`, `cream`, `saffron`, `orange`, `tomato`, `plum`,
  `basil`, `sky`, `pink` and `warning`, as Tailwind colours (`bg-saffron`,
  `text-basil`). Use them for accents and per-item colours. Text on saffron,
  orange, sky, pink and cream is Ink; on the others it is white.
- **Shape:** big rounded corners (`rounded-card`, 30px), 52px pill buttons and
  a floating frosted-glass tab bar.
- **Sizes:** `text-headline` (46px, 800) for a screen's headline and
  `text-wordmark` (17px, 800).

Components use the semantic tokens (`bg-background`, `text-foreground`,
`bg-card`, `bg-primary`, `text-muted-foreground`, `bg-chip`, `border-border`,
`ring-ring`), which each tone maps onto the palette. Prefer them over palette
colours so a screen looks right in both tones and under another theme.

### Making another theme

1. Copy `packages/ui/themes/saffron.css` to `packages/ui/themes/<name>.css`.
2. Change the fonts, palette and both tone blocks (`:root` for light,
   `.dark` for dark). Keep every token name, because the shared components use
   them.
3. Point the app's `styles.css` at it, and set `theme-color` and the manifest
   colours to its light background.

Name a theme for its look, not for the app it came from, so the next app can
pick it.

## App shell

```tsx
<Routes>
  <Route element={<TabLayout tabs={tabs} />}>
    <Route index element={<HomeScreen />} />
  </Route>
  <Route element={<OverlayLayout tone="light" />}>
    <Route path="things/:id" element={<ThingScreen />} />
  </Route>
</Routes>
```

- `TabLayout` shows the open tab's screen with the floating `TabBar` over it.
  `tabs` (in `apps/web/src/tabs.tsx`) gives each tab a path, label, tone and
  icon; two to five fit.
- `OverlayLayout` is a full-screen page opened on top of a tab, with no tab bar.
- `Screen` lays out one tab: a `Wordmark` and an optional `HeaderChip` on top,
  the big headline, then the content.
- `BottomSheet` is a modal that slides up, traps focus and closes on Escape or
  a tap behind it. Mount it only while it is open.
- `useGoBack(fallback)` leaves a screen the way Back would, or goes to
  `fallback` when the app was opened straight onto it.

### Tones

`useDocumentTone` (called by both layouts) puts `dark` on `<html>` for dark
screens and sets the `theme-color` meta, so the page behind the content, the
overscroll area and the iPhone status bar all match. Style for dark screens
with Tailwind's `dark:` variant.

## Talking to the API

`createHttp()` wraps `fetch`: it sends JSON, parses each answer with a zod
schema and turns failures into an `ApiError` with the server's message (status
0 when the server could not be reached). The app's client in
`apps/web/src/api/client.ts` is built on it, and `ApiClientProvider` lets tests
pass an in-memory client.

## Live updates

`GET /api/events` is a server-sent event stream. The API's `EventsService`
sends a `change` event with a topic, such as `items`, whenever something
changes, whether through the web app or over MCP. Screens call
`useLiveEvents(["items"], refresh)` to refetch when their topics change. If the
stream drops, the hook polls every 5 seconds until it is back, and when a phone
wakes it reconnects and refreshes at once. Caddy passes the stream through
without buffering.

To add a topic, call `events.emit("<topic>")` after the change (the items
feature does this in `ItemsLiveEvents`) and list the topic in the screens that
show it.

## Installing on a phone

The app is a web app you can add to the home screen: `public/manifest.webmanifest`,
the icons and the meta tags in `index.html` make it open full screen. Replace
`public/icon.svg` and the PNG icons (512, 192 and the 180px
`apple-touch-icon.png`) with the app's own. Pinch zoom is turned off so it
feels like an app. Caddy revalidates `index.html` on every load and caches the
fingerprinted `/assets/` for a year, so an installed app picks up each release.
