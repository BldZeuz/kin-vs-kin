# Custom Songs for Videoke Showdown

Drop any `.mp3`, `.wav`, `.ogg`, `.m4a`, or `.webm` files into this folder and reload the host page — **no rebuild required**.

- **Automatic naming:** Name files like `Artist - Song Title.mp3` (for example: `Eraserheads - Ang Huling El Bimbo.mp3`).
- **Anti-spoiler:** The TV board loads audio through an opaque ID (`/api/song-audio/f0`), so filenames never appear on the TV!
- **Works with every audio mode:** Classic Buzz-In, Bid-a-Note, and **Reverse Clip** (automatically reversed in real time on the TV!).

## Optional `songs.json` Metadata

Create a `songs.json` file in this folder to add hints, start offsets (skip quiet intros!), or lyrics for **Continue the Lyrics** and **Guess by Lyrics**:

```json
{
  "Eraserheads - Ang Huling El Bimbo.mp3": {
    "title": "Ang Huling El Bimbo",
    "artist": "Eraserheads",
    "year": "1995",
    "category": "90s OPM Classic",
    "hint": "Classic waltz chorus",
    "startSec": 45,
    "beforeLine": "Magkahawak ang ating kamay at walang kamalay-malay",
    "blankLine": "Na tinuruan mo ang puso ko na umibig",
    "lyrics": [
      "Kamukha mo si Paraluman",
      "No'ng tayo ay bata pa",
      "At ang galing-galing mong sumayaw",
      "Mapa-boogie man o cha-cha"
    ]
  }
}
```
