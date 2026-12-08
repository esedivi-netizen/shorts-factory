# Episode: Why football scrapped the golden goal
# Times in seconds, matched to timings.json (Kokoro "am_michael" voiceover).

WATERMARK = "FOOTBALL FILES"
KEYWORDS = ["golden", "instantly", "1990", "1993", "penalt", "shootout", "luck", "game", "over",
            "euro", "2000", "96", "problem", "scared", "elimination", "silver", "2002", "2004",
            "scrapped", "today", "stop"]


def S(t0, t1, img, **k):
    return dict(t0=t0, t1=t1, img=img, **k)


SCENES = [
    S(0.00, 1.55, "img/s00.jpg", zoom=(1.18, 1.0), focus=(0.5, 0.45)),            # hook: 1990 goal
    S(1.55, 3.23, "img/s11.jpg", zoom=(1.0, 1.2), focus=(0.5, 0.5)),              # whistle
    S(3.23, 5.07, "img/s01.jpg", zoom=(1.0, 1.15), flash=True),                    # "golden goal"
    S(5.07, 7.40, "img/s02.jpg", zoom=(1.05, 1.15), pan=(0.15, 0)),               # Italia 90 stadium
    S(7.40, 10.30, "img/s03.jpg", zoom=(1.0, 1.1)),                                # Turin 1990 semi
    S(10.30, 12.30, "img/s07.jpg", zoom=(1.1, 1.0)),                               # fans
    S(12.30, 14.67, "img/s04.jpg", zoom=(1.0, 1.15), focus=(0.55, 0.5)),          # penalty = luck
    S(14.67, 16.90, "img/s08.jpg", zoom=(1.0, 1.12), pan=(-0.12, 0)),             # rule makers
    S(16.90, 19.33, "img/s09.jpg", zoom=(1.12, 1.0)),
    S(19.33, 22.00, "img/s10.jpg", zoom=(1.0, 1.12)),                              # extra time
    S(22.00, 24.40, "img/s00.jpg", zoom=(1.0, 1.25), focus=(0.5, 0.6)),           # first to score
    S(24.40, 25.59, "img/s11.jpg", zoom=(1.25, 1.1), flash=True),                  # GAME OVER
    S(25.59, 27.69, "img/s06.jpg", zoom=(1.0, 1.12), pan=(0.2, 0)),               # legendary
    S(27.69, 29.30, "img/s12.jpg", zoom=(1.0, 1.12)),                              # Wembley 96
    S(29.30, 30.90, "img/s13.jpg", zoom=(1.12, 1.0), focus=(0.5, 0.4)),           # Bierhoff
    S(30.90, 32.60, "img/s14.jpg", zoom=(1.0, 1.12), pan=(0.15, 0)),              # De Kuip 2000
    S(32.60, 34.44, "img/s15.jpg", zoom=(1.12, 1.0), focus=(0.5, 0.35)),          # Trezeguet
    S(34.44, 36.07, "img/s16.jpg", zoom=(1.0, 1.2), flash=True),                   # but...
    S(36.07, 38.00, "img/s17.jpg", zoom=(1.0, 1.12)),                              # scared
    S(38.00, 40.05, "img/s24.jpg", zoom=(1.12, 1.0)),                              # one mistake
    S(40.05, 42.00, "img/s18.jpg", zoom=(1.0, 1.12)),                              # sat back
    S(42.00, 44.18, "img/s05.jpg", zoom=(1.0, 1.15), pan=(0.2, 0)),               # waited for pens
    S(44.18, 47.41, "img/s19.jpg", zoom=(1.0, 1.15)),                              # more shootouts
    S(47.41, 49.45, "img/s20.jpg", zoom=(1.12, 1.0)),                              # 2002 fix
    S(49.45, 51.10, "img/s01.jpg", zoom=(1.2, 1.0), flash=True),                   # SILVER goal
    S(51.10, 53.73, "img/s25.jpg", zoom=(1.0, 1.15), pan=(0.25, 0)),              # half time ET
    S(53.73, 55.45, "img/s06.jpg", zoom=(1.3, 1.15), focus=(0.3, 0.5)),           # confused
    S(55.45, 57.30, "img/s21.jpg", zoom=(1.0, 1.12)),                              # 2004
    S(57.30, 59.04, "img/s09.jpg", zoom=(1.0, 1.2)),                               # SCRAPPED
    S(59.04, 60.45, "img/s22.jpg", zoom=(1.0, 1.12)),                              # today
    S(60.45, 61.82, "img/s23.jpg", zoom=(1.12, 1.0)),
    S(61.82, 63.70, "img/s02.jpg", zoom=(1.15, 1.05)),                             # callback
    S(63.70, 99.00, "img/s00.jpg", zoom=(1.0, 1.18), focus=(0.5, 0.45), flash=True),  # loop to start
]

