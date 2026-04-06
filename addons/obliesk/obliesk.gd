extends Node
class_name Obliesk

const SDK_VERSION := "0.1.0"

var _initialized := false
var _dsn := ""
var _config: OblieskConfig
var _context_collector: OblieskContextCollector
var _crash_handler: OblieskCrashHandler
var _transport: OblieskHTTPTransport
var _session_id := ""
var _recent_fingerprints: Dictionary = {}
var _dedupe_window_ms := 10000
var _last_scene_path := ""
var _replay_recorder: OblieskReplayRecorder
var _replay_serializer: OblieskReplaySerializer
var _active_replay_id := ""
var _debug := false
var _support_mode := false


func _ready() -> void:
	set_process(true)


func _process(_delta: float) -> void:
	if not _initialized or _context_collector == null:
		return
	var tree := get_tree()
	if tree == null or tree.current_scene == null:
		return
	var scene_path := str(tree.current_scene.scene_file_path)
	if scene_path != _last_scene_path:
		_last_scene_path = scene_path
		_context_collector.add_breadcrumb("scene_changed:%s" % scene_path, "scene")
		if _replay_recorder != null:
			_replay_recorder.mark("scene", "scene_changed", {"scene": scene_path})
	if _replay_recorder != null:
		_replay_recorder.maybe_record_snapshot(tree)
	_cleanup_recent_fingerprints()


func _notification(what: int) -> void:
	if what == NOTIFICATION_APPLICATION_RESUMED and _transport != null:
		_transport.flush_queue()


func init(dsn: String, options: Dictionary = {}) -> bool:
	var cleaned_dsn := dsn.strip_edges()
	if cleaned_dsn.is_empty():
		push_error("Obliesk.init() requires a non-empty DSN")
		return false

	_config = OblieskConfig.new().apply(cleaned_dsn, options)
	var validation_errors := _config.validate()
	if not validation_errors.is_empty():
		push_error("Obliesk.init() validation failed: %s" % ", ".join(validation_errors))
		return false

	_dsn = cleaned_dsn
	_dedupe_window_ms = int(_config.get_value("dedupe_window_ms", 10000))
	_debug = bool(_config.get_value("debug", false))
	_support_mode = bool(_config.get_value("support_mode", false))
	_recent_fingerprints.clear()
	_context_collector = OblieskContextCollector.new()
	_context_collector.configure(_config)
	_crash_handler = OblieskCrashHandler.new()
	_crash_handler.configure(_config)
	_replay_serializer = OblieskReplaySerializer.new()
	if _replay_recorder != null and _replay_recorder.get_parent() == self:
		remove_child(_replay_recorder)
	_replay_recorder = OblieskReplayRecorder.new()
	add_child(_replay_recorder)
	_replay_recorder.configure(_config)

	if _transport != null and _transport.get_parent() == self:
		remove_child(_transport)
	_transport = OblieskHTTPTransport.new()
	add_child(_transport)
	_transport.configure(_config)

	_initialized = true
	start_session()
	return true


func capture_exception(error: String, metadata: Dictionary = {}) -> Dictionary:
	if not _ensure_initialized():
		return {}

	var context_snapshot := _context_collector.collect_snapshot(get_tree())
	var payload := _crash_handler.build_crash_event(error, metadata, get_tree(), context_snapshot, _session_id, _dsn, SDK_VERSION)
	if _is_recent_duplicate(payload):
		add_breadcrumb("duplicate_crash_suppressed", "dedupe")
		return payload
	if _replay_recorder != null:
		_replay_recorder.inject_crash_marker(str(payload.get("error", {}).get("name", "UnhandledError")))
		_upload_replay_for_crash(str(payload.get("event_id", "")))
	_transport.send_event(payload)
	_log("Crash captured and queued: %s" % str(payload.get("event_id", "")))
	return payload


func capture_message(message: String, level: String = "info") -> Dictionary:
	if not _ensure_initialized():
		return {}

	var context_snapshot := _context_collector.collect_snapshot(get_tree())
	var payload := _crash_handler.build_message_event(message, level, {}, get_tree(), context_snapshot, _session_id, _dsn, SDK_VERSION)
	_transport.send_event(payload)
	_log("Message captured: %s" % level)
	return payload


