results=p.evaluate('''async()=>{
 const {streetscape:prior}=await import('/world63-assets/compare-orbit.js');
 return lab.compare(prior)
}''')
print(results)
assert all(r[2]==0 for r in results)
assert sum(r[0] for r in results)>sum(r[1] for r in results)
