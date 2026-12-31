// For detached, privately decoded GLBs only. Live scenes own their resources.
export function release(root) {
  const resources = new Set();
  root.traverse(item => {
    if (!item.isMesh) return;
    resources.add(item.geometry);
    for (const mat of [item.material].flat()) {
      resources.add(mat);
      for (const value of Object.values(mat)) if (value?.isTexture) resources.add(value);
    }
  });
  for (const resource of resources) {
    if(resource.isTexture)resource.image?.close?.();
    resource.dispose();
  }
}
