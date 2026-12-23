<?php
// Shared persistent footer player.
// Included by every app-shell page so the <audio> element survives
// SPA navigations (assets/js/spa.js swaps only <main> content).
?>
<footer class="player">

    <div class="now">
        <div class="cover"></div>
        <div class="meta">
            <div class="title" id="npTitle">Select a track</div>
            <div class="artist" id="npArtist">—</div>
        </div>
    </div>

    <div class="controls">
        <button class="icon" id="btnPlayPause">▶</button>

        <div class="time">
            <span id="curTime">0:00</span>
            <div class="bar" id="seekBar">
                <div class="fill" id="seekFill"></div>
            </div>
            <span id="durTime">0:00</span>
        </div>
    </div>

    <div class="right">
        <span>🔊</span>
        <input id="vol" type="range" min="0" max="1" step="0.01" value="0.8">
    </div>

    <audio id="audioPlayer"></audio>

</footer>
