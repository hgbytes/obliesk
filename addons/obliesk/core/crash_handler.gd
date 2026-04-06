extends RefCounted
class_name OblieskCrashHandler

var _config: OblieskConfig


func configure(config: OblieskConfig) -> void:
	_config = config


func build_crash_event(error_message: String, metadata: Dictionary, tree: SceneTree, context_snapshot: Dictionary, session_id: String, dsn: String, sdk_version: String) -> Dictionary:
	var stack_trace := _normalize_stack_trace(metadata.get("stack_trace", []))
	if stack_trace.is_empty():
		stack_trace = _normalize_stack_trace(get_stack())

	var error_name := str(metadata.get("error_name", metadata.get("name", "UnhandledError")))
	var node_path := str(metadata.get("node_path", ""))
	var scene_path := str(metadata.get("scene_path", context_snapshot.get("scene", {}).get("scene_path", "")))
	var fingerprint := OblieskFingerprint.build(error_name, error_message, node_path, scene_path, stack_trace)

	return {
		"schema_version": 1,
		"event_id": _create_event_id(),
		"project_dsn": dsn,
		"session_id": session_id,
		"timestamp": Time.get_datetime_string_from_system(true, true),
		"platform": OblieskFingerprint.platform_tag(),
		"environment": str(_config.get_value("environment", "production")),
		"sdk_version": sdk_version,
		"type": "crash",
		"error": {
			"name": error_name,
			"message": error_message,
			"node_path": node_path,
			"scene_path": scene_path,
		},
		"stack_trace": stack_trace,
		"scene_tree": context_snapshot.get("scene_tree", []),
		"context": context_snapshot.get("context", {}),
		"device": context_snapshot.get("device", {}),
		"user": context_snapshot.get("user", {}),
		"tags": context_snapshot.get("tags", {}),
		"breadcrumbs": context_snapshot.get("breadcrumbs", []),
		"physics_state": context_snapshot.get("physics_state", {}),
		"fingerprint": fingerprint,
		"raw_metadata": metadata.duplicate(true),
	}


func build_message_event(message: String, level: String, metadata: Dictionary, tree: SceneTree, context_snapshot: Dictionary, session_id: String, dsn: String, sdk_version: String) -> Dictionary:
	var event := build_crash_event(message, metadata, tree, context_snapshot, session_id, dsn, sdk_version)
	event["type"] = "message"
	event["level"] = level
	return event


func _normalize_stack_trace(raw_stack: Variant) -> Array:
	var normalized: Array = []
	if typeof(raw_stack) != TYPE_ARRAY:
		return normalized
	for frame in raw_stack:
		if typeof(frame) == TYPE_DICTIONARY:
			var frame_dict := frame as Dictionary
			normalized.append({
				"function": str(frame_dict.get("function", frame_dict.get("method", ""))),
				"file": str(frame_dict.get("file", frame_dict.get("source", ""))),
				"line": int(frame_dict.get("line", 0)),
			})
		else:
			normalized.append({"value": str(frame)})
	return normalized


func _create_event_id() -> String:
	return "evt-%s-%s" % [str(Time.get_unix_time_from_system()), str(Time.get_ticks_usec() % 1000000)]
