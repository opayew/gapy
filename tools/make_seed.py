# Генерирует db/seed.sql — стартовые данные и двери-примеры
import json
q = lambda v: "NULL" if v is None else str(v) if isinstance(v, int) else "'" + v.replace("'", "''") + "'"
def insert(table, rows):
    cols = list(rows[0])
    return f"INSERT INTO {table} ({', '.join(cols)}) VALUES\n" + ",\n".join("  (" + ", ".join(q(r[c]) for c in cols) + ")" for r in rows) + ";\n"

def C(hex, tk, ru, en): return {"hex": hex, "tk": tk, "ru": ru, "en": en}
white = C("#E9E7E2", "Ak", "Белый", "White")
oak = C("#B08457", "Dub", "Дуб", "Oak")
walnut = C("#6B4630", "Hoz agajy", "Орех", "Walnut")
wenge = C("#3B2A22", "Wenge", "Венге", "Wenge")
grey = C("#8C8F91", "Çal", "Серый", "Grey")
graphite = C("#34373A", "Grafit", "Графит", "Graphite")
brass = C("#B8925A", "Bürünç", "Латунь", "Brass")
chrome = C("#C4C7C9", "Hrom", "Хром", "Chrome")
black = C("#222222", "Gara", "Чёрный", "Black")

cats = [(1,"Içki gapylar","Межкомнатные двери","Interior doors",1,"classic"),
        (2,"Giriş gapylary","Входные двери","Entrance doors",1,"entrance"),
        (3,"Süýşýän gapylar","Раздвижные двери","Sliding doors",1,"sliding"),
        (4,"Gapy tutawaçlary","Дверные ручки","Door handles",0,"lever")]
categories = [dict(id=i, name_tk=a, name_ru=b, name_en=c, has_sizes=h, drawing=d, sort=i) for i,a,b,c,h,d in cats]

def P(cat, tk, ru, en, dtk, dru, den, mtk, mru, men, price, inst, sizes, colors, drawing, new=0, stock=1):
    return dict(category_id=cat, name_tk=tk, name_ru=ru, name_en=en, desc_tk=dtk, desc_ru=dru, desc_en=den,
                material_tk=mtk, material_ru=mru, material_en=men, price=price, install_price=inst, sizes=sizes,
                colors=json.dumps(colors, ensure_ascii=False), drawing=drawing, is_new=new, in_stock=stock, is_demo=1)
std = "60x200, 70x200, 80x200, 90x200"
mdf = ("MDF, agaç karkas", "МДФ, деревянный каркас", "MDF on a timber frame")
steel = ("Polat, ýylylyk izolýasiýasy", "Сталь, утеплитель", "Steel with insulation core")
alu = ("Alýumin çarçuwa, berkidilen aýna", "Алюминиевая рама, закалённое стекло", "Aluminium frame, tempered glass")
metal = ("Metal", "Металл", "Metal")
products = [
 P(1,"Nusgawy","Классика","Classic","Iki paneli we bezegli nusgawy gapy.","Классическая дверь с двумя филёнками и розеткой.","A two-panel classic with a carved rosette.",*mdf,1800,300,std,[white,oak,walnut],"classic",1),
 P(1,"Tekiz","Гладкая","Flush","Ýönekeý tekiz ýüzli gapy, islendik interýere gelişýär.","Ровное полотно без декора, подходит к любому интерьеру.","A plain flat leaf that suits any interior.",*mdf,1200,300,std,[white,grey,oak],"flush"),
 P(1,"Çyzykly","Линии","Lines","Keseligine inçe çyzykly häzirki zaman gapy.","Современная дверь с тонкими горизонтальными вставками.","A modern door with slim horizontal inlays.",*mdf,1550,300,std,[wenge,oak,grey],"lines",1),
 P(1,"Ýagtylyk","Свет","Daylight","Dik aýna zolagy otaga ýagtylyk geçirýär.","Вертикальная стеклянная вставка пропускает свет.","A vertical glass strip lets light through.",*mdf,1700,300,std,[white,walnut],"glass"),
 P(2,"Gala","Крепость","Fortress","Iki gulply berk polat gapy.","Прочная стальная дверь с двумя замками.","A solid steel door with two locks.",*steel,4200,500,"90x205, 100x205, 120x205",[graphite,walnut],"entrance",1),
 P(2,"Ojak","Очаг","Hearth","Agaç görnüşli bezegli giriş gapysy.","Входная дверь с отделкой под дерево.","An entrance door with a wood-look finish.",*steel,3600,500,"90x205, 100x205",[walnut,wenge],"entrance_panel",0,0),
 P(3,"Giňişlik","Простор","Open space","Gara çarçuwaly aýna süýşýän gapy.","Раздвижная стеклянная дверь в чёрной раме.","A sliding glass door in a black frame.",*alu,2900,450,"80x210, 90x210, 100x220",[black,white],"sliding",1,0),
 P(3,"Ammar","Лофт","Loft","Daşky relsli süýşýän gapy.","Дверь на открытом верхнем рельсе.","A barn-style door on an exposed top rail.",*mdf,2300,400,"90x210, 100x210",[oak,wenge],"barn",0,0),
 P(4,"Egri tutawaç","Ручка рычаг","Lever handle","Elde amatly tutawaç.","Удобная нажимная ручка.","A comfortable lever handle.",*metal,180,50,"",[chrome,brass,black],"lever",1),
 P(4,"Tegelek tutawaç","Ручка кноб","Round knob","Nusgawy tegelek tutawaç.","Классическая круглая ручка.","A classic round knob.",*metal,140,50,"",[brass,chrome],"knob"),
]
for i, p in enumerate(products): p["sort"] = i + 1

regs = [("Aşgabat","Ашхабад","Ashgabat"),("Arkadag","Аркадаг","Arkadag"),("Ahal welaýaty","Ахалский велаят","Ahal region"),
        ("Balkan welaýaty","Балканский велаят","Balkan region"),("Daşoguz welaýaty","Дашогузский велаят","Dashoguz region"),
        ("Lebap welaýaty","Лебапский велаят","Lebap region"),("Mary welaýaty","Марыйский велаят","Mary region")]
regions = [dict(name_tk=a, name_ru=b, name_en=c, sort=i+1) for i,(a,b,c) in enumerate(regs)]

settings = dict(phone="+993 00 000000", phone2="", instagram="",
  address_tk="Aşgabat şäheri", address_ru="г. Ашхабад", address_en="Ashgabat",
  hours="09:00–18:00", default_lang="tk", show_prices="1", online_orders="1", demo_note="1")

out = "-- Стартовые данные. Товары с is_demo = 1 — примеры, их можно удалить из админ-панели.\n"
out += insert("categories", categories) + insert("products", products) + insert("regions", regions)
out += insert("settings", [dict(key=k, value=v) for k, v in settings.items()])
open("db/seed.sql", "w").write(out)
