# SKYBREAK • Black Rain

**[Play the booth game](https://theihtishaam.github.io/skybreak-black-rain/#booth)** · [Full arcade, campaign and duel](https://theihtishaam.github.io/skybreak-black-rain/) · [Watch the 51-second demo](https://youtu.be/f_Kmg52i2l8)

**How long can you wait before you shoot?** One gunner has 55 seconds to protect an offshore rig. The closest missile save plays back for everyone in line.

![Black Rain with the gunship over Platform 09](docs/Kiosk.jpg)

## Play in under a minute

Open **Black-Rain-Booth.html** in a desktop browser with WebGL 2. It runs offline with all assets embedded. For the full menu, open **Black-Rain-Arcade.html**. From source, run `node build.cjs` first and open one of the files in **out**. Browsers can block local texture loading if you open the source index.html directly.

1. Select **Play 55s** in booth mode or **Deploy** from the full menu. Aim with the mouse and hold the left button to fire. The rifle reloads automatically. Touch players can drag to aim and fire.
2. Track drones and switch to missiles before they reach the rig. Intercept early for safety or wait for gold to earn 3.5 seconds of double damage. Two gold saves repair a plate.
3. At 23 seconds, destroy both engines of the gunship, then hit the exposed red eye. Finishing sooner with more armor earns a larger bonus.

| Track the drone | Break the engine lock |
| --- | --- |
| ![Alternating dual pistols and a projectile in flight](docs/Dual.jpg) | ![The gunship's exposed eye through the rifle optic](docs/Gunship.jpg) |
| **1** equips the rifle. **2** switches to the alternating pistols. Each weapon retains its magazine. | Hold the right mouse button with the rifle for zoom. **Q** launches a slower rocket. Lead the target. |

Use **R** for early reload, **F** for fullscreen, **M** for sound and **Esc** to return home. All essential actions in an arcade run can be performed with one mouse button.

## What the queue sees

![A live spectator window follows a run while a missile closes in](docs/Spectator.jpg)

The second display shows a gunner camera, an impact countdown, the current run and the local board. Once a score is set, the next player races that run at the same second on the clock. After the round the game reconstructs the closest interception at half speed from a short history of positions and input. The number is simulated time remaining before impact. It is not a human reaction-time measurement.

![End of the round with a 583 ms interception reconstructed beside the score](docs/Report.jpg)

## Run a booth

- Open **Black-Rain-Booth.html** or serve **index.html#booth** for a streamlined arcade menu. Each player starts on the same rifle. Gear earned in the campaign has no effect here.
- Choose **Crowd Screen** on the station, allow its pop-up and move that window to the second screen. Use the same browser profile on the same computer. Keep the original play window in focus. One active station per browser profile is recommended.
- The result clears after 15 seconds. If a visitor presses Deploy without firing, the station returns home after nine seconds without entering a score. An inactive player who has started firing may lose the round before the 15-second inactivity limit.
- The seven best anonymous scores stay in local browser storage for that calendar day. Rankings break ties by earlier run. Storage can be cleared by a venue operator and is not tamper resistant. BroadcastChannel carries game state locally. It never captures a desktop or microphone.

If the browser isolates file URLs, serve the folder locally to give both windows one origin. With Python 3 on the same computer, run `python -m http.server 8090 --bind 127.0.0.1` and open [the local booth](http://127.0.0.1:8090/index.html#booth). The loopback server needs no venue Wi-Fi.

## Away from the queue

| Campaign | Local duel |
| --- | --- |
| ![Role, gear and mission selection](docs/Campaign.jpg) | ![The handoff to the second player](docs/Pass.jpg) |
| Play three short story missions from one firing position. Choose a role, earn XP and spend points on reloads, armor or rockets. | Two players take turns using the same mouse, fresh supplies and an identical attack pattern. Highest score wins. |

Both extra modes stay off the daily arcade leaderboard.

## Reproduce the build

Node 20 or newer is enough for the rules and single-file build. Open the folder in WebStorm and select **Black Rain - station checks** or use the commands below.

```sh
node --test sortie.test.js
node build.cjs
```

The two outputs are **out/Black-Rain-Booth.html** and **out/Black-Rain.html**. The latter is the full edition distributed as **Black-Rain-Arcade.html**. To run the offline browser checks, install the development dependency with `npm install` and run `npm run booth` with Chrome installed. Set the environment variable `HANDOFFS` to 40 for the extended run. The checks save the actual rendered screens in out/checks. Use `node realtime.cjs` after building for a separate run with native animation timing and the audience window open.

**How it works** · The simulation in sortie.js advances at 120 ticks per game second. It samples the projected muzzle before recoil, fixes each shot's trajectory at trigger time and checks the depth crossed on each step against moving targets. world.js renders the aircraft and rifle using Three.js over an illustrated photographic backdrop. instruments.js draws cues and the path of each projectile. broadcast.js reconstructs the closest save without awarding points a second time. audio.js synthesizes game audio in the browser.

[Verification and limits](docs/TESTING.md) · [Development story](AI_SHOWCASE.md) · [MIT license](LICENSE) · [Three.js notice](vendor/THREE-LICENSE.txt)

This original arcade game uses a fixed first-person camera, procedural 3D models and a generated background. It uses no GRID data, third-party game characters or commercial soundtrack.
