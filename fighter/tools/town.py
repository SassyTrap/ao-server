"""Turn the town map into a fighting stage.   python3 tools/town.py map.glb assets/town

Moves the chosen street to the origin (fight lane along x, camera on +z), drops whatever would
stand between the camera and the fighters, and merges everything into one mesh per texture.
"""
import io, json, struct, sys
import numpy as np
from PIL import Image, ImageFile

ImageFile.LOAD_TRUNCATED_IMAGES = True  # the source file is cut short inside its last texture
LANE = (10.0, 0.0, 0.0)                 # map position that becomes the centre of the stage
GROUND = 'Terrain4'
TYPES = {5121: 'u1', 5123: '<u2', 5125: '<u4', 5126: '<f4'}
WIDTH = {'SCALAR': 1, 'VEC2': 2, 'VEC3': 3}

data = open(sys.argv[1], 'rb').read()
out = sys.argv[2]
size = struct.unpack('<I', data[12:16])[0]
doc = json.loads(data[20:20 + size])
blob = data[28 + size:]


def read(i):
    a = doc['accessors'][i]
    v = doc['bufferViews'][a['bufferView']]
    n, t = WIDTH[a['type']], np.dtype(TYPES[a['componentType']])
    start = v.get('byteOffset', 0) + a.get('byteOffset', 0)
    stride = v.get('byteStride', n * t.itemsize)
    rows = np.frombuffer(blob, 'u1', (a['count'] - 1) * stride + n * t.itemsize, start)
    index = np.arange(a['count'])[:, None] * stride + np.arange(n * t.itemsize)
    return rows[index].copy().view(t).reshape(a['count'], n)


def local(n):
    if 'matrix' in n:
        return np.array(n['matrix']).reshape(4, 4).T
    x, y, z, w = n.get('rotation', (0, 0, 0, 1))
    r = np.array([[1 - 2 * (y * y + z * z), 2 * (x * y - z * w), 2 * (x * z + y * w)],
                  [2 * (x * y + z * w), 1 - 2 * (x * x + z * z), 2 * (y * z - x * w)],
                  [2 * (x * z - y * w), 2 * (y * z + x * w), 1 - 2 * (x * x + y * y)]])
    m = np.eye(4)
    m[:3, :3] = r * np.array(n.get('scale', (1, 1, 1)))
    m[:3, 3] = n.get('translation', (0, 0, 0))
    return m


# Map axes to stage axes: the camera looks toward the map's -x, so its -z is screen right.
stage = np.array([[0, 0, -1, LANE[2]], [0, 1, 0, -LANE[1]], [1, 0, 0, -LANE[0]], [0, 0, 0, 1.]])
parts = {}


def walk(i, parent):
    n = doc['nodes'][i]
    m = parent @ local(n)
    for p in doc['meshes'][n['mesh']]['primitives'] if 'mesh' in n else []:
        pos = read(p['attributes']['POSITION']) @ m[:3, :3].T + m[:3, 3]
        nor = read(p['attributes']['NORMAL']) @ np.linalg.inv(m[:3, :3])
        nor /= np.maximum(1e-9, np.linalg.norm(nor, axis=1, keepdims=True))
        tri = read(p['indices']).reshape(-1, 3).astype(int)
        if np.linalg.det(m[:3, :3]) < 0:
            tri = tri[:, ::-1]
        if not doc['materials'][p['material']]['name'].startswith(GROUND):
            tri = tri[pos[tri][:, :, 2].min(1) < -1.2]
            # A whole object standing in the lane goes, not just its front half.
            if len(tri) and pos[tri][:, :, 2].max() > -1.0 and np.ptp(pos[:, 0]) < 6:
                tri = tri[:0]
        if len(tri):
            used, tri = np.unique(tri, return_inverse=True)
            uv = read(p['attributes']['TEXCOORD_0'])[used]
            parts.setdefault(p['material'], []).append((pos[used], nor[used], uv, tri.reshape(-1, 3)))
    for c in n.get('children', []):
        walk(c, m)


for root in doc['scenes'][doc.get('scene', 0)]['nodes']:
    walk(root, stage)

chunks, views, accessors, prims, names = b'', [], [], [], []


def add(a, kind, comp, target, **extra):
    global chunks
    views.append({'buffer': 0, 'byteOffset': len(chunks), 'byteLength': a.nbytes, 'target': target})
    chunks += a.tobytes() + b'\0' * (-a.nbytes % 4)
    accessors.append({'bufferView': len(views) - 1, 'componentType': comp, 'count': len(a), 'type': kind, **extra})
    return len(accessors) - 1


for k, (mat, group) in enumerate(sorted(parts.items())):
    base = np.cumsum([0] + [len(g[0]) for g in group])
    pos, nor, uv = (np.concatenate([g[i] for g in group]).astype('<f4') for i in range(3))
    tri = np.concatenate([g[3] + b for g, b in zip(group, base)]).ravel().astype('<u2')
    assert len(pos) < 65536
    prims.append({'material': k, 'indices': add(tri, 'SCALAR', 5123, 34963), 'attributes': {
        'POSITION': add(pos, 'VEC3', 5126, 34962, min=pos.min(0).tolist(), max=pos.max(0).tolist()),
        'NORMAL': add(nor, 'VEC3', 5126, 34962), 'TEXCOORD_0': add(uv, 'VEC2', 5126, 34962)}})
    src = doc['materials'][mat]['pbrMetallicRoughness']['baseColorTexture']['index']
    v = doc['bufferViews'][doc['images'][doc['textures'][src]['source']]['bufferView']]
    Image.open(io.BytesIO(blob[v.get('byteOffset', 0):][:v['byteLength']])).convert('RGB').save(f'{out}/t{k}.jpg', quality=88)
    names.append({'name': f't{k}'})
    f = uv[:, 1] % 1
    print(f't{k}', doc['materials'][mat]['name'], 'tris', len(tri) // 3, 'v above .88:', round(float((f > .88).mean()), 2))

text = json.dumps({'asset': {'version': '2.0', 'copyright': 'Town Arena TDM Shooting Map by 00amza, CC-BY-4.0, modified'},
                   'scene': 0, 'scenes': [{'nodes': [0]}], 'nodes': [{'mesh': 0}], 'meshes': [{'primitives': prims}], 'materials': names,
                   'buffers': [{'byteLength': len(chunks)}], 'bufferViews': views, 'accessors': accessors}, separators=(',', ':')).encode()
text += b' ' * (-len(text) % 4)
with open(f'{out}/town.glb', 'wb') as f:
    f.write(struct.pack('<4sII', b'glTF', 2, 28 + len(text) + len(chunks)) + struct.pack('<I4s', len(text), b'JSON') + text)
    f.write(struct.pack('<I4s', len(chunks), b'BIN\0') + chunks)
