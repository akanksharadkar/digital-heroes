-- Demo catalogue: six divisions, one parameter-driven product each. Safe to re-run.
insert into categories(slug,name,blurb,sort_order) values
 ('labels-stickers','Labels & Stickers','Die-cut and roll labels in any size.',1),
 ('race-numbers','Race & Event Numbers','Bib numbers with CSV-driven runs.',2),
 ('mtb-boards','MTB Boards','Weatherproof number boards for bikes.',3),
 ('stamps','Stamps','Self-inking and pre-inked custom stamps.',4),
 ('trophies','Trophies','Engraved awards and plaques.',5),
 ('laser-cut','Laser-Cut Work','Acrylic, wood and metal cut to your vector.',6)
on conflict (slug) do nothing;

insert into products(category_id,slug,name,description,min_w_mm,max_w_mm,min_h_mm,max_h_mm,materials,base_rate_per_sqcm,min_unit_price,setup_fee,discount_tiers,print_area,placeholders)
select c.id,v.slug,v.name,v.descr,v.minw,v.maxw,v.minh,v.maxh,v.mats::jsonb,v.rate,v.minp,v.setup,v.tiers::jsonb,'{"x":4,"y":4,"w":92,"h":92}'::jsonb,
 '[{"name":"text","shrink_to_fit":true,"tracking":0,"min_font":8,"max_font":96}]'::jsonb
from (values
 ('labels-stickers','custom-labels','Custom Labels','Any size, any shape you can cut.',20,400,20,400,'[{"key":"vinyl","label":"Gloss vinyl","multiplier":1},{"key":"paper","label":"Matte paper","multiplier":0.7},{"key":"foil","label":"Metallic foil","multiplier":1.6}]',0.06,1.5,150,'[{"min_qty":100,"pct":10},{"min_qty":500,"pct":20},{"min_qty":2000,"pct":30}]'),
 ('race-numbers','race-bibs','Race Bibs','Tear-proof bibs, one file per row of your CSV.',120,300,100,250,'[{"key":"tyvek","label":"Tyvek","multiplier":1},{"key":"paper","label":"Coated paper","multiplier":0.6}]',0.012,4,200,'[{"min_qty":100,"pct":12},{"min_qty":500,"pct":25}]'),
 ('mtb-boards','mtb-number-boards','MTB Number Boards','Fluted plastic boards for handlebars.',150,260,120,220,'[{"key":"corriflute","label":"Corriflute","multiplier":1},{"key":"acrylic","label":"Acrylic","multiplier":2.2}]',0.02,12,250,'[{"min_qty":50,"pct":8},{"min_qty":200,"pct":18}]'),
 ('stamps','custom-stamps','Custom Stamps','Text and logo stamps.',15,100,15,100,'[{"key":"self-ink","label":"Self-inking","multiplier":1},{"key":"pre-ink","label":"Pre-inked","multiplier":1.4}]',0.35,150,0,'[{"min_qty":10,"pct":10},{"min_qty":50,"pct":20}]'),
 ('trophies','engraved-trophies','Engraved Trophies','Laser-engraved awards.',60,400,60,400,'[{"key":"acrylic","label":"Acrylic","multiplier":1},{"key":"wood","label":"Walnut","multiplier":1.5},{"key":"brass","label":"Brass plate","multiplier":2.4}]',0.04,350,300,'[{"min_qty":10,"pct":8},{"min_qty":50,"pct":15}]'),
 ('laser-cut','laser-cut-parts','Laser-Cut Parts','Cut from your vector file.',10,600,10,600,'[{"key":"mdf","label":"3mm MDF","multiplier":1},{"key":"acrylic","label":"3mm acrylic","multiplier":1.8},{"key":"ply","label":"Birch ply","multiplier":1.3}]',0.05,40,200,'[{"min_qty":25,"pct":10},{"min_qty":100,"pct":22}]')
) as v(cat,slug,name,descr,minw,maxw,minh,maxh,mats,rate,minp,setup,tiers)
join categories c on c.slug=v.cat
on conflict (slug) do nothing;
