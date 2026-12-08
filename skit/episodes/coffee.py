# "Ordering Coffee: Now Vs. Then..." (1670s London). No narrator, characters only.
# Facts: penny admission incl. coffee & newspapers ("penny universities"); coffee mocked as
# "syrup of soot"; The Women's Petition Against Coffee (1674); Charles II's proclamation
# suppressing coffeehouses (29 Dec 1675) was withdrawn 8 Jan 1676, about 11 days later.
import os, sys
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), ".."))
from skit import Char

CHARS = {
    "YOU": Char("YOU", "am_puck", "hoodie", skin=(238, 200, 165), speed=1.08, side="left",
                coat=(232, 118, 36), hair=(70, 45, 30), beanie=(28, 28, 32)),
    "CASHIER": Char("CASHIER", "af_nicole", "cap", skin=(205, 160, 125), speed=0.98,
                    coat=(245, 245, 245), apron=(40, 70, 120), capcol=(40, 70, 120), hair=(40, 28, 20)),
    "KEEPER": Char("KEEPER", "bm_lewis", "wig", skin=(230, 185, 150), speed=1.0,
                   coat=(38, 62, 48), hair=(120, 82, 48), stubble=True),
    "WIFE": Char("WIFE", "bf_emma", "bonnet", skin=(240, 205, 175), speed=1.1, coat=(170, 35, 45)),
    "KING": Char("KING", "bm_george", "king", skin=(225, 180, 145), speed=0.85,
                 coat=(170, 20, 40), hair=(25, 20, 20)),
}

SCENES = {
    "cafe": dict(bg="bg/comfy_cafe.jpg", yaws={"YOU": 120, "CASHIER": 230, "two": 170}, grade="cool",
                 counter="modern", ambience="cafe", music="lofi", pair=["YOU", "CASHIER"]),
    "coffeehouse": dict(bg="bg/castle_zavelstein_cellar.jpg", yaws={"YOU": 240, "KEEPER": 0, "WIFE": 120, "two": 300},
                        grade="warm", counter="wood", ambience="tavern", music="harpsichord", pair=["YOU", "KEEPER"]),
    "palace": dict(bg="bg/old_hall.jpg", yaws={"KING": 0, "two": 0}, grade="gold", music="harpsichord",
                   pair=["KING", "KING"]),
}

BEATS = [
    dict(scene="cafe", who="YOU", say="one iced oat latte, please.", mood="neutral",
         title=["Ordering Coffee", "Now Vs. Then..."], title_dur=4.0),
    dict(scene="cafe", who="CASHIER", say="that's seven forty.", mood="bored"),
    dict(scene="cafe", who="YOU", say="...cool.", mood="dead", hold=0.35),
    dict(card="era", big="1670s", small="(London, England)", scene="coffeehouse", dur=1.9),
    dict(scene="coffeehouse", who="YOU", say="one iced oat latte, please.", mood="hopeful", shot="two",
         listener_mood="blank"),
    dict(scene="coffeehouse", who="KEEPER", say="one penny.", mood="annoyed"),
    dict(scene="coffeehouse", who="YOU", say="a PENNY?", mood="shock", punch=True),
    dict(scene="coffeehouse", who="KEEPER", say="coffee, newspapers, and an argument. all included.", mood="proud",
         sfx=[("crowd", 1.7)]),
    dict(insert="coffee", scene="coffeehouse", dur=1.3, sfx=["pop"]),
    dict(scene="coffeehouse", who="YOU", say="this tastes like burnt shoes.", mood="disgust"),
    dict(scene="coffeehouse", who="KEEPER", say="aye. we call it syrup of soot.", mood="proud"),
    dict(scene="coffeehouse", who="YOU", say="can i get it iced?", mood="hopeful"),
    dict(scene="coffeehouse", who="KEEPER", say="...ice?", mood="blank", hold=0.9, slowzoom=True),
    dict(scene="coffeehouse", who="WIFE", say="COFFEE IS RUINING OUR HUSBANDS!", mood="angry", enter=True,
         shake=True, sfx=["impact"]),
    dict(card="parchment", scene="coffeehouse", dur=2.4, sfx=["pop"],
         lines=[("1674", 150), ("The Women's\nPetition Against\nCoffee", 82), ("(a real document)", 48)]),
    dict(scene="coffeehouse", who="KEEPER", say="relax. the king just banned coffeehouses.", mood="neutral"),
    dict(scene="coffeehouse", who="YOU", say="wait, WHAT?", mood="shock", punch=True, shake=True, sfx=["scratch"]),
    dict(scene="palace", who="KING", say="banned.", mood="stern", stamp=("BANNED", (225, 30, 40)), stamp_at=0.55,
         hold=0.6),
    dict(card="black", text="11 days later...", dur=1.5, sfx=["whoosh"]),
    dict(scene="palace", who="KING", say="...unbanned.", mood="sheepish", stamp=("UNBANNED", (40, 175, 70)),
         stamp_at=0.9, hold=0.6),
    dict(scene="coffeehouse", who="YOU", say="so... one iced oat latte?", mood="hopeful", shot="two",
         listener_mood="annoyed"),
    dict(scene="coffeehouse", who="KEEPER", say="one penny.", mood="annoyed", hold=0.7),
]
