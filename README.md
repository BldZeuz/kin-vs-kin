# Kin vs. Kin

An original survey-showdown party game. You host from a private screen; the families watch the TV board.

## Start
1. Install [Node.js](https://nodejs.org) 22 or newer.
2. In this folder run `npm install` once, then `npm start`.
3. Open http://localhost:5050/host and press **Open TV board**.

## Put the board on the TV
- **HDMI:** press `Windows + P` and choose **Extend** (not Duplicate). Drag the board window to the TV, then click **Start board** on it for sound and full screen.
- **Same Wi-Fi:** open the board address shown on the host screen in the TV's browser. Windows may ask to allow Node.js on private networks.

Typed answers, hidden answers and AI rulings are never sent to the board.

## Host it on Render
1. Put this folder in a GitHub repository (private is fine).
2. In Render choose **New > Blueprint** and pick that repository. It reads `render.yaml`.
3. Fill in `HOST_CODE`: 10 or more letters, numbers or hyphens. This is your password for the host screen. `GROQ_API_KEY` is optional.
4. When it is live, open `/host` on your device and `/board` on the TV.

- The free plan sleeps after 15 quiet minutes and takes about a minute to wake. Open it before guests arrive.
- One site runs one game at a time. Anyone with the link can watch the board; only the host code can control it.
- The game itself is saved in the host's browser, so a server restart does not lose it.

## Phone buzzers
1. On the host screen press **Phone buzzers**.
2. Scan the code with two phones and tap a family on each. At home, both phones must be on the same Wi-Fi as this computer.
3. The buttons go live when the question appears. The first press to arrive wins and locks the other out.

`A` and `L` still work, and **Undo** takes back a wrong buzz. Set the phones to keep their screens on; on Render the page does this itself where the browser allows it.

## Games
- **Typical Game:** three rounds (points x1, x2, x3) with face-offs, strikes, steals and a tie-breaker.
- **Quick Five:** the fast-money round. Five questions in 20 seconds, then the same five for a second player in 25. Reach 200 together.

Host keys: `A` / `L` for who called first; `Enter` to check an answer, `Enter` again to confirm it.

## AI judging (optional)
1. Create a key at https://console.groq.com/keys
2. Copy `.env.example` to `.env` and paste the key after `GROQ_API_KEY=`
3. Restart the game.

The key stays on the server. Offline matching runs first; Groq is asked only when it finds nothing. At a limit or without internet, the game carries on with offline matching.

## Questions
Edit `src/data/surveys.js` and `src/data/quickQuestions.js`, then run `npm test` to check them. Points are invented for fun, not real poll results.

## Development
`npm run dev`, `npm test`, `npm run lint`, `npm run build`
