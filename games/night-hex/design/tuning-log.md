# Tuning journal

Goal: minutes between 4 and 7

| # | Change | Result | Verdict | Why |
|---|---|---|---|---|
| 0 | start | minutes 3.19, won 1, maxIdle 35.6, errors 0 | kept |  |
| 1 | liftTime: 4 → 5 | minutes 3.21, won 1, maxIdle 35.5, errors 0 | kept | the night is short: lifting a piece should take long enough to be scary |
| 2 | fleeTime: 30 → 20 | minutes 5.73, won 1, maxIdle 33.6, errors 0 | kept | frightened guards came back too late: the way stays clear for too long |
