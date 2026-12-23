# Black Rain in JetBrains WebStorm · Two pistols, two paths

A tracer can look convincing even when it follows the wrong barrel. I wanted to know what happened if you shot across the screen and flicked back before the first round landed.

At trigger time, the camera projects the active muzzle into view. The simulation saves the shot’s starting point, velocity and damage. The renderer then draws that trajectory. A miss stays a miss even if the player moves the cursor back over the drone.

![An airborne tracer from the left pistol](docs/Dual.jpg)

## What the first 25 tests missed

The first run in **JetBrains WebStorm** passed all 25 tests. One test checked that the pistols fired in turn. Both shots could still have left the same barrel and that test would have passed.

I added two regression tests in WebStorm and ran them with the same configuration.

| Player action | What the test checks |
| --- | --- |
| Fire left, flick right, fire again | Both rounds are in flight at once. Each leaves its own muzzle and keeps its original destination across four screen shapes. |
| Fire just before double damage expires | The airborne round keeps its bonus. The next shot deals normal damage. |

Both tests passed when I reran the station configuration inside WebStorm, bringing the total to 27. The browser checks then tested what the simulation alone couldn’t show, including whether a quick scoped click between frames produced exactly one shot.

## Reproduce the checks

Open this project in **WebStorm** with Node.js 20 or later. Select [Black Rain - station checks](.run/BlackRain.run.xml) and press Run. The final two cases in [sortie.test.js](sortie.test.js) check crossing projectiles and the damage boost. The [report](docs/WebStorm-test-report.txt) includes the completion events from a second run using WebStorm’s Node reporter.

Development included AI assistance with code, tests, documentation and gameplay capture. The offshore platform is generated artwork. The aircraft, weapon models and game audio come from code.

[Station verification](docs/TESTING.md) · [Watch the game](https://youtu.be/f_Kmg52i2l8)
