# Parachute Pet

A small 3D character that lives at the bottom of your screen (just above the taskbar).

- It walks around and blinks on its own.
- Every so often it runs to the side of the screen, climbs the edge hand over hand,
  backflips off the top and parachutes back down.
- Drag it anywhere. When you let go high up, a parachute opens and it floats back down.
- Click it for a little hop. Double-click it for the time and your day.
- Right-click for the menu: parachute from the top, start with Windows, quit.

## Run it (Windows)

1. Install Node.js LTS from https://nodejs.org
2. Open a terminal in this folder and run:

   ```
   npm install
   npm start
   ```

## Share it

```
npm run dist
```

This makes three files in the `dist` folder (about 5 minutes):

- **`Parachute-Pet-Setup-<version>.exe`** for Windows 10 and 11. It installs for one person, without an administrator password.
- **`...-Mac-Apple-Silicon.zip`** for Macs with an M1 or newer, and **`...-Mac-Intel.zip`** for older Macs. `READ ME FIRST.txt` inside says how to open it.

Your own logs and settings are never put in: the build stops if it finds one. An installed pet keeps its settings and logs in its own user folder (`%APPDATA%\Parachute Pet`).

**The first time**, an installed pet asks whether it may react to work. Until someone says yes, it watches nothing: no log, no typing, no Teams.
**On a Mac** the pets only live and play. My day, typing and Teams need Windows.

The files are not signed with a paid certificate, so Windows says "Windows protected your PC" (**More info**, then **Run anyway**). PCs with **Smart App Control** turned on, and many company PCs, block it completely. A code-signing certificate, or the Microsoft Store, solves that. On a Mac it is the Apple Developer Program.

The builder is in the `build` folder: `installer.nsi` (Windows), `mac.js` (Mac) and `check.js`, which looks inside before anything is made. To give out a new version, raise `version` in `package.json` first.

## What they do

The pet and its cat roam the whole ground, climb the screen edges together, and fly down with the cat on the pet's head.
On some flights a mouse throws an acorn and bursts the parachute. Then the cat catches it.
On the ground the cat catches a mouse and brings it to the pet, and they play tag, cuddle, nap and go for piggyback rides.
The cat and the mouse also play cartoon tricks on each other: a sneaky hammer, a cheese trap, a mouse hole, a banana peel and a surprise present. Usually the mouse gets away, sometimes the cat wins (`REVENGE` in `app.js`).
The cat also goes for walks, washes itself, stretches and rolls over, and the mouse walks in for cheese while the cat creeps up on it. The mouse gnaws off a bit, eats it sitting up, and runs off with the rest in its teeth. When the cat catches it, the cat carries it in its mouth.
Right-click either of them to choose an activity. Click to make them happy, or drag them anywhere, including another monitor.

## Play with them

- Rub the cat or the pet with your mouse: the cat purrs, the pet giggles.
- Wiggle your mouse to and fro near the cat, low on the screen: it hunts the pointer.
- Click the little mouse: it jumps with fright.
- Click the cat or pick it up: it calls "Meow!" in a bubble of its own, with a soft sound. It also calls by itself every few minutes. Turn the sound off with **Cat's meow sound** in the right-click menu. It makes no sound while an app uses your microphone, so nobody hears it in a call.

## Light on your PC

The picture is only as big as the place where something is going on; when the pets are far apart, each gets a small one of its own. Fast movement is drawn 60 times a second (the limit is in `draw` in `app.js`). Slow walking and resting pets are drawn 30 times, sleeping ones or after 5 minutes without input 20 times, and nothing is drawn while the PC is locked.

**On battery** the pets lie down and sleep, and nothing is drawn until you need them: click or drag them, move the mouse over them, pick something from the menu, or get a mention. Then they go back to sleep. They do not react to typing or clicks elsewhere, but the day log goes on. When you plug in, they get up again. Turn this off with **Rest on battery** in the right-click menu.

## Size

Right-click a pet and open **Size** to make everyone bigger or smaller. The signs follow, but never get too small to read.

## Microsoft Teams mailbox

When someone mentions you in Teams, the pets hold up a mailbox with that person's name. **Open** brings Teams to the front and goes to the chat with the mention (the newest one, if there are several). If it cannot tell which chat it was, it only opens Teams.
`teams-watch.ps1` looks at Windows notifications from Teams and at Teams' own pop-up window, and passes on only the name and whether it is a mention. Nothing is sent anywhere. `teams-log.txt` notes when a pop-up was seen, without names or words.
The same helper program also runs `activity-watch.ps1` for the day log, so only one is in memory.
Right-click a pet and open **Microsoft Teams** to turn it off, hide names or try it.

## What they tell you

