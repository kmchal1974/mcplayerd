
<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="UTF-8">
    <meta name="viewport"
          content="width=device-width, initial-scale=1">

    <title>McPlayerD Cassette Player</title>

    <link rel="stylesheet" href="css/cassette.css">
    <script defer src="js/cassette.js"></script>
</head>

<body>

<main class="cassette-app">

    <!-- VINTAGE CASSETTE RECORDER -->
    <section class="cassette-deck">

        <!-- SPEAKER GRILLE / TRACK INFORMATION -->
        <div class="speaker-grille">
            <div class="branding">McPlayerD</div>

            <div class="track-display">
                <div id="song-title">Never Meant to Know</div>
                <div id="artist-name">Tally Hall</div>
                <div id="album-name">Good &amp; Evil</div>
            </div>
        </div>

        <!-- CASSETTE COMPARTMENT -->
        <div class="cassette-compartment">

            <div class="cassette-tape">

                <div class="tape-label">
                    <img
                        id="album-art"
                        src="assets/default-cover.png"
                        alt="Album Artwork">
                </div>

                <div class="tape-reels">

                    <div class="reel left-reel"></div>
                    <div class="reel right-reel"></div>

                </div>

            </div>

        </div>

        <!-- VU METERS -->
        <div class="vu-section">
            <div class="vu-meter">VU LEFT</div>
            <div class="vu-meter">VU RIGHT</div>
        </div>

        <!-- PLAYBACK PROGRESS -->
        <div class="playback-progress">

            <div class="playback-times">
                <span id="elapsed-time">0:00</span>
                <span id="total-time">0:00</span>
            </div>

            <input
                id="playback-progress"
                type="range"
                min="0"
                max="1"
                value="0"
                step="1"
                aria-label="Playback position"
                disabled>

        </div>

        <!-- PLAYBACK CONTROLS -->
        <div class="transport-controls">

            <button id="prev-btn">⏮</button>
            <button id="play-btn">▶</button>
            <button id="stop-btn">■</button>
            <button id="next-btn">⏭</button>

        </div>

    </section>

    <!-- MANAGEMENT CONSOLE -->
    <section class="management-console">

        <nav class="main-tabs">
            <button type="button" data-panel="music" class="active">Music</button>
            <button type="button" data-panel="queue">Queue</button>
            <button type="button" data-panel="playlists">Playlists</button>
            <button type="button" data-panel="bluetooth">Bluetooth</button>
            <button type="button" data-panel="network">Network</button>
            <button type="button" data-panel="setup">Setup</button>
            <button type="button" data-panel="system">System</button>
        </nav>

        <div id="music-panel" class="management-panel">

            <div class="tab-content">
                <h2>Music Library</h2>

            <nav class="music-tabs">
                <button id="folders-tab" type="button">Folders</button>
                <button id="artists-tab" type="button">Artists</button>
                <button id="albums-tab" type="button">Albums</button>
                <button id="songs-tab" type="button">Songs</button>
            </nav>

            <div class="library-search">
                <input
                    id="library-search"
                    type="search"
                    placeholder="Search music library..."
                    aria-label="Search music library"
                    autocomplete="off"
                    spellcheck="false"
                    disabled>
                <button
                    id="clear-library-search"
                    type="button"
                    aria-label="Clear search"
                    disabled>Clear</button>
            </div>
        </div>
        <div id="music-browser" class="music-browser">
            Select Artists to browse your music library.
        </div>

        </div><!-- End Music Panel -->

        <!-- QUEUE PANEL -->
        <div id="queue-panel" class="management-panel" hidden>

            <div class="tab-content">
                <h2>Playback Queue</h2>

                <div id="queue-summary" class="queue-summary">
                    0 tracks
                </div>
            </div>

            <div id="queue-browser" class="queue-browser">
                Loading playback queue...
            </div>

        </div><!-- End Queue Panel -->

    </section>

</main>

</body>
</html>
