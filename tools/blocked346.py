a=p.evaluate('lab.blocked346()')
print(a,flush=True)
assert a[0]=='paused-at-stop' and '总统府·中心东行' in a[1] and '米' in a[1] and '未确认可走' in a[1] and not a[2]
p.get_by_text('查找剩余步行路线',exact=True).click()
p.wait_for_function('lab.hold()[0]==="paused-at-stop"')
assert p.evaluate('lab.hold()')==a
