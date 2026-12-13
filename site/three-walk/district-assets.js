import {GLTFLoader} from './vendor/loaders/GLTFLoader.js';

// A pack can be withheld without removing a fallback from the base scene.
const packs = {
  canopy: ['Ginkgo_Boughs','Ginkgo_Sprays'],
  facades: ['PostFrontAndReturn','ArchiveFrontAndReturn','TelecomFrontAndReturn','CivicFrontAndReturn'],
  props: ['Yinxing_Ash','Yinxing_Enamel','Yinxing_Brass','Yinxing_Ceramic','Yinxing_Leaves','Yinxing_Blossom','Yinxing_Iron'],
};

const counts = {canopy:[2,2],facades:[12,8],props:[7,2]};

function validate(key, model) {
  let meshes = 0, textured = 0;
  model.traverse(o => {
    if (!o.isMesh) return;
    if (!o.geometry.attributes.position?.count) throw Error('Empty district mesh');
    meshes++;
    if (o.material.map?.image) textured++;
  });
  const [meshCount,textureCount] = counts[key];
  if (meshes !== meshCount || textured !== textureCount ||
      !packs[key].every(name => model.getObjectByName(name))) {
    throw Error('Incomplete district pack');
  }
}

function release(root) {
  const resources = new Set();
  root.traverse(item => {
    if (!item.isMesh) return;
    resources.add(item.geometry);
    for (const mat of [item.material].flat()) {
      resources.add(mat);
      for (const value of Object.values(mat)) if (value?.isTexture) resources.add(value);
    }
  });
  for (const resource of resources) resource.dispose();
}

// Keep the old seeded order and colours for planters and unconverted trees.
function replaceCrowns(locations, ranges, cores, leaves) {
  const covered = new Set(locations.map(([x,z]) => x+','+z));
  const keep = ranges.map(r => !covered.has(r.x+','+r.z));
  if (!covered.size || keep.filter(v => !v).length !== covered.size) {
    throw Error('Tree positions do not match this street');
  }
  function compact(mesh, key) {
    let count = 0;
    for (let i=0; i<ranges.length; ++i) {
      if (!keep[i]) continue;
      const start = ranges[i][key], end = ranges[i+1]?.[key] ?? mesh.count;
      for (const attr of [mesh.instanceMatrix,mesh.instanceColor]) {
        const n = attr.itemSize;
        attr.array.copyWithin(n*count,n*start,n*end);
      }
      count += end-start;
    }
    mesh.count = count;
    mesh.instanceMatrix.needsUpdate = mesh.instanceColor.needsUpdate = true;
    mesh.computeBoundingSphere();
  }
  compact(cores,'core');
  compact(leaves,'leaf');
}

export function mountDistrict({scene,canvas,ranges,cores,leaves,redraw}) {
  let active = true;
  const ready = [];
  const loader = new GLTFLoader();
  async function install(key) {
    let model;
    try {
      const url = new URL('./assets/xile-'+key+'.glb?v=street-r2',import.meta.url);
      model = (await loader.loadAsync(url.href)).scene;
      if (!active) return release(model);
      validate(key,model);
      if (key==='canopy') {
        model.traverse(o => {
          if (o.isMesh) o.castShadow = o.receiveShadow = true;
        });
        replaceCrowns(model.userData.replacedCrowns,ranges,cores,leaves);
      }
      scene.add(model);
    } catch (err) {
      if (model) release(model);
      if (active) console.warn('Retaining the original street for '+key,err);
      return;
    }
    ready.push(key);
    canvas.dataset.district = ready.sort().join(',');
    redraw();
  }
  for (const key of Object.keys(packs)) install(key);
  return () => {
    active = false;
    delete canvas.dataset.district;
    // Mounted meshes belong to the existing scene disposer.
  };
}
