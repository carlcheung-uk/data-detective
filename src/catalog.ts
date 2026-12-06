export interface Sku {
  code: string;
  name: string;
  /** Unit price in pence. Multiples of 5 so 20% VAT lands on a penny. */
  price: number;
}

export interface Town {
  name: string;
  prefix: string;
  postcodes: string[];
}

export const SKUS: readonly Sku[] = [
  { code: "HRB-1042", name: "Dried rosemary", price: 275 },
  { code: "TEA-2201", name: "Breakfast tea", price: 250 },
  { code: "JAM-3310", name: "Seville marmalade", price: 350 },
  { code: "OIL-4408", name: "Rapeseed oil", price: 500 },
  { code: "FLR-1180", name: "Plain flour", price: 100 },
  { code: "OAT-5520", name: "Porridge oats", price: 200 },
  { code: "HNY-2260", name: "Heather honey", price: 400 },
  { code: "BTR-7701", name: "Butter block", price: 150 },
  { code: "CHS-8812", name: "Mature cheddar", price: 1250 },
  { code: "SCP-0934", name: "Scouring soap", price: 175 },
  { code: "BSC-6640", name: "Water biscuits", price: 300 },
  { code: "CDL-2755", name: "Tallow candle", price: 225 },
  { code: "VNG-8126", name: "Malt vinegar", price: 180 },
  { code: "RCE-1509", name: "Pudding rice", price: 220 },
  { code: "YGT-9033", name: "Natural yoghurt", price: 125 },
  { code: "NUT-4471", name: "Cobnut sack", price: 640 },
];

export const SKU_CODES: readonly string[] = SKUS.map((sku) => sku.code);

export function skuByCode(code: string): Sku | undefined {
  return SKUS.find((sku) => sku.code === code);
}

export const TOWNS: readonly Town[] = [
  { name: "Leeds", prefix: "LS", postcodes: ["LS1 4DY", "LS2 7HZ", "LS6 2AB", "LS11 5QN"] },
  { name: "Manchester", prefix: "M", postcodes: ["M1 1AE", "M2 3WQ", "M15 4FN", "M20 2RN"] },
  { name: "Bristol", prefix: "BS", postcodes: ["BS1 4ST", "BS2 0JA", "BS8 1QU", "BS16 1QY"] },
  { name: "Glasgow", prefix: "G", postcodes: ["G1 1AA", "G2 3BZ", "G12 8QQ", "G41 2PE"] },
  { name: "Cardiff", prefix: "CF", postcodes: ["CF10 1EP", "CF11 9LJ", "CF24 3SG", "CF14 3UZ"] },
  { name: "Edinburgh", prefix: "EH", postcodes: ["EH1 1YZ", "EH2 2AN", "EH8 9YL", "EH11 1AF"] },
  { name: "Birmingham", prefix: "B", postcodes: ["B1 1AA", "B5 4BU", "B15 2TT", "B29 6SL"] },
  { name: "Liverpool", prefix: "L", postcodes: ["L1 8JQ", "L2 2DP", "L8 7NJ", "L17 8UG"] },
  { name: "Newcastle", prefix: "NE", postcodes: ["NE1 4ST", "NE2 1AP", "NE6 1DN", "NE15 8NY"] },
  { name: "Brighton", prefix: "BN", postcodes: ["BN1 1AL", "BN2 1TW", "BN3 2WN", "BN41 1HG"] },
  { name: "Oxford", prefix: "OX", postcodes: ["OX1 1DP", "OX2 6GG", "OX4 1FR", "OX3 7LF"] },
  { name: "Cambridge", prefix: "CB", postcodes: ["CB1 2JD", "CB2 1TN", "CB4 1WS", "CB5 8LD"] },
  { name: "Norwich", prefix: "NR", postcodes: ["NR1 3HZ", "NR2 1TF", "NR3 1AB", "NR4 7TJ"] },
  { name: "Sheffield", prefix: "S", postcodes: ["S1 2HH", "S2 4SU", "S10 2TN", "S11 8YZ"] },
  { name: "Nottingham", prefix: "NG", postcodes: ["NG1 5DT", "NG7 2RD", "NG2 1AE", "NG9 2LN"] },
  { name: "Southampton", prefix: "SO", postcodes: ["SO14 2AQ", "SO15 2GB", "SO16 6YD", "SO17 1BJ"] },
];

export function townByName(name: string): Town | undefined {
  return TOWNS.find((town) => town.name === name);
}

export function townNameForPrefix(prefix: string): string | null {
  return TOWNS.find((town) => town.prefix === prefix)?.name ?? null;
}

export const CUSTOMERS: readonly string[] = [
  "Lantern Grocer",
  "Moss & Kettle",
  "Pennywhistle Stores",
  "Quay Street Pantry",
  "Brindle Bakery",
  "Copper Beech Deli",
  "Wold & Wick",
  "Harbour Lamp Market",
  "Thistle & Rind",
  "Foxglove Provisions",
  "Marrow Lane Stores",
  "Pebble & Rye",
];

export const SUPPLIERS: readonly string[] = [
  "Northmill Farms",
  "Kettlebrook Dairy",
  "Ashwharf Mills",
  "Redlane Apiaries",
  "Cobble Press",
  "Yarrow Orchards",
  "Fenn & Brine",
  "Lowcart Growers",
];

export const DEPOTS: readonly string[] = [
  "Kirkstall Shed",
  "Canal Vault",
  "Wharf 3",
  "Night Gate",
  "Lantern Yard",
  "Cold Room B",
];

export const CLIENT_NAME = "Hearth & Crate";
