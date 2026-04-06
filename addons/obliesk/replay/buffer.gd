extends RefCounted
class_name OblieskReplayBuffer

var _max_duration_ms := 30000
var _max_entries := 3000
var _entries: Array = []


func configure(max_duration_seconds: int, max_entries: int = 3000) -> void:
	_max_duration_ms = max(max_duration_seconds, 1) * 1000
	_max_entries = max(max_entries, 100)


func append(entry: Dictionary) -> void:
	if entry.is_empty():
		return
	_entries.append(entry)
	_trim()


func snapshot() -> Array:
	_trim()
	return _entries.duplicate(true)


func clear() -> void:
	_entries.clear()


func size() -> int:
	return _entries.size()


func _trim() -> void:
	if _entries.is_empty():
		return
	var now_ms := Time.get_ticks_msec()
	while not _entries.is_empty():
		if _entries.size() <= _max_entries:
			var oldest_time := int((_entries[0] as Dictionary).get("time_ms", now_ms))
			if now_ms - oldest_time <= _max_duration_ms:
				break
		_entries.pop_front()
