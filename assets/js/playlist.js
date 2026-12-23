/*
 * Groovify playlist page logic.
 * Rows are rendered by playlist.php with data-* attributes;
 * playback is delegated to the shared player (assets/js/player.js).
 */
(function () {
    "use strict";

    window.GroovifyPages = window.GroovifyPages || {};
    window.GroovifyPages["playlist.php"] = initPlaylistPage;

    function initPlaylistPage() {
        var rows = Array.prototype.slice.call(
            document.querySelectorAll(".playlist-row.row.item")
        );
        var statusText = document.getElementById("statusText");

        if (!rows.length || !window.GroovifyPlayer) {
            if (statusText) statusText.textContent = rows.length + " track(s)";
            return;
        }

        var playlist = rows.map(function (r) {
            return {
                title: r.dataset.title,
                artist: r.dataset.artist,
                file_path: r.dataset.file,
                songID: r.dataset.songid
            };
        });

        window.GroovifyPlayer.onStateChange = function () {
            var player = window.GroovifyPlayer;
            rows.forEach(function (row, i) {
                var isCurrent = player.isCurrentQueue(playlist) && i === player.currentIndex;
                row.classList.toggle("playing", isCurrent);
                var dot = row.querySelector(".playdot");
                if (dot) dot.textContent = isCurrent && !player.paused ? "⏸" : "▶";
            });
            if (statusText && isCurrentTrack()) {
                statusText.textContent = "Now playing: " + player.currentTrack().title;
            }
        };

        function isCurrentTrack() {
            var player = window.GroovifyPlayer;
            return player.currentTrack && player.currentTrack();
        }

        rows.forEach(function (row, i) {
            function onPlayClick() {
                var player = window.GroovifyPlayer;
                if (player.isCurrentQueue(playlist) && i === player.currentIndex) {
                    player.toggle();
                } else {
                    player.playQueue(playlist, i);
                }
            }
            row.addEventListener("click", onPlayClick);
            var dot = row.querySelector(".playdot");
            if (dot) {
                dot.addEventListener("click", function (e) {
                    e.stopPropagation();
                    onPlayClick();
                });
            }
        });

        window.GroovifyPlayer.onStateChange();
    }
})();
