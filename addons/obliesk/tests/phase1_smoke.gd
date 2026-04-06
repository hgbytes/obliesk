extends RefCounted
class_name OblieskPhase1SmokeTest


func run() -> Array[String]:
	var failures: Array[String] = []
	failures.append_array(_test_config_validation())
	failures.append_array(_test_fingerprint())
	failures.append_array(_test_crash_payload_shape())
	return failures


func _test_config_validation() -> Array[String]:
	var failures: Array[String] = []
	var config := OblieskConfig.new().apply("project-dsn", {})
	if not config.validate().is_empty():
		failures.append("Config validation should accept a non-empty DSN")
	var invalid := OblieskConfig.new().apply("", {})
	if invalid.validate().is_empty():
		failures.append("Config validation should reject an empty DSN")
	return failures


func _test_fingerprint() -> Array[String]:
	var failures: Array[String] = []
	var first := OblieskFingerprint.build("NullReferenceException", "Attempted to call method on null instance", "World/Player/Weapon", "res://scenes/player.tscn", [{"function": "Player._process", "file": "res://scripts/player.gd", "line": 45}])
	var second := OblieskFingerprint.build("NullReferenceException", "Attempted to call method on null instance", "World/Player/Weapon", "res://scenes/player.tscn", [{"function": "Player._process", "file": "res://scripts/player.gd", "line": 45}])
	if first != second:
		failures.append("Fingerprinting should be deterministic for identical inputs")
	return failures


func _test_crash_payload_shape() -> Array[String]:
	var failures: Array[String] = []
	var sdk := Obliesk.new()
	if not sdk.init("project-dsn", {}):
		failures.append("SDK should initialize with a non-empty DSN")
		return failures
	var payload := sdk.capture_exception("Attempted to call method on null instance", {
		"error_name": "NullReferenceException",
		"node_path": "World/Player/Weapon/Sprite2D",
		"scene_path": "res://scenes/player.tscn",
	})
	for required_key in ["event_id", "project_dsn", "timestamp", "platform", "error", "stack_trace", "scene_tree", "context", "device"]:
		if not payload.has(required_key):
			failures.append("Crash payload missing required key: %s" % required_key)
	return failures
