extends Node
class_name OblieskHTTPTransport

var _config: OblieskConfig
var _queue: Array = []
var _queue_file_path := "user://obliesk_queue/pending.json"
var _max_attempts := 3
var _base_retry_delay_ms := 1000
var _max_retry_delay_ms := 30000
var _queue_flush_interval_ms := 5000
var _max_queue_items := 1000
var _next_flush_at_ms := 0
var _max_payload_bytes := 512000
var _queue_schema_version := 1
var _replay_endpoint := ""


func configure(config: OblieskConfig) -> void:
	_config = config
	_max_attempts = int(_config.get_value("retry_max_attempts", 3))
	_base_retry_delay_ms = int(_config.get_value("retry_base_delay_ms", 1000))
	_max_retry_delay_ms = int(_config.get_value("retry_max_delay_ms", 30000))
	_queue_flush_interval_ms = int(_config.get_value("queue_flush_interval_ms", 5000))
	_max_queue_items = int(_config.get_value("queue_max_items", 1000))
	_max_payload_bytes = int(_config.get_value("max_payload_bytes", 512000))
	_replay_endpoint = str(_config.get_value("replay_endpoint", _config.get_endpoint()))
	_ensure_queue_dir()
	_queue = _normalize_loaded_queue(_load_queue())
	if _config != null and _config.is_enabled() and not _queue.is_empty():
		flush_queue()
	set_process(true)


func _process(_delta: float) -> void:
	if _config == null or not _config.is_enabled():
		return
	if _queue.is_empty():
		return
	var now_ms := Time.get_ticks_msec()
	if now_ms >= _next_flush_at_ms:
		flush_queue()
		_next_flush_at_ms = now_ms + _queue_flush_interval_ms


func send_event(payload: Dictionary, persist: bool = true) -> bool:
	if _config == null or not _config.is_enabled():
		return false
	if payload.is_empty():
		return false
	payload = _sanitize_payload(payload)
	if not _within_payload_limit(payload):
		payload = _truncate_payload(payload)
	if not payload.has("event_id"):
		payload["event_id"] = _create_event_id()
	if persist:
		_upsert_queue_item({
			"event_id": str(payload.get("event_id", "")),
			"payload": payload.duplicate(true),
			"attempts": 0,
			"next_attempt_ms": 0,
			"last_error": "",
		})
		_save_queue()
	if not is_inside_tree():
		return false
	return _send_payload(payload, 0, "", _config.get_endpoint())


func send_replay(payload: Dictionary, persist: bool = true) -> bool:
	return _send_with_endpoint(payload, _replay_endpoint, persist)


func _send_with_endpoint(payload: Dictionary, endpoint: String, persist: bool) -> bool:
	if _config == null or not _config.is_enabled():
		return false
	if payload.is_empty():
		return false
	var clean_payload := _sanitize_payload(payload)
	if not _within_payload_limit(clean_payload):
		clean_payload = _truncate_payload(clean_payload)
	if not clean_payload.has("event_id"):
		clean_payload["event_id"] = _create_event_id()
	if persist:
		_upsert_queue_item({
			"event_id": str(clean_payload.get("event_id", "")),
			"payload": clean_payload.duplicate(true),
			"attempts": 0,
			"next_attempt_ms": 0,
			"last_error": "",
			"endpoint": endpoint,
			"schema_version": _queue_schema_version,
		})
		_save_queue()
	if not is_inside_tree():
		return false
	return _send_payload(clean_payload, 0, "", endpoint)


func flush_queue() -> void:
	if _queue.is_empty() or _config == null or not _config.is_enabled():
		return
	var now_ms := Time.get_ticks_msec()
	for queue_item in _queue.duplicate(true):
		if typeof(queue_item) != TYPE_DICTIONARY:
			continue
		var item := queue_item as Dictionary
		if int(item.get("next_attempt_ms", 0)) > now_ms:
			continue
		var payload := item.get("payload", {})
		if typeof(payload) != TYPE_DICTIONARY or payload.is_empty():
			continue
		var endpoint := str(item.get("endpoint", _config.get_endpoint()))
		_send_payload(payload, int(item.get("attempts", 0)), str(item.get("last_error", "")), endpoint)


func _send_payload(payload: Dictionary, attempts: int, last_error: String, endpoint: String) -> bool:
	var request := HTTPRequest.new()
	add_child(request)
	request.request_completed.connect(_on_request_completed.bind(request, payload, attempts, last_error, endpoint))

	var headers := PackedStringArray(["Content-Type: application/json"])
	var body := JSON.stringify(payload)
	var request_error := request.request(endpoint, headers, HTTPClient.METHOD_POST, body)
	if request_error != OK:
		_schedule_retry(payload, attempts + 1, "request_error_%s" % str(request_error), 0, endpoint)
		request.queue_free()
		return false
	return true


func _on_request_completed(result: int, response_code: int, headers: PackedStringArray, _body: PackedByteArray, request: HTTPRequest, payload: Dictionary, attempts: int, _last_error: String, endpoint: String) -> void:
	var success := result == HTTPRequest.RESULT_SUCCESS and response_code >= 200 and response_code < 300
	if success:
		_remove_from_queue(payload.get("event_id", ""))
	else:
		var retry_after_ms := _extract_retry_after_ms(headers)
		_schedule_retry(payload, attempts + 1, "http_%s" % str(response_code), retry_after_ms, endpoint)
	request.queue_free()


