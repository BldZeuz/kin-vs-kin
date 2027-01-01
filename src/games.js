// Every game on the site. The menu, host header, tab titles and TV all read this.
export const SITE = 'Block Party'

export const GAMES = [
  {
    id: 'classic', name: 'Kin vs. Kin', players: '2 families', tagline: 'Guess what the block said. Three rounds, three strikes, and steals.',
    bg: '#c8331f', ink: '#fbf5e6', accent: '#ffd36b',
    rules: [
      ['Face-off', 'Read the question aloud. One player from each family races to answer: use two phones as buzzers, or press A or L for whoever calls first. The higher answer wins and chooses to play or pass.'],
      ['Rounds', 'Type each answer and press Enter to check it, then Enter again to confirm. Three strikes gives the other family one chance to steal the bank.'],
      ['Winning', 'Points double in round two and triple in round three. The higher score wins.'],
    ],
  },
  {
    id: 'quick', name: 'Quick Five', players: '2 players', tagline: 'Five questions each, against the clock. Reach 200 together.',
    bg: '#e6a91f', ink: '#17100b', accent: '#c8331f',
    rules: [
      ['First player', 'Five questions in 20 seconds. Send the second player out of the room first.'],
      ['Second player', 'The same five questions in 25 seconds. A repeated answer must be changed.'],
      ['Winning', 'Reveal the points one by one. Together they need 200.'],
    ],
  },
  {
    id: 'millionaire', name: 'Top of the Block', players: '1 to 30 players', tagline: 'Four answers, one is right. Climb the money ladder to the top prize.',
    bg: '#14236b', ink: '#fbf5e6', accent: '#ffc05a',
    rules: [
      ['Climbing', 'Each question has four answers and is worth more than the last. Lock in the final answer, then reveal it.'],
      ['Safe amounts', 'A wrong answer ends the game and drops the player to the last safe amount they passed. Walking away keeps the full prize.'],
      ['Lifelines', '50:50 removes two wrong answers. Call a Neighbor gives 30 seconds of help. Ask the Block is a show of hands. Switch brings a new question.'],
    ],
  },
  {
    id: 'deal', name: 'Briefcase Negotiation', players: '1 to 30 players', tagline: 'Pick a case, open the rest, and decide when to take the Banker’s offer.',
    bg: '#a3301c', ink: '#fbf5e6', accent: '#ffd36b',
    rules: [
      ['Opening cases', 'Pick one lucky briefcase to keep. Each round, open cases to knock prizes off the board.'],
      ['The Banker', 'After each round the Banker calls with an offer. Take the Deal to lock in your prize, or say No Deal and keep opening.'],
      ['Final choice', 'With two cases left, keep yours or swap for the last case on stage. Highest payout wins with several players.'],
    ],
  },
  {
    id: 'jeopardy', name: 'Block Trivia', players: '2 to 30 players', tagline: 'Pick a category, buzz in first, and risk it all on Daily Doubles and the Final clue.',
    bg: '#1220b8', ink: '#fbf5e6', accent: '#ffd36b',
    rules: [
      ['The board', 'Pick a category and value. Higher values are harder clues. Clear the board to reach Double Block, where every value doubles.'],
      ['Buzzing & Daily Doubles', 'Use phone buzzers or press keys 1–9 when the buzzers open. Right answers add points and give you the board; Daily Doubles let you wager.'],
      ['Final Block', 'Everyone secretly wagers on the last category, then reveals their answer. Highest score wins — and the host can adjust scores or clues anytime.'],
    ],
  },
  {
    id: 'tune', name: 'Videoke Showdown', players: '2 to 30 players', tagline: 'Five music mini-games: Classic Buzz-In, Bid-a-Note, Reverse Clip, Continue the Lyrics, and Guess by Lyrics.',
    bg: '#7a1d8f', ink: '#fbf5e6', accent: '#ffd36b',
    rules: [
      ['Five modes', 'Pick one mode per match: Classic Buzz-In, Bid-a-Note (bid down seconds), Reverse Clip (backwards audio), Continue the Lyrics, or Guess by Lyrics.'],
      ['Audio & lyrics', 'Drop your own MP3s in public/songs/, use the built-in synth melodies & folk/classic lyrics, or play songs from Spotify/YouTube on your own speaker.'],
      ['Buzzing & scoring', 'Use phone buzzers or keys 1–9. Wrong answers rebound to the other players; award Artist Bonus points when they name both title and singer.'],
    ],
  },
  {
    id: 'henyo', name: 'Oo, Hindi, Pwede!', players: '2 or more pairs', tagline: 'One partner guesses the secret word. The other can only say oo, hindi or pwede.',
    bg: '#f08a24', ink: '#17100b', accent: '#2b2350',
    rules: [
      ['The pair', 'The guesser faces away from the TV and asks questions. The teller sees the word on the TV and may only answer oo, hindi or pwede.'],
      ['Two modes', 'One word: a single word until the time ends, and the fastest guess wins. Most words: guess as many as you can before the time ends.'],
      ['The host', 'You decide when a word is guessed or skipped. Press G for guessed, S for skip and P to pause. You can also change the word, the time and the results.'],
    ],
  },
  {
    id: 'bingo', name: 'Bingo', players: '1 to 100 players', tagline: 'Scan the TV, type your name, and play with your own card on your phone.',
    bg: '#b3195f', ink: '#fbf5e6', accent: '#ffd24a',
    rules: [
      ['Two modes', 'Classic bingo: cards with 24 numbers, and you choose the winning patterns. Lucky 15: cards with 15 numbers, and the first to fill all 15 wins.'],
      ['Joining', 'Guests scan the code on the TV and type their name. Each one gets a numbered card that nobody else has.'],
      ['Calling', 'You draw the numbers and the TV shows them. Players tap the numbers they have. You choose one or more winning patterns or draw your own, the number of cards each, and how many can play. You can also let one person, a few or everyone roll from their phones, or change their card before the first roll.'],
      ['Winning', 'Players press BINGO on their phone. The game checks the card, so a wrong call is turned away. Then keep playing for the next winner, or start a new round.'],
    ],
  },
]

export const gameById = (id) => GAMES.find((g) => g.id === id) ?? null
