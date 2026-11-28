import { minePrefix, type SheetIndex } from "@minerguard/shared";

export { minePrefix };

export const deviceTypeCode: Record<string, string> = {
  helmet_lora: "CAS",
  vital_watch_lora_bridge: "VIT",
  vital_watch_ble_lora_bridge: "BLE",
  location_tag: "TAG",
  gas_sensor_lora: "GAS",
  panic_button_lora: "SOS"
};

export function sheetOf(zone?: { sheetIndex?: number | null; level?: string | null } | null): SheetIndex {
  const stored = Number(zone?.sheetIndex);
  if (stored >= 1 && stored <= 4) return stored as SheetIndex;
  const match = String(zone?.level ?? "").match(/(\d+)/);
  const parsed = match ? Number(match[1]) : 1;
  return Math.min(4, Math.max(1, parsed || 1)) as SheetIndex;
}

// {PRE}-{TIPO}-{número}. El número es el mayor ya usado de esa mina y ese tipo, más uno.
export function nextSerial(codes: Array<string | null | undefined>, prefix: string, kind: string, width: number) {
  const pattern = new RegExp(`^${prefix}-${kind}-(\\d+)$`, "i");
  let max = 0;
  for (const code of codes) {
    const match = String(code ?? "").trim().match(pattern);
    if (match) max = Math.max(max, Number(match[1]));
  }
  const format = (value: number) => `${prefix}-${kind}-${String(value).padStart(width, "0")}`;
  return { current: format(max + 1), following: format(max + 2) };
}
