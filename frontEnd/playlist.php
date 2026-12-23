<?php
require_once("../config/session.php");
requireLogin();

require_once("../config/db.php");

$userID = getCurrentUserID();
$playlistID = (int)($_GET['id'] ?? 0);

if (!$playlistID) {
    die("No playlist selected");
}

/* GET PLAYLIST NAME */
$stmt = $conn->prepare("SELECT name FROM playlists WHERE playlistID = ? AND userID = ?");
$stmt->bind_param("ii", $playlistID, $userID);
$stmt->execute();
$playlist = $stmt->get_result()->fetch_assoc();

if (!$playlist) {
    die("Playlist not found or access denied");
}

/* GET SONGS */
$stmt = $conn->prepare("
    SELECT songs.songID, songs.title, songs.artist, songs.file_path
    FROM playlist_songs
    JOIN songs ON playlist_songs.songID = songs.songID
    WHERE playlist_songs.playlistID = ?
    ORDER BY playlist_songs.added_at ASC
");
$stmt->bind_param("i", $playlistID);
$stmt->execute();
$songs = $stmt->get_result();

// Convert songs to array for JavaScript
$songsArray = [];
while($song = $songs->fetch_assoc()){
    $songsArray[] = $song;
}
?>
<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<title><?php echo htmlspecialchars($playlist['name']); ?> - Groovify</title>
<link rel="stylesheet" href="../assets/dashboard.css?v=3">
<link rel="stylesheet" href="../assets/library.css?v=3">
<link rel="icon" type="image/x-icon" href="../groovifylogo.ico">
</head>
<body>

<div class="app">

    <!-- SIDEBAR -->
    <aside class="sidebar">
        <div class="brand">
            <a href="dashboard.php"><img src="../logotransparent.png" class="brand-logo" alt="Groovify"></a>
            <div class="brand-name">Groovify</div>
        </div>
        <nav class="nav">
            <a class="nav-item" href="dashboard.php">Home</a>
            <a class="nav-item active" href="library.php">Library</a>
            <a class="nav-item" href="updates.php">Update Version</a>
            <?php if (isAdmin()): ?>
            <a class="nav-item" href="admin_updates.php">Admin</a>
            <?php endif; ?>
            <a class="nav-item" href="logout_process.php">Log out</a>
        </nav>
        <div class="spacer"></div>
    </aside>

    <!-- MAIN -->
    <main class="main">
        <header class="topbar">
            <h2 style="font-size:22px;font-weight:800;"><?php echo htmlspecialchars($playlist['name']); ?></h2>
        </header>

        <div class="hint" id="statusText"><?php echo count($songsArray); ?> track(s)</div>

        <?php if (count($songsArray) > 0): ?>
            <?php $count = 1; ?>
            <?php foreach($songsArray as $song): ?>

                <div class="playlist-row row item"
                     style="cursor: pointer;"
                     data-index="<?php echo $count - 1; ?>"
                     data-title="<?php echo htmlspecialchars($song['title'], ENT_QUOTES); ?>"
                     data-artist="<?php echo htmlspecialchars($song['artist'], ENT_QUOTES); ?>"
                     data-file="<?php echo htmlspecialchars($song['file_path'], ENT_QUOTES); ?>"
                     data-songid="<?php echo $song['songID']; ?>">
                    <div class="col-num"><?php echo $count++; ?></div>
                    <div class="col-title"><?php echo htmlspecialchars($song['title']); ?></div>
                    <div class="col-artist"><?php echo htmlspecialchars($song['artist']); ?></div>
                    <div class="col-action"><span class="playdot">▶</span></div>
                </div>

            <?php endforeach; ?>
        <?php else: ?>
            <div style="padding:16px; color:rgba(255,255,255,.65);">
                No songs in this playlist yet.
            </div>
        <?php endif; ?>

    <!-- FOOTER PLAYER -->
    <?php include __DIR__ . "/partials/player.php"; ?>

</div>

<script src="../assets/js/player.js"></script>
<script src="../assets/js/playlist.js"></script>
<script src="../assets/js/spa.js"></script>

</body>
</html>