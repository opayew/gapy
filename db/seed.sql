-- Стартовые данные. Товары с is_demo = 1 — примеры, их можно удалить из админ-панели.
INSERT INTO categories (id, name_tk, name_ru, name_en, has_sizes, drawing, sort) VALUES
  (1, 'Içki gapylar', 'Межкомнатные двери', 'Interior doors', 1, 'classic', 1),
  (2, 'Giriş gapylary', 'Входные двери', 'Entrance doors', 1, 'entrance', 2),
  (3, 'Süýşýän gapylar', 'Раздвижные двери', 'Sliding doors', 1, 'sliding', 3),
  (4, 'Gapy tutawaçlary', 'Дверные ручки', 'Door handles', 0, 'lever', 4);
INSERT INTO products (category_id, name_tk, name_ru, name_en, desc_tk, desc_ru, desc_en, material_tk, material_ru, material_en, price, install_price, sizes, colors, drawing, is_new, in_stock, is_demo, sort) VALUES
  (1, 'Nusgawy', 'Классика', 'Classic', 'Iki paneli we bezegli nusgawy gapy.', 'Классическая дверь с двумя филёнками и розеткой.', 'A two-panel classic with a carved rosette.', 'MDF, agaç karkas', 'МДФ, деревянный каркас', 'MDF on a timber frame', 1800, 300, '60x200, 70x200, 80x200, 90x200', '[{"hex": "#E9E7E2", "tk": "Ak", "ru": "Белый", "en": "White"}, {"hex": "#B08457", "tk": "Dub", "ru": "Дуб", "en": "Oak"}, {"hex": "#6B4630", "tk": "Hoz agajy", "ru": "Орех", "en": "Walnut"}]', 'classic', 1, 1, 1, 1),
  (1, 'Tekiz', 'Гладкая', 'Flush', 'Ýönekeý tekiz ýüzli gapy, islendik interýere gelişýär.', 'Ровное полотно без декора, подходит к любому интерьеру.', 'A plain flat leaf that suits any interior.', 'MDF, agaç karkas', 'МДФ, деревянный каркас', 'MDF on a timber frame', 1200, 300, '60x200, 70x200, 80x200, 90x200', '[{"hex": "#E9E7E2", "tk": "Ak", "ru": "Белый", "en": "White"}, {"hex": "#8C8F91", "tk": "Çal", "ru": "Серый", "en": "Grey"}, {"hex": "#B08457", "tk": "Dub", "ru": "Дуб", "en": "Oak"}]', 'flush', 0, 1, 1, 2),
  (1, 'Çyzykly', 'Линии', 'Lines', 'Keseligine inçe çyzykly häzirki zaman gapy.', 'Современная дверь с тонкими горизонтальными вставками.', 'A modern door with slim horizontal inlays.', 'MDF, agaç karkas', 'МДФ, деревянный каркас', 'MDF on a timber frame', 1550, 300, '60x200, 70x200, 80x200, 90x200', '[{"hex": "#3B2A22", "tk": "Wenge", "ru": "Венге", "en": "Wenge"}, {"hex": "#B08457", "tk": "Dub", "ru": "Дуб", "en": "Oak"}, {"hex": "#8C8F91", "tk": "Çal", "ru": "Серый", "en": "Grey"}]', 'lines', 1, 1, 1, 3),
  (1, 'Ýagtylyk', 'Свет', 'Daylight', 'Dik aýna zolagy otaga ýagtylyk geçirýär.', 'Вертикальная стеклянная вставка пропускает свет.', 'A vertical glass strip lets light through.', 'MDF, agaç karkas', 'МДФ, деревянный каркас', 'MDF on a timber frame', 1700, 300, '60x200, 70x200, 80x200, 90x200', '[{"hex": "#E9E7E2", "tk": "Ak", "ru": "Белый", "en": "White"}, {"hex": "#6B4630", "tk": "Hoz agajy", "ru": "Орех", "en": "Walnut"}]', 'glass', 0, 1, 1, 4),
  (2, 'Gala', 'Крепость', 'Fortress', 'Iki gulply berk polat gapy.', 'Прочная стальная дверь с двумя замками.', 'A solid steel door with two locks.', 'Polat, ýylylyk izolýasiýasy', 'Сталь, утеплитель', 'Steel with insulation core', 4200, 500, '90x205, 100x205, 120x205', '[{"hex": "#34373A", "tk": "Grafit", "ru": "Графит", "en": "Graphite"}, {"hex": "#6B4630", "tk": "Hoz agajy", "ru": "Орех", "en": "Walnut"}]', 'entrance', 1, 1, 1, 5),
  (2, 'Ojak', 'Очаг', 'Hearth', 'Agaç görnüşli bezegli giriş gapysy.', 'Входная дверь с отделкой под дерево.', 'An entrance door with a wood-look finish.', 'Polat, ýylylyk izolýasiýasy', 'Сталь, утеплитель', 'Steel with insulation core', 3600, 500, '90x205, 100x205', '[{"hex": "#6B4630", "tk": "Hoz agajy", "ru": "Орех", "en": "Walnut"}, {"hex": "#3B2A22", "tk": "Wenge", "ru": "Венге", "en": "Wenge"}]', 'entrance_panel', 0, 0, 1, 6),
  (3, 'Giňişlik', 'Простор', 'Open space', 'Gara çarçuwaly aýna süýşýän gapy.', 'Раздвижная стеклянная дверь в чёрной раме.', 'A sliding glass door in a black frame.', 'Alýumin çarçuwa, berkidilen aýna', 'Алюминиевая рама, закалённое стекло', 'Aluminium frame, tempered glass', 2900, 450, '80x210, 90x210, 100x220', '[{"hex": "#222222", "tk": "Gara", "ru": "Чёрный", "en": "Black"}, {"hex": "#E9E7E2", "tk": "Ak", "ru": "Белый", "en": "White"}]', 'sliding', 1, 0, 1, 7),
  (3, 'Ammar', 'Лофт', 'Loft', 'Daşky relsli süýşýän gapy.', 'Дверь на открытом верхнем рельсе.', 'A barn-style door on an exposed top rail.', 'MDF, agaç karkas', 'МДФ, деревянный каркас', 'MDF on a timber frame', 2300, 400, '90x210, 100x210', '[{"hex": "#B08457", "tk": "Dub", "ru": "Дуб", "en": "Oak"}, {"hex": "#3B2A22", "tk": "Wenge", "ru": "Венге", "en": "Wenge"}]', 'barn', 0, 0, 1, 8),
  (4, 'Egri tutawaç', 'Ручка рычаг', 'Lever handle', 'Elde amatly tutawaç.', 'Удобная нажимная ручка.', 'A comfortable lever handle.', 'Metal', 'Металл', 'Metal', 180, 50, '', '[{"hex": "#C4C7C9", "tk": "Hrom", "ru": "Хром", "en": "Chrome"}, {"hex": "#B8925A", "tk": "Bürünç", "ru": "Латунь", "en": "Brass"}, {"hex": "#222222", "tk": "Gara", "ru": "Чёрный", "en": "Black"}]', 'lever', 1, 1, 1, 9),
  (4, 'Tegelek tutawaç', 'Ручка кноб', 'Round knob', 'Nusgawy tegelek tutawaç.', 'Классическая круглая ручка.', 'A classic round knob.', 'Metal', 'Металл', 'Metal', 140, 50, '', '[{"hex": "#B8925A", "tk": "Bürünç", "ru": "Латунь", "en": "Brass"}, {"hex": "#C4C7C9", "tk": "Hrom", "ru": "Хром", "en": "Chrome"}]', 'knob', 0, 1, 1, 10);
INSERT INTO regions (name_tk, name_ru, name_en, sort) VALUES
  ('Aşgabat', 'Ашхабад', 'Ashgabat', 1),
  ('Arkadag', 'Аркадаг', 'Arkadag', 2),
  ('Ahal welaýaty', 'Ахалский велаят', 'Ahal region', 3),
  ('Balkan welaýaty', 'Балканский велаят', 'Balkan region', 4),
  ('Daşoguz welaýaty', 'Дашогузский велаят', 'Dashoguz region', 5),
  ('Lebap welaýaty', 'Лебапский велаят', 'Lebap region', 6),
  ('Mary welaýaty', 'Марыйский велаят', 'Mary region', 7);
INSERT INTO settings (key, value) VALUES
  ('phone', '+993 00 000000'),
  ('phone2', ''),
  ('instagram', ''),
  ('address_tk', 'Aşgabat şäheri'),
  ('address_ru', 'г. Ашхабад'),
  ('address_en', 'Ashgabat'),
  ('hours', '09:00–18:00'),
  ('default_lang', 'tk'),
  ('show_prices', '1'),
  ('online_orders', '1'),
  ('demo_note', '1');
