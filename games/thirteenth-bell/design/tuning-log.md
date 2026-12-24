# Tuning journal

Goal: greedyFalls between 30 and 50

| # | Change | Result | Verdict | Why |
|---|---|---|---|---|
| 0 | start | greedyFalls 17.2, carefulLit 3.3, carefulFalls 1, timidLit 1, quiet 27, every 4.7, stuck 0, errors 0, mainPays 66 | kept |  |
| 1 | strokeSeconds: 22 → 18 | greedyFalls 24.4, carefulLit 2.6, carefulFalls 0.5, timidLit 0.57, quiet 27, every 4.6, stuck 0, errors 0, mainPays 52 | kept | the sea never presses a greedy one |
| 2 | emberFury: 0.1 → 0.16 | greedyFalls 24.5, carefulLit 2.52, carefulFalls 1, timidLit 0.57, quiet 27, every 4.6, stuck 0, errors 0, mainPays 50.5 | kept | a full lantern should be frightening |
| 3 | emberWeight: 0.065 → 0.09 | greedyFalls 24.5, carefulLit 2.35, carefulFalls 2, timidLit 0.5, quiet 27, every 4.7, stuck 0, errors 0, mainPays 47 | undone: no closer | a full lantern should be slow |
| 4 | surfaceAfter: 27 → 21 | greedyFalls 24.5, carefulLit 1.9, carefulFalls 1.5, timidLit 0.63, quiet 23.2, every 4.4, stuck 0, errors 0, mainPays 38 | undone: breaks the limit on carefulLit | more company on the way home |
| 5 | riseFrom: 9 → 8 | greedyFalls 24.2, carefulLit 2.52, carefulFalls 1, timidLit 0.57, quiet 27, every 4.6, stuck 0, errors 0, mainPays 50.5 | undone: no closer | the water arrives while a greedy one is still far |
| 6 | emberFury: 0.16 → 0.22 | greedyFalls 23.4, carefulLit 2.48, carefulFalls 1, timidLit 0.63, quiet 27, every 4.6, stuck 0, errors 0, mainPays 49.5 | undone: no closer | a full lantern should be frightening |
