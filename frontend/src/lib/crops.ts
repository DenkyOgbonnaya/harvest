// Common Nigerian smallholder crops — powers the crop dropdown on produce
// intake. Free-text is still allowed (an "Other" option), mirroring how
// nigeria.ts backs the state/LGA selects.
export const CROPS: string[] = [
  "Maize",
  "Rice",
  "Cassava",
  "Yam",
  "Sorghum",
  "Millet",
  "Cowpea (Beans)",
  "Soybean",
  "Groundnut",
  "Sesame",
  "Cocoa",
  "Oil Palm",
  "Plantain",
  "Tomato",
  "Pepper",
  "Onion",
  "Ginger",
  "Cashew",
  "Cotton",
  "Wheat",
];

// The four supported intake units (mirror the backend ProduceUnit enum).
export const PRODUCE_UNITS = ["KG", "BAGS", "CRATES", "TONS"] as const;
export type ProduceUnit = (typeof PRODUCE_UNITS)[number];

export const GRADES = ["A", "B", "C"] as const;
export type ProduceGrade = (typeof GRADES)[number];
