export type PlanId = "esperanza" | "sur" | "roble" | "generico";
export type SheetIndex = 1 | 2 | 3 | 4;
export type Pt = [number, number];

export type SheetLayout = {
  drifts: Pt[][];
  rooms: Array<{ x: number; y: number; rx: number; ry: number }>;
  labels: Array<{ x: number; y: number; text: string }>;
  caption: string;
};

export const sheetLabels: Record<SheetIndex, string> = {
  1: "Acceso",
  2: "Producción",
  3: "Profundización",
  4: "Fondo"
};

// Hojas 2 a 4. La hoja 1 sigue siendo el plano que ya estaba dibujado,
// porque ahí viven las coordenadas guardadas.
export const sheetLayouts: Record<PlanId, Record<Exclude<SheetIndex, 1>, SheetLayout>> = {
  esperanza: {
    2: {
      drifts: [
        [[10, 22], [38, 22], [38, 46], [72, 46], [90, 46]],
        [[38, 46], [38, 70], [60, 70]]
      ],
      rooms: [
        { x: 10, y: 22, rx: 28, ry: 22 },
        { x: 90, y: 46, rx: 30, ry: 24 }
      ],
      labels: [
        { x: 14, y: 16, text: "Acceso nv 2" },
        { x: 44, y: 40, text: "Frente" },
        { x: 42, y: 76, text: "Crucero" }
      ],
      caption: "Esperanza · hoja 2 · producción"
    },
    3: {
      drifts: [[[14, 24], [48, 24], [48, 50], [80, 50], [80, 74], [28, 74], [28, 50], [14, 50]]],
      rooms: [
        { x: 14, y: 24, rx: 26, ry: 20 },
        { x: 80, y: 74, rx: 32, ry: 22 }
      ],
      labels: [
        { x: 20, y: 18, text: "Rampa" },
        { x: 52, y: 44, text: "Galería" },
        { x: 58, y: 80, text: "Cámara" }
      ],
      caption: "Esperanza · hoja 3 · profundización"
    },
    4: {
      drifts: [[[16, 78], [46, 78], [46, 42], [78, 42], [92, 58]]],
      rooms: [
        { x: 16, y: 78, rx: 26, ry: 20 },
        { x: 92, y: 58, rx: 28, ry: 22 },
        { x: 46, y: 42, rx: 24, ry: 18 }
      ],
      labels: [
        { x: 20, y: 70, text: "Galería fondo" },
        { x: 50, y: 36, text: "Refugio" },
        { x: 78, y: 66, text: "Bombeo" }
      ],
      caption: "Esperanza · hoja 4 · fondo"
    }
  },
  sur: {
    2: {
      drifts: [[[14, 26], [40, 26], [40, 48], [66, 48], [66, 70], [88, 70]]],
      rooms: [
        { x: 14, y: 26, rx: 26, ry: 20 },
        { x: 88, y: 70, rx: 30, ry: 22 }
      ],
      labels: [
        { x: 18, y: 18, text: "Arranque" },
        { x: 48, y: 42, text: "Galería este" },
        { x: 70, y: 78, text: "Ventilación" }
      ],
      caption: "San Rafael · hoja 2 · producción"
    },
    3: {
      drifts: [
        [[12, 32], [88, 32]],
        [[12, 66], [88, 66]],
        [[24, 32], [24, 66]],
        [[56, 32], [56, 66]]
      ],
      rooms: [
        { x: 12, y: 32, rx: 24, ry: 18 },
        { x: 88, y: 66, rx: 26, ry: 20 }
      ],
      labels: [
        { x: 30, y: 26, text: "Frente" },
        { x: 30, y: 74, text: "Crucero" },
        { x: 62, y: 50, text: "Chimenea" }
      ],
      caption: "San Rafael · hoja 3 · profundización"
    },
    4: {
      drifts: [[[18, 80], [74, 80], [74, 46], [36, 46], [36, 22], [88, 22]]],
      rooms: [
        { x: 18, y: 80, rx: 26, ry: 20 },
        { x: 88, y: 22, rx: 26, ry: 20 }
      ],
      labels: [
        { x: 28, y: 88, text: "Nivel fondo" },
        { x: 40, y: 40, text: "Retorno" },
        { x: 70, y: 16, text: "Salida" }
      ],
      caption: "San Rafael · hoja 4 · fondo"
    }
  },
  roble: {
    2: {
      drifts: [
        [[12, 28], [82, 28]],
        [[40, 16], [40, 28], [40, 52], [72, 52], [72, 74]]
      ],
      rooms: [
        { x: 12, y: 28, rx: 26, ry: 20 },
        { x: 72, y: 74, rx: 30, ry: 22 }
      ],
      labels: [
        { x: 18, y: 20, text: "Galería 210" },
        { x: 48, y: 46, text: "Taller" },
        { x: 76, y: 66, text: "Frente" }
      ],
      caption: "El Roble · hoja 2 · producción"
    },
    3: {
      drifts: [
        [[10, 64], [90, 64]],
        [[10, 64], [10, 30], [48, 30]],
        [[64, 64], [64, 38], [90, 38]]
      ],
      rooms: [
        { x: 10, y: 64, rx: 24, ry: 18 },
        { x: 90, y: 38, rx: 26, ry: 20 }
      ],
      labels: [
        { x: 24, y: 58, text: "Galería 340" },
        { x: 28, y: 24, text: "Realce" },
        { x: 70, y: 72, text: "Bombeo" }
      ],
      caption: "El Roble · hoja 3 · profundización"
    },
    4: {
      drifts: [[[16, 82], [52, 82], [52, 48], [84, 48], [84, 22]]],
      rooms: [
        { x: 16, y: 82, rx: 28, ry: 20 },
        { x: 52, y: 82, rx: 30, ry: 22 },
        { x: 84, y: 22, rx: 26, ry: 20 }
      ],
      labels: [
        { x: 20, y: 74, text: "Refugio" },
        { x: 58, y: 42, text: "Rampa" },
        { x: 70, y: 16, text: "Frente norte" }
      ],
      caption: "El Roble · hoja 4 · fondo"
    }
  },
  generico: {
    2: {
      drifts: [
        [[18, 28], [82, 28]],
        [[18, 28], [18, 48]],
        [[50, 28], [50, 48]],
        [[82, 28], [82, 48]]
      ],
      rooms: [{ x: 18, y: 28, rx: 24, ry: 18 }],
      labels: [{ x: 28, y: 22, text: "Nivel de producción" }],
      caption: "Referencia · hoja 2"
    },
    3: {
      drifts: [
        [[18, 52], [82, 52]],
        [[18, 52], [18, 72]],
        [[50, 52], [50, 72]],
        [[82, 52], [82, 72]]
      ],
      rooms: [{ x: 82, y: 72, rx: 24, ry: 18 }],
      labels: [{ x: 28, y: 46, text: "Nivel de profundización" }],
      caption: "Referencia · hoja 3"
    },
    4: {
      drifts: [
        [[18, 76], [82, 76]],
        [[18, 58], [18, 76]],
        [[50, 58], [50, 76]],
        [[82, 58], [82, 76]]
      ],
      rooms: [{ x: 50, y: 76, rx: 26, ry: 18 }],
      labels: [{ x: 28, y: 86, text: "Nivel de fondo" }],
      caption: "Referencia · hoja 4"
    }
  }
};

