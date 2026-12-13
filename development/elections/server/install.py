"""Insert the dedicated elections endpoint into a COPY of the M39 Pages bundle."""
import hashlib, pathlib, sys
base = 'c25bd208620198661495c8ff5ea6b4e7cdced87b16c235dfeab17ead4f21efdf'
root = pathlib.Path(__file__).resolve().parent
path = pathlib.Path(sys.argv[1]).resolve() / '_worker.js'
source = path.read_bytes()
js = (root / 'elections.js').read_bytes()
marker = b'// api/assembly.js'
route = b'  { routePath: "/api/assembly", mountPath: "/api", method: "GET",'
routes = b'  { routePath: "/api/elections", mountPath: "/api", method: "", middlewares: [], modules: [civicElectionEndpoint] },\n'
if js in source and routes in source:
    assert hashlib.sha256(source.replace(js+b'\n',b'',1).replace(routes,b'',1)).hexdigest()==base
    print('M40: installed, verified unchanged base',hashlib.sha256(source).hexdigest())
    sys.exit(0)
if hashlib.sha256(source).hexdigest()!=base or source.count(marker)!=1 or source.count(route)!=1:
    raise SystemExit('Expected clean M39 base Worker; refusing to overwrite a newer composite or unknown Worker')
new = source.replace(marker, js+b'\n'+marker,1).replace(route,routes+route,1)
if new.replace(js+b'\n',b'',1).replace(routes,b'',1)!=source: raise SystemExit('splice roundtrip failed')
path.write_bytes(new)
print('M40: additive election Worker',hashlib.sha256(path.read_bytes()).hexdigest())
