"""Verify the four production asset contracts without depending on Blender or a GPU."""

import json
import struct
from pathlib import Path

HERE = Path(__file__).resolve().parent
ASSETS = HERE.parents[1] / "site" / "three-walk" / "assets" / "grip"


def expected_names(key):
    # The node names in 57f34ff are stable even if Blender's automatic suffixes change.
    suffix = {"tea": "", "noodles": ".001", "soda": ".002", "unsweetened-oolong": ".003"}[key]
    names = {key, *[name + suffix for name in ("Twill", "Rib", "Knit", "Nail")]}
    if key == "noodles":
        names |= {"Warm skin.039", "Warm skin.040", "Ceramic", "Broth", "Strand", "Scallion", "Yolk"}
        names.update(f"Strand.{i:03d}" for i in range(1, 22))
    else:
        names.add("Warm skin.067" if key == "tea" else "Warm skin.068")
        if key == "unsweetened-oolong":
            names |= {"Roasted tea", "Cap"}
        else:
            names |= {"Alloy" + suffix, "Recess" + suffix}
    return names


def check(key):
    data = (ASSETS / (key + ".glb")).read_bytes()
    magic, version, size, length, tag = struct.unpack_from("<4sIII4s", data)
    assert (magic, version, size, tag) == (b"glTF", 2, len(data), b"JSON")
    gltf = json.loads(data[20 : 20 + length])
    bin_length, bin_tag = struct.unpack_from("<I4s", data, 20 + length)
    payload = data[28 + length :]
    assert bin_length == len(payload) and bin_tag == b"BIN\0"
    assert len(gltf["buffers"]) == 1 and "uri" not in gltf["buffers"][0]
    assert not gltf.get("animations") and not gltf.get("extensionsRequired")
    names = [node["name"] for node in gltf["nodes"]]
    assert len(names) == len(set(names)) and set(names) == expected_names(key), names
    (img,) = gltf["images"]
    assert "uri" not in img and img["mimeType"] == "image/png"
    view = gltf["bufferViews"][img["bufferView"]]
    start = view.get("byteOffset", 0)
    assert payload[start : start + view["byteLength"]] == (HERE / (key + ".png")).read_bytes()
    triangles = sum(
        gltf["accessors"][primitive["indices"]]["count"] // 3
        for mesh in gltf["meshes"]
        for primitive in mesh["primitives"]
    )
    print(key, size, "bytes", len(names), "nodes", triangles, "triangles, label embedded")


if __name__ == "__main__":
    for item in ["tea", "soda", "noodles", "unsweetened-oolong"]:
        check(item)
