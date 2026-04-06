extends Node
class_name OblieskReplayRecorder

var _enabled := true
var _start_ms := 0
var _signal_allowlist: Array = []
var _snapshot_interval_ms := 100
var _last_snapshot_ms := 0
var _buffer: OblieskReplayBuffer


func configure(config: OblieskConfig) -> void:
	_enabled = bool(config.get_value("replay_enabled", true))
	_signal_allowlist = config.get_value("signal_allowlist", [])
	_snapshot_interval_ms = int(config.get_value("replay_snapshot_interval_ms", 100))
	_buffer = OblieskReplayBuffer.new()
	_buffer.configure(int(config.get_value("replay_buffer_seconds", 30)), int(config.get_value("replay_max_entries", 3000)))


func start() -> void:
	_start_ms = Time.get_ticks_msec()
	_last_snapshot_ms = _start_ms
	if _buffer != null:
		_buffer.clear()
	mark("scene", "replay_started")


func stop() -> void:
	mark("scene", "replay_stopped")


func mark(type: String, label: String, data: Dictionary = {}) -> void:
	if not _enabled or _buffer == null:
		return
	var marker := {
		"time_ms": _relative_time_ms(),
		"type": type,
		"label": label,
		"data": data.duplicate(true),
	}
	_buffer.append(marker)


func record_input(action: String, pressed: bool) -> void:
	mark("input", action, {"pressed": pressed})


func record_signal(signal_name: String, source: String = "") -> void:
	if not _signal_allowlist.is_empty() and not _signal_allowlist.has(signal_name):
		return
	mark("signal", signal_name, {"source": source})


func maybe_record_snapshot(tree: SceneTree) -> void:
	if not _enabled or _buffer == null:
		return
	var now_ms := Time.get_ticks_msec()
	if now_ms - _last_snapshot_ms < _snapshot_interval_ms:
		return
	_last_snapshot_ms = now_ms
	if tree == null or tree.current_scene == null:
		return
	var scene := tree.current_scene
	var payload := {
		"scene": scene.name,
		"path": str(scene.scene_file_path),
	}
	if scene is Node2D:
		payload["position"] = [scene.position.x, scene.position.y]
		payload["rotation"] = scene.rotation
	mark("snapshot", "scene_snapshot", payload)


func timeline() -> Array:
	if _buffer == null:
		return []
	return _buffer.snapshot()


func inject_crash_marker(error_name: String) -> void:
	mark("crash", "CRASH", {"error": error_name})


func _relative_time_ms() -> int:
	if _start_ms <= 0:
		return 0
	return Time.get_ticks_msec() - _start_ms
