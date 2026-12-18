# G102 station drawer: opt-in local quote-only composition

Parent 2e4afcb preserves the existing formal-shaped read-only station preview.
The two unchanged isolated modules are copied from cd41af9/a0ab644. None is
imported into a production router. The public drawer can only show the true
route, unavailable official sale, and the original 01 check-in, which is free
in the current trial and is not a ticket purchase.

Only a loopback document at 127.0.0.1 and an explicitly supplied
`isolated-g102-quote-only` mode can ask the development relay. It displays an
isolated quote button only after a registered schedule, coach seat source and
fare policy agree with the same actual route and dual-phase clock. Clicking
revalidates the source and calls the original quote path, never purchase. A
stale price/seat source fails closed. The legacy production call site does
not pass an isolated mode; the standalone relay also rejects non-loopback.

```
CITY_NATIONAL=1 node --test tools/r136-g102-station-quote-only.test.mjs
```

The test exercises the real DOM-rendering function with a DOM test double,
real Request/Response handlers, real route modules and memory SQLite. It
does not establish a Chromium or official website ride or buy any tickets.
Production still needs approved published departure and stock sources,
fare/refund policy and genuine website acceptance.
