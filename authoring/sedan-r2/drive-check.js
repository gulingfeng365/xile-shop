// Evaluate inside the isolated /explore test. Sample a second GLTFLoader model
// through the actual binder without moving the parked model used for captures.
async () => {
  const T = await import('/three-walk/vendor/three.module.min.js');
  const {loadCar} = await import('/three-walk/parked-car.js');
  const {bindSedan, createDrive} = await import('/three-walk/drive.js');
  const car = await loadCar();
  const driver = createDrive(), {sync} = bindSedan(car, driver);
  const lights = [], pivots = [];
  car.traverse(node => {
    if (node.name.startsWith('Axle_')) pivots.push(node);
    if (node.name.startsWith('Shell_') && node.material?.name === 'Running Light')
      lights.push(node.material);
  });
  const require = (ok, message) => { if (!ok) throw Error(message); };
  require(pivots.length === 4 && lights.length > 0, 'Missing wheels or live rear lights');
  const wheels = pivots.map(axle => {
    const tyre = axle.children.find(o => o.material.name === 'Graphite Rubber');
    const caliper = axle.children.find(o => o.material.name === 'Chili Red');
    require(tyre && caliper, 'Wheel hierarchy');
    return {axle, tyre, caliper, rest:caliper.quaternion.clone(), start:tyre.quaternion.clone(),
      min: Infinity, max:-Infinity, parked:0};
  });
  const pos = new T.Vector3(), asphalt = .017;
  for (let n=0; n<=256; n++) {
    driver.car.roll = Math.PI*2*n/256;
    driver.car.steer = .505*Math.sin(driver.car.roll);
    driver.car.braking = n > 127 && n < 256;
    sync();
    car.updateMatrixWorld(true);
    require(lights.every(material => material.emissiveIntensity === (driver.car.braking?4.5:1)),
      'Brake intensity');
    for (const w of wheels) {
      const attr = w.tyre.geometry.attributes.position;
      let y = Infinity;
      for (let j=0; j<attr.count; j++)
        y = Math.min(y, pos.fromBufferAttribute(attr, j).applyMatrix4(w.tyre.matrixWorld).y);
      const gap = (y - asphalt)*1000;
      require(gap > .999 && gap < 1.42, 'Tire contact');
      if (!n) w.parked = gap;
      w.min = Math.min(w.min, gap);
      w.max = Math.max(w.max, gap);
      require(w.caliper.quaternion.angleTo(w.rest) < .0001, 'Rolling caliper');
      if (n === 64) {
        require(w.tyre.quaternion.angleTo(w.start) > 1.5, 'Stationary tire');
        require(w.axle.name.startsWith('Axle_F') ? Math.abs(w.axle.rotation.y)>.4 :
          Math.abs(w.axle.rotation.y)<.001,'Wrong steering axle');
      }
    }
  }
  return {
    roadY: asphalt, samples: 257, brakelights: lights.length, gapsMillimetres: wheels.map(
      ({axle, parked, min, max}) => ({name:axle.name, parked, min, max})),
  };
}
