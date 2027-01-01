# Custom Sound Effects

Drop any `.mp3`, `.wav`, `.ogg`, `.m4a`, or `.webm` file into this folder and reload the TV board (`/board`) — **no rebuild required**.

Any sound slot without a custom file automatically plays the built-in synthesized game-show sound.

File names are matched case-insensitively by slot name (for example: `strike.mp3`, `WIN.wav`, `bgm_tension.ogg`).

## Supported Slot Names

### General, Kin vs. Kin & Quick Five
| File name | When it plays |
| --- | --- |
| `flop` | Card/sign flip, step change, undo |
| `round` | A Kin vs. Kin round begins |
| `steal` | The other family gets its chance to steal |
| `start` | Question appears / timer starts / round starts |
| `buzz` | Family buzzes in on face-off |
| `reveal` | Correct survey answer revealed |
| `points` | Quick Five points revealed |
| `miss` | Wrong guess (face-off / steal) |
| `dup` | Duplicate answer in Quick Five |
| `strike` | Red X for a wrong answer |
| `timeup` | Countdown timer reaches 0 |
| `tick` | Final 5-second countdown tick |
| `award` | Round points awarded |
| `stealWin` | Successful steal wins the round bank |
| `stealFail` | Failed steal — defending family keeps the bank |
| `win` | Game victory / top prize |

### Top of the Block
| File name | When it plays |
| --- | --- |
| `lights` | Top of the Block question appears |
| `option` | One answer appears |
| `right` | Right answer in Top of the Block |
| `lock` | Final answer locked in |
| `lifeline` | Lifeline activated (50:50, Call, Ask, Switch) |
| `safe` | Safe amount reached |
| `wrong` | Wrong answer ends the climb |
| `walk` | Player walks away with prize |

### Briefcase Negotiation
| File name | When it plays |
| --- | --- |
| `ring` | Banker telephone rings |
| `offer` | The Banker's offer appears |
| `caseLow` | Low prize opened (relief!) |
| `caseHigh` | High prize opened (ouch!) |
| `deal` | Player takes the Banker's deal |
| `nodeal` | Player says No Deal |

### Block Trivia
| File name | When it plays |
| --- | --- |
| `clue` | A clue fills the screen |
| `dailyDouble` | Daily Double tile uncovered |
| `boardFill` | Trivia board opens / advances to Double Block |

### Videoke Showdown
| File name | When it plays |
| --- | --- |
| `bid` | A lower bid in Bid a note |
| `bidLock` | Bid-a-Note seconds locked in |

### Bingo
| File name | When it plays |
| --- | --- |
| `ball` | A called ball lands |

### Host Soundboard (SFX Button)
| File name | Description |
| --- | --- |
| `applause` | Studio crowd applause & cheers |
| `drumroll` | Suspenseful snare drumroll + crash |
| `airhorn` | Party hype airhorn blast |
| `sad` | Comic sad trombone (*wah-wah-wah-waaaah*) |
| `rimshot` | Joke sting (*ba-dum-tss!*) |
| `tension` | Dramatic minor brass suspense sting |
| `crowdAww` | Studio crowd descending *awwww!* reaction |
| `gasp` | Sudden studio crowd gasp |

### Background Tension Music Loop
| File name | Description |
| --- | --- |
| `bgm_tension` | Loops automatically during tense moments (steal, locked final answer, Banker offer, Quick Five clock) when **Tension music** is ON |
