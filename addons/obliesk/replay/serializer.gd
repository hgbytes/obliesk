extends RefCounted
class_name OblieskReplaySerializer


func serialize_timeline(replay_id: String, crash_id: String, project_dsn: String, timeline: Array, snapshots: Array) -> Dictionary:
	var max_time := 0
	for marker in timeline:
		if typeof(marker) == TYPE_DICTIONARY:
			max_time = max(max_time, int((marker as Dictionary).get("time_ms", 0)))
	return {
		"schema_version": 1,
		"replay_id": replay_id,
		"crash_id": crash_id,
		"project_dsn": project_dsn,
		"duration_ms": max_time,
		"compressed": true,
		"frames": timeline,
		"snapshots": snapshots,
	}


func encode_compressed(payload: Dictionary) -> Dictionary:
	var json_payload := JSON.stringify(payload)
	var raw := json_payload.to_utf8_buffer()
	var compressed := raw.compress(FileAccess.COMPRESSION_GZIP)
	if compressed.is_empty():
		return {
			"encoding": "json",
			"body": json_payload,
			"bytes": raw.size(),
		}
	return {
		"encoding": "gzip+base64-json",
		"body": Marshalls.raw_to_base64(compressed),
		"bytes": compressed.size(),
	}
