"""Give the static fighter model a skeleton and skin weights.

    pip install numpy scipy trimesh pillow
    python3 tools/rig.py source.glb assets

Writes assets/fighter.glb (mesh, bones, weights) and assets/fighter.jpg (its colours).
Joints are hand-placed in the model's own units: +x is his left, +y up, +z forward.
"""
import io, json, struct, sys
import numpy as np
import trimesh
from PIL import Image
from scipy import ndimage
from scipy.sparse import coo_matrix, diags
from scipy.sparse.csgraph import dijkstra
from scipy.spatial import cKDTree

# name: (parent, joint, end of the bone's influence, thickness of the body around it)
BONES = {
    'hips':   (None,     (.13, .28, .02),   (.15, .36, .03),   .150),
    'spine':  ('hips',   (.155, .37, .04),  (.175, .44, .06),  .110),
    'chest':  ('spine',  (.18, .46, .075),  (.18, .53, .09),   .085),
    'neck':   ('chest',  (.18, .55, .10),   (.185, .59, .11),  .060),
    'head':   ('neck',   (.185, .60, .12),  (.19, .76, .18),   .120),
    'earL':   ('head',   (.31, .73, .13),   (.42, .93, .11),   .055),
    'earR':   ('head',   (.06, .73, .13),   (-.05, .93, .11),  .055),
    'armL':   ('chest',  (.265, .485, .075), (.40, .395, .11), .050),
    'foreL':  ('armL',   (.405, .39, .115), (.40, .43, .185),  .060),
    'handL':  ('foreL',  (.40, .435, .19),  (.37, .48, .25),   .075),
    'armR':   ('chest',  (.09, .485, .075), (-.06, .42, .115), .050),
    'foreR':  ('armR',   (-.07, .42, .12),  (-.11, .455, .18), .060),
    'handR':  ('foreR',  (-.11, .46, .185), (-.08, .54, .24),  .075),
    'legL':   ('hips',   (.285, .285, .035), (.315, .21, .055), .095),
    'shinL':  ('legL',   (.315, .20, .06),  (.30, .13, -.01),  .055),
    'footL':  ('shinL',  (.30, .115, -.015), (.42, .04, .14),  .070),
    'legR':   ('hips',   (-.01, .285, .08), (-.065, .21, .125), .095),
    'shinR':  ('legR',   (-.07, .20, .13),  (-.105, .13, .07), .055),
    'footR':  ('shinR',  (-.11, .115, .065), (-.16, .04, .24), .070),
    'tail1':  ('hips',   (.05, .26, -.09),  (-.05, .235, -.17), .110),
    'tail2':  ('tail1',  (-.06, .23, -.18), (-.15, .23, -.23), .100),
    'tail3':  ('tail2',  (-.16, .23, -.235), (-.25, .25, -.26), .090),
    'tail4':  ('tail3',  (-.26, .255, -.265), (-.34, .295, -.28), .080),
    'tail5':  ('tail4',  (-.35, .30, -.285), (-.47, .45, -.30), .070),
}
NAMES = list(BONES)
VOXEL = 1 / 160
SMOOTHING = 28


def solid(mesh):
    pts = trimesh.sample.sample_surface(mesh, 1_500_000, seed=1)[0]
    origin = mesh.bounds[0] - 3 * VOXEL
    grid = np.zeros(np.ceil((mesh.bounds[1] - origin) / VOXEL).astype(int) + 4, bool)
    grid[tuple(((pts - origin) / VOXEL).astype(int).T)] = True
    return ndimage.binary_fill_holes(grid), origin


def bone_distances(grid, origin, verts):
    """Shortest path inside the body from every vertex to every bone."""
    cells = np.argwhere(grid)
    index = -np.ones(grid.shape, int)
    index[tuple(cells.T)] = np.arange(len(cells))
    rows, cols, cost = [], [], []
    steps = [(x, y, z) for x in (-1, 0, 1) for y in (-1, 0, 1) for z in (-1, 0, 1) if (x, y, z) > (0, 0, 0)]
    for s in steps:
        other = index[tuple((cells + s).T)]  # the grid is padded, so this never wraps
        ok = other >= 0
        rows.append(np.nonzero(ok)[0]); cols.append(other[ok])
        cost.append(np.full(ok.sum(), np.linalg.norm(s) * VOXEL))
    n = len(cells)
    graph = coo_matrix((np.concatenate(cost), (np.concatenate(rows), np.concatenate(cols))), shape=(n, n)).tocsr()
    centres = origin + (cells + .5) * VOXEL
    tree = cKDTree(centres)
    at = tree.query(verts)[1]
    out = np.zeros((len(verts), len(NAMES)))
    for b, (_, a, e, _r) in enumerate(BONES.values()):
        seeds = np.unique(tree.query(np.linspace(a, e, 24))[1])
        out[:, b] = dijkstra(graph, directed=False, indices=seeds, min_only=True)[at]
    return out