// Tramo de la hoja 1 que ya está dibujado. Sirve para sentar gente nueva sobre la labor, no para redibujarla.
export const sheetOneDrift: Record<PlanId, Pt[]> = {
  esperanza: [[12, 18], [33, 45], [51, 68], [78, 66]],
  sur: [[12, 18], [12, 33], [23, 48], [34, 63], [32, 76], [45, 78]],
  roble: [[8, 7], [10, 24], [14, 36], [21, 46], [22, 60], [26, 72]],
  generico: [[18, 22], [82, 22]]
};

export type ZoneSeed = {
  name: string;
  level: string;
  sheet: SheetIndex;
  x: number;
  y: number;
};

export const zoneCatalog: Record<string, ZoneSeed[]> = {
  "Mina Esperanza Norte": [
    { name: "Entrada principal", level: "Superficie", sheet: 1, x: 12, y: 18 },
    { name: "Galeria Norte", level: "Nivel 1", sheet: 1, x: 50, y: 34 },
    { name: "Camara inferior", level: "Nivel 1", sheet: 1, x: 78, y: 66 },
    { name: "Camara de extraccion A", level: "Nivel 2", sheet: 2, x: 72, y: 46 },
    { name: "Refugio interno", level: "Nivel 2", sheet: 2, x: 60, y: 70 },
    { name: "Galeria 3", level: "Nivel 3", sheet: 3, x: 48, y: 50 },
    { name: "Camara de produccion", level: "Nivel 3", sheet: 3, x: 80, y: 74 },
    { name: "Bombeo fondo", level: "Nivel 4", sheet: 4, x: 92, y: 58 },
    { name: "Refugio fondo", level: "Nivel 4", sheet: 4, x: 46, y: 42 }
  ],
  "Mina San Rafael Sur": [
    { name: "Bocamina Sur", level: "Superficie", sheet: 1, x: 12, y: 18 },
    { name: "Rampa Central", level: "Nivel 1", sheet: 1, x: 34, y: 63 },
    { name: "Conexion este", level: "Nivel 1", sheet: 1, x: 78, y: 66 },
    { name: "Galeria Este", level: "Nivel 2", sheet: 2, x: 66, y: 48 },
    { name: "Camara de ventilacion", level: "Nivel 2", sheet: 2, x: 88, y: 70 },
    { name: "Frente de avance B", level: "Nivel 3", sheet: 3, x: 56, y: 32 },
    { name: "Crucero 3", level: "Nivel 3", sheet: 3, x: 24, y: 66 },
    { name: "Nivel fondo", level: "Nivel 4", sheet: 4, x: 74, y: 80 },
    { name: "Retorno fondo", level: "Nivel 4", sheet: 4, x: 36, y: 22 }
  ],
  "Socavon Central El Roble": [
    { name: "Bocamina", level: "Superficie", sheet: 1, x: 8, y: 7 },
    { name: "Rampa principal", level: "Nivel 1", sheet: 1, x: 21, y: 46 },
    { name: "Corte de bombeo", level: "Nivel 1", sheet: 1, x: 52, y: 88 },
    { name: "Lazo del corte", level: "Nivel 1", sheet: 1, x: 84, y: 47 },
    { name: "Galeria 210", level: "Nivel 2", sheet: 2, x: 40, y: 28 },
    { name: "Taller de avance", level: "Nivel 2", sheet: 2, x: 72, y: 52 },
    { name: "Galeria 340", level: "Nivel 3", sheet: 3, x: 48, y: 30 },
    { name: "Camara de bombeo", level: "Nivel 3", sheet: 3, x: 64, y: 64 },
    { name: "Refugio 4", level: "Nivel 4", sheet: 4, x: 52, y: 82 },
    { name: "Frente norte", level: "Nivel 4", sheet: 4, x: 84, y: 22 }
  ]
};

