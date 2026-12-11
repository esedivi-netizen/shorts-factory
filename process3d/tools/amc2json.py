"""CMU ASF/AMC motion capture -> JSON of joint world positions (metres, Y up) at 30 fps.
usage: python3 amc2json.py subject.asf motion.amc out.json
Joints exported: root + the END point of every ASF bone (e.g. lfemur end = left knee)."""
import sys, json, numpy as np

def rot(ax, a):
    c, s = np.cos(a), np.sin(a)
    return {'x': np.array([[1, 0, 0], [0, c, -s], [0, s, c]]), 'y': np.array([[c, 0, s], [0, 1, 0], [-s, 0, c]]), 'z': np.array([[c, -s, 0], [s, c, 0], [0, 0, 1]])}[ax]

def euler(vals, order='xyz'):   # static XYZ: R = Rz Ry Rx
    R = np.eye(3)
    for ax, v in zip(order, vals): R = rot(ax, v) @ R
    return R

def parse_asf(path):
    L = [l.strip() for l in open(path)]
    bones, hier, i, units = {}, {}, 0, 1.0
    root_axis = 'XYZ'
    while i < len(L):
        if L[i].startswith(':units'):
            i += 1
            while not L[i].startswith(':'):
                if L[i].startswith('length'): units = float(L[i].split()[1])
                i += 1
            continue
        if L[i] == 'begin' and bones is not None and ':bonedata' in L[i - 1:i] or (L[i] == 'begin' and not hier and any(x.startswith('id') for x in L[i:i + 3])):
            b = {}; i += 1
            while L[i] != 'end':
                p = L[i].split()
                if p[0] == 'name': b['name'] = p[1]
                elif p[0] == 'direction': b['dir'] = np.array(list(map(float, p[1:4])))
                elif p[0] == 'length': b['len'] = float(p[1])
                elif p[0] == 'axis': b['axis'] = np.deg2rad(list(map(float, p[1:4])))
                elif p[0] == 'dof': b['dof'] = p[1:]
                i += 1
            b.setdefault('dof', [])
            bones[b['name']] = b; i += 1; continue
        if L[i].startswith(':hierarchy'):
            i += 2
            while L[i] != 'end':
                p = L[i].split(); hier[p[0]] = p[1:]; i += 1
        i += 1
    return bones, hier, units

def main(asf, amc, out):
    bones, hier, units = parse_asf(asf)
    scale = (1.0 / units) * 0.0254   # CMU: length units of 0.45 -> inches -> metres
    for b in bones.values():
        b['C'] = euler(b['axis']); b['Ci'] = b['C'].T
    frames, cur = [], None
    for l in open(amc):
        l = l.strip()
        if not l or l[0] in '#:': continue
        p = l.split()
        if len(p) == 1 and p[0].isdigit():
            cur = {}; frames.append(cur); continue
        cur[p[0]] = list(map(float, p[1:]))
    outf = []
    for f in frames[::4]:   # 120 -> 30 fps
        r = f['root']; pos = {'root': np.array(r[:3]) * scale}; R = {'root': euler(np.deg2rad(r[3:6]))}
        stack = ['root']
        while stack:
            pa = stack.pop()
            for ch in hier.get(pa, []):
                b = bones[ch]; vals = f.get(ch, []); ang = [0, 0, 0]
                for d, v in zip(b['dof'], vals): ang['xyz'.index(d[1])] = np.deg2rad(v)
                M = euler(ang)
                R[ch] = R[pa] @ b['C'] @ M @ b['Ci']
                start = pos[pa] if pa == 'root' or pa not in bones else pos[pa]
                pos[ch] = start + R[ch] @ (b['dir'] * b['len'] * scale)
                stack.append(ch)
        outf.append({k: [round(float(x), 4) for x in v] for k, v in pos.items()})
    json.dump({'fps': 30, 'frames': outf}, open(out, 'w'))
    print(out, len(outf), 'frames', 'hip height', outf[0]['root'][1])

main(*sys.argv[1:4])
