-- ============================================================================
-- KAINÈA E-Commerce Initial Seed Data (Categories, Vouchers, Products)
-- Note: Default Admin & Customer accounts with hashed passwords are also
-- automatically seeded by the application bootstrapper on first startup.
-- ============================================================================

USE kainea_ecommerce;

INSERT INTO categories (id, name, slug, pillar_title, description, image_url, sort_order) VALUES
  (1, 'Women', 'women', 'The Makers', 'Busana siap pakai wanita yang mengolah tenun ikat dan songket kepulauan menjadi siluet kontemporer.', 'assets/images/4.jpeg', 1),
  (2, 'Men', 'men', 'The Keepers', 'Koleksi busana pria berstruktur tegas dengan panel tenun autentik karya perajin daerah.', 'assets/images/3.jpeg', 2),
  (3, 'Accessories', 'accessories', 'The Storytellers', 'Tas kriya kulit, selendang, dan perhiasan etnik pelengkap cerita warisan budaya Nusantara.', 'assets/images/1.jpg', 3)
ON DUPLICATE KEY UPDATE
  name = VALUES(name),
  pillar_title = VALUES(pillar_title),
  description = VALUES(description),
  image_url = VALUES(image_url);

INSERT INTO vouchers (code, description, discount_type, discount_value, min_purchase, max_discount, is_active) VALUES
  ('KAINEA10', 'Diskon 10% koleksi warisan budaya (maks. Rp 250.000)', 'percentage', 10, 1000000, 250000, 1),
  ('NUSANTARA100', 'Potongan langsung Rp 100.000 untuk pembelian min. Rp 1.500.000', 'fixed', 100000, 1500000, NULL, 1),
  ('STAY15', 'Promo Eksklusif Retensi Pelanggan: Diskon 15% (maks. Rp 300.000)', 'percentage', 15, 500000, 300000, 1)
ON DUPLICATE KEY UPDATE
  description = VALUES(description),
  discount_value = VALUES(discount_value),
  is_active = VALUES(is_active);

