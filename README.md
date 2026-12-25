# AlphaRush 1.2

**Think fast. Run faster.** A multiplayer 3D trivia game for 2–10 players, with a separate solo practice mode.

![AlphaRush home screen](screenshots/home.jpg)

## Run locally

Use Node.js 24 and a WebGL 2 browser. On Windows, extract the ZIP, open the AlphaRush folder and double-click **Play-AlphaRush.cmd**. The first launch installs dependencies and needs internet access. Keep the terminal open. To start from PowerShell instead, run these commands inside the folder containing package.json.

```powershell
npm.cmd ci
npm.cmd start
```

Open [localhost:3000](http://localhost:3000). Press Ctrl+C in the terminal to stop the server. If 3000 is busy, stop the other app or set a different PORT before starting with npm.

## First match

1. Pick a name and choose **Style**. Mix four original runners, eight colors, five headwear choices and four expressions.
2. Choose **Solo practice** to learn the controls. For multiplayer, click **Create room**, choose a topic, number of questions, time limit and arena, then open the lobby.
3. Share the six-character code with friends connected to the same server. To test on one laptop, use two tabs with different names. In the second tab, click **Join room**, enter the code and select **Ready up**.
4. The host presses **Start match**. A three-second countdown precedes each question. Quick match pairs the next two waiting players automatically.
5. Read the question. If the answer is Tokyo, find T on the minimap. Run to its pad and press **E**. A gold arrow points back to the center. Return to the blue circle and press **E** again. You can swap letters at another pad until you submit.

![Question and letter arena](screenshots/arena.jpg)

| Delivery | Points |
| --- | ---: |
| First correct letter received by the server | 200 |
| Every subsequent correct letter before time expires | 100 |
| Incorrect submission or timeout | 0 |

A wrong first attempt leaves the bonus available to everyone else. Submitting locks the answer. The reveal shows each letter, submission time and points after all players submit or the deadline expires. Highest total wins, including ties. All runners start at the same center point. The 78 pads change position each round. Every player sees three copies of each letter, one each in the inner, middle and outer zones. Any copy scores equally.

## Private letter maps

A runner heading to V for Virat Kohli cannot give away the answer just by leading you to a pad. Every player at that pad sees a different letter, even in a ten-player room. The server sends you your personal labels and checks your pickup against them. The terrain, obstacles and player positions are shared. For any letter, the three distances from the center match across players, although obstacles can change the route.

Press **M** or tap the minimap to expand it. Tap again or press **Esc** to shrink it. The timer continues while the map is open.

![Expanded personal letter map](screenshots/map.jpg)

## Obstacle arena

The playable radius is 96 units. The minimap shows all 78 pickups, yellow hurdles, purple blocks and the blue delivery circle. Hold a direction and jump a few steps before a yellow hurdle to clear it. You can also run around the ends. The taller X-marked blocks require a detour. Dash cannot pass through a solid barrier. Try a 30- or 45-second timer for your first match.

On desktop, jumps start locally on Space. On touch, they start when the button is pressed. The server simulates the same jump arc and validates the route and pickups. For extra performance choose Lite in the help menu.

## Controls

| Action | Desktop |
| --- | --- |
| Move | WASD or arrows |
| Pick up, replace or deliver | E |
| Jump | Space |
| Dash | Shift, with a three-second cooldown |
| Switch camera | C |
| Toggle private map | M or tap map |
| Fullscreen, sound, help and history | Home screen buttons |

In overhead view, up is north. In chase view, turn with left/right and move forward/back with up/down. On touch devices use the joystick and buttons. The minimap stays north-up. For lower GPU load choose **? → Graphics → Lite**.

## Topics and arenas

Cricket, Telugu movies and General knowledge each have 30 questions. Mixed draws from all 90. Choose 10, 15, 20 or 25 rounds with 20, 30, 45 or 60 seconds each. Sunbeam Bay, Twilight Reef and Mint Summit are three visual themes for the same circular layout.

For a custom quiz, choose **Custom** and enter at least as many distinct prompts as rounds. Use one line per question, starting the answer with A–Z.

```text
Tokyo | What is the capital of Japan?
Sachin | What is Tendulkar's first name?
```

Specify first name or surname in the prompt whenever the expected initial could be ambiguous. The host can see their own custom quiz in advance.

## Hosting from your own GitHub

Use a new repository, separate from any other game. Commit the files inside this folder including package-lock.json and screenshots. Keep node_modules, local database files and .env out of Git. Create one Node.js web service with WebSockets, using the directory that contains package.json.

| Setting | Value |
| --- | --- |
| Node | 24 |
| Build command | npm ci --omit=dev |
| Start command | npm start |
| Health check path | /health |
| Optional database variables | MONGO_URI and MONGO_DB=alpharush |

Share the deployed URL **and** a room code. Localhost only points to the player's own device. Use one running server because active rooms and timers are held in memory. Restarting ends live games. If the host leaves, the next player inherits the room. If only one multiplayer participant remains, they return to the lobby. Rejoining an in-progress round is unsupported.

## Storage and tests

Match history is tied to a random key stored by the browser. It is not a password-based account. Clearing site data removes access to that browser's history. Appearance and name are local. The history screen displays the last ten completed matches. SQLite is the local default. Hosts with temporary filesystems can lose SQLite data on restarts. For persistent history, configure the server's MONGO_URI secret, grant access to a dedicated database and allow your host's outbound IP ranges in Atlas. Never send the URI to players. The game does not require MongoDB to run.

Run **npm ci** with development dependencies, then **npm test**. The tests exercise question selection, 1,000 random layouts, distinct labels on shared pads, jumping at 30/60/144 Hz, obstacle collision, scoring, deadlines, privacy, room capacity and ten Socket.IO clients on ports 3198 and 3199. The application uses Three.js, Socket.IO, Express and locally served fonts. The server validates positions, pickups, timers and scoring. The browser predicts local movement and interpolates remote players. Public competitive use would need stronger identity, moderation and abuse controls.
