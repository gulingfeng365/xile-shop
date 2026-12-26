# Run through check340.py with SITE set to the unpacked R346 world.
# Retain validated old locations and survey only invalidated bays.
rows=[p.evaluate('i=>lab.depot347(i)',i) for i in range(63)]
assert all(row and len(row)==5 and all(type(x) is int for x in row) for row in rows)
out=root/'site'/'city2d-depot-aprons.js'
out.write_text('// R347 rebuilt from R346 after road widening. Keep live hull and footway checks.\nexport const depotAprons='+json.dumps(rows,separators=(',',':'))+';\n')