export type NodeSeed = {
  suffix: string;
  name: string;
  sheet: Exclude<SheetIndex, 1>;
  x: number;
  y: number;
  zoneName: string;
};

// El sufijo entra en {PRE}-NOD-{número}. Los nodos viejos (GW-*) se quedan en la hoja 1.
export const nodeCatalog: Record<string, NodeSeed[]> = {
  "Mina Esperanza Norte": [
    { suffix: "21", name: "Nodo frente hoja 2", sheet: 2, x: 38, y: 22, zoneName: "Camara de extraccion A" },
    { suffix: "22", name: "Nodo crucero hoja 2", sheet: 2, x: 72, y: 46, zoneName: "Camara de extraccion A" },
    { suffix: "23", name: "Nodo refugio hoja 2", sheet: 2, x: 60, y: 70, zoneName: "Refugio interno" },
    { suffix: "31", name: "Nodo galeria hoja 3", sheet: 3, x: 48, y: 24, zoneName: "Galeria 3" },
    { suffix: "32", name: "Nodo camara hoja 3", sheet: 3, x: 80, y: 50, zoneName: "Camara de produccion" },
    { suffix: "33", name: "Nodo loop hoja 3", sheet: 3, x: 28, y: 74, zoneName: "Camara de produccion" },
    { suffix: "41", name: "Nodo fondo hoja 4", sheet: 4, x: 46, y: 78, zoneName: "Refugio fondo" },
    { suffix: "42", name: "Nodo refugio hoja 4", sheet: 4, x: 46, y: 42, zoneName: "Refugio fondo" },
    { suffix: "43", name: "Nodo bombeo hoja 4", sheet: 4, x: 92, y: 58, zoneName: "Bombeo fondo" }
  ],
  "Mina San Rafael Sur": [
    { suffix: "21", name: "Nodo arranque hoja 2", sheet: 2, x: 40, y: 26, zoneName: "Galeria Este" },
    { suffix: "22", name: "Nodo este hoja 2", sheet: 2, x: 66, y: 48, zoneName: "Galeria Este" },
    { suffix: "23", name: "Nodo ventilacion hoja 2", sheet: 2, x: 88, y: 70, zoneName: "Camara de ventilacion" },
    { suffix: "31", name: "Nodo frente hoja 3", sheet: 3, x: 56, y: 32, zoneName: "Frente de avance B" },
    { suffix: "32", name: "Nodo crucero hoja 3", sheet: 3, x: 24, y: 66, zoneName: "Crucero 3" },
    { suffix: "33", name: "Nodo paralelo hoja 3", sheet: 3, x: 88, y: 66, zoneName: "Crucero 3" },
    { suffix: "41", name: "Nodo fondo hoja 4", sheet: 4, x: 74, y: 80, zoneName: "Nivel fondo" },
    { suffix: "42", name: "Nodo retorno hoja 4", sheet: 4, x: 36, y: 46, zoneName: "Retorno fondo" },
    { suffix: "43", name: "Nodo salida hoja 4", sheet: 4, x: 88, y: 22, zoneName: "Retorno fondo" }
  ],
  "Socavon Central El Roble": [
    { suffix: "21", name: "Nodo galeria 210", sheet: 2, x: 40, y: 28, zoneName: "Galeria 210" },
    { suffix: "22", name: "Nodo taller hoja 2", sheet: 2, x: 72, y: 52, zoneName: "Taller de avance" },
    { suffix: "23", name: "Nodo frente hoja 2", sheet: 2, x: 82, y: 28, zoneName: "Galeria 210" },
    { suffix: "31", name: "Nodo realce hoja 3", sheet: 3, x: 48, y: 30, zoneName: "Galeria 340" },
    { suffix: "32", name: "Nodo bombeo hoja 3", sheet: 3, x: 64, y: 64, zoneName: "Camara de bombeo" },
    { suffix: "33", name: "Nodo coladero hoja 3", sheet: 3, x: 90, y: 38, zoneName: "Camara de bombeo" },
    { suffix: "41", name: "Nodo refugio hoja 4", sheet: 4, x: 52, y: 82, zoneName: "Refugio 4" },
    { suffix: "42", name: "Nodo rampa hoja 4", sheet: 4, x: 52, y: 48, zoneName: "Refugio 4" },
    { suffix: "43", name: "Nodo frente norte", sheet: 4, x: 84, y: 22, zoneName: "Frente norte" }
  ]
};