def main(source, out):
    raw = trimesh.load(source, force='mesh', process=False)
    skin = raw.copy()
    skin.merge_vertices(merge_tex=True, merge_norm=True)
    grid, origin = solid(skin)
    dist = bone_distances(grid, origin, skin.vertices)

    # Each vertex belongs to its nearest bone, then ownership is blurred along the surface.
    owner = np.argmin(dist / np.array([b[3] for b in BONES.values()]), axis=1)
    w = np.eye(len(NAMES))[owner]
    e = skin.edges_unique
    n = len(skin.vertices)
    adj = coo_matrix((np.ones(2 * len(e)), (np.r_[e[:, 0], e[:, 1]], np.r_[e[:, 1], e[:, 0]])), shape=(n, n)).tocsr()
    blur = diags(1 / np.maximum(1, np.asarray(adj.sum(1)).ravel())) @ adj
    for _ in range(SMOOTHING):
        w = .4 * w + .6 * (blur @ w)

    w = w[cKDTree(skin.vertices).query(raw.vertices)[1]]
    joints = np.argsort(-w, axis=1)[:, :4]
    weights = np.take_along_axis(w, joints, 1)
    weights = np.round(weights / weights.sum(1, keepdims=True) * 255).astype(int)
    weights[:, 0] += 255 - weights.sum(1)
    joints[weights == 0] = 0

    joint_at = {k: np.array(v[1]) for k, v in BONES.items()}
    inverse = np.tile(np.eye(4), (len(NAMES), 1, 1))
    for i, k in enumerate(NAMES):
        inverse[i, :3, 3] = -joint_at[k]
    uv = np.array(raw.visual.uv); uv[:, 1] = 1 - uv[:, 1]  # trimesh flips v on load
    chunks, views, accessors = b'', [], []

    def add(a, kind, comp, target=None, **extra):
        nonlocal chunks
        data = a.tobytes()
        views.append({'buffer': 0, 'byteOffset': len(chunks), 'byteLength': len(data), **({'target': target} if target else {})})
        chunks += data + b'\0' * (-len(data) % 4)
        accessors.append({'bufferView': len(views) - 1, 'componentType': comp, 'count': len(a), 'type': kind, **extra})
        return len(accessors) - 1

    v = np.array(raw.vertices, '<f4')
    attributes = {
        'POSITION': add(v, 'VEC3', 5126, 34962, min=v.min(0).tolist(), max=v.max(0).tolist()),
        'NORMAL': add(np.array(raw.vertex_normals, '<f4'), 'VEC3', 5126, 34962),
        'TEXCOORD_0': add(uv.astype('<f4'), 'VEC2', 5126, 34962),
        'JOINTS_0': add(joints.astype('u1'), 'VEC4', 5121, 34962),
        'WEIGHTS_0': add(weights.astype('u1'), 'VEC4', 5121, 34962, normalized=True),
    }
    indices = add(np.array(raw.faces).ravel().astype('<u2'), 'SCALAR', 5123, 34963)
    ibm = add(inverse.transpose(0, 2, 1).astype('<f4'), 'MAT4', 5126)
    nodes = [{'name': k, 'translation': (joint_at[k] - (joint_at[p] if p else 0)).round(5).tolist(),
              **({'children': kids} if (kids := [i for i, c in enumerate(NAMES) if BONES[c][0] == k]) else {})}
             for k, (p, *_) in BONES.items()]
    nodes += [{'name': 'body', 'mesh': 0, 'skin': 0}]
    doc = {'asset': {'version': '2.0'}, 'scene': 0, 'scenes': [{'nodes': [0, len(NAMES)]}], 'nodes': nodes,
           'meshes': [{'primitives': [{'attributes': attributes, 'indices': indices}]}],
           'skins': [{'joints': list(range(len(NAMES))), 'inverseBindMatrices': ibm, 'skeleton': 0}],
           'buffers': [{'byteLength': len(chunks)}], 'bufferViews': views, 'accessors': accessors}
    text = json.dumps(doc, separators=(',', ':')).encode()
    text += b' ' * (-len(text) % 4)
    with open(f'{out}/fighter.glb', 'wb') as f:
        f.write(struct.pack('<4sII', b'glTF', 2, 28 + len(text) + len(chunks)))
        f.write(struct.pack('<I4s', len(text), b'JSON') + text + struct.pack('<I4s', len(chunks), b'BIN\0') + chunks)

    data = open(source, 'rb').read()
    head = struct.unpack('<I', data[12:16])[0]
    src = json.loads(data[20:20 + head])
    view = src['bufferViews'][src['images'][0]['bufferView']]
    start = 28 + head + view.get('byteOffset', 0)
    Image.open(io.BytesIO(data[start:start + view['byteLength']])).convert('RGB').resize((1024, 1024), Image.LANCZOS).save(f'{out}/fighter.jpg', quality=90)
    print({k: int((owner == i).sum()) for i, k in enumerate(NAMES)})


if __name__ == '__main__':
    main(*sys.argv[1:3])
