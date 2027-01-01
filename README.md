# Block Party

Original party games for game night. You host from a private screen; everyone else watches the TV board. Pick a game on the host screen and the TV switches to it.

## Start
1. Install [Node.js](https://nodejs.org) 22 or newer.
2. In this folder run `npm install` once, then `npm start`.
3. Open http://localhost:5050/host and press **Open TV board**.

## Put the board on the TV
- **HDMI:** press `Windows + P` and choose **Extend** (not Duplicate). Drag the board window to the TV, then click **Start board** on it for sound and full screen.
- **Same Wi-Fi:** open the board address shown on the host screen in the TV's browser. Windows may ask to allow Node.js on private networks.

Typed answers, hidden answers, your notes and AI rulings are never sent to the board.

## Host it on Render
1. Put this folder in a GitHub repository (private is fine).
2. In Render choose **New > Blueprint** and pick that repository. It reads `render.yaml`.
3. Fill in `HOST_CODE`: 10 or more letters, numbers or hyphens. This is your password for the host screen. `GROQ_API_KEY` is optional.
4. When it is live, open `/host` on your device and `/board` on the TV. `/welcome` is a scroll-through tour of the games to share with guests.

- The free plan sleeps after 15 quiet minutes and takes about a minute to wake. Open it before guests arrive.
- One site runs one game at a time. Anyone with the link can watch the board; only the host code can control it.
- The game itself is saved in the host's browser, so a server restart does not lose it.

## Phone buzzers
For Kin vs. Kin only.

1. On the host screen press **Phone buzzers**.
2. Scan the code with two phones and tap a family on each. At home, both phones must be on the same Wi-Fi as this computer.
3. The buttons go live when the question appears. The first press to arrive wins and locks the other out.

`A` and `L` still work, and **Undo** takes back a wrong buzz. Set the phones to keep their screens on; on Render the page does this itself where the browser allows it.

## Games
### Kin vs. Kin
Two families play three rounds (points x1, x2, x3) with face-offs, strikes, steals and a tie-breaker.

### Quick Five
Five questions in 20 seconds, then the same five for a second player in 25. Reach 200 together.

Host keys for both: `A` / `L` for who called first; `Enter` to check an answer, `Enter` again to confirm it.

### Top of the Block
One to 30 players take turns in the hot seat. Each question has four answers, is harder than the last, and is worth more.

- **Right:** up one step on the money ladder. **Wrong:** down to the last safe amount passed, and the turn ends. Players can also walk away with what they have.
- **Help, once each per player:** 50:50, Call a Neighbor (a timed call), Ask the Block (a show of hands you count) and Switch (a new question).
- The highest prize wins. Equal prizes share the win.
- In the setup you can change the number of questions (5 to 15), the prizes, the safe amounts and the clocks, and add your own questions.

Host keys: `A` to `D` pick the final answer; `Enter` presses the red button. **Fix something** holds live corrections.

### Briefcase Negotiation
One to 30 players take turns picking a lucky briefcase, opening the rest, and negotiating with the Banker.

- Customize 8 to 26 cases, lowest/highest prizes, custom dare/prize labels, and optional secret case placement.
- Host **Peek** toggle reveals unopened case contents privately so you can play the Banker with lowball, fair, generous, custom, or swap offers.
- **Fix something & Banker tricks** supports secret swaps between unopened cases, live prize edits, round adjustments, and sound cues.

### Videoke Showdown
Two to 30 players or teams. Five mini-games: Classic Buzz-In, Bid-a-Note, Reverse Clip, Continue the Lyrics and Guess by Lyrics.

- **Which songs?** Pick groups that fit your players, such as OPM 80s to 90s, Modern OPM or Gen Z, for any mini-game. If you have few songs for a group, press Add to get more from Song Ideas. Songs with no year are listed there so you can fill it in. The groups are in `src/data/songGroups.js`.
- **Song Ideas:** tick songs from ready-made groups (OPM, videoke belters, K-pop, Christmas and more) and press Add. The clip and lyrics are found for you. Edit the list in `src/data/songIdeas.js`.
- **YouTube Links:** paste one or more YouTube links, or a public playlist (its first 15 songs). The title, artist and lyrics are filled in; press **Edit** to correct them or to set where the clip starts. YouTube songs need internet on the TV and do not work in Reverse Clip.
- **Continue the Lyrics:** the song plays, stops right before the missing line, and carries on when you show or accept the answer. YouTube songs and full MP3s use timed lyrics. Apple’s 30-second clips start mid-song, so press **Sync** in setup once; this uses `GROQ_API_KEY`. If a song stops in the wrong place, use **Stop ½s earlier / later** during the game and it is remembered. YouTube blocks many music videos when the board is opened at a bare number address such as `192.168.x.x`; they work on `localhost` and on your Render address.
- **No repeats:** each mini-game remembers the songs it has played. When it runs out, add songs, tick **Allow repeats**, or press **Start list over**.

### Oo, Hindi, Pwede!
Two or more pairs (up to 30). The guesser faces away from the TV and asks questions; the teller sees the word and may only answer oo, hindi or pwede.

- **One word:** one word per turn until the time ends. The fastest guess wins.
- **Most words:** as many words as possible in 60 seconds, or any time you set. The most words wins.
- **Words:** choose from 11 categories, press **Edit** to change their words, or make your own category. **Make words with AI** writes words for any topic and uses the same free AI keys as the judge. Your changes stay in this browser. The built-in words are in `src/data/henyoWords.js`.
- **During a turn** you decide: Guessed (`G`), Skipped (`S`), pause (`P`), a different word, more or less time, or hide the word on the TV. After a turn you can correct any result or play it again. You can add and rename pairs, and choose who plays next.

### Bingo
Up to 100 players, each with a card on their own phone.

- **Two modes:** both use normal cards with 24 numbers and a free square. In Classic bingo you choose the winning patterns. In Lucky mode the first to mark any 10, 15 or your own choice of 5 to 24 numbers wins, wherever they are on the card. The free square does not count.
- **Joining:** guests scan the code on the TV and type their name. Each gets a numbered card. No two cards hold the same set of numbers. Closing the page keeps the card.
- **Your limits:** cards for each player (1 to 6), the most players, open or close joining, and one or more winning patterns (any line, four corners, big X, letter M, frame or blackout). **Make your own** lets you tap the squares on a small card and name it; your patterns are saved in that browser. With several, completing any one of them wins (pick up to 8), and a card can win once with each. You can also rename or remove a player, change their cards, or have the game mark the numbers for that player only.
- **Calling:** press **Call the next number** or `Space` for a number, or tap the number you drew from your own tambiolo. The TV shows the last number and every number called. Turn on **Suspense roll** (3, 5 or 8 seconds) to make the TV roll through numbers before each one lands; press the button again to land it early.
- **Who rolls:** you, unless you choose someone. Tap a name in the Players list and tick **Let this player roll**. Choose one person, or several to take turns in the order they joined. **Let everyone roll, in turns** chooses them all. You can still roll for them or skip someone.
- **Let players change their card:** players can swap their card on their phone until the first number rolls. After that the cards are locked.
- **Winning:** players press **Bingo!** on their phone and the game checks the card. Then keep playing for the next winner, or start a new round.
- **Statistics:** open `/statistics`, or press **Statistics** on the host screen. It shows each player's wins and win balance, the most called numbers and the latest rounds, and updates while you play. Anyone with the address can see it, like the TV board. Rounds (the last 300) are saved in the host's browser, so the host screen must have been opened since the server started.

Without Render, phones must be on the same Wi-Fi as this computer.

## Played history and saved songs
The **History** button shows what is still fresh in each game and resets it. History and added songs stay in the host's browser. To share them between devices, set `FIREBASE_SERVICE_ACCOUNT` and create a Firestore database in that Firebase project. The History window says whether it is working.

## AI judging (optional)
1. Create a key at https://console.groq.com/keys
2. Copy `.env.example` to `.env` and paste the key after `GROQ_API_KEY=`
3. Restart the game.

The key stays on the server. Offline matching runs first; the AI is asked only when it finds nothing.

**When a free limit is reached**, the judge and **Sync** move to the next model by themselves:
1. Groq's main model, then a second Groq model. Groq counts each model's limit separately, so this needs no extra key.
2. Cloudflare Workers AI, if you add it. In the Cloudflare dashboard open **Workers AI**, choose **Use REST API**, then **Create a Workers AI API Token**. Put the token in `CLOUDFLARE_AI_TOKEN` and the account ID in `CLOUDFLARE_ACCOUNT_ID` (not needed if `R2_ACCOUNT_ID` is set), in `.env` or in Render under **Environment**.
3. If everything is used up or there is no internet, answers use offline matching, and Sync stops and tells you to try again later.

## Questions
Run `npm test` after editing any of these:

- `src/data/surveys.js` and `src/data/quickQuestions.js`. Points are invented for fun, not real poll results.
- Tagalog and Bisaya translations live in `src/data/surveys.tl.js`, `surveys.ceb.js`, `quickQuestions.tl.js` and `quickQuestions.ceb.js` (same ids and answer order as English, no points). Pick the language on the setup screen; guesses match in all three languages.
- `src/data/climbQuestions.js`: 225 questions for Top of the Block, 15 for each of 15 levels, easiest first. The right answer comes first in each row; the game shuffles the order. Questions already shown on the TV are avoided until the rest run out.

## Custom sounds & soundboard
All game-show sound effects (brass fanfares, bells, buzzers, applause, drumroll, tension music) are synthesized automatically with zero audio files required.

To use your own sound effects, drop `.mp3`, `.wav`, `.ogg`, `.m4a`, or `.webm` files into `public/sounds/` and reload `/board` — no rebuild needed. See `public/sounds/README.md` for every supported file name (including `bgm_tension`). The host **SFX** button triggers party cues (*Applause*, *Drumroll*, *Airhorn*, *Sad horn*, *Rimshot*, *Suspense*) and toggles tension music live.

## Development
`npm run dev`, `npm test`, `npm run lint`, `npm run build`
