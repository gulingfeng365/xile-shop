"""Expose the official political catalog from the homepage's first civics row."""
from pathlib import Path
import sys
r=Path(sys.argv[1]); f=r/'index.html';s=f.read_text()
assert (r/'political-npc.html').is_file()
a='<nav class="district-civic" aria-label="市政入口">'
assert s.count(a)==1
b='<a href="/political-npc">政治 NPC 名册</a>'
assert b not in s
s=s.replace(a,a+b,1)
if '<a href="/assembly">议会表决</a>' in s:
 s=s.replace('<a href="/assembly">议会表决</a>','<a href="/assembly">议会入口</a>',1)
f.write_text(s)
