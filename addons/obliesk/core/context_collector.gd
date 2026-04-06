extends RefCounted
class_name OblieskContextCollector

var _config: OblieskConfig
var _context_values: Dictionary = {}
var _user: Dictionary = {}
var _tags: Dictionary = {}
var _breadcrumbs: Array = []
var _breadcrumb_limit := 50
var _snapshot_limit := 200
var _snapshot_count := 0
var _game_state := ""
var _level := ""


func configure(config: OblieskConfig) -> void:
	_config = config
	_breadcrumb_limit = int(_config.get_value("max_breadcrumbs", 50))


func set_context(key: String, value: Variant) -> void:
	_context_values[key] = value
	if key == "game_state":
		_game_state = str(value)
	if key == "level":
		_level = str(value)


func set_game_state(state: String) -> void:
	_game_state = state
	_context_values["game_state"] = state


func set_level(level_name: String) -> void:
	_level = level_name
	_context_values["level"] = level_name


func set_user(id: String, metadata: Dictionary = {}) -> void:
	_user = {"id": id, "metadata": metadata.duplicate(true)}


func set_tag(key: String, value: String) -> void:
	_tags[key] = value


func add_breadcrumb(message: String, category: String = "default") -> void:
	var breadcrumb := {
		"message": message,
		"category": category,
		"timestamp": Time.get_datetime_string_from_system(true, true),
		"time_ms": Time.get_ticks_msec(),
	}
	_breadcrumbs.append(breadcrumb)
	while _breadcrumbs.size() > _breadcrumb_limit:
		_breadcrumbs.pop_front()


func collect_snapshot(tree: SceneTree) -> Dictionary:
	var scene_info := _collect_scene_info(tree)
	return {
		"context": _context_values.duplicate(true),
		"user": _user.duplicate(true),
		"tags": _tags.duplicate(true),
		"breadcrumbs": _breadcrumbs.duplicate(true),
		"scene": scene_info,
		"scene_tree": _collect_scene_tree(tree),
		"device": _collect_device_info(),
		"physics_state": _collect_physics_state(tree),
		"level": _resolve_level(scene_info),
		"game_state": _resolve_game_state(),
	}


func _collect_scene_info(tree: SceneTree) -> Dictionary:
	var info := {}
	if tree == null or tree.current_scene == null:
		return info
	info["scene_name"] = tree.current_scene.name
	info["scene_path"] = str(tree.current_scene.scene_file_path)
	return info


func _resolve_level(scene_info: Dictionary) -> String:
	if not _level.is_empty():
		return _level
	return str(scene_info.get("scene_name", ""))


func _resolve_game_state() -> String:
	if not _game_state.is_empty():
		return _game_state
	return str(_context_values.get("game_state", "unknown"))


func _collect_device_info() -> Dictionary:
	var device := {
		"os": OS.get_name(),
		"platform": OblieskFingerprint.platform_tag(),
		"godot_version": Engine.get_version_info().get("string", ""),
		"processor": OS.get_processor_name(),
		"gpu": RenderingServer.get_video_adapter_name(),
		"ram_mb": null,
	}
	return device


func _collect_physics_state(tree: SceneTree) -> Dictionary:
	var state := {}
	if tree == null or tree.current_scene == null:
		return state
	var current_scene := tree.current_scene
	if current_scene is Node2D:
		state["position"] = [current_scene.position.x, current_scene.position.y]
		state["rotation"] = current_scene.rotation
	if current_scene.has_method("is_on_floor"):
		state["on_floor"] = current_scene.is_on_floor()
	var velocity_value := current_scene.get("velocity")
	if velocity_value != null:
		state["velocity"] = velocity_value
	return state


func _collect_scene_tree(tree: SceneTree) -> Array:
	_snapshot_count = 0
	if tree == null or tree.root == null:
		return []
	return [_snapshot_node(tree.root, 0, 5)]


func _snapshot_node(node: Node, depth: int, max_depth: int) -> Dictionary:
	_snapshot_count += 1
	if node == null or depth > max_depth or _snapshot_count > _snapshot_limit:
		return {}
	var snapshot := {
		"name": node.name,
		"path": str(node.get_path()),
		"type": node.get_class(),
		"children": [],
	}
	for child in node.get_children():
		if child is Node:
			var child_snapshot := _snapshot_node(child, depth + 1, max_depth)
			if not child_snapshot.is_empty():
				snapshot["children"].append(child_snapshot)
	return snapshot
