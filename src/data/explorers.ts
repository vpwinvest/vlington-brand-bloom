/**
 * Interactive property explorer data.
 *
 * Coordinates for `zones` are percentages (0–100) of the exterior image's
 * width/height. `shape: "polygon"` highlights an area (e.g. a building floor);
 * `shape: "hotspot"` places a pulsing marker (e.g. a room in a villa).
 *
 * To add a project: import its renders, add an entry below and link it with
 * `/explorar/<id>` (ProjectModal shows the button automatically).
 */
import velaris6 from "@/assets/velaris-6.png";
import velaris8 from "@/assets/velaris-8.png";
import velaris11 from "@/assets/velaris-11.png";
import velaris12 from "@/assets/velaris-12.png";
import velaris13 from "@/assets/velaris-13.png";
import velaris14 from "@/assets/velaris-14.png";
import velaris15 from "@/assets/velaris-15.png";
import velarisPlanP0 from "@/assets/velaris-plan-p0.webp";
import velarisPlanP1 from "@/assets/velaris-plan-p1.webp";
import velarisPlanP2 from "@/assets/velaris-plan-p2.webp";
import velarisAxoP0 from "@/assets/velaris-axo-p0.webp";
import velarisAxoP1 from "@/assets/velaris-axo-p1.webp";
import velarisAxoP2 from "@/assets/velaris-axo-p2.webp";
import bridgeHouse2 from "@/assets/bridge-house-2.jpg";
import bridgeHouse9 from "@/assets/bridge-house-9.jpg";
import bridgeHouse13 from "@/assets/bridge-house-13.jpg";
import bridgeHouse15 from "@/assets/bridge-house-15.jpg";
import bridgeHouse20 from "@/assets/bridge-house-20.png";
import bridgeHouse21 from "@/assets/bridge-house-21.png";
import bridgeHouse22 from "@/assets/bridge-house-22.png";
import bridgeHouse24 from "@/assets/bridge-house-24.png";
import bridgeHouse25 from "@/assets/bridge-house-25.png";
import bridgeHouse26 from "@/assets/bridge-house-26.png";

export type Localized = { pt: string; en: string };

export interface ExplorerRoom {
  id: string;
  name: Localized;
  image: string;
}

export interface ExplorerZone {
  id: string;
  shape: "polygon" | "hotspot";
  /** polygon: "x,y x,y ..." in %, hotspot: [x, y] in % */
  points?: string;
  at?: [number, number];
  label: Localized;
  sublabel?: Localized;
  /** Room ids shown in the tour when this zone is chosen (first one opens). */
  rooms: string[];
  /** Optional floor plan shown when the zone is selected: 3D axonometric + 2D plan. */
  plan?: { axo: string; flat: string };
  /** Optional facts for this zone (replace the project facts in the panel). */
  facts?: { label: Localized; value: Localized }[];
}

export interface ExplorerProject {
  id: string;
  title: string;
  location: string;
  kind: Localized;
  intro: Localized;
  exterior: string;
  /** Aspect ratio (w/h) of the exterior image, used to keep overlays aligned. */
  exteriorRatio: number;
  hint: Localized;
  facts: { label: Localized; value: Localized }[];
  zones: ExplorerZone[];
  rooms: ExplorerRoom[];
}

const L = (pt: string, en: string): Localized => ({ pt, en });

// Velaris · Bloco tipo B/C/D (Apresentação Atalaia, Xpression, p. 20)
const velarisBlockFacts = [
  { label: L("Fogos no bloco", "Units in block"), value: L("7", "7") },
  { label: L("Tipologias", "Types"), value: L("T1 · T2 · T3 · T4", "1 – 4 bed") },
  { label: L("Área bruta", "Gross area"), value: L("1.036 m²", "1,036 m²") },
  { label: L("Pisos", "Floors"), value: L("2 + recuado", "2 + setback") },
];
const velarisPlans = {
  p0: { axo: velarisAxoP0, flat: velarisPlanP0 },
  p1: { axo: velarisAxoP1, flat: velarisPlanP1 },
  p2: { axo: velarisAxoP2, flat: velarisPlanP2 },
};

