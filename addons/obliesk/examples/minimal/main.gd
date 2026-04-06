extends Node


func _ready() -> void:
	Obliesk.init("example-dsn", {
		"ingestion_endpoint": "https://api.obliesk.io/v1/sdk/crashes",
		"replay_endpoint": "https://api.obliesk.io/v1/sdk/replays",
		"debug": true,
	})
	Obliesk.set_level("Example Level")
	Obliesk.set_game_state("running")
	Obliesk.capture_message("Example initialized", "info")