func _remove_from_queue(event_id: String) -> void:
	for index in range(_queue.size() - 1, -1, -1):
		var queued := _queue[index]
		if typeof(queued) == TYPE_DICTIONARY and str(queued.get("event_id", "")) == event_id:
			_queue.remove_at(index)
	_save_queue()


func _schedule_retry(payload: Dictionary, attempts: int, reason: String, retry_after_ms: int, endpoint: String) -> void:
	var event_id := str(payload.get("event_id", ""))
	if event_id.is_empty():
		return
	if attempts > _max_attempts:
		_remove_from_queue(event_id)
		return
	var delay_ms := _compute_backoff_delay_ms(attempts, retry_after_ms)
	var next_attempt_ms := Time.get_ticks_msec() + delay_ms
	_upsert_queue_item({
		"event_id": event_id,
		"payload": payload.duplicate(true),
		"attempts": attempts,
		"next_attempt_ms": next_attempt_ms,
		"last_error": reason,
		"endpoint": endpoint,
		"schema_version": _queue_schema_version,
	})
	_save_queue()


func _compute_backoff_delay_ms(attempts: int, retry_after_ms: int) -> int:
	if retry_after_ms > 0:
		return min(retry_after_ms, _max_retry_delay_ms)
	var exponent := max(attempts - 1, 0)
	var delay := _base_retry_delay_ms * int(pow(2.0, float(exponent)))
	return min(delay, _max_retry_delay_ms)


func _extract_retry_after_ms(headers: PackedStringArray) -> int:
	for header in headers:
		var lower := header.to_lower()
		if lower.begins_with("retry-after:"):
			var raw_value := header.substr(header.find(":") + 1, header.length()).strip_edges()
			var seconds := int(raw_value)
			if seconds > 0:
				return seconds * 1000
	return 0


func _upsert_queue_item(item: Dictionary) -> void:
	var event_id := str(item.get("event_id", ""))
	if event_id.is_empty():
		return
	for index in range(_queue.size()):
		var queued := _queue[index]
		if typeof(queued) == TYPE_DICTIONARY and str(queued.get("event_id", "")) == event_id:
			_queue[index] = item
			return
	_queue.append(item)
	if _queue.size() > _max_queue_items:
		_queue.pop_front()


func _normalize_loaded_queue(raw_queue: Array) -> Array:
	var normalized: Array = []
	for entry in raw_queue:
		if typeof(entry) != TYPE_DICTIONARY:
			continue
		var item := entry as Dictionary
		if item.has("payload"):
			var item_schema := int(item.get("schema_version", 0))
			if item_schema > _queue_schema_version:
				continue
			normalized.append({
				"event_id": str(item.get("event_id", "")),
				"payload": (item.get("payload", {}) as Dictionary).duplicate(true),
				"attempts": int(item.get("attempts", 0)),
				"next_attempt_ms": int(item.get("next_attempt_ms", 0)),
				"last_error": str(item.get("last_error", "")),
				"endpoint": str(item.get("endpoint", _config.get_endpoint())),
				"schema_version": _queue_schema_version,
			})
		else:
			var payload := item.duplicate(true)
			normalized.append({
				"event_id": str(payload.get("event_id", _create_event_id())),
				"payload": payload,
				"attempts": 0,
				"next_attempt_ms": 0,
				"last_error": "",
				"endpoint": _config.get_endpoint(),
				"schema_version": _queue_schema_version,
			})
	return normalized


func _ensure_queue_dir() -> void:
	DirAccess.make_dir_recursive_absolute("user://obliesk_queue")


func _load_queue() -> Array:
	if not FileAccess.file_exists(_queue_file_path):
		return []
	var file := FileAccess.open(_queue_file_path, FileAccess.READ)
	if file == null:
		return []
	var parsed := JSON.parse_string(file.get_as_text())
	if typeof(parsed) == TYPE_ARRAY:
		return parsed
	var backup_path := "%s.corrupt.%s" % [_queue_file_path, str(Time.get_unix_time_from_system())]
	DirAccess.rename_absolute(_queue_file_path, backup_path)
	return []


func _save_queue() -> void:
	var file := FileAccess.open(_queue_file_path, FileAccess.WRITE)
	if file == null:
		return
	file.store_string(JSON.stringify(_queue, "\t"))


func _within_payload_limit(payload: Dictionary) -> bool:
	return JSON.stringify(payload).to_utf8_buffer().size() <= _max_payload_bytes


func _truncate_payload(payload: Dictionary) -> Dictionary:
	var trimmed := payload.duplicate(true)
	if trimmed.has("scene_tree"):
		trimmed["scene_tree"] = []
	if trimmed.has("breadcrumbs"):
		trimmed["breadcrumbs"] = []
	if trimmed.has("replay"):
		var replay_payload := trimmed["replay"] as Dictionary
		replay_payload["frames"] = []
		replay_payload["snapshots"] = []
		trimmed["replay"] = replay_payload
	trimmed["truncated"] = true
	return trimmed


func _sanitize_payload(payload: Dictionary) -> Dictionary:
	var clean := payload.duplicate(true)
	clean["schema_version"] = int(clean.get("schema_version", 1))
	return clean


func _create_event_id() -> String:
	return "queue-%s-%s" % [str(Time.get_unix_time_from_system()), str(Time.get_ticks_usec() % 1000000)]
