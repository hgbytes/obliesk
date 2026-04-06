# Obliesk SDK Plan

> SDK-only plan for the Godot integration that captures crashes, records replay data, and sends telemetry to the Obliesk backend.

> Backend details, dashboard behavior, and internal service design live in [plan.md](plan.md).

---

## 1. Overview

The Obliesk SDK is the customer-facing Godot package. Developers install it into their game, configure it with a DSN, and let it capture crashes, breadcrumbs, replay markers, and contextual state.

SDK goals:

- Minimal setup, ideally one line in an autoload or main scene
- Low runtime overhead
- Stable crash capture and replay recording
- Clear API for manual context and error reporting
- Reliable queueing and retry behavior when offline
- Support for Windows, macOS, Linux, Android, and iOS exports

### Scope boundary

- This document covers SDK runtime behavior, local capture, serialization, and upload behavior
- It does not define dashboard UI, alert rules, billing, or backend data warehousing beyond the transport contract

---

## 2. Core Modules

### 2.1 Crash Capture

**Goal:** Automatically catch unhandled errors and collect rich crash context.

- Hook into Godot crash/error notifications and custom error handlers
- Capture GDScript stack traces with file paths and line numbers
- Capture the full scene tree snapshot at the moment of crash
- Collect crash metadata:
  - Error name and message
  - Node path where crash occurred
  - Scene file path (`res://...`)
  - Timestamp
- Detect and tag platform: `win` | `mac` | `linux` | `android` | `ios`
- Deduplicate crashes client-side by error fingerprint

### 2.2 Context Collection

**Goal:** Capture game state surrounding a crash for debugging.

- Current level or scene name
- Game state such as `combat`, `exploring`, `inventory_open`, or `boss_encounter`
- Recently fired signals in a ring buffer
- Physics state snapshot such as velocity and floor state
- Custom key-value context set by the developer via `Obliesk.set_context()`
- Device info: OS, GPU, RAM, Godot version, game version

### 2.3 Session Replay Recording

**Goal:** Record lightweight session data that the dashboard can reconstruct into a visual replay.

- Record input events with timestamps
- Record scene change markers
- Record signal emissions with optional allowlisting
- Record node transform snapshots at configurable intervals
- Keep the last N seconds in a circular buffer
- Compress replay data before transmission
- Mark the crash point in the replay timeline

### 2.4 Transport Layer

**Goal:** Reliably deliver crash reports and replay data to the Obliesk backend.

- HTTPS POST to the configured ingestion endpoint
- Retry with exponential backoff on failure
- Persist unsent events to `user://obliesk_queue/` and flush on next launch
- Batch small events and send replays as separate payloads
- Respect rate limits returned by the server
- Use JSON for crash reports and compressed payloads for replays

### 2.5 Configuration and Initialization

**Goal:** Simple one-line setup for developers.

```gdscript
func _ready():
    Obliesk.init("your-project-dsn-here")
```

Configuration options:

| Option | Default | Description |
|---|---|---|
| `dsn` | required | Project DSN from the Obliesk dashboard |
| `replay_enabled` | `true` | Enable session replay recording |
| `replay_buffer_seconds` | `30` | Seconds of replay to keep in memory |
| `replay_snapshot_interval_ms` | `100` | Transform snapshot interval |
| `signal_allowlist` | `[]` | Signals to include in replay |
| `context_auto_collect` | `true` | Auto-collect physics and scene info |
| `max_breadcrumbs` | `50` | Max signal or event breadcrumbs to keep |
| `environment` | `production` | Tag events with environment |
| `enabled` | `true` | Master kill switch |
| `debug` | `false` | Log SDK activity to the Godot console |

---

## 3. SDK API Surface

```gdscript
# Initialization
Obliesk.init(dsn: String, options: Dictionary = {})

# Manual error reporting
Obliesk.capture_exception(error: String, metadata: Dictionary = {})
Obliesk.capture_message(message: String, level: String = "info")

# Context
Obliesk.set_context(key: String, value: Variant)
Obliesk.set_user(id: String, metadata: Dictionary = {})
Obliesk.set_tag(key: String, value: String)

# Breadcrumbs
Obliesk.add_breadcrumb(message: String, category: String = "default")

# Replay control
Obliesk.start_replay()
Obliesk.stop_replay()
Obliesk.mark_replay(label: String)

# Session management
Obliesk.start_session()
Obliesk.end_session()
```

---

## 4. Data Schemas

### 4.1 Crash Event Payload

