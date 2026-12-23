# Verification record

Windows desktop · Chrome with WebGL 2 · local build · 23 December 2026

| Check | Observed result |
| --- | --- |
| Node rules suite | 27 passed. Includes 500 ideal-input runs across four viewport shapes and every combination of mission, pilot role and weapon. |
| JetBrains WebStorm 2026.3.2 | The IDE reported 27 tests passed for Black Rain - station checks. A second run with its bundled Node reporter produced [these 27 completion events](WebStorm-test-report.txt). Machine-specific paths were omitted. |
| Offline browser round | 16,246 points, 11 drones, five perfect saves, five armor plates remaining, 28.38 simulated seconds. |
| Closest save | Both result displays showed 583 ms before impact. Reduced-motion mode holds a still frame. |
| Weapon controls | Quick clicks with and without the scope, moving the pointer after firing, alternating barrels, switching magazines, launching a rocket and starting each new booth round with the rifle. |
| Persistence and isolation | Two ranked runs persisted through reload. A campaign start and two-player draw did not add ranked scores. |
| Additional booth cycles | 40 handoffs in one browser session. 30 completed losses, ten abandoned starts. Top score retained, seven rows kept and WebGL context still active. |
| Browser errors and network | The offline test observed no page errors, console errors or external HTTP requests. |

## Method

In a separate run with native browser timing, `node realtime.cjs` used a 1280 × 720 player window and a second spectator window. The simulated player cleared the gunship in 34.96 seconds with 12 drone kills, 7 interceptions and 14,548 points. The two windows agreed on the score and the 1,175 ms replay label. The test observed the automatic return home and verified five plates, a full magazine, zero score and the rifle on the next start. The input was automated.

`booth.cjs` creates a temporary browser profile and begins with the network disabled. It launches the real standalone HTML and opens a separate spectator window. The test controls the animation clock and supplies synthetic mouse and keyboard input. Scores are calculated by the same code used by visitors. An extended run uses a smaller viewport to accelerate handoffs.

The two plays in the gameplay video are separate scripted demonstrations. Their scores differ from the regression test. No demonstration result is shipped on a fresh leaderboard.

## Limits

These checks establish behavior under controlled conditions. They do not establish a frame rate on venue hardware, a human win rate or reliability over a full day. The audience view requires a browser with BroadcastChannel and local storage for persistent scores. Automated layout checks at 390 × 844 and 844 × 390 are viewport tests, not tests on a physical phone. Desktop landscape is preferred.
