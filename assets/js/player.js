/*
 * Groovify shared audio player.
 * Owns the persistent footer player (#audioPlayer etc.) so playback
 * survives SPA page swaps performed by assets/js/spa.js.
 * Loaded once per full page load; never re-bound on navigation.
 */
window.GroovifyPlayer = (function () {
    "use strict";

    var player = document.getElementById("audioPlayer");
    if (!player) return null;

    var npTitle = document.getElementById("npTitle");
    var npArtist = document.getElementById("npArtist");
    var btnPlayPause = document.getElementById("btnPlayPause");
    var curTime = document.getElementById("curTime");
    var durTime = document.getElementById("durTime");
    var seekBar = document.getElementById("seekBar");
    var seekFill = document.getElementById("seekFill");
    var vol = document.getElementById("vol");

    var queue = [];
    var currentIndex = -1;

    // Set by the active page to refresh its row icons/highlights.
    var onStateChange = null;

    function fmtTime(s) {
        if (!isFinite(s)) return "0:00";
        var m = Math.floor(s / 60);
        var r = Math.floor(s % 60);
        return m + ":" + String(r).padStart(2, "0");
    }

    function emit() {
        if (typeof onStateChange === "function") {
            try { onStateChange(); } catch (e) { /* page handler error */ }
        }
    }

    function recordHistory(songID) {
        if (!songID) return;
        fetch("track_listen.php", {
            method: "POST",
            headers: { "Content-Type": "application/x-www-form-urlencoded" },
            body: "songID=" + encodeURIComponent(songID),
            credentials: "same-origin"
        })
        .then(function (res) { return res.json(); })
        .then(function (data) {
            if (!data.success) console.error("Listening history failed:", data.error);
        })
        .catch(function (err) { console.error("History fetch error:", err); });
    }

    function currentTrack() {
        return currentIndex >= 0 && currentIndex < queue.length ? queue[currentIndex] : null;
    }

    function playAt(i) {
        if (!queue.length || i < 0 || i >= queue.length) return;
        currentIndex = i;
        var track = queue[i];

        player.src = track.file_path;
        var p = player.play();
        if (p && p.catch) p.catch(function () {});

        if (npTitle) npTitle.textContent = track.title;
        if (npArtist) npArtist.textContent = track.artist;

        recordHistory(track.songID);
        emit();
    }

    function updatePlayPauseIcon() {
        if (btnPlayPause) btnPlayPause.textContent = player.paused ? "⏯" : "⏸";
    }

    // Public API
    var api = {
        get currentIndex() { return currentIndex; },
        get queue() { return queue; },
        get paused() { return player.paused; },
        get src() { return player.src; },

        set onStateChange(fn) { onStateChange = fn; },
        get onStateChange() { return onStateChange; },

        isCurrentQueue: function (list) { return queue === list; },
        currentTrack: currentTrack,

        playQueue: function (list, index) {
            if (!list || !list.length) return;
            queue = list;
            playAt(typeof index === "number" ? index : 0);
        },

        playTrack: function (track) {
            api.playQueue([track], 0);
        },

        toggle: function () {
            if (!player.src) {
                if (queue.length) playAt(0);
                return;
            }
            if (player.paused) {
                player.play().catch(function () {});
                var t = currentTrack();
                if (t) recordHistory(t.songID);
            } else {
                player.pause();
            }
        },

        pause: function () { player.pause(); },
        resume: function () {
            player.play().catch(function () {});
            var t = currentTrack();
            if (t) recordHistory(t.songID);
        },

        recordHistory: recordHistory
    };

    // Footer control bindings — once per page load, never re-bound.
    if (btnPlayPause) {
        btnPlayPause.addEventListener("click", function () { api.toggle(); });
    }

    player.addEventListener("play", function () { updatePlayPauseIcon(); emit(); });
    player.addEventListener("pause", function () { updatePlayPauseIcon(); emit(); });
    player.addEventListener("ended", function () {
        if (currentIndex + 1 < queue.length) {
            playAt(currentIndex + 1);
        } else {
            emit();
        }
    });

    player.addEventListener("timeupdate", function () {
        if (curTime) curTime.textContent = fmtTime(player.currentTime);
        if (durTime) durTime.textContent = fmtTime(player.duration);
        if (seekFill) {
            seekFill.style.width = ((player.currentTime / player.duration) * 100 || 0) + "%";
        }
    });

    if (seekBar) {
        seekBar.addEventListener("click", function (e) {
            var rect = seekBar.getBoundingClientRect();
            var pct = (e.clientX - rect.left) / rect.width;
            if (isFinite(player.duration)) player.currentTime = pct * player.duration;
        });
    }

    if (vol) {
        vol.addEventListener("input", function () { player.volume = parseFloat(vol.value); });
        player.volume = parseFloat(vol.value) || 0.8;
    }

    return api;
})();
