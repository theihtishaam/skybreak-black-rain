# Black Rain · Two pistols, two paths

A tracer can look convincing even when it follows the wrong barrel. I wanted to know what happened if you shot across the screen and flicked back before the first round landed.

I used OpenAI Codex to connect three parts of the game. At trigger time, the camera projects the active muzzle into view. The simulation saves the shot’s starting point, velocity and damage. The renderer then draws that trajectory. A miss stays a miss even if the player moves the cursor back over the drone.

![An airborne tracer from the left pistol](docs/Dual.jpg)

The first WebStorm run showed 25 passing tests. One of them checked that the pistols alternated, but it didn’t check where both rounds went. In WebStorm I added a test for two shots moving in opposite directions at the same time. It checks each muzzle and each destination in four screen shapes. I also checked a second edge case. A round fired during the gold window should keep its double damage if the boost expires before impact. The next round should deal normal damage.

Both tests passed when I reran the station configuration inside WebStorm, bringing the total to 27. The browser checks then tested what the simulation alone couldn’t show, including whether a quick scoped click between frames produced exactly one shot.

## Reproduce the checks

Open this project in **WebStorm** with Node.js 20 or later. Select [Black Rain - station checks](.run/BlackRain.run.xml) and press Run. The final two cases in [sortie.test.js](sortie.test.js) check crossing projectiles and the damage boost. The [report](docs/WebStorm-test-report.txt) includes the completion events from a second run using WebStorm’s Node reporter.

I used OpenAI Codex to help write code, tests, documentation and the video capture. I used JetBrains WebStorm for test development and execution. I used neither JetBrains Air nor Junie. The offshore platform is generated artwork. The aircraft, weapon models and game audio come from code.

[Station verification](docs/TESTING.md) · [Watch the game](https://youtu.be/f_Kmg52i2l8)
