extends RefCounted
class_name OblieskPhase35SmokeTest


func run() -> Array[String]:
	var failures: Array[String] = []
	failures.append_array(_test_replay_buffer_trim())
	failures.append_array(_test_replay_serializer())
	failures.append_array(_test_replay_compression())
	return failures


func _test_replay_buffer_trim() -> Array[String]:
	var failures: Array[String] = []
	var buffer := OblieskReplayBuffer.new()
	buffer.configure(1, 3)
	buffer.append({"time_ms": 0, "type": "scene"})
	buffer.append({"time_ms": 100, "type": "input"})
	buffer.append({"time_ms": 200, "type": "signal"})
	buffer.append({"time_ms": 300, "type": "crash"})
	if buffer.size() > 3:
		failures.append("Replay buffer should trim entry count")
	return failures


func _test_replay_serializer() -> Array[String]:
	var failures: Array[String] = []
	var serializer := OblieskReplaySerializer.new()
	var payload := serializer.serialize_timeline("replay-1", "event-1", "dsn", [
		{"time_ms": 0, "type": "scene", "label": "start"},
		{"time_ms": 50, "type": "crash", "label": "CRASH"},
	], [])
	if int(payload.get("duration_ms", 0)) != 50:
		failures.append("Replay serializer should compute max timeline duration")
	if int(payload.get("schema_version", 0)) != 1:
		failures.append("Replay serializer should include schema_version")
	return failures


func _test_replay_compression() -> Array[String]:
	var failures: Array[String] = []
	var serializer := OblieskReplaySerializer.new()
	var encoded := serializer.encode_compressed({
		"schema_version": 1,
		"frames": [{"time_ms": 0, "type": "scene"}],
	})
	if str(encoded.get("body", "")).is_empty():
		failures.append("Replay compression should produce output body")
	return failures