OVERLAYS = [
    dict(kind="badge", text="GOLDEN GOAL", t0=3.35, t1=5.07, y=0.24, sub="first goal wins"),
    dict(kind="era", text="ITALIA 90", sub="FIFA World Cup", t0=5.15, t1=7.4, y=0.16),
    dict(kind="score", title="1990 WORLD CUP · SEMI-FINALS", t0=7.55, t1=10.3, y=0.22,
         rows=[("ARG", "1 – 1", "ITA", "4–3 PENS"), ("FRG", "1 – 1", "ENG", "4–3 PENS")]),
    dict(kind="stamp", text="LOTTERY", t0=13.0, t1=14.67, y=0.25, color=(255, 200, 30)),
    dict(kind="era", text="1993", sub="new rule", t0=14.8, t1=19.3, y=0.17),
    dict(kind="clock", t0=19.45, t1=24.4, y=0.2, a="HOME", b="AWAY", **{"from": 90, "to": 104},
         run=4.6, goal_at=4.0),
    dict(kind="stamp", text="GAME OVER", t0=24.62, t1=25.59, y=0.26),
    dict(kind="score", title="EURO 96 FINAL · WEMBLEY", t0=28.0, t1=30.9, y=0.2,
         rows=[("GER", "2 – 1", "CZE", "GOLDEN GOAL 95'")]),
    dict(kind="score", title="EURO 2000 FINAL · ROTTERDAM", t0=31.1, t1=34.44, y=0.2,
         rows=[("FRA", "2 – 1", "ITA", "GOLDEN GOAL 103'")]),
    dict(kind="stamp", text="BUT…", t0=34.5, t1=36.07, y=0.25, color=(255, 255, 255), angle=-4),
    dict(kind="stamp", text="1 MISTAKE = OUT", t0=38.35, t1=40.05, y=0.24, size=88, angle=-5),
    dict(kind="badge", text="MORE SHOOTOUTS", t0=44.9, t1=47.41, y=0.22, top=(255, 110, 90),
         bottom=(200, 20, 30), size=100, sub="the opposite of the plan"),
    dict(kind="era", text="2002", sub="the fix", t0=47.55, t1=49.45, y=0.17),
    dict(kind="badge", text="SILVER GOAL", t0=49.55, t1=51.1, y=0.24, top=(250, 250, 255),
         bottom=(140, 148, 160), sub="lead at half-time of ET = win"),
    dict(kind="score", title="EURO 2004 SEMI · SILVER GOAL", t0=51.25, t1=53.73, y=0.2,
         rows=[("GRE", "1 – 0", "CZE", "105+1'")]),
    dict(kind="stamp", text="???", t0=53.85, t1=55.45, y=0.27, color=(255, 200, 30), angle=6, size=200),
    dict(kind="era", text="2004", sub="IFAB decision", t0=55.55, t1=57.3, y=0.17),
    dict(kind="stamp", text="SCRAPPED", t0=57.65, t1=59.04, y=0.25),
    dict(kind="era", text="TODAY", t0=59.15, t1=61.82, y=0.17),
    dict(kind="badge", text="GOLDEN GOAL", t0=64.2, t1=99, y=0.24, sub="first goal wins"),
]

SFX_EVENTS = [
    dict(t=0.0, sfx="crowd", args=dict(d=3.0), gain=0.45),
    dict(t=2.25, sfx="whistle", gain=0.6),
    dict(t=3.2, sfx="riser", args=dict(d=0.6), gain=0.4),
    dict(t=5.1, sfx="crowd", args=dict(d=5.0), gain=0.25),
    dict(t=22.0, sfx="crowd", args=dict(d=2.6), gain=0.45),
    dict(t=24.45, sfx="whistle", gain=0.7),
    dict(t=25.6, sfx="crowd", args=dict(d=2.5), gain=0.4),
    dict(t=34.42, sfx="scratch", gain=0.7),
    dict(t=59.05, sfx="crowd", args=dict(d=2.8), gain=0.3),
    dict(t=62.0, sfx="riser", args=dict(d=1.6), gain=0.45),
]
