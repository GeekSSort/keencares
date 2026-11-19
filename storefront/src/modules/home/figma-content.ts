// Generated from the Figma file "Keencares" (frame "KeenCares — Home (Desktop 1440)", node 5:52): the products, prices, counts and
// pictures the home page shows, exactly as designed. Pictures were exported from Figma into /public/home. Each product names its
// shop handle, so its card links to the product page and its Add button works wherever that product is in the shop.

export type FigmaProduct = { title: string; price: string; old: string | null; tint: string; image: string; handle: string; brand?: string | null; groups?: string[] }

export type FigmaHome = {
  deal: { rating: string; reviews: string; title: string; price: string; old: string; image: string; handle: string }
  categories: { name: string; handle: string; lines: string[]; count: string; fill: string; image: string }[]
  top: FigmaProduct[]
  all: FigmaProduct[]
  allChips: { key: string; name: string }[]
  supplements: FigmaProduct[]
  beauty: FigmaProduct[]
}

export const FIGMA_HOME: FigmaHome = {
  "deal": {
    "rating": "4.8",
    "reviews": "(142 reviews)",
    "title": "Dictanni Hemorrhoids Cream",
    "price": "৳150",
    "old": "৳260",
    "image": "/home/products/dictanni-hemorrhoids-cream.png",
    "handle": "dictanni-hemorrhoids-cream-20g-external-antibacterial-cream"
  },
  "categories": [
    {
      "name": "Health Care",
      "handle": "health-care",
      "lines": [
        "Health Care"
      ],
      "count": "35 products",
      "fill": "#FDE5F0",
      "image": "/home/cat-health-care.png"
    },
    {
      "name": "Supplements",
      "handle": "supplements",
      "lines": [
        "Supplements"
      ],
      "count": "61 products",
      "fill": "#EBEAFF",
      "image": "/home/cat-supplements.png"
    },
    {
      "name": "Baby & Mom Care",
      "handle": "baby-mom",
      "lines": [
        "Baby &",
        "Mom Care"
      ],
      "count": "20 products",
      "fill": "#FEF6DF",
      "image": "/home/cat-baby-mom.png"
    },
    {
      "name": "Beauty",
      "handle": "beauty",
      "lines": [
        "Beauty"
      ],
      "count": "189 products",
      "fill": "#EBFBEE",
      "image": "/home/cat-beauty.png"
    },
    {
      "name": "Medical Devices",
      "handle": "medical-devices",
      "lines": [
        "Medical",
        "Devices"
      ],
      "count": "17 products",
      "fill": "#E6EEFE",
      "image": "/home/cat-medical-devices.png"
    },
    {
      "name": "Nutrition",
      "handle": "nutrition",
      "lines": [
        "Nutrition"
      ],
      "count": "21 products",
      "fill": "#FDE5F0",
      "image": "/home/cat-nutrition.png"
    },
    {
      "name": "Orthopedic & Surgical",
      "handle": "medical-orthopedic-surgical",
      "lines": [
        "Orthopedic &",
        "Surgical"
      ],
      "count": "19 products",
      "fill": "#EBEAFF",
      "image": "/home/cat-medical-orthopedic-surgical.png"
    },
    {
      "name": "Sexual Wellness",
      "handle": "sexual-wellness",
      "lines": [
        "Sexual",
        "Wellness"
      ],
      "count": "20 products",
      "fill": "#FEF6DF",
      "image": "/home/cat-sexual-wellness.png"
    },
    {
      "name": "Grocery",
      "handle": "grocery",
      "lines": [
        "Grocery"
      ],
      "count": "19 products",
      "fill": "#EBFBEE",
      "image": "/home/cat-grocery.png"
    }
  ],
  "top": [
    {
      "title": "XBC Xpel Beauty Care Tea Tree Facial Scrub",
      "price": "৳820",
      "old": "৳1,250",
      "tint": "#fde5f0",
      "image": "/home/products/top-xbc-xpel-beauty-care-tea-tree-facial-scrub.png",
      "handle": "xbc-xpel-beauty-care-tea-tree-facial-scrub"
    },
    {
      "title": "Kormesic Minoxidil 5% & Biotin Hair Regrowth Tonic",
      "price": "৳540",
      "old": "৳630",
      "tint": "#ebeaff",
      "image": "/home/products/top-kormesic-minoxidil-5-biotin-hair-regrowth-tonic.png",
      "handle": "kormesic-minoxidil-5-biotin-hair-regrowth-tonic"
    },
    {
      "title": "Olay Total Effects 7 in One Night Cream 50 g",
      "price": "৳1,590",
      "old": "৳2,450",
      "tint": "#fde5f0",
      "image": "/home/products/top-olay-total-effects-7-in-one-night-cream-50-g.png",
      "handle": "olay-total-effects-7-in-one-night-cream-50-g"
    },
    {
      "title": "Nicorette Freshmint 4 mg Gum 105 pieces",
      "price": "৳3,090",
      "old": "৳3,500",
      "tint": "#fef6df",
      "image": "/home/products/top-nicorette-freshmint-4-mg-gum-105-pieces.png",
      "handle": "nicorette-freshmint-4mg-gum-105-pieces"
    },
    {
      "title": "Kirkland Signature Minoxidil 5% Hair Growth Solution 60 ml (6 pcs)",
      "price": "৳4,590",
      "old": "৳6,690",
      "tint": "#ebeaff",
      "image": "/home/products/top-kirkland-signature-minoxidil-5-hair-growth-solution-60-ml-6-.png",
      "handle": "minoxidil-5-hair-growth-solution-60ml"
    }
  ],
  "all": [
    {
      "title": "XBC Xpel Beauty Care Tea Tree Facial Scrub",
      "price": "৳820",
      "old": "৳1,250",
      "tint": "#fde5f0",
      "image": "/home/products/xbc-xpel-beauty-care-tea-tree-facial-scrub.png",
      "handle": "xbc-xpel-beauty-care-tea-tree-facial-scrub",
      "groups": [
        "skin-beauty"
      ]
    },
    {
      "title": "Kormesic Minoxidil 5% & Biotin Hair Regrowth Tonic",
      "price": "৳540",
      "old": "৳630",
      "tint": "#ebeaff",
      "image": "/home/products/kormesic-minoxidil-5-biotin-hair-regrowth-tonic.png",
      "handle": "kormesic-minoxidil-5-biotin-hair-regrowth-tonic",
      "groups": [
        "hair"
      ]
    },
    {
      "title": "Olay Total Effects 7 in One Night Cream 50 g",
      "price": "৳1,590",
      "old": "৳2,450",
      "tint": "#fde5f0",
      "image": "/home/products/olay-total-effects-7-in-one-night-cream-50-g.png",
      "handle": "olay-total-effects-7-in-one-night-cream-50-g",
      "groups": [
        "skin-beauty"
      ]
    },
    {
      "title": "Nicorette Freshmint 4 mg Gum 105 pieces",
      "price": "৳3,090",
      "old": "৳3,500",
      "tint": "#fef6df",
      "image": "/home/products/nicorette-freshmint-4-mg-gum-105-pieces.png",
      "handle": "nicorette-freshmint-4mg-gum-105-pieces",
      "groups": [
        "health-supplements"
      ]
    },
    {
      "title": "Kirkland Signature Minoxidil 5% Hair Growth Solution 60 ml (6 pcs)",
      "price": "৳4,590",
      "old": "৳6,690",
      "tint": "#ebeaff",
      "image": "/home/products/kirkland-signature-minoxidil-5-hair-growth-solution-60-ml-6-.png",
      "handle": "minoxidil-5-hair-growth-solution-60ml",
      "groups": [
        "hair"
      ]
    },
    {
      "title": "NOW Foods Supplements Extra Strength Cod Liver Oil",
      "price": "৳2,930",
      "old": "৳3,290",
      "tint": "#ebfbee",
      "image": "/home/products/now-foods-supplements-extra-strength-cod-liver-oil.png",
      "handle": "now-cod-liver-oil-1000mg-vitamins-a-d3-90-softgels",
      "groups": [
        "health-supplements"
      ]
    },
    {
      "title": "Natural Factors Wild Alaskan Salmon Oil, 90 Softgels",
      "price": "৳3,340",
      "old": "৳3,850",
      "tint": "#f3f8dc",
      "image": "/home/products/natural-factors-wild-alaskan-salmon-oil-90-softgels.png",
      "handle": "natural-factors-wild-alaskan-salmon-90-softgels",
      "groups": [
        "health-supplements"
      ]
    },
    {
      "title": "Multivitamin Pro | 120 Tabs | LivePro Nutrition",
      "price": "৳3,250",
      "old": "৳3,540",
      "tint": "#f3f8dc",
      "image": "/home/products/multivitamin-pro-120-tabs-livepro-nutrition.png",
      "handle": "multivitamin-pro-120-tabs-livepro-nutrition",
      "groups": [
        "health-supplements"
      ]
    },
    {
      "title": "Muci-Bael Sugar Free Micro Granules 300 g",
      "price": "৳1,390",
      "old": null,
      "tint": "#f3f8dc",
      "image": "/home/products/muci-bael-sugar-free-micro-granules-300-g.png",
      "handle": "muci-bael-sugar-free-micro-granules-300g",
      "groups": [
        "health-supplements"
      ]
    },
    {
      "title": "Nature's Bounty Magnesium Glycinate 240 mg, 180 Capsules",
      "price": "৳4,850",
      "old": "৳5,370",
      "tint": "#f3f8dc",
      "image": "/home/products/nature-s-bounty-magnesium-glycinate-240-mg-180-capsules.png",
      "handle": "natures-bounty-magnesium-glycinate-240mg-180-capsules",
      "groups": [
        "health-supplements"
      ]
    }
  ],
  "allChips": [
    {
      "key": "skin-beauty",
      "name": "Skin & Beauty"
    },
    {
      "key": "hair",
      "name": "Hair"
    },
    {
      "key": "health-supplements",
      "name": "Health & Supplements"
    },
    {
      "key": "baby",
      "name": "Baby"
    }
  ],
  "supplements": [
    {
      "brand": null,
      "title": "SMINEY L-Gluta 5 Berry Plus",
      "price": "৳890",
      "old": "৳1,020",
      "tint": "#ffeaf2",
      "image": "/home/products/sminey-l-gluta-5-berry-plus.png",
      "handle": "sminey-l-gluta-5-berry-plus"
    },
    {
      "brand": null,
      "title": "Osteomax Plus Tablets (ideal Nutritional Support)",
      "price": "৳1,990",
      "old": "৳2,290",
      "tint": "#e3f4e8",
      "image": "/home/products/osteomax-plus-tablets-ideal-nutritional-support.png",
      "handle": "osteomax-plus-tablets-ideal-nutritional-support"
    },
    {
      "brand": null,
      "title": "Rule One Proteins Men's Train Daily, Multivitamin, 90 Tablets",
      "price": "৳2,190",
      "old": "৳2,490",
      "tint": "#e3f4e8",
      "image": "/home/products/rule-one-proteins-men-s-train-daily-multivitamin-90-tablets.png",
      "handle": "rule-one-proteins-mens-train-daily-multivitamin-90-tablets"
    },
    {
      "brand": "YOUTHEORY",
      "title": "Youtheory Collagen+Biotin Skin, Hair & Nail Formula 390 Tablets",
      "price": "৳5,350",
      "old": "৳5,990",
      "tint": "#f4fbd6",
      "image": "/home/products/youtheory-collagen-biotin-skin-hair-nail-formula-390-tablets.png",
      "handle": "youtheory-collagen-biotin-skin-hair-nail-formula-390-tablets"
    },
    {
      "brand": null,
      "title": "Weider Prime Testosterone Supplement 120 Capsules",
      "price": "৳6,190",
      "old": "৳6,590",
      "tint": "#f4fbd6",
      "image": "/home/products/weider-prime-testosterone-supplement-120-capsules.png",
      "handle": "weider-prime-testosterone-supplement-120-capsules"
    },
    {
      "brand": "VISTRA",
      "title": "Vistra Gluta Complex 800mg Plus 30 Tablets",
      "price": "৳2,390",
      "old": "৳2,790",
      "tint": "#e3f4e8",
      "image": "/home/products/vistra-gluta-complex-800mg-plus-30-tablets.png",
      "handle": "vistra-gluta-complex-800mg-plus-30-tablets"
    },
    {
      "brand": null,
      "title": "Vitabiotics Wellman Original 30 Tablets",
      "price": "৳1,190",
      "old": null,
      "tint": "#e3f4e8",
      "image": "/home/products/vitabiotics-wellman-original-30-tablets.png",
      "handle": "vitabiotics-wellman-original-30-tablets"
    }
  ],
  "beauty": [
    {
      "brand": null,
      "title": "Beauty Formulas Charcoal Detox Cleanser",
      "price": "৳690",
      "old": "৳820",
      "tint": "#ffeaf2",
      "image": "/home/products/beauty-formulas-charcoal-detox-cleanser.png",
      "handle": "beauty-formulas-charcoal-detox-cleanser"
    },
    {
      "brand": null,
      "title": "Beauty Formulas Charcoal Facial Scrub",
      "price": "৳620",
      "old": "৳850",
      "tint": "#ffeaf2",
      "image": "/home/products/beauty-formulas-charcoal-facial-scrub.png",
      "handle": "beauty-formulas-charcoal-facial-scrub"
    },
    {
      "brand": null,
      "title": "Isntree Hyaluronic Acid Watery Sun Gel 50ml",
      "price": "৳1,400",
      "old": "৳1,580",
      "tint": "#ffeaf2",
      "image": "/home/products/isntree-hyaluronic-acid-watery-sun-gel-50ml.png",
      "handle": "isntree-hyaluronic-acid-watery-sun-gel-50ml"
    },
    {
      "brand": null,
      "title": "Ketoconazole 1% Soap – 75g (Anti-Fungal Cleansing Bar)",
      "price": "৳320",
      "old": "৳350",
      "tint": "#ffeaf2",
      "image": "/home/products/ketoconazole-1-soap-75g-anti-fungal-cleansing-bar.png",
      "handle": "ketoconazole-1-soap-bangladesh"
    },
    {
      "brand": null,
      "title": "Isntree Hyaluronic Acid Airy Sun Stick 50ml",
      "price": "৳1,450",
      "old": "৳1,600",
      "tint": "#ffeaf2",
      "image": "/home/products/isntree-hyaluronic-acid-airy-sun-stick-50ml.png",
      "handle": "isntree-hyaluronic-acid-airy-sun-stick-50ml"
    },
    {
      "brand": null,
      "title": "J Vita Himalaya Pink Salt Foam Cleanser 100ml",
      "price": "৳690",
      "old": "৳750",
      "tint": "#ffeaf2",
      "image": "/home/products/j-vita-himalaya-pink-salt-foam-cleanser-100ml.png",
      "handle": "j-vita-himalaya-pink-salt-foam-cleanser-100ml"
    },
    {
      "brand": null,
      "title": "Jigott Goat Milk Extract Brightening Cream",
      "price": "৳840",
      "old": "৳890",
      "tint": "#ffeaf2",
      "image": "/home/products/jigott-goat-milk-extract-brightening-cream.png",
      "handle": "jigott-goat-milk-extract-brightening-cream"
    },
    {
      "brand": null,
      "title": "Gold 24k Whitening Serum Skin Brightening Anti-Wrinkle Serum 24k Gold 50 ml",
      "price": "৳720",
      "old": "৳850",
      "tint": "#ffeaf2",
      "image": "/home/products/gold-24k-whitening-serum-skin-brightening-anti-wrinkle-serum.png",
      "handle": "gold-24k-whitening-serum-skin-brightening-anti-wrinkle-serum-24k-gold-50-ml"
    }
  ]
}
