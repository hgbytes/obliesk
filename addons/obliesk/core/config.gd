extends RefCounted
class_name OblieskConfig

const DEFAULTS := {
	"replay_enabled": true,
	"replay_buffer_seconds": 30,
	"replay_snapshot_interval_ms": 100,
	"signal_allowlist": [],
	"context_auto_collect": true,
	"max_breadcrumbs": 50,
	"queue_max_items": 1000,
	"queue_flush_interval_ms": 5000,
	"retry_max_attempts": 3,
	"retry_base_delay_ms": 1000,
	"retry_max_delay_ms": 30000,
	"dedupe_window_ms": 10000,
	"max_payload_bytes": 512000,
	"replay_max_entries": 3000,
	"environment": "production",
	"enabled": true,
	"debug": false,
	"support_mode": false,
	"trace_flags": [],
	"ingestion_endpoint": "https://api.obliesk.io/v1/sdk/events",
	"replay_endpoint": "https://api.obliesk.io/v1/sdk/replays",
}

var options: Dictionary = {}


func apply(dsn: String, overrides: Dictionary = {}) -> OblieskConfig:
	options = DEFAULTS.duplicate(true)
	options["dsn"] = dsn.strip_edges()
	for key in overrides.keys():
		options[key] = overrides[key]
	return self


func validate() -> Array[String]:
	var errors: Array[String] = []
	if str(options.get("dsn", "")).strip_edges().is_empty():
		errors.append("DSN is required")
	if str(options.get("ingestion_endpoint", "")).strip_edges().is_empty():
		errors.append("Ingestion endpoint is required")
	if int(options.get("retry_max_attempts", 3)) < 1:
		errors.append("retry_max_attempts must be >= 1")
	if int(options.get("retry_base_delay_ms", 1000)) < 100:
		errors.append("retry_base_delay_ms must be >= 100")
	if int(options.get("queue_flush_interval_ms", 5000)) < 250:
		errors.append("queue_flush_interval_ms must be >= 250")
	return errors


func get_value(key: String, fallback: Variant = null) -> Variant:
	return options.get(key, fallback)


func is_enabled() -> bool:
	return bool(options.get("enabled", true))


func get_endpoint() -> String:
	return str(options.get("ingestion_endpoint", DEFAULTS["ingestion_endpoint"]))
