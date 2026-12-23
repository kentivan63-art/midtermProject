<?php
require_once("../config/session.php");
require_once("../config/db.php");

header("Content-Type: application/json");

// Debug logging
error_log("add_to_playlist.php called");
error_log("REQUEST_METHOD: " . $_SERVER["REQUEST_METHOD"]);
error_log("SESSION data: " . print_r($_SESSION, true));
error_log("POST data: " . print_r($_POST, true));

if (!getCurrentUserID()) {
    echo json_encode([
        "success" => false,
        "error" => "User not logged in"
    ]);
    exit;
}

if ($_SERVER["REQUEST_METHOD"] !== "POST") {
    echo json_encode([
        "success" => false,
        "error" => "Invalid request method"
    ]);
    exit;
}

$userID = getCurrentUserID();
$playlistID = $_POST["playlistID"] ?? null;
$songID = $_POST["songID"] ?? null;

// Input validation - ensure both are integers
if (!filter_var($playlistID, FILTER_VALIDATE_INT) || !filter_var($songID, FILTER_VALIDATE_INT)) {
    error_log("Invalid input: playlistID or songID is not a valid integer");
    echo json_encode([
        "success" => false,
        "error" => "Invalid input parameters"
    ]);
    exit;
}

if ($playlistID && $songID) {
    $check = $conn->prepare("SELECT playlistID FROM playlists WHERE playlistID = ? AND userID = ?");
    if (!$check) {
        error_log("Prepare failed: " . $conn->error);
        echo json_encode([
            "success" => false,
            "error" => "Database prepare failed: " . $conn->error
        ]);
        exit;
    }
    
    $check->bind_param("ii", $playlistID, $userID);
    $check->execute();
    $result = $check->get_result();

    if ($result->num_rows > 0) {
        // Check if the song is already in the playlist
        // (playlist_songs has a UNIQUE key on playlistID+songID)
        $exists = $conn->prepare("SELECT 1 FROM playlist_songs WHERE playlistID = ? AND songID = ? LIMIT 1");
        $exists->bind_param("ii", $playlistID, $songID);
        $exists->execute();

        if ($exists->get_result()->num_rows > 0) {
            $exists->close();
            echo json_encode([
                "success" => true,
                "already" => true,
                "playlistID" => $playlistID,
                "songID" => $songID
            ]);
            $check->close();
            $conn->close();
            exit;
        }
        $exists->close();

        try {
            $stmt = $conn->prepare("INSERT INTO playlist_songs (playlistID, songID) VALUES (?, ?)");
            if (!$stmt) {
                error_log("Prepare failed: " . $conn->error);
                echo json_encode([
                    "success" => false,
                    "error" => "Database prepare failed: " . $conn->error
                ]);
                exit;
            }

            $stmt->bind_param("ii", $playlistID, $songID);
            if ($stmt->execute()) {
                error_log("Successfully added song to playlist. playlistID: " . $playlistID . ", songID: " . $songID);
                echo json_encode([
                    "success" => true,
                    "playlistID" => $playlistID,
                    "songID" => $songID
                ]);
            } else {
                error_log("Execute failed: " . $stmt->error);
                echo json_encode([
                    "success" => false,
                    "error" => "Database execute failed: " . $stmt->error
                ]);
            }
            $stmt->close();
        } catch (mysqli_sql_exception $e) {
            // Duplicate entry or constraint violation — report cleanly
            error_log("Insert exception: " . $e->getMessage());
            echo json_encode([
                "success" => false,
                "error" => "Could not add song: " . $e->getMessage()
            ]);
        }
    } else {
        error_log("Playlist not found or user does not have permission");
        echo json_encode([
            "success" => false,
            "error" => "Playlist not found or access denied"
        ]);
    }
    $check->close();
} else {
    echo json_encode([
        "success" => false,
        "error" => "Missing required parameters"
    ]);
}

$conn->close();
?>