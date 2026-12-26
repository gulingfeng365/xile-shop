# R513 combined candidate REJECTED — DO NOT DEPLOY

Actual R513 100% main `0c7ebda8a3ceccd4e3982db939610ed71f6d113f64576b833d24de5acaf83cf7` version 7cbfb589-0211-46e3-aaca-02c703069fb9. Candidate `ee823efb2aee6da480d703b5050dc452c60794ae69818a2c18d2581e9ffbec29` delta hash `876e0f17c379bffd92078d9f06c30470a424b59ee8662467f58116f0c116ccde` is **rejected**. 188 assets, 55 changed (3 behavior, 52 cache-only), 133 unchanged, 7 modules verified, 8 synthetic authenticated HTTP GET passed with unchanged balance100. Actual map replay failed ReferenceError constvalue is not defined (expected original helper text const value). Root cause identified: memory transport used line.strip() on chunked JSON input, stripping real spaces at 3000-character boundaries inside strings. Generator source and committed helper are unchanged; recompute from fresh baseline using line.rstrip('\\r\\n') only (or transmit space-escaped JSON), then run full combined replay, checking candidate helper source normalization. No rejected delta is saved as release payload. Do not use this hash. Separate #619 R512 and #622 R512 isolated successful evidence remain valid for those exact tests, not R513.

First failing stack:
```
s","/city2d-terminal.js","/city2d-traffic-clock.js","/city2d-traffic-desk.js","/city2d-traffic.js","/city2d-transit.js","/city2d-waypoint.js","/city2d-xuelin-bus.js","/city2d.js","/open-world.html"],"unchanged":133,"memoryOnly":true,"browserExecuted":false}
xilemem://after/site/city2d-journey-guide.js:469
  constvalue=road*8+2*reach;
            ^

ReferenceError: constvalue is not defined
    at localFootObstacleDetour (xilemem://after/site/city2d-journey-guide.js:469:13)
    at file:///workspace/scratch/8df309bc0a66/[eval1]:68:10
    at process.processTicksAndRejections (node:internal/process/task_queues:104:5)

Node.js v24.24.0

```