- **Double-click the pet:** it salutes and tells you, the boss, the time, the date, and today's screen time, mouse clicks, and time in VS Code, Chrome and YouTube, one sentence after the other. Click the bubble for the next one, or the pet to close it.
- **Every hour** it tells you the time, your screen time and your clicks.
- **While it walks, climbs, flies or plays** it tells you one short thing at random moments, without stopping: the time, the date, the next holiday, how long until lunch or going home, your screen time, clicks or apps, or how long you have worked without a break. About every 5 minutes; you choose how often.
- **The next holiday** of the Bangladesh government comes when you double-click the pet, and once a day with the hour. The list is in `holidays.js`, from the notice of the Ministry of Public Administration for 2027. When the moon decides the date, it says so. A new list comes every November and has to be added there.
- **Your work day:** lunch at 1 PM, back to work at 2 PM, and time to leave at 5 PM. At 4 PM it tells you when a weekend or a holiday starts tomorrow. Click the bubble and it is done; leave the ones for lunch and leaving and they come once more after 15 minutes. Nothing comes at the weekend or on a holiday. The rules are in `workday.js`.
- **Warnings** come in an orange bubble: after 60 minutes without a break, 45 minutes of YouTube, 8 hours of screen time, and after 10 PM. Click the bubble and it is done; leave it and it comes once more after 15 minutes. The last three come once a day. They tell you the current time or count too.

Right-click the pet and open **Time and warnings** to change or turn off each of them, with your lunch time, leaving time and weekend. A break is 5 minutes away from the computer. Nothing comes up while a Teams meeting is in front. YouTube counts while its page is in front and you use the PC, or while a video plays there. The rules are in `reminders.js`, the sentences in `speech.js`.

## My day

While the pet wears glasses, it keeps a log of your work: the VS Code project and file, the person or group in a Teams chat, the title of the browser page, and how long each was in front. When you type, the pet takes notes and the cat opens its laptop in front of it (the lid swings up and the screen lights its face) and types along, one tap for every key. The apple on the lid, the size and the colours are at the top of `work3d.js`. On the wall or under the parachute it uses a small laptop on the pet's head.

The pets also show that they are paying attention. Whatever they are doing, they stop at once when you type or click. Moving the mouse does not interrupt them; they only follow it with their eyes:

- **On the floor:** a surprised hop, then they get to work.
- **On the wall:** the pet hangs by one hand and writes with the other, or watches your mouse through the magnifying glass. The cat jumps onto its head.
- **Under the parachute:** they float and take notes in the air.
- **From the menu:** an activity you pick there is never cancelled. On the wall or under the parachute they still pause for you, then carry on.
- **When you stop:** they carry on from where they were.

- **Clicking:** for a moment the pet follows your mouse with a magnifying glass and the cat stalks it along the floor.
- **Typing:** both look at the place where your text cursor is.
- **Copying:** a page flies from that place into the pet's clipboard. It only notices that something was copied, never what.

- The log is in the `activity` folder and stays on this PC. Files older than two weeks are deleted.
- It also adds up your total screen time (PC on and unlocked), mouse clicks, how long the cursor moved and how long you typed. Scrolling is not typing, and pauses up to 2 seconds count as typing. For this it checks only whether any key was used.
- **Letters above the pet:** while you type, a bubble above its head shows each letter for a moment, one at a time. The letters are never saved, never in the log and never sent anywhere. It shows a dot instead in password fields, terminals, password managers, private windows, pages that look like banking or sign-in, and wherever it cannot tell what kind of field it is. Others can see the letters when you share your screen: turn off **My day > Show each letter above the pet** first.
- Not recorded: what you type, message text, meetings, screenshots, email subjects, private browser windows, and the titles of pages that look like banking, sign-in or health pages. Other apps are noted by name only.
- After 3 minutes without input you count as away.
- Right-click a pet and open **My day** to see today's log, open one of the **Previous days**, pause the log, turn it off, or delete every log except today's.
- It records day and night, on every day of the week, for as long as the PC is awake and the pet is running. Turn on **Start with Windows** so a restart does not leave a gap.

### Summarize my day

Right-click a pet, open **My day** and choose **Summarize my day...**. A window shows the log that would be sent. Nothing leaves this PC until you choose a button:

- **Use my Claude app** copies the log with instructions and opens the Claude app. Paste it into a new chat.
- **Summarize here** asks Claude Code, signed in with your own Claude account, and shows the answer in the window. No API key is needed: the pet uses an installed Claude Code, or the copy that comes with the Claude app. It counts toward your Claude plan. Claude Code gets no tools, so it can only read the log and answer.

**Hide people's names and page titles** replaces both before anything is sent. File and project names stay. The summary is kept as `activity/<date>-summary.txt`, as long as the log.

The pets go to the screen your mouse is on. Turn that off with **Follow my mouse to other screens**.

## Change them

- `pet3d.js`: the pet's 3D model. Colours are in the list `C` at the top.
- `cat3d.js`: the cat's 3D model. Colours are in the list `C` at the top.
- `mouse3d.js`: the mouse.
- `gags3d.js`: the hammer, trap, cheese, banana peel, box and present.
- `torn3d.js`: the torn parachute (moving cloth, the hole and its rips).
- `flag.js`: the flag on the parachute.
- `app.js`: what they do. `CHANCE` sets how often each activity happens, `SPEED` how fast they move,
  `PRANK` how often the mouse bursts the parachute.
- `main.js`: the see-through window and the right-click menu.

