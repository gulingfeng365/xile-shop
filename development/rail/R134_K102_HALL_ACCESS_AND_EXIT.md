# K102 two-direction hall & manual exit precheck

The actual R134 terminal map generates both 喜乐西站 and 松泽湖站,
with opposite K102 destinations. The existing 1F corridor survey from
the 通行问询台 can walk to 02 普铁检票口 and the original exit in both halls.
Standing at 01 cannot satisfy ordinary rail's gate; the opposite hall
also fails even with the same indoor model. 02 opens the ordinary rail
panel only; the harness never invokes any board action.

If transport/clock is unavailable, first close its panel using its
existing UI, then keep on the actual hall footway and use 出站. The
same existing branch returns to the street door of the hall occupied,
not the other route endpoint. The native harness exercises this
original exit branch once the ordinary map interaction is available;
it does not simulate a frozen modal, purchase or real server timeout.

`node --test tools/r134-k102-hall-access-and-exit.test.mjs`.
Native Node map geometry and extracted production hooks passed one
combined test. Isolated hall rendering/choice and path predicate, real
map nodes, no actual ride, browser, paid ticket or product changes.
No deployment.
