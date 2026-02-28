import { NextResponse } from "next/server";

export const runtime = "nodejs";



type Category =
  | "Nightlife"
  | "Luxury"
  | "Family"
  | "Relaxation"
  | "Practical Help"
  | "Food";

type TopPick = { title: string; reason: string };

type PlaceCandidate = {
  title: string;
  kind: string;
  lat?: number;
  lon?: number;
  address?: string;
  url?: string;
};

const UA = "GateGenieHackathonDemo/1.0 (contact: hackathon-demo)";


const OVERPASS_ENDPOINTS = [
  "https://overpass-api.de/api/interpreter",
  "https://overpass.kumi.systems/api/interpreter",
  "https://overpass.nchc.org.tw/api/interpreter",
];

function safeStr(x: any) {
  return (x ?? "").toString().trim();
}

function uniqByTitle(list: PlaceCandidate[], limit: number) {
  const seen = new Set<string>();
  const out: PlaceCandidate[] = [];
  for (const p of list) {
    const k = (p.title || "").toLowerCase();
    if (!k || seen.has(k)) continue;
    seen.add(k);
    out.push(p);
    if (out.length >= limit) break;
  }
  return out;
}

function osmUrl(type: "node" | "way" | "relation", id: number) {
  return `https://www.openstreetmap.org/${type}/${id}`;
}

async function geocodeCity(city: string, country: string) {
  const q = [city, country].filter(Boolean).join(", ");
  const url =
    "https://nominatim.openstreetmap.org/search?" +
    new URLSearchParams({ q, format: "json", limit: "1" }).toString();

  const res = await fetch(url, {
    headers: { "User-Agent": UA, Accept: "application/json" },
    next: { revalidate: 60 * 60 },
  });

  const raw = await res.text();
  if (!res.ok) throw new Error(`Geocoding failed: ${raw}`);

  const j = JSON.parse(raw);
  if (!j?.[0]) throw new Error("No geocode results");

  return { lat: Number(j[0].lat), lon: Number(j[0].lon) };
}

function filtersForCategory(category: Category, lat: number, lon: number) {

  const radius = 3500; 

  const around = `(around:${radius},${lat},${lon})`;

const food = [
  `nwr${around}["amenity"~"restaurant|cafe|fast_food|food_court"];`,
  `nwr${around}["shop"="bakery"];`,
];

const nightlife = [
  `nwr${around}["amenity"~"bar|pub|nightclub"];`,
  `nwr${around}["amenity"="casino"];`,
  `nwr${around}["amenity"="cinema"];`,
  `nwr${around}["amenity"="theatre"];`,
  `nwr${around}["amenity"="music_venue"];`,
];

const luxury = [
  `nwr${around}["shop"~"jewelry|boutique|fashion|clothes|department_store|perfume|watches"];`,
  `nwr${around}["tourism"="hotel"]["stars"];`,
  `nwr${around}["tourism"="hotel"];`,
  `nwr${around}["amenity"="spa"];`,
];

const family = [
  `nwr${around}["tourism"~"museum|attraction|zoo|theme_park|aquarium"];`,
  `nwr${around}["leisure"~"park|playground"];`,
  `nwr${around}["amenity"~"library|arts_centre"];`,
];

const relax = [
  `nwr${around}["leisure"~"park|garden"];`,
  `nwr${around}["natural"~"beach|wood|peak|water"];`,
  `nwr${around}["amenity"="spa"];`,
];

const practical = [
  `nwr${around}["public_transport"];`,
  `nwr${around}["amenity"~"pharmacy|hospital|police|atm"];`,
  `nwr${around}["amenity"="toilets"];`,
];

  const by: Record<Category, string[]> = {
    Food: food,
    Nightlife: nightlife,
    Luxury: luxury,
    Family: family,
    Relaxation: relax,
    "Practical Help": practical,
  };


  const commonOut = "out tags center 50;";

  return { lines: by[category], commonOut };
}

