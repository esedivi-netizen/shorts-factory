"""Reusable footballer motion + sound recipes (studied from the football references).
Times are seconds ({"t": s} anchors). Every helper returns actor acts, ball kicks and SFX together, so feet, ball and
sound can never drift apart."""
import math

def _dir(p0, p1):
    dx, dz = p1[0] - p0[0], p1[1] - p0[1]; L = math.hypot(dx, dz) or 1e-6
    return dx / L, dz / L, round(math.degrees(math.atan2(dx, dz))) % 360, L

def dribble(t0, p0, p1, secs, touches=None, lead=0.55, gait="dribble"):
    """Close control: crouched bent-knee gait, a touch every 2 steps (about 0.45 s), the ball always `lead` m ahead of the
    boot on the run line. Returns (acts, kicks, sfx, face, ball_end)."""
    ux, uz, face, L = _dir(p0, p1)
    n = touches or max(2, round(secs / 0.45)); dt = secs / n
    pos = lambda u: (p0[0] + (p1[0] - p0[0]) * u, p0[1] + (p1[1] - p0[1]) * u)
    kicks, sfx = [], []
    for k in range(n):
        t = round(t0 + k * dt, 3); x, z = pos(min(1.0, (k + 1) / n + 0.1))
        kicks.append({"at": {"t": t}, "to": [round(x + ux * lead, 2), 0.11, round(z + uz * lead, 2)], "dur": max(8, round(dt * 33))})
        sfx.append({"at": {"t": t}, "name": "ball_kick", "gain": -27, "args": {"hard": 0.15}})   # soft boot-on-ball tap
    sfx.append({"at": {"t": t0}, "name": "footsteps", "gain": -30})
    acts = [{"at": {"t": t0}, "move": {"to": list(p1), "dur": secs, "gait": gait, "face": face}}]
    return acts, kicks, sfx, face, [round(p1[0] + ux * lead, 2), round(p1[1] + uz * lead, 2)]

def strike(t, ball_from, to, power=1.0, arc=0.2, curve=0.0, net=False):
    """Shot / long pass: the kick pose starts 5 frames early (wind-up), the boot meets the ball on `t`, whoosh as it flies.
    The kicker should stand about 0.55 m behind the ball and face the target. Returns (act, kick, sfx, face)."""
    _, _, face, L = _dir(ball_from, (to[0], to[2]))
    dur = max(10, round(L / (22 * power) * 30))
    act = {"at": {"t": round(t - 5 / 30, 3)}, "kick": {"dur": 10}}
    kick = {"at": {"t": t}, "to": list(to), "dur": dur, "arc": arc, "curve": curve, **({"net": True} if net else {})}
    sfx = [{"at": {"t": t}, "name": "ball_kick", "gain": -16, "args": {"hard": min(1.0, 0.5 * power)}},
           {"at": {"t": t + 0.03}, "name": "whoosh", "gain": -26}]
    if net: sfx += [{"at": {"t": t + dur / 30}, "name": "net_swish", "gain": -18}, {"at": {"t": t + dur / 30 + 0.05}, "name": "roar", "gain": -14}]
    return act, kick, sfx, face

def keepy_ups(t0, spot, n=3, gap=0.42, height=0.7):
    """Idle ball play (players are never still): n juggles on the same spot. Returns (acts, kicks, sfx)."""
    acts, kicks, sfx = [], [], []
    for i in range(n):
        t = round(t0 + i * gap, 3)
        acts.append({"at": {"t": round(t - 4 / 30, 3)}, "kick": {"dur": 7}})
        kicks.append({"at": {"t": t}, "to": [spot[0], 0.11, spot[1]], "dur": round(gap * 30), "arc": height})
        sfx.append({"at": {"t": t}, "name": "ball_kick", "gain": -28, "args": {"hard": 0.15}})
    return acts, kicks, sfx

def tackle_slide(t, p0, p1):
    """Defender: jockey (wide low stance) then a sliding run; thud plus a crowd gasp on contact."""
    _, _, face, _ = _dir(p0, p1)
    return ([{"at": {"t": t - 0.6}, "pose": "jockey"}, {"at": {"t": t}, "move": {"to": list(p1), "dur": 0.35, "gait": "run", "face": face}}],
            [{"at": {"t": t + 0.35}, "name": "impact", "gain": -18}, {"at": {"t": t + 0.4}, "name": "gasp", "gain": -20}])
