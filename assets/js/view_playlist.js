/*
 * Groovify view_playlist page logic.
 * playSong() is invoked from inline onclick handlers rendered by
 * view_playlist.php; playback goes through the shared player.
 */
(function () {
    "use strict";

    window.playSong = function (songID, title, artist, filePath) {
        if (!window.GroovifyPlayer) return;
        window.GroovifyPlayer.playTrack({
            songID: songID,
            title: title,
            artist: artist,
            file_path: filePath
        });
    };
})();
