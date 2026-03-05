Screen Architecture — 5 Screens, Bottom Tab Nav

Tab 1 — Home (Dashboard)
Purpose: Daily health check at a glance
Layout top to bottom:

Project selector dropdown (top bar)
3 metric cards row: Crashes Today / Affected Users / Active Sessions
7-day crash trend line chart
"Recent Crashes" list

Each card: error name, node path, time ago, user count, 🎬 if replay available
Color dot: red = new, yellow = seen, green = resolved




Tab 2 — Crashes
Purpose: Full crash inbox, triage workflow
Layout:

Filter bar: All / New / Resolved / Ignored
Sort: Most recent / Most users / First seen
Crash cards list

Error title
Scene + node path
Platform icons (Win/Mac/Linux/Android/iOS)
User count + timestamp


Tap a card → goes to Crash Detail (sub-screen)

Crash Detail Sub-screen:

Error title + timestamps (first / last seen)
Affected users + platform breakdown bar
Tabs across middle:

Trace — GDScript stack trace, collapsible, monospace
Scene — Scene tree snapshot at crash moment
Context — level, game state, signals fired, physics state
Replay — Watch Replay fullscreen player


Bottom action bar: Resolve / Ignore / Share


Tab 3 — Replay
Purpose: Watch exactly what happened before the crash
Layout:

List of replays with 🎬 thumbnail, game name, crash title, date
Tap → fullscreen replay viewer

Reconstructed scene view (top 70% of screen)
Timeline scrubber (bottom 30%)

Markers: scene changes (blue), signals (yellow), inputs (white), crash (red)


Input log overlay toggle
Speed control: 0.5x / 1x / 2x
Share replay button




Tab 4 — Alerts
Purpose: Stay notified without babysitting the dashboard
Layout:

Active alerts feed at top (recent triggers)
"My Alert Rules" section

Rule cards: condition + channel + status toggle
e.g. "Notify me on Discord when crash hits 10+ users"




New Rule button


Trigger: crash count / new crash / platform specific
Channel: Push / Email / Discord webhook
Per-project or global




Tab 5 — Settings
Purpose: Project & team management
Layout:

Project switcher + add new project
Team members list (invite by email)
SDK setup guide (copy/paste GDExtension install snippet)
Notification preferences
Plan & billing (Free / Indie / Studio)
Docs & support link


Navigation Rules

Bottom tab bar: Home / Crashes / Replay / Alerts / Settings
Crash Detail is a push screen from Crashes tab
Replay viewer accessible from both Replay tab and Crash Detail
No hamburger menus, no nested drawers
Clean, minimal, one hand usable

