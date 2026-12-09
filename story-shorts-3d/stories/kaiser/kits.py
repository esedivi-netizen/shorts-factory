"""Kaiser story kits: real club COLOURS and kit patterns, ORIGINAL badges (never the real crests)."""
INK = "#1c1c28"
def kit(color, color2, shorts, badge, stripes=False, hoops=False, socks=None):
    return {"outfit": "jersey", "color": color, "color2": color2, "shorts": shorts, "stripes": stripes, "hoops": hoops, "badge": badge}
KITS = {
    # black/white vertical stripes, black shorts; original badge: a white shield with a black star
    "botafogo": kit("#141414", "#f4f4f4", "#141414", {"color": "#141414", "color2": "#f4f4f4", "star": True}, stripes=True),
    # red/black horizontal hoops, white shorts; original badge: a red shield with "RJ"
    "flamengo": kit("#c8102e", "#141414", "#f4f4f4", {"color": "#c8102e", "color2": "#141414", "text": "RJ"}, hoops=True),
    # red/white vertical stripes, white shorts; original badge: a red shield with "B"
    "bangu":    kit("#d0182c", "#f4f4f4", "#f4f4f4", {"color": "#d0182c", "color2": "#f4f4f4", "text": "B"}, stripes=True),
    # yellow shirt, green trim, blue shorts; original badge: a green shield with a yellow star
    "brazil":   kit("#f7d117", "#169b45", "#1f4fa3", {"color": "#169b45", "color2": "#f7d117", "star": True}),
}
def player(club, skin, hair, hc, num, name, **k):
    return {"skin": skin, "hair": hair, "hairColor": hc, **KITS[club], "number": num, "backName": name, "brows": True, "blush": True, **k}
# Kaiser: long curly hair + moustache, #10
KAISER = lambda club: player(club, "#d9a37a", "curly", "#1a1311", "10", "KAISER", mustache="#1a1311")
