import type { BikeSpec, PaintPreset } from "../types";

export const PAINT_PRESETS: PaintPreset[] = [
  { id: "factory", name: "Factory", color: "", accent: "" },
  { id: "rosso", name: "Rosso Corsa", color: "#e6192e", accent: "#f8fafc" },
  { id: "cobalt", name: "Apex Blue", color: "#1565ff", accent: "#7be3ff" },
  { id: "stealth", name: "Stealth Carbon", color: "#1d222c", accent: "#ff2a4b" },
  { id: "acid", name: "Acid Lime", color: "#39f578", accent: "#0b1912" },
  { id: "solar", name: "Solar Gold", color: "#f7b519", accent: "#17140d" },
  { id: "ultraviolet", name: "Ultraviolet", color: "#9c2cff", accent: "#5dffcb" },
];

export const BIKES: BikeSpec[] = [
  {
    id: "street150",
    name: "Street 150",
    bikeClass: "Commuter Racer",
    bodyStyle: "naked",
    price: 0,
    color: "#d50f2b",
    accent: "#f3f6ff",
    description:
      "Light, agile, and forgiving. The ideal machine to master cornering, drifting, and nitro timing.",
    ownedByDefault: true,
    stats: {
      topSpeed: 42,
      acceleration: 14,
      braking: 22,
      handling: 1.16,
      grip: 0.92,
      nitroCapacity: 60,
      nitroBoost: 8,
    },
  },
  {
    id: "street400",
    name: "Street 400",
    bikeClass: "Streetfighter",
    bodyStyle: "naked",
    price: 1200,
    color: "#1468ff",
    accent: "#9ed8ff",
    description:
      "A punchy twin-cylinder street machine with stronger mid-range pull and crisp turn-in.",
    stats: {
      topSpeed: 47,
      acceleration: 16.5,
      braking: 25,
      handling: 1.08,
      grip: 0.97,
      nitroCapacity: 72,
      nitroBoost: 9,
    },
  },
  {
    id: "sport600",
    name: "Sport 600",
    bikeClass: "Supersport",
    bodyStyle: "sport",
    price: 3500,
    color: "#ff5a1f",
    accent: "#f9f9f9",
    description:
      "Razor-sharp middleweight track weapon built for flowing S-curves and high-RPM exits.",
    stats: {
      topSpeed: 53,
      acceleration: 20,
      braking: 29,
      handling: 1.04,
      grip: 1.02,
      nitroCapacity: 82,
      nitroBoost: 10.5,
    },
  },
  {
    id: "dirtPhantom",
    name: "Dirt Phantom",
    bikeClass: "Supermoto / Stunt",
    bodyStyle: "dirt",
    price: 5000,
    color: "#f2b51f",
    accent: "#1a1710",
    description:
      "Tall stance and featherweight flickability. Slides effortlessly through hairpins to farm nitro.",
    stats: {
      topSpeed: 46,
      acceleration: 19,
      braking: 24,
      handling: 1.28,
      grip: 0.86,
      nitroCapacity: 78,
      nitroBoost: 10,
    },
  },
  {
    id: "superbike1000",
    name: "Superbike 1000",
    bikeClass: "Liter Superbike",
    bodyStyle: "sport",
    price: 7000,
    color: "#0fd1a8",
    accent: "#e9fffb",
    description:
      "Championship-spec aero fairings, ferocious top-end drive, and carbon-grade stopping power.",
    stats: {
      topSpeed: 58,
      acceleration: 23.5,
      braking: 33,
      handling: 0.96,
      grip: 1.07,
      nitroCapacity: 92,
      nitroBoost: 12.5,
    },
  },
  {
    id: "thunderStrike",
    name: "Thunder Strike",
    bikeClass: "Power Cruiser",
    bodyStyle: "cruiser",
    price: 8000,
    color: "#ffaa00",
    accent: "#3a3f4a",
    description:
      "Low-slung muscle with monstrous traction and planted high-speed stability on long straights.",
    stats: {
      topSpeed: 52,
      acceleration: 22.5,
      braking: 27,
      handling: 0.96,
      grip: 1.16,
      nitroCapacity: 80,
      nitroBoost: 10.5,
    },
  },
  {
    id: "electricVolt",
    name: "Electric Volt",
    bikeClass: "Hyper EV",
    bodyStyle: "electric",
    isElectric: true,
    price: 9000,
    color: "#44d7ff",
    accent: "#07131f",
    description:
      "Silent inverter scream and brutal instant torque off the line with seamless linear delivery.",
    stats: {
      topSpeed: 56,
      acceleration: 30,
      braking: 30,
      handling: 1.04,
      grip: 1.04,
      nitroCapacity: 70,
      nitroBoost: 12,
    },
  },
  {
    id: "carbonFury",
    name: "Carbon Fury",
    bikeClass: "Track Special",
    bodyStyle: "sport",
    price: 12000,
    color: "#1f242e",
    accent: "#ff2d46",
    description:
      "Full dry-carbon monocoque with downforce winglets and telepathic braking stability.",
    stats: {
      topSpeed: 61,
      acceleration: 25.5,
      braking: 35,
      handling: 1.12,
      grip: 1.12,
      nitroCapacity: 90,
      nitroBoost: 13.5,
    },
  },
  {
    id: "hyperbikeX",
    name: "Hyperbike X",
    bikeClass: "Hyperbike",
    bodyStyle: "hyper",
    price: 14000,
    color: "#ff1e3c",
    accent: "#130c11",
    description:
      "Wind-tunnel prototype engineered strictly for blistering terminal velocity.",
    stats: {
      topSpeed: 65,
      acceleration: 26.5,
      braking: 35,
      handling: 0.9,
      grip: 1.1,
      nitroCapacity: 105,
      nitroBoost: 14.5,
    },
  },
  {
    id: "neonSpectre",
    name: "Neon Spectre",
    bikeClass: "Concept",
    bodyStyle: "concept",
    price: 18000,
    color: "#b028ff",
    accent: "#5dffbd",
    description:
      "Blade-edged future prototype carrying a massive plasma-nitro tank and active aero grip.",
    stats: {
      topSpeed: 63,
      acceleration: 25,
      braking: 33,
      handling: 1.1,
      grip: 1.06,
      nitroCapacity: 125,
      nitroBoost: 15.5,
    },
  },
  {
    id: "cyberNinja",
    name: "Cyber Ninja",
    bikeClass: "Experimental EV",
    bodyStyle: "concept",
    isElectric: true,
    price: 22000,
    color: "#00ff88",
    accent: "#062e1e",
    description:
      "Overclocked dual-drive experimental frame with unmatched boost impulse and agile yaw control.",
    stats: {
      topSpeed: 64,
      acceleration: 28.5,
      braking: 32,
      handling: 1.16,
      grip: 1.02,
      nitroCapacity: 115,
      nitroBoost: 16.5,
    },
  },
];

export const DEFAULT_BIKE_ID = "street150";

export function getBike(id: string): BikeSpec {
  return BIKES.find((bike) => bike.id === id) ?? BIKES[0];
}

export function resolveBikeColors(
  bike: BikeSpec,
  customPaints: Record<string, string>
): { color: string; accent: string } {
  const presetId = customPaints[bike.id];
  if (!presetId || presetId === "factory") {
    return { color: bike.color, accent: bike.accent };
  }
  const preset = PAINT_PRESETS.find((p) => p.id === presetId);
  if (!preset || !preset.color) {
    return { color: bike.color, accent: bike.accent };
  }
  return { color: preset.color, accent: preset.accent };
}