async function overpassPOIs(lat: number, lon: number, category: Category) {
  const { lines, commonOut } = filtersForCategory(category, lat, lon);

  const body = `
[out:json][timeout:25];
(
  ${lines.join("\n  ")}
);
${commonOut}
`;

  let raw = "";
  let lastErr = "";

  for (const endpoint of OVERPASS_ENDPOINTS) {
    try {
      const res = await fetch(endpoint, {
        method: "POST",
        headers: { "Content-Type": "text/plain", "User-Agent": UA },
        body,
        next: { revalidate: 60 * 10 },
      });

      raw = await res.text();
      if (res.ok) {
        lastErr = "";
        break;
      }
      lastErr = `Endpoint ${endpoint} failed: ${raw}`;
    } catch (e: any) {
      lastErr = `Endpoint ${endpoint} threw: ${safeStr(e?.message)}`;
    }
  }

  if (lastErr) {
    throw new Error(`Overpass failed: ${lastErr}`);
  }

  const j = JSON.parse(raw);
  const els: any[] = j?.elements ?? [];

  const candidates = els
    .map((e): PlaceCandidate | null => {
      const name = safeStr(e?.tags?.name);
      if (!name) return null;

      const kind =
        safeStr(e?.tags?.amenity) ||
        safeStr(e?.tags?.tourism) ||
        safeStr(e?.tags?.shop) ||
        safeStr(e?.tags?.leisure) ||
        safeStr(e?.tags?.public_transport) ||
        safeStr(e?.tags?.natural) ||
        "place";

      const lat2 = e?.lat ?? e?.center?.lat;
      const lon2 = e?.lon ?? e?.center?.lon;

      const addrParts = [
        safeStr(e?.tags?.["addr:housenumber"]),
        safeStr(e?.tags?.["addr:street"]),
        safeStr(e?.tags?.["addr:suburb"]),
        safeStr(e?.tags?.["addr:city"]),
      ].filter(Boolean);

      const address = addrParts.join(" ");

      const type = e?.type as "node" | "way" | "relation";
      const id = Number(e?.id);

      return {
        title: name,
        kind,
        lat: lat2 ? Number(lat2) : undefined,
        lon: lon2 ? Number(lon2) : undefined,
        address: address || undefined,
        url: type && id ? osmUrl(type, id) : undefined,
      };
    })
    .filter((x): x is PlaceCandidate => x !== null); 

  return uniqByTitle(candidates, 40);
}

function fallbackTips(country: string) {
  const c = country || "your destination";
  return [
    "Keep valuables close in crowded areas.",
    "Use licensed taxis or trusted ride apps.",
    `Check local advice + emergency numbers for ${c}.`,
  ];
}

async function callGeminiRank(params: {
  destination: string;
  category: Category;
  topCandidates: PlaceCandidate[];
  foodCandidates: PlaceCandidate[];
}) {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) throw new Error("Missing GEMINI_API_KEY in .env.local");

  const system = `
You are GateGenie. Choose ONLY from provided titles.
Return JSON only. No markdown. No backticks.

Schema:
{
  "topPicks":[{"title":"...","reason":"..."}],
  "foodPicks":["...","...","..."],
  "safetyTips":["...","...","..."]
}

Rules:
- title MUST exactly match one of the provided candidates.
- reasons <= 120 chars, mention why it fits the category.
- foodPicks should be from FOOD candidates.
`;

  const topList = params.topCandidates
    .slice(0, 30)
    .map(
      (c, i) =>
        `${i + 1}. ${c.title} (${c.kind})${c.address ? " - " + c.address : ""}`
    )
    .join("\n");

  const foodList = params.foodCandidates
    .slice(0, 30)
    .map(
      (c, i) =>
        `${i + 1}. ${c.title} (${c.kind})${c.address ? " - " + c.address : ""}`
    )
    .join("\n");

  const user = `
Destination: ${params.destination}
Category: ${params.category}

TOP CANDIDATES:
${topList}

FOOD CANDIDATES:
${foodList}

Pick:
- 5 topPicks from TOP CANDIDATES
- 3 foodPicks from FOOD CANDIDATES
- 3 safetyTips (generic but relevant)
Return JSON only.
`;


  const model = "gemini-2.5-flash";
  const endpoint =
    `https://generativelanguage.googleapis.com/v1/models/${model}:generateContent?key=` +
    encodeURIComponent(apiKey);

  const res = await fetch(endpoint, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      contents: [{ role: "user", parts: [{ text: system + "\n\n" + user }] }],
      generationConfig: { temperature: 0.5, maxOutputTokens: 800 },
    }),
  });

  const raw = await res.text();
  if (!res.ok) throw new Error(`Gemini API error: ${raw}`);

  const j = JSON.parse(raw);
  const text = safeStr(j?.candidates?.[0]?.content?.parts?.[0]?.text);


  const start = text.indexOf("{");
  const end = text.lastIndexOf("}");
  if (start === -1 || end === -1) {
    throw new Error(`Gemini did not return JSON: ${text.slice(0, 200)}...`);
  }

  const parsed = JSON.parse(text.slice(start, end + 1));
  return parsed as {
    topPicks: TopPick[];
    foodPicks: string[];
    safetyTips: string[];
  };
}