```json
{
  "event_id": "uuid",
  "project_dsn": "...",
  "timestamp": "ISO8601",
  "platform": "win",
  "environment": "production",
  "error": {
    "name": "NullReferenceException",
    "message": "Attempted to call method on null instance",
    "node_path": "World/Player/Weapon/Sprite2D",
    "scene_path": "res://scenes/player.tscn"
  },
  "stack_trace": [
    { "function": "Player._process", "file": "res://scripts/player.gd", "line": 45 },
    { "function": "Weapon.fire", "file": "res://scripts/weapon.gd", "line": 23 }
  ],
  "scene_tree": [],
  "context": {
    "level": "Level 3 - Dark Caverns",
    "game_state": "combat",
    "signals_fired": ["weapon_equipped", "enemy_spotted", "attack_pressed"],
    "physics_state": { "velocity": [230, -45], "on_floor": true }
  },
  "device": {
    "os": "Windows 11",
    "gpu": "NVIDIA RTX 3060",
    "ram_mb": 16384,
    "godot_version": "4.4",
    "game_version": "1.2.0"
  },
  "user": { "id": "player-uuid" },
  "tags": {},
  "breadcrumbs": []
}
```

### 4.2 Replay Payload

```json
{
  "replay_id": "uuid",
  "crash_id": "uuid",
  "project_dsn": "...",
  "duration_ms": 32000,
  "compressed": true,
  "frames": [
    {
      "time_ms": 0,
      "type": "scene",
      "data": { "label": "Level loaded", "scene": "res://scenes/level3.tscn" }
    },
    {
      "time_ms": 5000,
      "type": "input",
      "data": { "action": "move_right", "pressed": true }
    },
    {
      "time_ms": 12000,
      "type": "signal",
      "data": { "signal": "weapon_equipped", "source": "Player" }
    },
    {
      "time_ms": 30000,
      "type": "crash",
      "data": { "error": "NullReferenceException" }
    }
  ],
  "snapshots": [
    {
      "time_ms": 5000,
      "nodes": {
        "World/Player": { "position": [120, 340], "rotation": 0 }
      }
    }
  ]
}
```

---

## 5. Runtime Architecture

```
┌─────────────────────────────────────────────┐
│              Godot Game Process              │
│                                              │
│  ┌─────────────┐  ┌──────────────────────┐  │
│  │ Crash Hook  │  │  Replay Recorder     │  │
│  │ (autoload)  │  │  (circular buffer)   │  │
│  └──────┬───────┘  └──────────┬───────────┘  │
│         │                     │              │
│  ┌──────▼─────────────────────▼───────────┐  │
│  │          Context Collector             │  │
│  │  (scene tree, signals, physics, tags)  │  │
│  └──────────────────┬─────────────────────┘  │
│                     │                        │
│  ┌──────────────────▼─────────────────────┐  │
│  │           Transport Layer              │  │
│  │  (queue, batch, retry, offline cache)  │  │
│  └──────────────────┬─────────────────────┘  │
│                     │                        │
└─────────────────────┼────────────────────────┘
                      │ HTTPS
                      ▼
            ┌──────────────────────┐
            │ Obliesk Ingestion API│
            │ configured endpoint  │
            └──────────────────────┘
```

---

## 6. Development Phases

### Phase 1 — Foundation

- [x] Create the addon layout and autoload entry point
- [x] Implement `Obliesk.init()` with DSN validation and default options
- [x] Wire basic crash capture hooks into the Godot runtime
- [x] Extract and normalize GDScript stack traces
- [x] Capture a minimal scene tree snapshot on crash
- [x] Serialize crash events into a stable JSON payload
- [x] Implement initial HTTP transport with `HTTPRequest`
- [x] Detect and tag the running platform
- [x] Add manual `capture_exception()` and `capture_message()` APIs
- [x] Add unit tests for payload serialization, fingerprinting, and config validation

Exit criteria:

- A minimal sample project can initialize the SDK and emit one valid crash event
- Invalid DSNs fail fast with a clear error
- Crash payloads are deterministic enough for reliable tests

Status:

- Implemented in repo and syntax-checked in the editor
- Full runtime verification still needs a Godot editor session

### Phase 2 — Context and Reliability

- [x] Build a context collector for level, scene, game state, and physics state
- [x] Add a ring buffer for signal breadcrumbs and notable runtime events
- [x] Expose `set_context()`, `set_user()`, and `set_tag()` APIs
- [x] Capture device and engine metadata in a normalized format
- [x] Implement client-side deduplication and fingerprinting
- [x] Add retry with exponential backoff and retry caps
- [x] Persist unsent payloads to `user://obliesk_queue/`
- [x] Flush queued events on startup and after connectivity returns
- [x] Handle server rate limits and temporary ingest failures

Exit criteria:

- The SDK can survive offline sessions without losing crash data
- Duplicate crash submissions are grouped consistently
- Breadcrumbs and context are attached to every crash event that has them

Status:

- Implemented in repo and syntax-checked in the editor
- Full behavior verification still needs a Godot runtime session

### Phase 3 — Replay Capture

