extends RefCounted
class_name OblieskFingerprint


static func build(error_name: String, error_message: String, node_path: String, scene_path: String, stack_trace: Array = []) -> String:
	var top_frame := ""
	if not stack_trace.is_empty():
		top_frame = _frame_signature(stack_trace[0])
	var source := "%s|%s|%s|%s|%s" % [error_name, error_message, node_path, scene_path, top_frame]
	return "%x" % source.hash()


static func platform_tag() -> String:
	var os_name := OS.get_name().to_lower()
	match os_name:
		"windows":
			return "win"
		"macos":
			return "mac"
		"linux":
			return "linux"
		"android":
			return "android"
		"ios":
			return "ios"
		"web":
			return "web"
		_:
			return os_name


static func _frame_signature(frame: Variant) -> String:
	if typeof(frame) == TYPE_DICTIONARY:
		var frame_dict := frame as Dictionary
		return "%s:%s:%s" % [str(frame_dict.get("function", "")), str(frame_dict.get("file", "")), str(frame_dict.get("line", ""))]
	return str(frame)
