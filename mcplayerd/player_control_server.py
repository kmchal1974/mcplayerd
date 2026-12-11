from __future__ import annotations

import json
import os
import socket
from pathlib import Path

from mcplayerd.mpd_client import McPlayerMPDClient


CONTROL_SOCKET = Path("/run/mcplayer/player-control.sock")


class PlayerControlServer:
    """Local command interface for MPD player control."""

    def __init__(
        self,
        socket_path: Path = CONTROL_SOCKET,
    ) -> None:
        self.socket_path = socket_path

    def _handle_command(self, request: dict) -> dict:
        """Execute one player-control command."""
        action = request.get("action")

        if action not in (
            "play",
            "pause",
            "previous",
            "next",
            "stop",
            "toggle",
            "volume",
            "seek",
            "shuffle",
            "repeat",
            "clear",
            "playindex",
            "remove_index",
            "get_queue",
            "get_queue_status",
            "get_queue_snapshot",
            "move_index",
            "list_artists",
            "list_albums",
            "list_all_albums",
            "list_all_songs",
            "list_tracks",
            "list_compilation_tracks",
            "list_directory",
            "list_saved_playlists",
            "load_saved_playlist",
            "save_new_playlist",
            "update_saved_playlist",
            "delete_saved_playlist",
            "add_track",
            "add_album",
            "play_track",
            "play_album",
        ):
            return {
                "ok": False,
                "error": "Unknown action",
            }

        mpd = McPlayerMPDClient()

        try:
            mpd.connect()

            if action == "get_queue":
                return {
                    "ok": True,
                    "action": action,
                    "queue": mpd.get_queue(),
                }

            if action == "get_queue_status":
                return {
                    "ok": True,
                    "action": action,
                    "queue_status": mpd.get_queue_status(),
                }

            if action == "get_queue_snapshot":
                known_version = request.get("known_version")

                if known_version is not None:
                    if type(known_version) is not int or known_version < 0:
                        raise ValueError("Invalid queue version")

                return {
                    "ok": True,
                    "action": action,
                    **mpd.get_queue_snapshot(known_version),
                }

            if action == "list_saved_playlists":
                return {
                    "ok": True,
                    "action": action,
                    "playlists": mpd.list_saved_playlists(),
                }
            if action == "list_artists":
                return {
                    "ok": True,
                    "action": action,
                    "artists": mpd.list_album_artists(),
                }
            if action == "list_all_albums":
                return {
                    "ok": True,
                    "action": action,
                    "albums": mpd.list_all_albums(),
                }
            if action == "list_all_songs":
                return {
                    "ok": True,
                    "action": action,
                    "songs": mpd.list_all_songs(),
                }
            if action == "list_albums":
                album_artist = str(request.get("artist", ""))
                return {
                    "ok": True,
                    "action": action,
                    "artist": album_artist,
                    "albums": mpd.list_albums(album_artist),
                }
            if action == "list_tracks":
                album_artist = str(request.get("artist", ""))
                album = str(request.get("album", ""))
                return {
                    "ok": True,
                    "action": action,
                    "artist": album_artist,
                    "album": album,
                    "tracks": mpd.list_album_tracks(
                        album_artist,
                        album,
                    ),
                }
            if action == "list_compilation_tracks":
                album = str(request.get("album", ""))
                directory = str(request.get("directory", ""))

                if not album or not directory:
                    return {
                        "ok": False,
                        "error": "Album and directory are required",
                    }

                return {
                    "ok": True,
                    "action": action,
                    "album": album,
                    "directory": directory,
                    "tracks": mpd.list_compilation_tracks(
                        album,
                        directory,
                    ),
                }
            if action == "list_directory":
                path = str(request.get("path", ""))
                return {
                    "ok": True,
                    "action": action,
                    "path": path,
                    "entries": mpd.list_directory(path),
                }
            if action == "play":
                mpd.play()
            elif action == "pause":
                mpd.pause()
            elif action == "previous":
                mpd.previous()
            elif action == "next":
                mpd.next()
            elif action == "stop":
                mpd.stop()
            elif action == "toggle":
                mpd.toggle()
            elif action == "volume":
                volume = max(0, min(100, int(request.get("value", 0))))
                mpd.set_volume(volume)
            elif action == "seek":
                seconds = max(0, int(request.get("value", 0)))
                mpd.seek(seconds)
            elif action == "shuffle":
                value = request.get("value")
                if value is None:
                    mpd.toggle_random()
                else:
                    mpd.set_random(bool(value))
            elif action == "repeat":
                value = request.get("value")
                if value is None:
                    mpd.toggle_repeat()
                else:
                    mpd.set_repeat(bool(value))
            elif action == "clear":
                mpd.clear()
            elif action == "playindex":
                track = max(1, int(request.get("value", 1)))
                mpd.play_index(track)
            elif action == "remove_index":
                track = max(1, int(request.get("value", 1)))
                mpd.remove_index(track)
            elif action == "move_index":
                track = max(1, int(request.get("track", 1)))
                destination = max(1, int(request.get("destination", 1)))
                mpd.move_index(track, destination)
            elif action == "load_saved_playlist":
                name = str(request.get("name", ""))
                mpd.load_saved_playlist(name)
            elif action == "save_new_playlist":
                name = str(request.get("name", ""))
                mpd.save_new_playlist(name)
            elif action == "update_saved_playlist":
                name = str(request.get("name", ""))
                mpd.update_saved_playlist(name)
            elif action == "delete_saved_playlist":
                name = str(request.get("name", ""))
                mpd.delete_saved_playlist(name)
            elif action == "add_track":
                file = str(request.get("file", ""))
                mpd.add_track(file)
            elif action == "play_track":
                file = str(request.get("file", ""))
                mpd.play_track(file)
            elif action == "add_album":
                album_artist = str(request.get("artist", ""))
                album = str(request.get("album", ""))
                directory = str(request.get("directory", ""))

                mpd.add_album(
                    album_artist,
                    album,
                    directory,
                )

            elif action == "play_album":
                album_artist = str(request.get("artist", ""))
                album = str(request.get("album", ""))
                directory = str(request.get("directory", ""))

                mpd.play_album(
                    album_artist,
                    album,
                    directory,
                )

            status = mpd.get_status()

            return {
                "ok": True,
                "action": action,
                "playback": {
                    "state": status.get("state", "unknown"),
                    "volume": (
                        int(status["volume"])
                        if "volume" in status
                        else None
                    ),
                },
            }
        finally:
            try:
                mpd.disconnect()
            except Exception:
                pass

    def serve_forever(self) -> None:
        """Listen for local dashboard player-control commands."""
        self.socket_path.parent.mkdir(
            parents=True,
            exist_ok=True,
        )

        if self.socket_path.exists():
            self.socket_path.unlink()

        with socket.socket(
            socket.AF_UNIX,
            socket.SOCK_STREAM,
        ) as server:
            server.bind(str(self.socket_path))

            os.chmod(
                self.socket_path,
                0o660,
            )

            server.listen()

            print(
                f"Player control socket ready: {self.socket_path}",
                flush=True,
            )

            while True:
                connection, _ = server.accept()

                with connection:
                    try:
                        raw_request = connection.recv(4096)

                        request = json.loads(
                            raw_request.decode("utf-8")
                        )

                        response = self._handle_command(
                            request
                        )

                    except Exception as exc:
                        response = {
                            "ok": False,
                            "error": str(exc),
                        }

                    try:
                        connection.sendall(
                            json.dumps(response).encode("utf-8")
                        )
                    except BrokenPipeError:
                        print(
                            "Player control client disconnected before response",
                            flush=True,
                        )
                    except ConnectionResetError:
                        print(
                            "Player control client reset connection before response",
                            flush=True,
                        )