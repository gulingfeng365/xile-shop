# R136 Metro 2: next direction across a missing clock sample

If the real confirmed one-leg Metro 2 ride loses its running clock, the
original scheduled renderer freezes the last visible message (even “车门
即将关闭”). Keep the original directional pair, but replace that stale frame
with “运行位置待同步” when the same live ID, direction, times and generation
are still present and there is no matching arrival receipt. Resume original
time-dependent display when a valid frame returns. This feature is only
status text; it never advances a clock, moves a passenger, issues a request,
or changes arrival/disembark rules. The distinct late arrival receipt and
last-segment exit work remain intact as separate development candidates.

```sh
CITY_NATIONAL=1 node --test tools/r136-metro2-missing-clock-caption.test.mjs
```

Actual service samples from both original stations and the real RAF
decision branch ran under Node with DOM and clock boundary doubles.
Generation/ID mismatch and a matching arrival do not receive a new
missing-motion caption. No full Chromium or official session was tested.