export const legacyNodePos: Record<string, Pt> = {
  "GW-ENTRADA-001": [12, 18],
  "GW-NORTE-002": [50, 34],
  "GW-REFUGIO-003": [78, 66],
  "GW-AVANCE-005": [12, 18],
  "GW-SUR-001": [50, 34],
  "GW-RAMPA-002": [78, 66],
  "GW-ESTE-003": [32, 76],
  "GW-VENT-004": [84, 44]
};

export function planOfMine(name?: string): PlanId {
  const value = (name ?? "").toLowerCase();
  if (value.includes("roble")) return "roble";
  if (value.includes("esperanza")) return "esperanza";
  if (value.includes("rafael")) return "sur";
  return "generico";
}

export function minePrefix(name?: string) {
  const value = (name ?? "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase();
  if (value.includes("esperanza")) return "EN";
  if (value.includes("rafael")) return "SR";
  if (value.includes("roble")) return "RB";
  const letters = value.replace(/[^a-z]/g, "");
  return (letters.slice(0, 2) || "mn").toUpperCase();
}

export function samplesAlong(points: Pt[], count: number): Pt[] {
  if (count <= 0 || points.length === 0) return [];
  if (points.length === 1) return Array.from({ length: count }, () => points[0]);
  const lengths: number[] = [];
  let total = 0;
  for (let index = 1; index < points.length; index += 1) {
    const length = Math.hypot(points[index][0] - points[index - 1][0], points[index][1] - points[index - 1][1]);
    lengths.push(length);
    total += length;
  }
  if (total === 0) return Array.from({ length: count }, () => points[0]);

  const spots: Pt[] = [];
  for (let sample = 0; sample < count; sample += 1) {
    const target = ((sample + 0.5) / count) * total;
    let walked = 0;
    for (let index = 1; index < points.length; index += 1) {
      const length = lengths[index - 1];
      if (walked + length >= target || index === points.length - 1) {
        const fraction = length === 0 ? 0 : Math.min(1, Math.max(0, (target - walked) / length));
        const x = points[index - 1][0] + (points[index][0] - points[index - 1][0]) * fraction;
        const y = points[index - 1][1] + (points[index][1] - points[index - 1][1]) * fraction;
        spots.push([Math.round(x * 10) / 10, Math.round(y * 10) / 10]);
        break;
      }
      walked += length;
    }
  }
  return spots;
}

export function driftForSheet(plan: PlanId, sheet: SheetIndex): Pt[] {
  if (sheet === 1) return sheetOneDrift[plan];
  return sheetLayouts[plan][sheet].drifts[0];
}