INSERT INTO products (category_id, sku, name, slug, origin_region, weaving_type, material, price, stock, sizes_json, image_url, gallery_json, description, care_instructions, is_featured, status) VALUES
  (1, 'KNA-WMN-001', 'Helong Bustier Gown', 'helong-bustier-gown', 'Kupang (Helong), NTT', 'Tenun Ikat Helong', 'Tenun Katun Pintal Tangan & Organza Sutra', 1850000, 8, '["S","M","L"]', 'assets/images/models/1.jpg', '["assets/images/models/1.jpg","assets/images/models/2.jpg"]', 'Gaun bustier tenun hijau lumut khas suku Helong yang dipadukan dengan lengan organza sutra beraksen renda halus.', 'Cuci kering (dry clean) atau cuci tangan lembut menggunakan lerak. Jemur di tempat teduh.', 1, 'active'),
  (1, 'KNA-WMN-002', 'Lamaholot Open-Back Set', 'lamaholot-open-back-set', 'Flores Timur, NTT', 'Tenun Kwatek Lamaholot', 'Katun Tenun Pewarna Alam & Payet Mutiara', 1650000, 6, '["S","M","L"]', 'assets/images/models/3.jpg', '["assets/images/models/3.jpg"]', 'Setelan atasan tenun berpotongan punggung terbuka dengan tali silang serta celana kulot berhias payet mutiara.', 'Cuci tangan terpisah dengan air dingin. Jangan diperas atau diputihkan.', 1, 'active'),
  (1, 'KNA-WMN-003', 'Timor Lorosae Beaded Dress', 'timor-lorosae-beaded-dress', 'Timor Tengah Selatan, NTT', 'Tenun Lotis & Sot''is', 'Tenun Katun Mercerized & Tulle Bordir', 2100000, 5, '["S","M","L","XL"]', 'assets/images/models/4.jpg', '["assets/images/models/4.jpg"]', 'Gaun midi tenun motif geometris Timor dengan kerah renda transparan dan aplikasi bunga payet hitam buatan tangan.', 'Disarankan dry clean khusus busana berpayet.', 1, 'active'),
  (1, 'KNA-WMN-004', 'Alor Asymmetric Mandarin Blazer', 'alor-asymmetric-mandarin-blazer', 'Kepulauan Alor-Pantar, NTT', 'Tenun Ikat Pantar', '100% Katun Tenun Tebal Berlapis Furing', 1950000, 7, '["S","M","L","XL"]', 'assets/images/models/5.jpg', '["assets/images/models/5.jpg"]', 'Blazer formal berkerah tegak dengan potongan bukaan asimetris tegas dan detail bros tekstil etnik.', 'Dry clean saja agar struktur bahu dan furing tetap presisi.', 1, 'active'),
  (1, 'KNA-WMN-005', 'Sikka Ikat Draped Vest', 'sikka-ikat-draped-vest', 'Maumere (Sikka), NTT', 'Tenun Ikat Sikka Pewarna Alam', 'Benang Katun Indigofera & Akar Mengkudu', 1250000, 12, '["S","M","L","XL"]', 'assets/images/models/11.jpg', '["assets/images/models/11.jpg"]', 'Outer rompi tanpa lengan yang ringan dan mudah dipadupadankan untuk tampilan kasual rapi maupun acara resmi.', 'Cuci tangan lembut dengan sabun khusus kain tradisional (lerak).', 0, 'active'),
  (1, 'KNA-WMN-006', 'Ende Songket Corset Ensemble', 'ende-songket-corset-ensemble', 'Ende-Lio, NTT', 'Tenun Songket Lio', 'Katun Tenun Blush & Celana Tenun Rumbai', 2250000, 4, '["S","M","L"]', 'assets/images/models/12.jpg', '["assets/images/models/12.jpg"]', 'Setelan korset struktural dan bolero lengan balon berpayet hitam yang dipadukan celana tenun kuning kunyit berumbai.', 'Dry clean profesional. Simpan dalam garment bag.', 1, 'active'),
  (1, 'KNA-WMN-007', 'Buna Magenta Pearl Tunic', 'buna-magenta-pearl-tunic', 'Insana (Timor), NTT', 'Tenun Buna Tradisional', 'Tenun Buna & Tulle Bertabur Mutiara', 1750000, 9, '["S","M","L"]', 'assets/images/models/14.jpg', '["assets/images/models/14.jpg","assets/images/models/15.jpg"]', 'Tunik A-line warna magenta pekat dari tenun teknik Buna berpadu lengan transparan berhias pita mutiara.', 'Cuci kering atau cuci tangan perlahan tanpa disikat.', 0, 'active'),
  (2, 'KNA-MEN-001', 'Rote Laced-Back Tenun Bolero', 'rote-laced-back-tenun-bolero', 'Rote Ndao, NTT', 'Tenun Ikat Rote', 'Katun Tenun Motif Daun Lontar', 1600000, 8, '["M","L","XL"]', 'assets/images/models/6.jpg', '["assets/images/models/6.jpg"]', 'Jaket cropped pria dengan detail ikatan pita katun di sepanjang punggung yang terinspirasi busana ksatria Rote.', 'Dry clean atau cuci tangan lembut, setrika suhu rendah dari bagian dalam.', 1, 'active'),
  (2, 'KNA-MEN-002', 'Humba Pahikung Cropped Jacket', 'humba-pahikung-cropped-jacket', 'Sumba Timur, NTT', 'Tenun Pahikung (Songket Sumba)', 'Katun Tenun Timbul Hijau Zamrud', 1890000, 6, '["M","L","XL"]', 'assets/images/models/7.jpg', '["assets/images/models/7.jpg"]', 'Jaket kerah tinggi beritsleting logam dengan motif burung megah khas tenun Pahikung Sumba Timur.', 'Dry clean disarankan untuk menjaga tekstur benang timbul Pahikung.', 1, 'active'),
  (2, 'KNA-MEN-003', 'Sabu Raijua Indigo Overcoat', 'sabu-raijua-indigo-overcoat', 'Sabu Raijua, NTT', 'Tenun Higi Huri Sabu', 'Kanvas Katun Indigo & Panel Tenun Asli', 2350000, 4, '["M","L","XL"]', 'assets/images/models/8.jpg', '["assets/images/models/8.jpg"]', 'Mantel panjang modern pria yang memadukan kanvas biru nila dengan panel tenun terakota khas Pulau Sabu.', 'Dry clean saja. Gantung dengan hanger bahu lebar.', 1, 'active'),
  (2, 'KNA-MEN-004', 'Moat Sikka Draped Wrap Trousers', 'moat-sikka-draped-wrap-trousers', 'Sikka, NTT', 'Tenun Lipa Sikka', 'Wool-Blend Tailored & Panel Tenun Asli', 1350000, 10, '["S","M","L","XL"]', 'assets/images/models/9.jpg', '["assets/images/models/9.jpg"]', 'Celana panjang tailored berpotongan lurus dengan aksen kain sarung tenun ikat marun asimetris di pinggang depan.', 'Cuci kering atau cuci tangan dingin, setrika uap suhu sedang.', 0, 'active'),
  (2, 'KNA-MEN-005', 'Kambera Midnight Tenun Bomber', 'kambera-midnight-tenun-bomber', 'Sumba Timur, NTT', 'Tenun Hinggi Kombu', 'Katun Quilted & Tenun Ikat Sumba', 1980000, 7, '["M","L","XL"]', 'assets/images/models/10.jpg', '["assets/images/models/10.jpg","assets/images/men/coo.jpg"]', 'Jaket bomber modern warna biru malam dan monokrom dengan motif figuratif leluhur Kambera.', 'Dry clean saja agar lapisan quilting tetap mengembang.', 1, 'active'),
  (3, 'KNA-ACC-001', 'Nusa Saddle Leather & Tenun Bag', 'nusa-saddle-leather-tenun-bag', 'Kupang & Flores, NTT', 'Kriya Kulit & Furing Tenun', 'Full-Grain Cowhide Leather & Furing Tenun Ikat', 1150000, 15, '["All Size"]', 'assets/images/accessories/1.jpg', '["assets/images/accessories/1.jpg"]', 'Tas selempang kulit sapi asli berstruktur klasik dengan interior berlapis kain tenun ikat pilihan.', 'Bersihkan permukaan kulit dengan kain lembap lembut dan leather balm berkala.', 1, 'active'),
  (3, 'KNA-ACC-002', 'Lontar Heritage Choker & Scarf', 'lontar-heritage-choker-scarf', 'Timor & Rote, NTT', 'Sulam Tangan & Perak Bakar', 'Katun Voile Sulam & Logam Etnik', 890000, 14, '["All Size"]', 'assets/images/models/13.jpg', '["assets/images/models/13.jpg"]', 'Set aksesori kalung choker etnik bernuansa perak bakar dan selendang sulam motif flora kepulauan.', 'Simpan perhiasan di kotak kering kedap udara; cuci selendang secara manual.', 0, 'active')
ON DUPLICATE KEY UPDATE
  name = VALUES(name),
  price = VALUES(price),
  stock = VALUES(stock),
  image_url = VALUES(image_url),
  description = VALUES(description);