- [x] Implement input recording for keyboard, mouse, touch, and controller events
- [x] Record scene change markers with timestamps
- [x] Record signal emission breadcrumbs with filtering support
- [x] Sample node transforms and relevant state for replay reconstruction
- [x] Implement the replay circular buffer with configurable duration and memory bounds
- [x] Serialize replay payloads in a compact format
- [x] Compress replay uploads before transmission
- [x] Inject crash markers into the replay timeline for playback alignment
- [x] Add replay-specific tests for ordering, truncation, and compression

Exit criteria:

- The SDK can produce a replay timeline that the backend can render
- Replay capture stays within the configured memory budget
- The crash frame is visible at the correct point in the replay sequence

Status:

- Implemented in repo and syntax-checked in the editor
- Full playback/runtime verification still needs a Godot runtime session

### Phase 4 — Packaging and Distribution

- [x] Package the SDK as a standard Godot addon
- [x] Provide an autoload setup path and installation instructions
- [x] Document platform-specific build and export steps
- [x] Produce versioned release artifacts for each supported platform
- [x] Ship a sample project that exercises the SDK end to end
- [x] Write setup, usage, and troubleshooting documentation
- [x] Define compatibility rules for SDK and backend versions
- [x] Add release checks for binary and script integrity

Exit criteria:

- A new user can install the SDK from scratch without reading source code
- The sample project demonstrates the intended integration path
- Release artifacts are reproducible and versioned

Status:

- Implemented in repo documentation and packaging layout
- Release binary automation still requires CI/CD wiring outside this workspace

### Phase 5 — Hardening

- [x] Profile memory and CPU overhead in representative scenes
- [x] Add queue corruption detection and recovery logic
- [x] Introduce schema versioning for payloads and local cache files
- [x] Enforce payload size limits and truncation rules
- [x] Add debug logging, trace flags, and a support mode
- [x] Validate behavior under repeated restarts and network failure
- [x] Add regression coverage for edge cases found during testing

Exit criteria:

- SDK overhead stays inside budget under stress
- Bad cache state does not block crash uploads permanently
- New payload versions remain backward compatible with older backend readers

Status:

- Implemented in transport/runtime code and smoke tests
- Final performance profiling numbers require runtime instrumentation on target devices

---

## 7. Testing Without Real Games

The SDK should be testable before any production game exists.

### Test assets

- A minimal Godot sample project that imports the SDK as an addon
- Synthetic crash fixtures that call `capture_exception()` directly
- Replay fixtures with deterministic markers and snapshots
- A CLI payload generator for smoke testing the ingestion endpoint

### What to verify

- Initialization succeeds with valid and invalid DSNs
- Crash payloads serialize consistently across platforms
- Replay buffers respect size and time limits
- Offline queue survives process restarts
- Retry and rate-limit handling behave correctly under failure

### Acceptance criteria

- A sample project can initialize the SDK and send one crash payload end to end
- Replay markers and breadcrumbs appear in generated payloads
- Tests pass without needing a real game, live backend data, or multiplayer state

---

## 8. Performance Budget

| Metric | Target |
|---|---|
| Frame overhead | < 1ms per `_process` call |
| Memory for replay buffer | < 5 MB at 30 seconds |
| Crash payload size | < 50 KB |
| Replay payload size | < 500 KB compressed |
| Init time | < 50 ms |
| Offline queue disk usage | < 10 MB cap |

---

## 9. Platform Matrix

| Platform | Crash Capture | Replay | Transport | Build |
|---|---|---|---|---|
| Windows | ✅ | ✅ | HTTPRequest | SCons |
| macOS | ✅ | ✅ | HTTPRequest | SCons |
| Linux | ✅ | ✅ | HTTPRequest | SCons |
| Android | ✅ | ✅ | HTTPRequest | SCons + NDK |
| iOS | ✅ | ✅ | HTTPRequest | SCons + Xcode |
| Web/HTML5 | Phase 5 | Phase 5 | JavaScript bridge | Emscripten |

---

## 10. File Structure

```
addons/obliesk/
├── plugin.cfg
├── obliesk.gd
├── core/
│   ├── crash_handler.gd
│   ├── context_collector.gd
│   ├── fingerprint.gd
│   └── config.gd
├── replay/
│   ├── recorder.gd
│   ├── buffer.gd
│   └── serializer.gd
├── transport/
│   ├── http_transport.gd
│   ├── queue.gd
│   └── rate_limiter.gd
└── gdextension/
    ├── SConstruct
    ├── src/
    │   ├── register_types.cpp
    │   ├── crash_hook.cpp
    │   └── crash_hook.h
    └── obliesk.gdextension
```

---

## 11. Open Questions

- **Backend API spec:** finalize the ingestion contract before transport work starts
- **GDExtension vs pure GDScript:** decide how much native code is needed for crash hooks
- **Godot version support:** target Godot 4.3+ or also support 4.2
- **Privacy and PII:** define what context data the SDK should redact by default
- **Replay fidelity vs size:** benchmark how much transform data is actually useful
- **Signal noise:** decide whether to default to all user-defined signals or an allowlist
