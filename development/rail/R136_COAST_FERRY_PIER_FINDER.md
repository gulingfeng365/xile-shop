# R136: access to the real boarding point of the bounded Xiaogang ferry pilot

The nationwide named ferry rows remain catalogue entries. The existing
optional Xiaogang North Bay / East Bay pilot is a distinct free real
geometry path, conditionally exposed by the current role and running
world. No route, boat, berth, manifest, published timetable, price,
ticket, passenger receipt, or official acceptance is added by this patch.

The original Finder row continues to lead to the land entrance. The
registered pilot's verified original pier endpoint gets its own exact
walk-only result and quick entry. The new entry is shown only while the
local genuine coastal route and original scope are available and the
physical point is walkable. Selecting it rechecks both role and footpoint.
It never auto-boards even if public transport is selected. The separate
existing boarding button still requires an actual ship at port and a
fresh rendered berth frame.

```
CITY_NATIONAL=1 node --test tools/r136-coast-pier-finder.test.mjs
```

Native Node uses the existing national terrain and compiled ferry access
safety, both original ports, the exact Finder source callbacks and the
walking solver. Negative cases cover scope change, stopped admission and
a fake alternative endpoint. Browser, official actual operation, boarding
and movement while riding were not tested.