func set_context(key: String, value: Variant) -> void:
	if _context_collector != null:
		_context_collector.set_context(key, value)


func set_user(id: String, metadata: Dictionary = {}) -> void:
	if _context_collector != null:
		_context_collector.set_user(id, metadata)


func set_tag(key: String, value: String) -> void:
	if _context_collector != null:
		_context_collector.set_tag(key, value)


func add_breadcrumb(message: String, category: String = "default") -> void:
	if _context_collector != null:
		_context_collector.add_breadcrumb(message, category)
	if _replay_recorder != null:
		_replay_recorder.record_signal(message, category)


func set_game_state(state: String) -> void:
	if _context_collector != null:
		_context_collector.set_game_state(state)


func set_level(level_name: String) -> void:
	if _context_collector != null:
		_context_collector.set_level(level_name)


func start_replay() -> void:
	_active_replay_id = _create_event_id("replay")
	if _replay_recorder != null:
		_replay_recorder.start()
	add_breadcrumb("replay_started", "replay")


func stop_replay() -> void:
	if _replay_recorder != null:
		_replay_recorder.stop()
	add_breadcrumb("replay_stopped", "replay")


func mark_replay(label: String) -> void:
	if _replay_recorder != null:
		_replay_recorder.mark("signal", label)
	add_breadcrumb(label, "replay")


func record_input(action: String, pressed: bool) -> void:
	if _replay_recorder != null:
		_replay_recorder.record_input(action, pressed)


func record_signal(signal_name: String, source: String = "") -> void:
	if _replay_recorder != null:
		_replay_recorder.record_signal(signal_name, source)


func start_session() -> void:
	_session_id = _create_session_id()
	start_replay()
	add_breadcrumb("session_started", "session")


func end_session() -> void:
	stop_replay()
	add_breadcrumb("session_ended", "session")


func _ensure_initialized() -> bool:
	if _initialized:
		return true
	push_warning("Obliesk is not initialized. Call Obliesk.init(dsn) first.")
	return false


func _create_session_id() -> String:
	return _create_event_id("session")


func _create_event_id(prefix: String = "event") -> String:
	var timestamp := Time.get_unix_time_from_system()
	var random_bits := int(Time.get_ticks_usec() % 1000000)
	return "%s-%s-%s" % [prefix, str(timestamp), str(random_bits)]


func _is_recent_duplicate(payload: Dictionary) -> bool:
	var fingerprint := str(payload.get("fingerprint", ""))
	if fingerprint.is_empty():
		return false
	var now_ms := Time.get_ticks_msec()
	if _recent_fingerprints.has(fingerprint):
		var last_seen_ms := int(_recent_fingerprints[fingerprint])
		if now_ms - last_seen_ms <= _dedupe_window_ms:
			_recent_fingerprints[fingerprint] = now_ms
			return true
	_recent_fingerprints[fingerprint] = now_ms
	return false


func _cleanup_recent_fingerprints() -> void:
	var now_ms := Time.get_ticks_msec()
	for key in _recent_fingerprints.keys():
		var age_ms := now_ms - int(_recent_fingerprints[key])
		if age_ms > _dedupe_window_ms:
			_recent_fingerprints.erase(key)


func _upload_replay_for_crash(crash_event_id: String) -> void:
	if _transport == null or _replay_recorder == null or _replay_serializer == null:
		return
	var replay_id := _active_replay_id
	if replay_id.is_empty():
		replay_id = _create_event_id("replay")
	var timeline := _replay_recorder.timeline()
	var payload := _replay_serializer.serialize_timeline(replay_id, crash_event_id, _dsn, timeline, [])
	var encoded := _replay_serializer.encode_compressed(payload)
	_transport.send_replay({
		"event_id": _create_event_id("replay-upload"),
		"type": "replay",
		"replay": payload,
		"encoding": encoded.get("encoding", "json"),
		"body": encoded.get("body", ""),
		"bytes": encoded.get("bytes", 0),
	})
	_log("Replay uploaded for crash: %s" % crash_event_id)


func _log(message: String) -> void:
	if not _debug and not _support_mode:
		return
	print("[Obliesk] %s" % message)