export const explorers: Record<string, ExplorerProject> = {
  "velaris-atalaya": {
    id: "velaris-atalaya",
    title: "Velaris Atalaya",
    location: "Atalaia, Lourinhã",
    kind: L("Condomínio de Luxo", "Luxury Condominium"),
    intro: L(
      "Escolha um piso e entre na residência.",
      "Choose a floor and step inside the residence.",
    ),
    exterior: velaris8,
    exteriorRatio: 1920 / 1080,
    hint: L("Selecione um piso", "Select a floor"),
    facts: [
      { label: L("Fogos", "Units"), value: L("34", "34") },
      { label: L("Tipologias", "Types"), value: L("T1 – T4", "1 – 4 bed") },
      { label: L("Villas", "Villas"), value: L("5 vista mar", "5 sea view") },
      { label: L("Estado", "Status"), value: L("Em Projeto", "In Design") },
    ],
    zones: [
      {
        id: "b-2",
        shape: "polygon",
        points: "44,18 47,11 60,6.5 96,5 98,9 96,14 93,19 98,20 97,23 46,24 43,21",
        label: L("Bloco B · Piso 2", "Block B · Level 2"),
        sublabel: L("Piso recuado · grandes terraços", "Setback floor · large terraces"),
        rooms: ["terrace", "living", "kitchen", "suite", "view"],
        plan: velarisPlans.p2,
        facts: velarisBlockFacts,
      },
      {
        id: "b-1",
        shape: "polygon",
        points: "43,24 98,21 99,25 95,31 94,37 98,38 97,41 50,42 46,41 44,37 46,33 43,29",
        label: L("Bloco B · Piso 1", "Block B · Level 1"),
        sublabel: L("Varandas ajardinadas", "Planted balconies"),
        rooms: ["living", "kitchen", "suite", "terrace", "view"],
        plan: velarisPlans.p1,
        facts: velarisBlockFacts,
      },
      {
        id: "b-0",
        shape: "polygon",
        points: "46,42 97,40 94,46 94,57 46,57",
        label: L("Bloco B · Piso 0", "Block B · Level 0"),
        sublabel: L("Acesso à praça", "Plaza level"),
        rooms: ["living", "kitchen", "suite", "garage"],
        plan: velarisPlans.p0,
        facts: velarisBlockFacts,
      },
      {
        id: "c-2",
        shape: "polygon",
        points: "5,30 7,26 20,23 30,22.5 40,25 36,28 36,34 6,34",
        label: L("Bloco C · Piso 2", "Block C · Level 2"),
        sublabel: L("Piso recuado · grandes terraços", "Setback floor · large terraces"),
        rooms: ["terrace", "living", "kitchen", "suite", "view"],
        plan: velarisPlans.p2,
        facts: velarisBlockFacts,
      },
      {
        id: "c-1",
        shape: "polygon",
        points: "6,34 36,34 47,35.5 47,43 36,46 10,46 12,40",
        label: L("Bloco C · Piso 1", "Block C · Level 1"),
        sublabel: L("Varandas ajardinadas", "Planted balconies"),
        rooms: ["living", "kitchen", "suite", "terrace", "view"],
        plan: velarisPlans.p1,
        facts: velarisBlockFacts,
      },
      {
        id: "c-0",
        shape: "polygon",
        points: "10,46 47,46 47,48 36,48 36,57 12,57",
        label: L("Bloco C · Piso 0", "Block C · Level 0"),
        sublabel: L("Acesso à praça", "Plaza level"),
        rooms: ["living", "kitchen", "suite", "garage"],
        plan: velarisPlans.p0,
        facts: velarisBlockFacts,
      },
    ],
    rooms: [
      { id: "living", name: L("Sala de Estar", "Living Room"), image: velaris11 },
      { id: "kitchen", name: L("Cozinha & Jantar", "Kitchen & Dining"), image: velaris12 },
      { id: "suite", name: L("Suite Principal", "Primary Suite"), image: velaris13 },
      { id: "terrace", name: L("Terraço", "Terrace"), image: velaris6 },
      { id: "view", name: L("Vista Oceano", "Ocean View"), image: velaris14 },
      { id: "garage", name: L("Chegada & Estacionamento", "Arrival & Parking"), image: velaris15 },
    ],
  },

  "bridge-house": {
    id: "bridge-house",
    title: "Bridge House",
    location: "Quinta de Fez, Turcifal",
    kind: L("Moradia Contemporânea", "Contemporary Villa"),
    intro: L(
      "Explore a moradia espaço a espaço.",
      "Explore the villa space by space.",
    ),
    exterior: bridgeHouse21,
    exteriorRatio: 1673 / 940,
    hint: L("Toque num ponto para entrar", "Tap a point to step inside"),
    facts: [
      { label: L("Quartos", "Bedrooms"), value: L("4", "4") },
      { label: L("Casas de banho", "Bathrooms"), value: L("5", "5") },
      { label: L("Área", "Area"), value: L("350 m²", "350 m²") },
      { label: L("Terreno", "Plot"), value: L("1.100 m²", "1,100 m²") },
    ],
    zones: [
      {
        id: "bridge",
        shape: "hotspot",
        at: [27, 37],
        label: L("Ponte de Entrada", "Entrance Bridge"),
        rooms: ["arrival", "garage", "living"],
      },
      {
        id: "living",
        shape: "hotspot",
        at: [56, 62],
        label: L("Sala & Cozinha", "Living & Kitchen"),
        rooms: ["living", "kitchen", "dining"],
      },
      {
        id: "suite",
        shape: "hotspot",
        at: [76, 64],
        label: L("Suites", "Suites"),
        rooms: ["suite", "bedroom", "bath"],
      },
      {
        id: "pool",
        shape: "hotspot",
        at: [64, 78],
        label: L("Piscina & Jardim", "Pool & Garden"),
        rooms: ["garden", "living"],
      },
      {
        id: "porch",
        shape: "hotspot",
        at: [36, 66],
        label: L("Alpendre", "Porch"),
        rooms: ["garden", "dining", "living"],
      },
    ],
    rooms: [
      { id: "arrival", name: L("Chegada", "Arrival"), image: bridgeHouse20 },
      { id: "living", name: L("Sala de Estar", "Living Room"), image: bridgeHouse24 },
      { id: "kitchen", name: L("Cozinha", "Kitchen"), image: bridgeHouse26 },
      { id: "dining", name: L("Sala de Jantar", "Dining Room"), image: bridgeHouse9 },
      { id: "suite", name: L("Suite Principal", "Primary Suite"), image: bridgeHouse25 },
      { id: "bedroom", name: L("Quarto", "Bedroom"), image: bridgeHouse13 },
      { id: "bath", name: L("Casa de Banho", "Bathroom"), image: bridgeHouse15 },
      { id: "garden", name: L("Alpendre & Jardim", "Porch & Garden"), image: bridgeHouse22 },
      { id: "garage", name: L("Garagem de Design", "Designer Garage"), image: bridgeHouse2 },
    ],
  },
};

export const hasExplorer = (projectId: string) => projectId in explorers;
