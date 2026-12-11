"""MPD connection support for McPlayerD."""

from collections import Counter

from mpd import MPDClient


class McPlayerMPDClient:
    """Manage the connection between McPlayerD and MPD."""

    def __init__(
        self,
        host: str = "localhost",
        port: int = 6600,
        timeout: float = 5.0,
    ) -> None:
        self.host = host
        self.port = port
        self.client = MPDClient()
        self.client.timeout = timeout
        self.client.idletimeout = None

    def connect(self) -> None:
        """Connect to MPD."""
        self.client.connect(self.host, self.port)

    def disconnect(self) -> None:
        """Close the MPD connection cleanly."""
        try:
            self.client.close()
        finally:
            self.client.disconnect()

    def get_status(self) -> dict:
        """Return the current MPD playback status."""
        return self.client.status()

    def get_current_song(self) -> dict:
        """Return metadata for the current song."""
        return self.client.currentsong()

    def wait_for_change(self) -> list[str]:
        """Wait for an MPD player or playlist change."""
        return self.client.idle("player", "playlist")

    def play(self) -> None:
        """Start or resume MPD playback."""
        self.client.play()

    def pause(self) -> None:
        """Pause MPD playback."""
        self.client.pause(1)

    def previous(self) -> None:
        """Skip to the previous MPD track."""
        self.client.previous()

    def next(self) -> None:
        """Skip to the next MPD track."""
        self.client.next()

    def stop(self) -> None:
        """Stop MPD playback."""
        self.client.stop()

    def toggle(self) -> None:
        """Toggle MPD between play and pause."""
        status = self.client.status()

        if status.get("state") == "play":
            self.client.pause(1)
        else:
            self.client.play()

    def set_volume(self, volume: int) -> None:
        """Set MPD volume from 0 to 100."""
        volume = max(0, min(100, volume))
        self.client.setvol(volume)

    def seek(self, seconds: int) -> None:
        """Seek to an absolute position in the current track."""
        seconds = max(0, seconds)
        self.client.seekcur(seconds)

    def set_random(self, enabled: bool) -> None:
        """Enable or disable MPD random playback."""
        self.client.random(1 if enabled else 0)

    def toggle_random(self) -> None:
        """Toggle MPD random playback."""
        status = self.get_status()
        enabled = status.get("random") == "1"
        self.set_random(not enabled)

    def set_repeat(self, enabled: bool) -> None:
        """Enable or disable MPD repeat playback."""
        self.client.repeat(1 if enabled else 0)

    def toggle_repeat(self) -> None:
        """Toggle MPD repeat playback."""
        status = self.get_status()
        enabled = status.get("repeat") == "1"
        self.set_repeat(not enabled)

    @staticmethod
    def _queue_metadata_text(value, fallback: str = "") -> str:
        """Normalize MPD metadata into a displayable string."""
        if isinstance(value, list):
            value = "; ".join(
                str(item).strip()
                for item in value
                if item is not None and str(item).strip()
            )

        if value is None:
            return fallback

        return str(value).strip() or fallback

    def get_queue(self) -> list[dict]:
        """Return structured metadata for the current MPD queue."""
        queue = []

        for track in self.client.playlistinfo():
            file = track.get("file", "")

            queue.append({
                "id": int(track["id"]),
                "position": int(track["pos"]),
                "title": self._queue_metadata_text(
                    track.get("title"),
                    file.rsplit("/", 1)[-1],
                ),
                "artist": self._queue_metadata_text(
                    track.get("artist"),
                    "Unknown Artist",
                ),
                "album": self._queue_metadata_text(
                    track.get("album"),
                    "Unknown Album",
                ),
                "duration": float(
                    track.get("duration") or track.get("time") or 0
                ),
                "file": file,
            })

        return queue

    def get_queue_status(self) -> dict:
        """Return MPD queue version and current track information."""
        status = self.client.status()

        return {
            "version": int(status["playlist"]),
            "length": int(status["playlistlength"]),
            "current_id": (
                int(status["songid"])
                if "songid" in status
                else None
            ),
            "state": status.get("state", "unknown"),
        }

    def get_queue_snapshot(
        self,
        known_version: int | None = None,
    ) -> dict:
        """Return queue status and metadata when the queue changes."""
        for _ in range(3):
            before = self.get_queue_status()

            if known_version == before["version"]:
                return {
                    "queue_status": before,
                    "changed": False,
                    "queue": None,
                }

            queue = self.get_queue()
            after = self.get_queue_status()

            if (
                before["version"] == after["version"]
                and before["length"] == after["length"]
                and len(queue) == after["length"]
            ):
                return {
                    "queue_status": after,
                    "changed": True,
                    "queue": queue,
                }

        raise RuntimeError(
            "Playback queue changed during retrieval. Please retry."
        )

    def clear(self) -> None:
        """Clear the current MPD playlist."""
        self.client.clear()

    def play_index(self, track: int) -> None:
        """Play a track from the current MPD playlist by 1-based index."""
        track = max(1, track)
        self.client.play(track - 1)

    def remove_index(self, track: int) -> None:
        """Remove a track from the current MPD playlist by 1-based index."""
        track = max(1, track)
        self.client.delete(track - 1)

    def move_index(self, track: int, destination: int) -> None:
        """Move a track in the current MPD playlist using 1-based indexes."""
        track = max(1, track)
        destination = max(1, destination)
        self.client.move(track - 1, destination - 1)

    def load_saved_playlist(self, name: str) -> None:
        """Replace the current queue with a saved MPD playlist."""
        if not name:
            raise ValueError("Playlist name is required")

        self.client.clear()
        self.client.load(name)

    def save_new_playlist(self, name: str) -> None:
        """Save the current queue as a new named MPD playlist."""
        name = name.strip()

        if not name:
            raise ValueError("Playlist name is required")

        if name in self.list_saved_playlists():
            raise ValueError(
                f"A saved playlist named '{name}' already exists"
            )

        self.client.save(name)

    def update_saved_playlist(self, name: str) -> None:
        """Replace an existing saved playlist with the current queue."""
        import uuid

        name = name.strip()

        if not name:
            raise ValueError("Playlist name is required")

        if name not in self.list_saved_playlists():
            raise ValueError(
                f"A saved playlist named '{name}' does not exist"
            )

        temporary_name = f"mcplayer-update-{uuid.uuid4().hex}"

        # Save the new contents before touching the original.
        self.client.save(temporary_name)

        try:
            # Rename the original to a backup.
            backup_name = f"mcplayer-backup-{uuid.uuid4().hex}"
            self.client.rename(name, backup_name)

            try:
                # Put the new playlist under the original name.
                self.client.rename(temporary_name, name)
            except Exception:
                # Restore the original if replacement fails.
                self.client.rename(backup_name, name)
                raise

            # Replacement succeeded; remove the backup.
            self.client.rm(backup_name)

        except Exception:
            # Clean up the temporary playlist if it still exists.
            if temporary_name in self.list_saved_playlists():
                self.client.rm(temporary_name)
            raise

    def delete_saved_playlist(self, name: str) -> None:
        """Delete an existing saved MPD playlist."""
        name = name.strip()

        if not name:
            raise ValueError("Playlist name is required")

        if name not in self.list_saved_playlists():
            raise ValueError(
                f"A saved playlist named '{name}' does not exist"
            )

        self.client.rm(name)

    def list_saved_playlists(self) -> list[str]:
        """Return the names of saved MPD playlists."""
        results = self.client.listplaylists()
        return [
            item["playlist"]
            for item in results
            if item.get("playlist")
        ]

    def list_directory(self, path: str = "") -> list[dict]:
        """Return folders and tracks within an MPD music directory."""
        results = self.client.lsinfo(path)

        entries = []

        for item in results:
            if "directory" in item:
                entries.append({
                    "type": "directory",
                    "name": item["directory"].rsplit("/", 1)[-1],
                    "path": item["directory"],
                })

            elif "file" in item:
                entries.append({
                    "type": "file",
                    "name": item["file"].rsplit("/", 1)[-1],
                    "path": item["file"],
                    "title": item.get("title", ""),
                    "artist": item.get("artist", ""),
                })

        entries.sort(
            key=lambda entry: (
                entry["type"] != "directory",
                entry["name"].lower(),
            )
        )

        return entries

    def list_album_artists(self) -> list[str]:
        """Return album artists from the MPD music library."""
        results = self.client.list("albumartist")
        return [
            item["albumartist"]
            for item in results
            if item.get("albumartist")
        ]

    def list_albums(self, album_artist: str) -> list[str]:
        """Return albums for an album artist from the MPD music library."""
        results = self.client.list(
            "album",
            "albumartist",
            album_artist,
        )
        return [
            item["album"]
            for item in results
            if item.get("album")
        ]

    def list_all_albums(self) -> list[dict]:
        """Return regular albums and grouped compilation albums."""
        regular_groups = {}
        compilation_groups = {}
        regular_album_artists = {}
        regular_track_artists = {}

        for track in self.client.listallinfo():
            path = track.get("file", "")
            album = track.get("album", "")

            if not path or not album:
                continue

            if path.startswith("Compilations/"):
                directory = path.rsplit("/", 1)[0]
                key = (album, directory)

                if key not in compilation_groups:
                    compilation_groups[key] = {
                        "album": album,
                        "artist": "Various Artists",
                        "directory": directory,
                        "compilation": True,
                    }

            else:
                directory = path.rsplit("/", 1)[0] if "/" in path else ""
                artist = track.get("albumartist") or track.get("artist") or ""

                key = (album, directory)

                if key not in regular_album_artists:
                    regular_album_artists[key] = Counter()
                    regular_track_artists[key] = Counter()

                if track.get("albumartist"):
                    regular_album_artists[key][track["albumartist"]] += 1

                if track.get("artist"):
                    regular_track_artists[key][track["artist"]] += 1

                if key not in regular_groups:
                    regular_groups[key] = {
                        "album": album,
                        "artist": artist,
                        "directory": directory,
                        "compilation": False,
                    }

        for key, entry in regular_groups.items():
            album_artists = regular_album_artists[key]
            track_artists = regular_track_artists[key]

            if album_artists:
                entry["artist"] = album_artists.most_common(1)[0][0]
            elif track_artists:
                entry["artist"] = track_artists.most_common(1)[0][0]
            else:
                entry["artist"] = "Unknown Artist"

        albums = list(regular_groups.values())

        albums.extend(compilation_groups.values())

        albums.sort(
            key=lambda item: (
                item["album"].lower(),
                item["artist"].lower(),
            )
        )

        return albums

    def list_all_songs(self) -> list[dict]:
        """Return all songs in the MPD music library."""
        songs = []

        for track in self.client.listallinfo():
            path = track.get("file", "")

            if not path:
                continue

            songs.append({
                "file": path,
                "title": track.get("title") or path.rsplit("/", 1)[-1],
                "artist": track.get("artist") or "Unknown Artist",
                "album": track.get("album") or "Unknown Album",
            })

        songs.sort(
            key=lambda song: (
                song["title"].lower(),
                song["artist"].lower(),
                song["album"].lower(),
            )
        )

        return songs

    def list_album_tracks(
        self,
        album_artist: str,
        album: str,
    ) -> list[dict]:
        """Return tracks for an album from the MPD music library."""
        return self.client.find(
            "albumartist",
            album_artist,
            "album",
            album,
        )

    def list_compilation_tracks(
        self,
        album: str,
        directory: str,
    ) -> list[dict]:
        """Return compilation tracks matching album and directory."""
        tracks = self.client.find("album", album)

        prefix = directory.rstrip("/") + "/"

        return [
            track
            for track in tracks
            if track.get("file", "").startswith(prefix)
        ]

    def add_track(self, file: str) -> None:
        """Add a music library track to the current MPD playlist."""
        self.client.add(file)

    def play_track(self, file: str) -> None:
        """Add a music library track to the queue and play it immediately."""
        self.client.add(file)
        playlist = self.client.playlistinfo()
        self.client.play(len(playlist) - 1)

    def add_album(
        self,
        album_artist: str,
        album: str,
        directory: str = "",
    ) -> None:
        """Add a regular album or compilation to the MPD queue."""
        if directory:
            tracks = self.list_compilation_tracks(
                album,
                directory,
            )
        else:
            tracks = self.list_album_tracks(
                album_artist,
                album,
            )

        tracks.sort(
            key=lambda track: (
                int(str(track.get("disc", "1")).split("/")[0] or "1"),
                int(str(track.get("track", "0")).split("/")[0] or "0"),
                track.get("file", ""),
            )
        )

        for track in tracks:
            file = track.get("file")
            if file:
                self.client.add(file)

    def play_album(
        self,
        album_artist: str,
        album: str,
        directory: str = "",
    ) -> None:
        """Add an album to the queue and play it immediately."""
        playlist_before = self.client.playlistinfo()
        start_index = len(playlist_before)

        self.add_album(
            album_artist,
            album,
            directory,
        )

        playlist_after = self.client.playlistinfo()

        if len(playlist_after) > start_index:
            self.client.play(start_index)
            