
/*
 * McPlayerD Cassette Skin v1.0
 * Playback integration
 */

"use strict";

document.addEventListener("DOMContentLoaded", () => {
    const deck = document.querySelector(".cassette-deck");
    const playButton = document.getElementById("play-btn");
    const stopButton = document.getElementById("stop-btn");
    const previousButton = document.getElementById("prev-btn");
    const nextButton = document.getElementById("next-btn");

    const songTitle = document.getElementById("song-title");
    const artistName = document.getElementById("artist-name");
    const albumName = document.getElementById("album-name");
    const albumArt = document.getElementById("album-art");

    const progressSlider = document.getElementById("playback-progress");
    const elapsedTime = document.getElementById("elapsed-time");
    const totalTime = document.getElementById("total-time");
    // Main Management Navigation
    const mainTabs = document.querySelectorAll(".main-tabs button[data-panel]");
    const managementPanels = document.querySelectorAll(".management-panel");

    // Playback Queue
    const queueBrowser = document.getElementById("queue-browser");
    const queueSummary = document.getElementById("queue-summary");

    let lastQueueSignature = null;
    let lastQueueTrackIndex = null;

    mainTabs.forEach(button => {
        button.addEventListener("click", () => {
            const targetPanel = document.getElementById(
                button.dataset.panel + "-panel"
            );

            if (!targetPanel) return;

            managementPanels.forEach(panel => {
                panel.hidden = panel !== targetPanel;
            });

            mainTabs.forEach(tab => {
                tab.classList.toggle("active", tab === button);
            });
        });
    });


    const previewMode = window.location.pathname.endsWith("preview.html");

    const fallbackArt = "assets/default-cover.png";
    const apiBase = "../admin/api/";

    let isPlaying = false;
    let lastArtwork = "";

    let statusRequestId = 0;

    function timeToSeconds(value) {
        const parts = String(value || "0:00")
            .split(":")
            .map(Number);

        if (parts.some(part => !Number.isFinite(part) || part < 0)) {
            return 0;
        }

        return parts.reduce((total, part) => total * 60 + part, 0);
    }

    function formatPlaybackTime(seconds) {
        seconds = Math.max(0, Math.floor(seconds));

        const minutes = Math.floor(seconds / 60);
        const remainder = seconds % 60;

        return `${minutes}:${String(remainder).padStart(2, "0")}`;
    }

    let isSeeking = false;

    function updatePlaybackProgress(data) {
        if (!progressSlider || !elapsedTime || !totalTime) return;
        if (isSeeking) return;

        const duration = timeToSeconds(data.length);
        const elapsed = Math.min(
            timeToSeconds(data.elapsed),
            duration
        );

        const canSeek =
            duration > 0 &&
            (data.state === "playing" || data.state === "paused");

        progressSlider.max = Math.max(1, duration);
        progressSlider.value = elapsed;
        progressSlider.disabled = !canSeek;

        elapsedTime.textContent = formatPlaybackTime(elapsed);
        totalTime.textContent = formatPlaybackTime(duration);
    }

    function updatePlaybackDisplay() {
        deck.classList.toggle("playing", isPlaying);
        playButton.textContent = isPlaying ? "⏸" : "▶";
        playButton.setAttribute(
            "aria-label",
            isPlaying ? "Pause" : "Play"
        );
    }

    function updateQueueDisplay(data) {
        if (!queueBrowser || !queueSummary) return;
        if (!Array.isArray(data.playlist)) return;

        const queue = data.playlist;
        const currentIndex = data.current_track_index;
        const signature = JSON.stringify(queue);

        if (
            signature === lastQueueSignature &&
            currentIndex === lastQueueTrackIndex
        ) {
            return;
        }

        lastQueueSignature = signature;
        lastQueueTrackIndex = currentIndex;

        queueSummary.textContent =
            `${queue.length} ${queue.length === 1 ? "track" : "tracks"}`;

        queueBrowser.replaceChildren();

        if (queue.length === 0) {
            queueBrowser.textContent = "The playback queue is empty.";
            return;
        }

        const fragment = document.createDocumentFragment();

        queue.forEach((track, index) => {
            const row = document.createElement("div");
            row.className = "queue-row";

            row.classList.toggle(
                "current-track",
                index === currentIndex
            );

            const number = document.createElement("span");
            number.className = "queue-track-number";
            number.textContent = index + 1;

            const title = document.createElement("span");
            title.className = "queue-track-title";
            title.textContent = track;

            row.append(number, title);
            fragment.appendChild(row);
        });

        queueBrowser.appendChild(fragment);
    }

    async function refreshStatus() {
        if (previewMode) return;

        const requestId = ++statusRequestId;

        try {
            const response = await fetch(
                apiBase + "dashboard.php?t=" + Date.now(),
                { cache: "no-store" }
            );

            if (!response.ok) {
                throw new Error("Status HTTP " + response.status);
            }

            const data = await response.json();

            if (requestId !== statusRequestId) return;

            isPlaying = data.state === "playing";
            updatePlaybackDisplay();
            updatePlaybackProgress(data);
            updateQueueDisplay(data);

            songTitle.textContent = data.song || "Nothing Playing";
            artistName.textContent = data.artist || "";
            albumName.textContent = data.album || "";

            const artwork = data.artwork || fallbackArt;

            if (artwork !== lastArtwork) {
                lastArtwork = artwork;
                albumArt.src = artwork;
            }
        } catch (error) {
            console.error("Cassette status refresh failed:", error);
        }
    }

    async function sendCommand(action, value = null) {
        if (previewMode) {
            if (action === "toggle") {
                isPlaying = !isPlaying;
            } else if (action === "stop") {
                isPlaying = false;
            }

            updatePlaybackDisplay();
            return;
        }

        try {
            const body = new URLSearchParams();
            body.append("action", action);

            if (value !== null) {
                body.append("value", String(value));
            }

            const response = await fetch(apiBase + "player.php", {
                method: "POST",
                headers: {
                    "Content-Type":
                        "application/x-www-form-urlencoded"
                },
                body
            });

            const data = await response.json();

            if (!response.ok || data.success === false) {
                throw new Error(
                    data.error || "Playback command failed"
                );
            }

            await refreshStatus();
        } catch (error) {
            console.error("Cassette playback error:", error);
        }
    }

    albumArt.addEventListener("error", () => {
        if (!albumArt.src.endsWith("/" + fallbackArt)) {
            albumArt.src = fallbackArt;
        }
    });

    playButton.addEventListener("click", () => {
        sendCommand("toggle");
    });

    stopButton.addEventListener("click", () => {
        sendCommand("stop");
    });

    previousButton.addEventListener("click", () => {
        sendCommand("previous");
    });

    if (progressSlider && elapsedTime) {

        progressSlider.addEventListener("input", () => {
            isSeeking = true;

            elapsedTime.textContent = formatPlaybackTime(
                Number(progressSlider.value)
            );
        });

        progressSlider.addEventListener("change", async () => {
            isSeeking = true;

            try {
                await sendCommand(
                    "seek",
                    Number(progressSlider.value)
                );
            } finally {
                isSeeking = false;
                await refreshStatus();
            }
        });

        progressSlider.addEventListener("pointercancel", () => {
            isSeeking = false;
        });

    }

    nextButton.addEventListener("click", () => {
        sendCommand("next");
    });

    updatePlaybackDisplay();

    // ============================================================
    // Music Library — Artist Browser
    // ============================================================

    const artistsTab = document.getElementById("artists-tab");
    const foldersTab = document.getElementById("folders-tab");
    const musicBrowser = document.getElementById("music-browser");
    const albumsTab = document.getElementById("albums-tab");
    const songsTab = document.getElementById("songs-tab");

    // ============================================================
    // Shared Music Library Search
    // ============================================================

    const librarySearch = document.getElementById("library-search");
    const clearLibrarySearch = document.getElementById("clear-library-search");

    let activeSearchRenderer = null;
    let searchTimer = null;
    let libraryRequestId = 0;

    function normalizeSearch(value) {
        return String(value ?? "")
            .normalize("NFD")
            .replace(/\p{M}/gu, "")
            .toLowerCase()
            .replace(/[’']/g, "")
            .replace(/[^\p{L}\p{N}]+/gu, " ")
            .trim();
    }

    function editDistance(a, b) {
        let previous = Array.from(
            { length: b.length + 1 },
            (_, i) => i
        );

        for (let i = 1; i <= a.length; i++) {
            const current = [i];

            for (let j = 1; j <= b.length; j++) {
                current[j] = Math.min(
                    current[j - 1] + 1,
                    previous[j] + 1,
                    previous[j - 1] +
                    (a[i - 1] === b[j - 1] ? 0 : 1)
                );
            }

            previous = current;
        }

        return previous[b.length];
    }

    function matchesSearch(value, query) {
        const text = normalizeSearch(value);
        const search = normalizeSearch(query);

        if (!search) return true;

        if (text.includes(search)) return true;

        const compactText = text.replace(/\s+/g, "");
        const words = text.split(/\s+/);

        return search.split(/\s+/).every(term => {
            if (compactText.includes(term)) return true;

            if (term.length < 5) return false;

            const tolerance = term.length >= 8 ? 2 : 1;

            return words.some(word => {
                if (Math.abs(word.length - term.length) > tolerance) {
                    return false;
                }

                return editDistance(word, term) <= tolerance;
            });
        });
    }

    function resetLibrarySearch(placeholder) {
        libraryRequestId++;
        clearTimeout(searchTimer);
        activeSearchRenderer = null;

        if (!librarySearch) return;

        librarySearch.value = "";
        librarySearch.placeholder = placeholder;
        librarySearch.disabled = true;

        if (clearLibrarySearch) {
            clearLibrarySearch.disabled = true;
        }
    }

    function activateLibrarySearch(renderer) {
        activeSearchRenderer = renderer;

        if (!librarySearch) return;

        librarySearch.disabled = false;

        if (clearLibrarySearch) {
            clearLibrarySearch.disabled = false;
        }
    }

    if (librarySearch) {
        librarySearch.addEventListener("input", () => {
            clearTimeout(searchTimer);

            searchTimer = setTimeout(() => {
                if (activeSearchRenderer) {
                    activeSearchRenderer(librarySearch.value);
                }
            }, 200);
        });
    }

    if (clearLibrarySearch && librarySearch) {
        clearLibrarySearch.addEventListener("click", () => {
            clearTimeout(searchTimer);
            librarySearch.value = "";

            if (activeSearchRenderer) {
                activeSearchRenderer("");
            }

            librarySearch.focus();
        });
    }

    async function loadArtists() {
        if (!musicBrowser) return;

        resetLibrarySearch("Search artists...");
        const requestId = libraryRequestId;

        musicBrowser.textContent = "Loading artists...";

        try {
            const body = new URLSearchParams();
            body.append("action", "list_artists");

            const response = await fetch(apiBase + "player.php", {
                method: "POST",
                headers: {
                    "Content-Type": "application/x-www-form-urlencoded"
                },
                body
            });

            if (!response.ok) {
                throw new Error("HTTP " + response.status);
            }

            const data = await response.json();

            if (requestId !== libraryRequestId) return;

            if (!data.success || !Array.isArray(data.artists)) {
                throw new Error("Invalid artist list response");
            }

            function renderArtists(query = "") {
                musicBrowser.replaceChildren();

                const filteredArtists = data.artists.filter(
                    artist => matchesSearch(artist, query)
                );

                const fragment = document.createDocumentFragment();

                filteredArtists.forEach(artist => {
                    const row = document.createElement("div");

                    row.className = "track";
                    row.textContent = artist;

                    row.addEventListener("click", () => loadAlbums(artist));

                    fragment.appendChild(row);
                });

                musicBrowser.appendChild(fragment);

                if (filteredArtists.length === 0) {
                    musicBrowser.textContent = "No artists found.";
                }
            }

            activateLibrarySearch(renderArtists);
            renderArtists();

        } catch (error) {
            if (requestId !== libraryRequestId) return;

            console.error("Cassette artist browser error:", error);
            musicBrowser.textContent = "Unable to load artists.";
        }
    }

    async function loadTracks(artist, album, source = "artists", directory = null) {
        if (!musicBrowser) return;

        resetLibrarySearch("Search tracks in this album...");
        const requestId = libraryRequestId;

        musicBrowser.textContent = `Loading tracks for ${album}...`;

        try {
            const body = new URLSearchParams();

            if (directory !== null) {
                body.append("action", "list_compilation_tracks");
                body.append("album", album);
                body.append("directory", directory);
            } else {
                body.append("action", "list_tracks");
                body.append("artist", artist);
                body.append("album", album);
            }

            const response = await fetch(apiBase + "player.php", {
                method: "POST",
                headers: {
                    "Content-Type": "application/x-www-form-urlencoded"
                },
                body
            });

            if (!response.ok) {
                throw new Error("HTTP " + response.status);
            }

            const data = await response.json();

            if (requestId !== libraryRequestId) return;

            if (!data.success || !Array.isArray(data.tracks)) {
                throw new Error("Invalid track list response");
            }

            function renderTracks(query = "") {
                const filteredTracks = data.tracks.filter(track =>
                    matchesSearch(
                        `${track.title || ""} ${track.artist || ""} ${track.file || ""}`,
                        query
                    )
                );

                musicBrowser.replaceChildren();

                const backButton = document.createElement("button");
                backButton.textContent = "← Back to Albums";
                backButton.addEventListener("click", () => {
                    if (source === "albums") {
                        loadAllAlbums();
                    } else {
                        loadAlbums(artist);
                    }
                });
                musicBrowser.appendChild(backButton);

                const playAlbumButton = document.createElement("button");
                playAlbumButton.type = "button";
                playAlbumButton.textContent = "Play Album";

                playAlbumButton.addEventListener("click", async () => {
                    playAlbumButton.disabled = true;

                    try {
                        const body = new URLSearchParams();
                        body.append("action", "play_album");
                        body.append("artist", artist);
                        body.append("album", album);

                        if (directory !== null) {
                            body.append("directory", directory);
                        }
                        const response = await fetch(apiBase + "player.php", {
                            method: "POST",
                            headers: {
                                "Content-Type": "application/x-www-form-urlencoded"
                            },
                            body
                        });

                        const data = await response.json();

                        if (!response.ok || !data.success) {
                            throw new Error(data.error || "Unable to play album");
                        }

                        await refreshStatus();

                    } catch (error) {
                        console.error("Cassette Play Album Failed:", error);
                        alert("Unable to play album.");
                    } finally {
                        playAlbumButton.disabled = false;
                    }
                });

                musicBrowser.appendChild(playAlbumButton);

                const queueAlbumButton = document.createElement("button");
                queueAlbumButton.type = "button";
                queueAlbumButton.textContent = "Add Album to Queue";

                queueAlbumButton.addEventListener("click", async () => {
                    queueAlbumButton.disabled = true;

                    try {
                        const body = new URLSearchParams();
                        body.append("action", "add_album");
                        body.append("artist", artist);
                        body.append("album", album);

                        if (directory !== null) {
                            body.append("directory", directory);
                        }

                        const response = await fetch(apiBase + "player.php", {
                            method: "POST",
                            headers: {
                                "Content-Type": "application/x-www-form-urlencoded"
                            },
                            body
                        });

                        const data = await response.json();

                        if (!response.ok || !data.success) {
                            throw new Error(data.error || "Unable to add album");
                        }

                        queueAlbumButton.textContent = "Album Added!";

                        setTimeout(() => {
                            queueAlbumButton.textContent = "Add Album to Queue";
                        }, 1500);

                    } catch (error) {
                        console.error("Cassette Add Album Failed:", error);
                        queueAlbumButton.textContent = "Failed";
                    } finally {
                        queueAlbumButton.disabled = false;
                    }
                });

                musicBrowser.appendChild(queueAlbumButton);

                filteredTracks.forEach(track => {
                    const row = document.createElement("div");
                    row.className = "track";

                    const number = track.track || "";
                    const title = track.title || track.file || "";

                    const trackLabel = document.createElement("span");
                    trackLabel.textContent = `${number} ${title}`.trim();

                    const playButton = document.createElement("button");
                    playButton.type = "button";
                    playButton.textContent = "Play";

                    playButton.addEventListener("click", async () => {
                        const body = new URLSearchParams();
                        body.append("action", "play_track");
                        body.append("value", track.file);

                        try {
                            const response = await fetch(apiBase + "player.php", {
                                method: "POST",
                                headers: {
                                    "Content-Type": "application/x-www-form-urlencoded"
                                },
                                body
                            });

                            const data = await response.json();

                            if (!response.ok || !data.success) {
                                throw new Error(data.error || "Unable to play track");
                            }

                            await refreshStatus();

                        } catch (error) {
                            console.error("Cassette Play Track Failed:", error);
                        }
                    });

                    const queueButton = document.createElement("button");
                    queueButton.type = "button";
                    queueButton.textContent = "Add to Queue";

                    queueButton.addEventListener("click", async () => {
                        queueButton.disabled = true;

                        const body = new URLSearchParams();
                        body.append("action", "add_track");
                        body.append("value", track.file);

                        try {
                            const response = await fetch(apiBase + "player.php", {
                                method: "POST",
                                headers: {
                                    "Content-Type": "application/x-www-form-urlencoded"
                                },
                                body
                            });

                            const data = await response.json();

                            if (!response.ok || !data.success) {
                                throw new Error(data.error || "Unable to add track");
                            }

                            queueButton.textContent = "Added!";
                            setTimeout(() => {
                                queueButton.textContent = "Add to Queue";
                            }, 1500);

                        } catch (error) {
                            console.error("Cassette Add to Queue Failed:", error);
                            queueButton.textContent = "Failed";
                        } finally {
                            queueButton.disabled = false;
                        }
                    });

                    row.appendChild(trackLabel);
                    row.appendChild(playButton);
                    row.appendChild(queueButton);
                    musicBrowser.appendChild(row);
                });

                if (filteredTracks.length === 0) {
                    musicBrowser.append("No tracks found.");
                }
            }

            activateLibrarySearch(renderTracks);
            renderTracks();

        } catch (error) {
            if (requestId !== libraryRequestId) return;

            console.error("Cassette track browser error:", error);
            musicBrowser.textContent = "Unable to load tracks.";
        }
    }

    async function loadAlbums(artist) {
        if (!musicBrowser) return;

        resetLibrarySearch("Search albums by this artist...");
        const requestId = libraryRequestId;

        musicBrowser.textContent = `Loading albums for ${artist}...`;

        try {
            const body = new URLSearchParams();
            body.append("action", "list_albums");
            body.append("value", artist);

            const response = await fetch(apiBase + "player.php", {
                method: "POST",
                headers: {
                    "Content-Type": "application/x-www-form-urlencoded"
                },
                body
            });

            if (!response.ok) {
                throw new Error("HTTP " + response.status);
            }

            const data = await response.json();

            if (requestId !== libraryRequestId) return;

            if (!data.success || !Array.isArray(data.albums)) {
                throw new Error("Invalid album list response");
            }

            function renderArtistAlbums(query = "") {
                musicBrowser.replaceChildren();

                const backButton = document.createElement("button");
                backButton.textContent = "← Back to Artists";
                backButton.addEventListener("click", loadArtists);
                musicBrowser.appendChild(backButton);

                const filteredAlbums = data.albums.filter(album =>
                    matchesSearch(album, query)
                );

                filteredAlbums.forEach(album => {
                    const row = document.createElement("div");
                    row.className = "track";
                    row.textContent = album;

                    row.addEventListener("click", () => {
                        loadTracks(artist, album);
                    });

                    musicBrowser.appendChild(row);
                });

                if (filteredAlbums.length === 0) {
                    musicBrowser.append("No albums found.");
                }
            }

            activateLibrarySearch(renderArtistAlbums);
            renderArtistAlbums();

        } catch (error) {
            if (requestId !== libraryRequestId) return;

            console.error("Cassette album browser error:", error);
            musicBrowser.textContent = "Unable to load albums.";
        }
    }

    if (artistsTab) {
        artistsTab.addEventListener("click", loadArtists);
    }

    // Music Library — All Songs Browser
    async function loadAllSongs() {
        if (!musicBrowser) return;

        resetLibrarySearch("Search songs, artists or albums...");
        const requestId = libraryRequestId;

        musicBrowser.textContent = "Loading songs...";

        try {
            const body = new URLSearchParams();
            body.append("action", "list_all_songs");

            const response = await fetch(apiBase + "player.php", {
                method: "POST",
                headers: {
                    "Content-Type": "application/x-www-form-urlencoded"
                },
                body
            });

            if (!response.ok) {
                throw new Error("HTTP " + response.status);
            }

            const data = await response.json();

            if (requestId !== libraryRequestId) return;

            if (!data.success || !Array.isArray(data.songs)) {
                throw new Error("Invalid song list response");
            }

            musicBrowser.replaceChildren();

            const allSongs = data.songs;
            let songs = allSongs;
            const pageSize = 100;
            let displayed = 0;

            const countLabel = document.createElement("div");
            musicBrowser.appendChild(countLabel);

            const songList = document.createElement("div");
            musicBrowser.appendChild(songList);

            const moreButton = document.createElement("button");
            moreButton.type = "button";
            moreButton.textContent = "Load More Songs";

            function renderMoreSongs() {
                const end = Math.min(displayed + pageSize, songs.length);
                const fragment = document.createDocumentFragment();

                for (let i = displayed; i < end; i++) {
                    const song = songs[i];

                    const row = document.createElement("div");
                    row.className = "track";

                    const label = document.createElement("span");
                    label.textContent =
                        `${song.title} — ${song.artist} — ${song.album}`;

                    const playButton = document.createElement("button");
                    playButton.type = "button";
                    playButton.textContent = "Play";

                    playButton.addEventListener("click", async () => {
                        const request = new URLSearchParams();
                        request.append("action", "play_track");
                        request.append("value", song.file);

                        try {
                            const result = await fetch(apiBase + "player.php", {
                                method: "POST",
                                headers: {
                                    "Content-Type": "application/x-www-form-urlencoded"
                                },
                                body: request
                            });

                            const resultData = await result.json();

                            if (!result.ok || !resultData.success) {
                                throw new Error(
                                    resultData.error || "Unable to play song"
                                );
                            }

                            await refreshStatus();
                        } catch (error) {
                            console.error("Cassette Play Song Failed:", error);
                        }
                    });

                    const queueButton = document.createElement("button");
                    queueButton.type = "button";
                    queueButton.textContent = "Add to Queue";

                    queueButton.addEventListener("click", async () => {
                        queueButton.disabled = true;

                        const request = new URLSearchParams();
                        request.append("action", "add_track");
                        request.append("value", song.file);

                        try {
                            const result = await fetch(apiBase + "player.php", {
                                method: "POST",
                                headers: {
                                    "Content-Type": "application/x-www-form-urlencoded"
                                },
                                body: request
                            });

                            const resultData = await result.json();

                            if (!result.ok || !resultData.success) {
                                throw new Error(
                                    resultData.error || "Unable to queue song"
                                );
                            }

                            queueButton.textContent = "Added!";
                        } catch (error) {
                            console.error("Cassette Queue Song Failed:", error);
                            queueButton.textContent = "Failed";
                        } finally {
                            queueButton.disabled = false;
                        }
                    });

                    row.appendChild(label);
                    row.appendChild(playButton);
                    row.appendChild(queueButton);
                    fragment.appendChild(row);
                }

                songList.appendChild(fragment);
                displayed = end;

                countLabel.textContent =
                    `Showing ${displayed} of ${songs.length} songs`;

                moreButton.hidden = displayed >= songs.length;
            }

            moreButton.addEventListener("click", renderMoreSongs);
            musicBrowser.appendChild(moreButton);

            function renderFilteredSongs(query = "") {
                songs = allSongs.filter(song =>
                    matchesSearch(
                        `${song.title} ${song.artist} ${song.album}`,
                        query
                    )
                );

                displayed = 0;
                songList.replaceChildren();

                if (songs.length === 0) {
                    countLabel.textContent = "No songs found.";
                    moreButton.hidden = true;
                } else {
                    renderMoreSongs();
                }
            }

            activateLibrarySearch(renderFilteredSongs);
            renderFilteredSongs();

        } catch (error) {
            if (requestId !== libraryRequestId) return;

            console.error("Cassette Songs Browser Failed:", error);
            musicBrowser.textContent = "Unable to load songs.";
        }
    }

    // Music Library — All Albums Browser
    async function loadAllAlbums() {
        if (!musicBrowser) return;

        resetLibrarySearch("Search albums or artists...");
        const requestId = libraryRequestId;

        musicBrowser.textContent = "Loading albums...";

        try {
            const body = new URLSearchParams();
            body.append("action", "list_all_albums");

            const response = await fetch(apiBase + "player.php", {
                method: "POST",
                headers: {
                    "Content-Type": "application/x-www-form-urlencoded"
                },
                body
            });

            if (!response.ok) {
                throw new Error("HTTP " + response.status);
            }

            const data = await response.json();

            if (requestId !== libraryRequestId) return;

            if (!data.success || !Array.isArray(data.albums)) {
                throw new Error("Invalid album response");
            }

            function renderAlbums(query = "") {
                musicBrowser.replaceChildren();

                const filteredAlbums = data.albums.filter(item =>
                    matchesSearch(
                        `${item.album} ${item.artist}`,
                        query
                    )
                );

                const fragment = document.createDocumentFragment();

                filteredAlbums.forEach(item => {
                    const row = document.createElement("div");
                    row.className = "track";
                    row.textContent = item.album + " — " + item.artist;
                    row.style.cursor = "pointer";

                    row.addEventListener("click", () => {
                        loadTracks(
                            item.artist,
                            item.album,
                            "albums",
                            item.directory || null
                        );
                    });

                    fragment.appendChild(row);
                });

                musicBrowser.appendChild(fragment);

                if (filteredAlbums.length === 0) {
                    musicBrowser.textContent = "No albums found.";
                }
            }

            activateLibrarySearch(renderAlbums);
            renderAlbums();

        } catch (error) {
            if (requestId !== libraryRequestId) return;

            console.error("Cassette Albums Browser Error:", error);
            musicBrowser.textContent = "Unable to load albums.";
        }
    }

    if (albumsTab) {
        albumsTab.addEventListener("click", loadAllAlbums);
    }

    if (songsTab) {
        songsTab.addEventListener("click", loadAllSongs);
    }

    async function pollPlaybackStatus() {
        try {
            await refreshStatus();
        } finally {
            setTimeout(pollPlaybackStatus, 1000);
        }
    }

    if (!previewMode) {
        pollPlaybackStatus();
    }

    // Play or queue all tracks directly inside a folder
    async function queueFolder(entries, playNow = false) {
        const tracks = entries.filter(entry => entry.type === "file");

        if (tracks.length === 0) {
            alert("No tracks found in this folder.");
            return;
        }

        try {
            for (let i = 0; i < tracks.length; i++) {
                const body = new URLSearchParams();

                // Start playback with the first track when requested
                const action = playNow && i === 0
                    ? "play_track"
                    : "add_track";

                body.append("action", action);
                body.append("value", tracks[i].path);

                const response = await fetch(apiBase + "player.php", {
                    method: "POST",
                    headers: {
                        "Content-Type": "application/x-www-form-urlencoded"
                    },
                    body
                });

                const data = await response.json();

                if (!response.ok || !data.success) {
                    throw new Error(data.error || "Unable to queue folder");
                }
            }

            if (playNow) {
                await refreshStatus();
            }

        } catch (error) {
            console.error("Folder playback failed:", error);
            alert("Unable to queue all folder tracks.");
        }
    }
    // Music Library — Folder Browser
    async function loadFolders(path = "") {
        if (!musicBrowser) return;

        resetLibrarySearch("Search this folder...");
        const requestId = libraryRequestId;

        musicBrowser.textContent = "Loading folders...";

        try {
            const body = new URLSearchParams();
            body.append("action", "list_directory");
            body.append("path", path);

            const response = await fetch(apiBase + "player.php", {
                method: "POST",
                headers: {
                    "Content-Type": "application/x-www-form-urlencoded"
                },
                body
            });

            if (!response.ok) {
                throw new Error("HTTP " + response.status);
            }

            const data = await response.json();

            if (requestId !== libraryRequestId) return;

            if (!data.success || !Array.isArray(data.entries)) {
                throw new Error("Invalid directory response");
            }

            function renderFolders(query = "") {
                const filteredEntries = data.entries.filter(entry =>
                    matchesSearch(
                        `${entry.name || ""} ${entry.title || ""}`,
                        query
                    )
                );

                musicBrowser.replaceChildren();

                // Folder playback controls
                if (path !== "") {
                    const folderTracks = data.entries.filter(
                        entry => entry.type === "file"
                    );

                    if (folderTracks.length > 0) {
                        const controls = document.createElement("div");
                        controls.className = "folder-controls";

                        const playFolderButton = document.createElement("button");
                        playFolderButton.type = "button";
                        playFolderButton.textContent = "Play Folder";

                        playFolderButton.addEventListener("click", async () => {
                            playFolderButton.disabled = true;

                            try {
                                await queueFolder(data.entries, true);
                            } finally {
                                playFolderButton.disabled = false;
                            }
                        });

                        const addFolderButton = document.createElement("button");
                        addFolderButton.type = "button";
                        addFolderButton.textContent = "Add Folder to Queue";

                        addFolderButton.addEventListener("click", async () => {
                            addFolderButton.disabled = true;

                            try {
                                await queueFolder(data.entries, false);
                            } finally {
                                addFolderButton.disabled = false;
                            }
                        });

                        controls.appendChild(playFolderButton);
                        controls.appendChild(addFolderButton);
                        musicBrowser.appendChild(controls);
                    }
                }

                // Show a Back button when inside a folder
                if (path !== "") {
                    const backButton = document.createElement("button");
                    backButton.type = "button";
                    backButton.textContent = "← Back";

                    backButton.addEventListener("click", () => {
                        const parentPath = path.includes("/")
                            ? path.substring(0, path.lastIndexOf("/"))
                            : "";

                        loadFolders(parentPath);
                    });

                    musicBrowser.appendChild(backButton);
                }

                // Display folders and allow navigation
                filteredEntries.forEach(entry => {
                    if (entry.type !== "directory") return;

                    const row = document.createElement("div");
                    row.className = "track";
                    row.textContent = "📁 " + entry.name;
                    row.style.cursor = "pointer";

                    row.addEventListener("click", () => {
                        loadFolders(entry.path);
                    });

                    musicBrowser.appendChild(row);
                });

                // Display music files within the current folder
                filteredEntries.forEach(entry => {
                    if (entry.type !== "file") return;

                    const row = document.createElement("div");
                    row.className = "track";

                    const trackLabel = document.createElement("span");
                    trackLabel.textContent = "♫ " + (entry.title || entry.name);

                    const playButton = document.createElement("button");
                    playButton.type = "button";
                    playButton.textContent = "Play";

                    playButton.addEventListener("click", async () => {
                        playButton.disabled = true;

                        try {
                            const body = new URLSearchParams();
                            body.append("action", "play_track");
                            body.append("value", entry.path);

                            const response = await fetch(apiBase + "player.php", {
                                method: "POST",
                                headers: {
                                    "Content-Type": "application/x-www-form-urlencoded"
                                },
                                body
                            });

                            const data = await response.json();

                            if (!response.ok || !data.success) {
                                throw new Error(data.error || "Unable to play track");
                            }

                            await refreshStatus();

                        } catch (error) {
                            console.error("Folder track playback failed:", error);
                            alert("Unable to play track.");
                        } finally {
                            playButton.disabled = false;
                        }
                    });

                    const queueButton = document.createElement("button");
                    queueButton.type = "button";
                    queueButton.textContent = "Add to Queue";

                    queueButton.addEventListener("click", async () => {
                        queueButton.disabled = true;

                        try {
                            const body = new URLSearchParams();
                            body.append("action", "add_track");
                            body.append("value", entry.path);

                            const response = await fetch(apiBase + "player.php", {
                                method: "POST",
                                headers: {
                                    "Content-Type": "application/x-www-form-urlencoded"
                                },
                                body
                            });

                            const data = await response.json();

                            if (!response.ok || !data.success) {
                                throw new Error(data.error || "Unable to add track");
                            }

                        } catch (error) {
                            console.error("Folder track queue failed:", error);
                            alert("Unable to add track to queue.");
                        } finally {
                            queueButton.disabled = false;
                        }
                    });

                    row.appendChild(trackLabel);
                    row.appendChild(playButton);
                    row.appendChild(queueButton);
                    musicBrowser.appendChild(row);
                });

                if (filteredEntries.length === 0) {
                    musicBrowser.append(
                        data.entries.length === 0
                            ? "This folder is empty."
                            : "No matching folders or tracks."
                    );
                }
            }

            activateLibrarySearch(renderFolders);
            renderFolders();

        } catch (error) {
            if (requestId !== libraryRequestId) return;

            console.error("Cassette Folder Browser Error:", error);
            musicBrowser.textContent = "Unable to load folders.";
        }
    }

    if (foldersTab) {
        foldersTab.addEventListener("click", () => loadFolders(""));
    }
});
