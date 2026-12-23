/*
 * Groovify dashboard (Home) page logic.
 * Search + results rendering + add-to-playlist.
 * Playback is handled by the shared player (assets/js/player.js);
 * this file only binds controls inside <main> and re-initializes
 * on every SPA navigation via window.GroovifyPages.
 */
(function () {
    "use strict";

    var API = "/midtermProject/frontEnd/search_songs.php";

    var qInput, btn, results, statusText;
    var playlist = [];
    var currentRow = null;

    window.GroovifyPages = window.GroovifyPages || {};
    window.GroovifyPages["dashboard.php"] = initDashboard;

    // Close playlist dropdowns when clicking elsewhere — bound once.
    if (!window.__groovifyDropdownCloser) {
        window.__groovifyDropdownCloser = true;
        document.addEventListener("click", function () {
            document.querySelectorAll(".menu-dropdown").forEach(function (m) {
                m.style.display = "none";
            });
        });
    }

    function initDashboard() {
        qInput = document.getElementById("jamendoQuery");
        btn = document.getElementById("jamendoBtn");
        results = document.getElementById("jamendoResults");
        statusText = document.getElementById("statusText");
        currentRow = null;

        if (!results) return; // not on dashboard content

        btn.addEventListener("click", function () { loadSongs(qInput.value); });
        qInput.addEventListener("keydown", function (e) {
            if (e.key === "Enter") loadSongs(qInput.value);
        });

        if (window.GroovifyPlayer) {
            window.GroovifyPlayer.onStateChange = updateRowIcons;
        }

        loadSongs();
    }

    /* UPDATE ROW ICONS + HIGHLIGHT */
    function updateRowIcons() {
        if (!results) return;
        var player = window.GroovifyPlayer;
        results.querySelectorAll(".row.item").forEach(function (row) {
            var idx = parseInt(row.dataset.index, 10);
            var isCurrent = player && player.isCurrentQueue(playlist) && idx === player.currentIndex;
            var playing = isCurrent && !player.paused;
            row.classList.toggle("playing", isCurrent);
            var dot = row.querySelector(".playdot");
            if (dot) dot.textContent = playing ? "⏸" : "▶";
        });
    }

    /* RENDER SONGS */
    function renderSongs(list) {
        if (!results) return;
        results.innerHTML = "";
        currentRow = null;

        if (!list.length) {
            results.innerHTML = '<div style="padding:14px; color:rgba(255,255,255,0.6)">No tracks found.</div>';
            return;
        }

        var userPlaylists = window.USER_PLAYLISTS || [];

        list.forEach(function (track, i) {
            var row = document.createElement("div");
            row.className = "row item";
            row.dataset.index = i;

            var playlistOptions = userPlaylists.map(function (pl) {
                return '<div class="playlist-item" data-song="' + track.songID +
                    '" data-playlist="' + pl.playlistID +
                    '" title="Add to ' + escapeHtml(pl.name) + '">' + escapeHtml(pl.name) + "</div>";
            }).join("");

            row.innerHTML =
                '<div class="col-num">' + (i + 1) + "</div>" +
                '<div class="col-track"></div>' +
                '<div class="col-artist"></div>' +
                '<div class="col-action"><span class="playdot">▶</span></div>' +
                '<div class="col-menu"><div class="menu-wrapper">' +
                '<button class="menu-btn" title="Add to playlist">➕</button>' +
                '<div class="menu-dropdown"><div class="menu-header">Add to Playlist:</div>' +
                '<div class="playlist-list">' + playlistOptions +
                (userPlaylists.length === 0 ? '<div class="no-playlists">No playlists available</div>' : "") +
                "</div></div></div></div>";

            row.querySelector(".col-track").textContent = track.title;
            row.querySelector(".col-artist").textContent = track.artist;

            function onRowPlayClick() {
                var idx = parseInt(row.dataset.index, 10);
                var player = window.GroovifyPlayer;
                if (!player) return;
                if (player.isCurrentQueue(playlist) && idx === player.currentIndex) {
                    player.toggle();
                } else {
                    player.playQueue(playlist, idx);
                }
            }

            row.addEventListener("click", onRowPlayClick);
            row.querySelector(".playdot").addEventListener("click", function (e) {
                e.stopPropagation();
                onRowPlayClick();
            });

            // Menu toggle
            var menuBtn = row.querySelector(".menu-btn");
            var dropdown = row.querySelector(".menu-dropdown");

            menuBtn.addEventListener("click", function (e) {
                e.stopPropagation();
                document.querySelectorAll(".menu-dropdown").forEach(function (m) {
                    if (m !== dropdown) m.style.display = "none";
                });
                dropdown.style.display = dropdown.style.display === "block" ? "none" : "block";
            });

            // Add to playlist — stays on the page, no redirect.
            row.querySelectorAll(".playlist-item").forEach(function (item) {
                item.addEventListener("click", function (e) {
                    e.stopPropagation();
                    addToPlaylist(item.dataset.song, item.dataset.playlist);
                });
            });

            results.appendChild(row);
        });

        updateRowIcons();
    }

    function escapeHtml(str) {
        return String(str).replace(/[&<>"']/g, function (c) {
            return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
        });
    }

    /* ADD TO PLAYLIST (no redirect — user stays in control) */
    function addToPlaylist(songId, playlistId) {
        if (!statusText) return;

        fetch("add_to_playlist.php", {
            method: "POST",
            headers: { "Content-Type": "application/x-www-form-urlencoded" },
            body: "songID=" + encodeURIComponent(songId) + "&playlistID=" + encodeURIComponent(playlistId),
            credentials: "same-origin"
        })
        .then(function (res) {
            return res.text().then(function (text) {
                try {
                    return JSON.parse(text);
                } catch (e) {
                    return { success: false, error: "Server error (HTTP " + res.status + ")" };
                }
            });
        })
        .then(function (data) {
            var pl = (window.USER_PLAYLISTS || []).find(function (p) {
                return String(p.playlistID) === String(playlistId);
            });
            var plName = pl ? pl.name : "playlist";

            if (data.success && data.already) {
                statusText.textContent = "ℹ️ Already in " + plName;
            } else if (data.success) {
                statusText.textContent = "✅ Added to " + plName + "!";
            } else {
                statusText.textContent = "❌ " + (data.error || "Failed to add to playlist");
            }

            setTimeout(function () {
                if (statusText) statusText.textContent = "Showing " + playlist.length + " track(s)";
            }, 2500);
        })
        .catch(function () {
            statusText.textContent = "❌ Network error — could not add to playlist";
        });
    }

    /* LOAD SONGS */
    async function loadSongs(query) {
        if (!statusText) return;
        statusText.textContent = "Loading tracks...";
        var url = query ? API + "?q=" + encodeURIComponent(query) : API;

        try {
            var res = await fetch(url);
            var data = await res.json();
            playlist = data.results || [];
            renderSongs(playlist);
            statusText.textContent = "Showing " + playlist.length + " track(s)";
        } catch (err) {
            statusText.textContent = "Failed to load tracks";
        }
    }
})();
