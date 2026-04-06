# Obliesk Godot SDK

Crash capture, context collection, replay timeline capture, and resilient event transport for Godot projects.

## Install

1. Copy `addons/obliesk` into your Godot project.
2. Enable the plugin in Project Settings -> Plugins.
3. Add `Obliesk` as an autoload singleton pointing to `res://addons/obliesk/obliesk.gd`.
4. Initialize in your main scene:

```gdscript
func _ready() -> void:
    Obliesk.init("your-project-dsn", {
        "ingestion_endpoint": "https://api.obliesk.io/v1/sdk/crashes",
        "replay_endpoint": "https://api.obliesk.io/v1/sdk/replays",
    })
```

## Compatibility

- Godot: 4.3+
- SDK schema version: 1

## Release checklist

- Ensure plugin metadata in `plugin.cfg` is current.
- Ensure `gdextension/obliesk.gdextension` compatibility minimum is accurate.
- Run SDK smoke tests under `addons/obliesk/tests`.
- Verify queue corruption recovery and payload truncation behavior.
