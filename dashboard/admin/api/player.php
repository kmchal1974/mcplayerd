<?php
header("Content-Type: application/json");
header("X-Content-Type-Options: nosniff");

require_once("../config.php");

$action = $_POST['action'] ?? '';
$value  = $_POST['value'] ?? '';

switch ($action) {
    case "previous":
    case "play":
    case "pause":
    case "next":
    case "stop":
    case "toggle":
    case "volume":
    case "seek":
    case "shuffle":
    case "repeat":
    case "clear":
    case "playindex":
    case "remove_index":
    case "move_index":
    case "get_queue":
    case "get_queue_status":
    case "get_queue_snapshot":
    case "list_saved_playlists":
    case "load_saved_playlist":
    case "save_new_playlist":
    case "update_saved_playlist":
    case "delete_saved_playlist":
    case "list_artists":
    case "list_albums":
    case "list_all_albums":
    case "list_all_songs":
    case "list_tracks":
    case "list_compilation_tracks":
    case "list_directory":
    case "add_track":
    case "add_album":
    case "play_track":
    case "play_album":
        $socketPath = '/run/mcplayer/player-control.sock';
        $socket = socket_create(AF_UNIX, SOCK_STREAM, 0);

        if ($socket === false) {
            http_response_code(500);
            echo json_encode([
                "success" => false,
                "error" => "Could not create player control socket"
            ]);
            exit;
        }

        if (!socket_connect($socket, $socketPath)) {
            http_response_code(500);
            echo json_encode([
                "success" => false,
                "error" => "Could not connect to McPlayerD"
            ]);
            socket_close($socket);
            exit;
        }

        $requestData = [
            "action" => $action
        ];
        if (
            $action === "load_saved_playlist" ||
            $action === "save_new_playlist" ||
            $action === "update_saved_playlist" ||
            $action === "delete_saved_playlist"
        ) {
            $requestData["name"] = $value;
        }
        if ($action === "list_albums") {
            $requestData["artist"] = $value;
        }
        if ($action === "list_tracks") {
            $requestData["artist"] = $_POST["artist"] ?? "";
            $requestData["album"] = $_POST["album"] ?? "";
        }
        if ($action === "list_compilation_tracks") {
            $requestData["album"] = $_POST["album"] ?? "";
            $requestData["directory"] = $_POST["directory"] ?? "";
        }
        if ($action === "list_directory") {
           $requestData["path"] = $_POST["path"] ?? "";
        }
        if ($action === "add_track") {
            $requestData["file"] = $value;
        }
        if ($action === "play_track") {
            $requestData["file"] = $value;
        }
        if ($action === "add_album") {
            $requestData["artist"] = $_POST["artist"] ?? "";
            $requestData["album"] = $_POST["album"] ?? "";
            $requestData["directory"] = $_POST["directory"] ?? "";
        }
        if ($action === "play_album") {
            $requestData["artist"] = $_POST["artist"] ?? "";
            $requestData["album"] = $_POST["album"] ?? "";
            $requestData["directory"] = $_POST["directory"] ?? "";
        }
        if ($action === "volume") {
            $requestData["value"] = max(0, min(100, intval($value)));
        }
        if ($action === "seek") {
            $requestData["value"] = max(0, intval($value));
        }
        if ($action === "playindex") {
            $requestData["value"] = max(1, intval($value));
        }
        if ($action === "remove_index") {
            $requestData["value"] = max(1, intval($value));
        }
        if ($action === "move_index") {
            $requestData["track"] =
                max(1, intval($_POST["track"] ?? 1));
            $requestData["destination"] =
                max(1, intval($_POST["destination"] ?? 1));
        }
        if ($action === "shuffle" && $value !== '') {
            $requestData["value"] =
                ($value === 'true' || $value === '1' || $value === 'on');
        }
        if ($action === "repeat" && $value !== '') {
            $requestData["value"] =
                ($value === 'true' || $value === '1' || $value === 'on');
        }
        if (
            $action === "get_queue_snapshot" &&
            array_key_exists("known_version", $_POST)
        ) {
            $rawVersion = $_POST["known_version"];

            $knownVersion = is_string($rawVersion)
                ? filter_var(
                    $rawVersion,
                    FILTER_VALIDATE_INT,
                    ["options" => ["min_range" => 0]]
                )
                : false;

            if ($knownVersion === false) {
                socket_close($socket);
                http_response_code(400);
                echo json_encode([
                    "success" => false,
                    "error" => "Invalid queue version"
                ]);
                exit;
            }

            $requestData["known_version"] = $knownVersion;
        }

        $request = json_encode($requestData);

        socket_write(
            $socket,
            $request,
            strlen($request)
        );

        $response = '';

        while (($chunk = socket_read($socket, 8192)) !== false) {
            if ($chunk === '') {
                break;
            }

            $response .= $chunk;
        }

        socket_close($socket);

        if ($response === false || $response === '') {
            http_response_code(500);
            echo json_encode([
                "success" => false,
                "error" => "No response from McPlayerD"
            ]);
            exit;
        }

        $mcplayerResponse = json_decode($response, true);

        if (
            !is_array($mcplayerResponse) ||
            !($mcplayerResponse['ok'] ?? false)
        ) {
            http_response_code(500);
            echo json_encode([
                "success" => false,
                "error" => $mcplayerResponse['error']
                    ?? "McPlayerD player command failed"
            ]);
            exit;
        }

        if ($action === "get_queue") {
            echo json_encode([
                "success" => true,
                "action" => $action,
                "queue" => $mcplayerResponse['queue']
            ]);
            exit;
        }

        if ($action === "get_queue_status") {
            echo json_encode([
                "success" => true,
                "action" => $action,
                "queue_status" => $mcplayerResponse['queue_status']
            ]);
            exit;
        }

        if ($action === "get_queue_snapshot") {
            echo json_encode([
                "success" => true,
                "action" => $action,
                "queue_status" => $mcplayerResponse['queue_status'],
                "changed" => $mcplayerResponse['changed'],
                "queue" => $mcplayerResponse['queue']
            ]);
            exit;
        }

        if ($action === "list_saved_playlists") {
            echo json_encode([
                "success" => true,
                "action" => $action,
                "playlists" => $mcplayerResponse['playlists'] ?? []
            ]);
            exit;
        }

        if ($action === "list_artists") {
            echo json_encode([
                "success" => true,
                "action" => $action,
                "artists" => $mcplayerResponse['artists'] ?? []
            ]);
            exit;
        }

        if ($action === "list_albums") {
            echo json_encode([
                "success" => true,
                "action" => $action,
                "albums" => $mcplayerResponse['albums'] ?? []
            ]);
            exit;
        }

        if ($action === "list_all_albums") {
            echo json_encode([
                "success" => true,
                "action" => $action,
                "albums" => $mcplayerResponse['albums'] ?? []
            ]);
            exit;
        }

        if ($action === "list_all_songs") {
            echo json_encode([
                "success" => true,
                "action" => $action,
                "songs" => $mcplayerResponse['songs'] ?? []
            ]);
            exit;
        }

        if ($action === "list_tracks") {
            echo json_encode([
                "success" => true,
                "action" => $action,
                "tracks" => $mcplayerResponse['tracks'] ?? []
            ]);
            exit;
        }

        if ($action === "list_compilation_tracks") {
            echo json_encode([
                "success" => true,
                "action" => $action,
                "tracks" => $mcplayerResponse['tracks'] ?? []
            ]);
            exit;
        }

        if ($action === "list_directory") {
            echo json_encode([
                "success" => true,
                "action" => $action,
                "path" => $mcplayerResponse['path'] ?? "",
                "entries" => $mcplayerResponse['entries'] ?? []
            ]);
            exit;
        }

        break;

    case "add":
        if ($value !== '') {
            $file = escapeshellarg($value);
            shell_exec("mpc add $file");
        }
        break;

    case "clear_add":
        if ($value !== '') {
            $file = escapeshellarg($value);
            shell_exec("mpc clear && mpc add $file && mpc play");
        }
        break;

    default:
        http_response_code(400);
        echo json_encode([
            "success" => false,
            "error" => "Unknown player action requested: " . htmlspecialchars($action)
        ]);
        exit;
}

// ----------------------------------------------------
// FETCH FRESH AFTERMATH STATE FOR THE FRONTEND
// ----------------------------------------------------
$statusString = shell_exec("mpc status");

// 1. Extract the clean layout playback status state
preg_match('/\[(.*?)\]/', $statusString, $stateMatch);
$currentState = strtolower($stateMatch[1] ?? "stopped");

// 2. Extract current track numerical position tracking index
$currentTrackIndex = null;
if (preg_match('/#(\d+)\/\d+/', $statusString, $indexMatch)) {
    $currentTrackIndex = intval($indexMatch[1]) - 1; // 0-indexed alignment
}

// 3. Extract the active volume metrics
preg_match('/volume:\s*([0-9]+%)/', $statusString, $volMatch);
$currentVolume = $volMatch[1] ?? "--";

// Send high-utility data directly back to JavaScript for partial layout paints
echo json_encode([
    "success"   => true,
    "action"    => $action,
    "playback"  => [
        "state"               => $currentState,
        "volume"              => $currentVolume,
        "current_track_index" => $currentTrackIndex
    ]
], JSON_PRETTY_PRINT);