export async function POST(req: Request) {
  const body = await req.json();

  const city = safeStr(body.city);
  const country = safeStr(body.country);
  const category = (safeStr(body.category) as Category) || "Food";
  const returning = Boolean(body.returning);

  const destination =
    [city, country].filter(Boolean).join(", ") || "Unknown destination";


  const sponsor = {
    label: "Sponsored",
    title: "Partner pick",
    detail: `Exclusive offer aligned with ${destination} and your ${category} choice.`,
  };

  const preOrder = [
    { item: "Snack bundle", note: "Protein bar + chips + nuts", price: 7.5 },
    { item: "Soft drink", note: "Cola / Lemon / Water / Energy", price: 3.0 },
    { item: "Perfume (duty-free)", note: "Travel-size gift set", price: 49.0 },
    { item: "Tobacco", note: "Duty-free pack (18+)", price: 32.0 },
    { item: "Alcohol", note: "Mini bottle bundle (18+)", price: 26.0 },
  ];

  const returnDeals = returning
    ? [
        "Airport parking/transport discount",
        "Travel insurance partner offer",
        "Return-trip lounge access deal",
      ]
    : [];

  if (!city && !country) {
    return NextResponse.json({
      destination,
      category,
      topPicks: [],
      safetyTips: fallbackTips(country),
      foodPicks: [],
      sponsor,
      preOrder,
      returnDeals,
      error: "Missing city/country",
    });
  }

  try {

    const { lat, lon } = await geocodeCity(city || country, country);

    const topCandidates = await overpassPOIs(lat, lon, category);
    const foodCandidates = await overpassPOIs(lat, lon, "Food");

    const safeTop = topCandidates.length ? topCandidates : foodCandidates;
    const safeFood = foodCandidates.length ? foodCandidates : topCandidates;


    let topPicks: TopPick[] = [];
    let foodPicks: string[] = [];
    let safetyTips: string[] = [];

    try {
      const ranked = await callGeminiRank({
        destination,
        category,
        topCandidates: safeTop,
        foodCandidates: safeFood,
      });

      topPicks = Array.isArray(ranked.topPicks) ? ranked.topPicks.slice(0, 5) : [];
      foodPicks = Array.isArray(ranked.foodPicks) ? ranked.foodPicks.slice(0, 3) : [];
      safetyTips = Array.isArray(ranked.safetyTips) ? ranked.safetyTips.slice(0, 3) : [];
    } catch {

      topPicks = safeTop.slice(0, 5).map((p) => ({
        title: p.title,
        reason: `${p.kind}${p.address ? " • " + p.address : ""}`.slice(0, 120),
      }));
      foodPicks = safeFood.slice(0, 3).map((p) => p.title);
      safetyTips = fallbackTips(country);
    }


    const allowedTop = new Set(safeTop.map((x) => x.title));
    const allowedFood = new Set(safeFood.map((x) => x.title));

    topPicks = topPicks.filter((p) => allowedTop.has(p.title)).slice(0, 5);
    foodPicks = foodPicks.filter((t) => allowedFood.has(t)).slice(0, 3);

    if (topPicks.length < 3) {
      topPicks = safeTop.slice(0, 5).map((p) => ({
        title: p.title,
        reason: `${p.kind}${p.address ? " • " + p.address : ""}`.slice(0, 120),
      }));
    }
    if (foodPicks.length < 2) {
      foodPicks = safeFood.slice(0, 3).map((p) => p.title);
    }
    if (safetyTips.length < 2) safetyTips = fallbackTips(country);

    return NextResponse.json({
      destination,
      category,
      topPicks,
      safetyTips,
      foodPicks,
      sponsor,
      preOrder,
      returnDeals,
      meta: {
        source: "openstreetmap",
        topCandidates: safeTop.length,
        foodCandidates: safeFood.length,
      },
    });
  } catch (e: any) {
    return NextResponse.json({
      destination,
      category,
      topPicks: [
        { title: `Explore ${city || country}`, reason: `Popular areas and attractions in ${destination}.` },
        { title: "City centre", reason: `Great starting point for ${destination}.` },
        { title: "Main district", reason: `Good for walking + quick stops.` },
        { title: "Local landmark", reason: `A well-known spot in ${destination}.` },
        { title: "Scenic viewpoint", reason: `Relaxing option near central areas.` },
      ],
      safetyTips: fallbackTips(country),
      foodPicks: [
        `Popular food areas in ${city || country}`,
        `Well-known cafés in ${city || country}`,
        `Street food spots in ${city || country}`,
      ],
      sponsor,
      preOrder,
      returnDeals,
      error: "Fallback mode: " + safeStr(e?.message),
    });
  }
}