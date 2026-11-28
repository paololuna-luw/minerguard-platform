"use client";

import dynamic from "next/dynamic";
import { FormEvent, useEffect, useMemo, useState } from "react";
import { planOfMine, sheetLabels, type SheetIndex } from "@minerguard/shared";
import { deviceTypeCode, minePrefix, nextSerial, sheetOf } from "./asset-codes";
import { BarChart, LineChart } from "./charts";

const PlanPicker = dynamic(() => import("./operational-map").then((mod) => mod.PlanPicker), {
  ssr: false,
  loading: () => <div className="grid h-[300px] place-items-center bg-[#e7eef0] text-sm text-[#52616b]">Cargando plano...</div>
});

export const deviceTypes = [
  ["helmet_lora", "Casco LoRa"],
  ["vital_watch_lora_bridge", "Reloj de vitales"],
  ["vital_watch_ble_lora_bridge", "Reloj BLE / LoRa"],
  ["location_tag", "Tag de ubicación"],
  ["gas_sensor_lora", "Sensor de gas"],
  ["panic_button_lora", "Botón SOS"]
];

export const minerTemplate =
  "nombre,documento,estado,telefono,oficio,cuadrilla,contacto,telefonoContacto\nAna Perez,MIN-3001,active,3001234567,Perforista,Cuadrilla A,Luis Perez,3007654321\n";

export const deviceTemplate =
  "codigo,tipo,estado,documentoMinero\nHELMET-301,helmet_lora,online,MIN-3001\n";

const fieldClass = "w-full rounded border border-[#c7d0d8] px-3 py-2 text-sm outline-none focus:border-[#2f6f73]";

export function alertPriority(alert: any) {
  const severity = alert.severity === "critical" ? 400 : alert.severity === "high" ? 300 : alert.severity === "medium" ? 200 : 100;
  const live = alert.status === "resolved" ? 0 : 1000;
  const attention = alert.status === "open" ? 20 : alert.status === "acknowledged" ? 10 : 0;
  return live + severity + attention;
}

export function severityLabel(severity?: string) {
  if (severity === "critical") return "Crítica";
  if (severity === "high") return "Alta";
  if (severity === "medium") return "Media";
  if (severity === "low") return "Baja";
  return severity || "N/D";
}

export function severityChipClass(severity?: string) {
  if (severity === "critical") return "border-[#d59b9b] bg-[#fff1f1] text-[#8a2e2e]";
  if (severity === "high") return "border-[#d8ba6a] bg-[#fff8df] text-[#765600]";
  if (severity === "medium") return "border-[#b7cfd2] bg-[#f3f7f8] text-[#24575a]";
  return "border-[#c7d0d8] bg-[#f6f8f9] text-[#52616b]";
}

function deviceLabel(type?: string) {
  return deviceTypes.find(([value]) => value === type)?.[1] ?? type ?? "Equipo";
}

export function EditorModal({ title, onClose, wide = false, children }: { title: string; onClose: () => void; wide?: boolean; children: React.ReactNode }) {
  return (
    <div
      className="z-[120] grid place-items-center bg-[#172026]/45 px-4 py-8"
      style={{ position: "fixed", inset: 0 }}
      onClick={onClose}
    >
      <div className={`max-h-[92vh] w-full overflow-auto rounded border border-[#d8dee4] bg-white p-5 shadow-2xl ${wide ? "max-w-5xl" : "max-w-2xl"}`} onClick={(event) => event.stopPropagation()}>
        <div className="mb-4 flex items-center justify-between gap-3">
          <h2 className="text-lg font-semibold">{title}</h2>
          <button type="button" onClick={onClose} className="rounded border border-[#d8dee4] px-3 py-1 text-sm text-[#52616b]">
            Cerrar
          </button>
        </div>
        {children}
      </div>
    </div>
  );
}

function Label({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <label className="grid gap-1 text-sm">
      <span className="font-medium text-[#2f3b43]">{label}</span>
      {children}
    </label>
  );
}

export function MinerForm({
  mines,
  miners = [],
  record,
  onSubmit,
  onDelete
}: {
  mines: any[];
  miners?: any[];
  record?: any;
  onSubmit: (value: any) => Promise<void>;
  onDelete?: () => Promise<void>;
}) {
  const [form, setForm] = useState({
    fullName: record?.fullName ?? "",
    document: record?.document ?? "",
    status: record?.status ?? "active",
    mineId: record?.mineId ?? mines[0]?.id ?? "",
    phone: record?.phone ?? "",
    jobTitle: record?.jobTitle ?? "",
    crew: record?.crew ?? "",
    emergencyContact: record?.emergencyContact ?? "",
    emergencyPhone: record?.emergencyPhone ?? ""
  });
  const [documentTouched, setDocumentTouched] = useState(Boolean(record?.document));
  const [saving, setSaving] = useState(false);
  const suggestion = useMemo(() => {
    const mine = mines.find((item) => item.id === form.mineId);
    const codes = miners.filter((miner) => miner.document && miner.document !== record?.document).map((miner) => miner.document);
    return nextSerial(codes, minePrefix(mine?.name), "MIN", 4);
  }, [mines, miners, form.mineId, record?.document]);

  useEffect(() => {
    if (record || documentTouched) return;
    setForm((current) => current.document === suggestion.current ? current : { ...current, document: suggestion.current });
  }, [record, documentTouched, suggestion]);

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    setSaving(true);
    try {
      await onSubmit({ ...form, id: record?.id });
    } finally {
      setSaving(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} className="grid gap-3 md:grid-cols-2">
      <Label label="Nombre completo">
        <input className={fieldClass} value={form.fullName} onChange={(event) => setForm({ ...form, fullName: event.target.value })} required />
      </Label>
      <Label label="Documento">
        <input className={fieldClass} value={form.document} onChange={(event) => { setDocumentTouched(true); setForm({ ...form, document: event.target.value.toUpperCase() }); }} />
      </Label>
      <p className="text-xs leading-5 text-[#52616b] md:col-span-2">
        Recomendado <button type="button" onClick={() => { setDocumentTouched(true); setForm({ ...form, document: suggestion.current }); }} className="font-semibold text-[#2f6f73]">{suggestion.current}</button>.
        Si lo usas, el siguiente queda {suggestion.following}. El patrón es prefijo de la mina, MIN y cuatro dígitos.
      </p>
      <Label label="Mina">
        <select className={fieldClass} value={form.mineId} onChange={(event) => setForm({ ...form, mineId: event.target.value })}>
          {mines.map((mine) => (
            <option key={mine.id} value={mine.id}>{mine.name}</option>
          ))}
        </select>
      </Label>
      <Label label="Estado">
        <select className={fieldClass} value={form.status} onChange={(event) => setForm({ ...form, status: event.target.value })}>
          <option value="active">active</option>
          <option value="inactive">inactive</option>
          <option value="warning">warning</option>
          <option value="emergency">emergency</option>
        </select>
      </Label>
      <Label label="Teléfono">
        <input className={fieldClass} value={form.phone} onChange={(event) => setForm({ ...form, phone: event.target.value })} />
      </Label>
      <Label label="Oficio">
        <input className={fieldClass} value={form.jobTitle} onChange={(event) => setForm({ ...form, jobTitle: event.target.value })} />
      </Label>
      <Label label="Cuadrilla">
        <input className={fieldClass} value={form.crew} onChange={(event) => setForm({ ...form, crew: event.target.value })} />
      </Label>
      <Label label="Contacto de emergencia">
        <input className={fieldClass} value={form.emergencyContact} onChange={(event) => setForm({ ...form, emergencyContact: event.target.value })} />
      </Label>
      <Label label="Teléfono del contacto">
        <input className={fieldClass} value={form.emergencyPhone} onChange={(event) => setForm({ ...form, emergencyPhone: event.target.value })} />
      </Label>
      <div className="flex items-center gap-2 md:col-span-2">
        <button disabled={saving} className="rounded bg-[#2f6f73] px-4 py-2 text-sm font-semibold text-white disabled:opacity-60">
          {saving ? "Guardando..." : record ? "Guardar cambios" : "Registrar minero"}
        </button>
        {onDelete ? (
          <button type="button" onClick={() => void onDelete()} className="rounded border border-[#d59b9b] px-4 py-2 text-sm font-semibold text-[#8a2e2e]">
            Eliminar
          </button>
        ) : null}
      </div>
    </form>
  );
}

export function DeviceForm({
  mines,
  miners,
  devices = [],
  record,
  onSubmit,
  onDelete
}: {
  mines: any[];
  miners: any[];
  devices?: any[];
  record?: any;
  onSubmit: (value: any) => Promise<void>;
  onDelete?: () => Promise<void>;
}) {
  const [form, setForm] = useState({
    code: record?.code ?? "",
    type: record?.type ?? "helmet_lora",
    status: record?.status ?? "offline",
    mineId: record?.mineId ?? mines[0]?.id ?? "",
    minerId: record?.minerId ?? "",
    zoneId: record?.zoneId ?? "",
    posX: record?.posX ?? "",
    posY: record?.posY ?? ""
  });
  const [query, setQuery] = useState("");
  const [personOpen, setPersonOpen] = useState(false);
  const [codeTouched, setCodeTouched] = useState(Boolean(record?.code));
  const [saving, setSaving] = useState(false);
  const mine = mines.find((item) => item.id === form.mineId);
  const zones = useMemo(
    () => [...(mine?.zones ?? [])].sort((a, b) => sheetOf(a) - sheetOf(b) || String(a.name).localeCompare(String(b.name))),
    [mine]
  );
  const zone = zones.find((item) => item.id === form.zoneId);
  const sheet = zone ? sheetOf(zone) : 1;
  const options = miners.filter((miner) => miner.mineId === form.mineId);
  const chosen = options.find((miner) => miner.id === form.minerId);
  const people = useMemo(() => {
    const text = query.trim().toLowerCase();
    const pool = text
      ? options.filter((miner) => `${miner.fullName} ${miner.document ?? ""}`.toLowerCase().includes(text))
      : options;
    return pool.slice(0, 8);
  }, [options, query]);
  const suggestion = useMemo(() => {
    const kind = deviceTypeCode[form.type] ?? "EQP";
    const codes = devices.filter((device) => device.code !== record?.code).map((device) => device.code);
    return nextSerial(codes, minePrefix(mine?.name), kind, 4);
  }, [devices, form.type, mine?.name, record?.code]);

  useEffect(() => {
    if (record || codeTouched) return;
    setForm((current) => current.code === suggestion.current ? current : { ...current, code: suggestion.current });
  }, [record, codeTouched, suggestion]);

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    setSaving(true);
    try {
      await onSubmit({
        ...form,
        minerId: form.minerId || null,
        zoneId: form.zoneId || null,
        posX: form.posX === "" ? null : Number(form.posX),
        posY: form.posY === "" ? null : Number(form.posY),
        id: record?.id
      });
    } finally {
      setSaving(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} className="grid gap-3 md:grid-cols-2">
      <Label label="Código">
        <input className={fieldClass} value={form.code} onChange={(event) => { setCodeTouched(true); setForm({ ...form, code: event.target.value.toUpperCase() }); }} required />
      </Label>
      <Label label="Tipo">
        <select className={fieldClass} value={form.type} onChange={(event) => setForm({ ...form, type: event.target.value })}>
          {deviceTypes.map(([value, label]) => (
            <option key={value} value={value}>{label}</option>
          ))}
        </select>
      </Label>
      <p className="text-xs leading-5 text-[#52616b] md:col-span-2">
        Recomendado <button type="button" className="font-semibold text-[#2f6f73]" onClick={() => { setCodeTouched(true); setForm({ ...form, code: suggestion.current }); }}>{suggestion.current}</button>.
        Si lo usas, el siguiente queda {suggestion.following}. El patrón es {minePrefix(mine?.name)}-{deviceTypeCode[form.type] ?? "EQP"}-0001: mina, tipo (CAS, VIT, BLE, TAG, GAS, SOS) y cuatro dígitos.
      </p>
      <Label label="Mina">
        <select className={fieldClass} value={form.mineId} onChange={(event) => setForm({ ...form, mineId: event.target.value, minerId: "", zoneId: "" })}>
          {mines.map((item) => (
            <option key={item.id} value={item.id}>{item.name}</option>
          ))}
        </select>
      </Label>
      <Label label="Zona y hoja">
        <select className={fieldClass} value={form.zoneId} onChange={(event) => setForm({ ...form, zoneId: event.target.value })}>
          <option value="">Sin zona, se dibuja en la hoja 1</option>
          {zones.map((item) => (
            <option key={item.id} value={item.id}>Hoja {sheetOf(item)} · {item.name}</option>
          ))}
        </select>
      </Label>
      <div className="relative md:col-span-2">
        <Label label="Persona que lo lleva">
          <input
            className={fieldClass}
            value={personOpen ? query : chosen ? `${chosen.fullName}${chosen.document ? ` · ${chosen.document}` : ""}` : ""}
            placeholder="Busca por nombre o documento"
            onFocus={() => { setPersonOpen(true); setQuery(""); }}
            onBlur={() => window.setTimeout(() => setPersonOpen(false), 160)}
            onChange={(event) => { setQuery(event.target.value); setPersonOpen(true); if (!event.target.value) setForm({ ...form, minerId: "" }); }}
          />
        </Label>
        {personOpen ? (
          <div className="absolute z-20 mt-1 max-h-56 w-full overflow-auto rounded border border-[#d8dee4] bg-white shadow-lg">
            <button type="button" className="block w-full px-3 py-2 text-left text-sm hover:bg-[#e7eef0]" onMouseDown={() => setForm({ ...form, minerId: "" })}>
              Sin persona, el equipo queda libre
            </button>
            {people.map((miner) => (
              <button key={miner.id} type="button" className="block w-full px-3 py-2 text-left text-sm hover:bg-[#e7eef0]" onMouseDown={() => { setForm({ ...form, minerId: miner.id }); setQuery(""); }}>
                {miner.fullName}{miner.document ? ` · ${miner.document}` : ""}
              </button>
            ))}
            {people.length === 0 ? <p className="px-3 py-2 text-sm text-[#52616b]">Nadie coincide con esa búsqueda.</p> : null}
            {options.length > people.length ? <p className="px-3 py-2 text-xs text-[#6b7a84]">Hay más personas. Sigue escribiendo el nombre o el documento.</p> : null}
          </div>
        ) : null}
      </div>
      <p className="text-xs leading-5 text-[#52616b] md:col-span-2">
        Este equipo guarda una sola persona de la mina elegida. Una persona puede llevar varios equipos. El punto del plano es de la hoja de la zona: hoja {sheet} · {sheetLabels[sheet]}.
      </p>
      <div className="md:col-span-2">
        <p className="mb-2 text-sm text-[#52616b]">Haz clic en la hoja para dejar el equipo ahí. También puedes escribir la posición.</p>
        <div className="overflow-hidden rounded border border-[#d8dee4]">
          <PlanPicker
            plan={planOfMine(mine?.name)}
            sheet={sheet}
            x={form.posX === "" ? null : Number(form.posX)}
            y={form.posY === "" ? null : Number(form.posY)}
            onPick={(point) => setForm({ ...form, posX: String(point.x), posY: String(point.y) })}
          />
        </div>
      </div>
      <Label label="Posición X (0-100)">
        <input className={fieldClass} value={form.posX} onChange={(event) => setForm({ ...form, posX: event.target.value })} />
      </Label>
      <Label label="Posición Y (0-100)">
        <input className={fieldClass} value={form.posY} onChange={(event) => setForm({ ...form, posY: event.target.value })} />
      </Label>
      <Label label="Estado">
        <select className={fieldClass} value={form.status} onChange={(event) => setForm({ ...form, status: event.target.value })}>
          <option value="online">online</option>
          <option value="offline">offline</option>
          <option value="warning">warning</option>
          <option value="emergency">emergency</option>
        </select>
      </Label>
      <div className="flex items-center gap-2 md:col-span-2">
        <button disabled={saving} className="rounded bg-[#2f6f73] px-4 py-2 text-sm font-semibold text-white disabled:opacity-60">
          {saving ? "Guardando..." : record ? "Guardar dispositivo" : "Registrar dispositivo"}
        </button>
        {onDelete ? (
          <button type="button" onClick={() => void onDelete()} className="rounded border border-[#d59b9b] px-4 py-2 text-sm font-semibold text-[#8a2e2e]">
            Eliminar
          </button>
        ) : null}
      </div>
    </form>
  );
}

export function GatewayForm({
  mines,
  gateways = [],
  record,
  onSubmit,
  onDelete
}: {
  mines: any[];
  gateways?: any[];
  record?: any;
  onSubmit: (value: any) => Promise<void>;
  onDelete?: () => Promise<void>;
}) {
  const [form, setForm] = useState({
    code: record?.code ?? "",
    name: record?.name ?? "",
    status: record?.status ?? "offline",
    mineId: record?.mineId ?? mines[0]?.id ?? "",
    zoneId: record?.zoneId ?? "",
    posX: record?.posX ?? "",
    posY: record?.posY ?? ""
  });
  const [codeTouched, setCodeTouched] = useState(Boolean(record?.code));
  const [saving, setSaving] = useState(false);
  const mine = mines.find((item) => item.id === form.mineId);
  const zones = useMemo(
    () => [...(mine?.zones ?? [])].sort((a, b) => sheetOf(a) - sheetOf(b) || String(a.name).localeCompare(String(b.name))),
    [mine]
  );
  const zone = zones.find((item) => item.id === form.zoneId);
  const sheet = zone ? sheetOf(zone) : 1;
  const suggestion = useMemo(() => {
    const codes = gateways.filter((gateway) => gateway.code !== record?.code).map((gateway) => gateway.code);
    return nextSerial(codes, minePrefix(mine?.name), "NOD", 2);
  }, [gateways, mine?.name, record?.code]);

  useEffect(() => {
    if (record || codeTouched) return;
    setForm((current) => current.code === suggestion.current ? current : { ...current, code: suggestion.current });
  }, [record, codeTouched, suggestion]);

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    setSaving(true);
    try {
      await onSubmit({
        ...form,
        zoneId: form.zoneId || null,
        posX: form.posX === "" ? null : Number(form.posX),
        posY: form.posY === "" ? null : Number(form.posY),
        id: record?.id
      });
    } finally {
      setSaving(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} className="grid gap-3 md:grid-cols-2">
      <Label label="Código">
        <input className={fieldClass} value={form.code} onChange={(event) => { setCodeTouched(true); setForm({ ...form, code: event.target.value.toUpperCase() }); }} required />
      </Label>
      <Label label="Nombre">
        <input className={fieldClass} value={form.name} onChange={(event) => setForm({ ...form, name: event.target.value })} required />
      </Label>
      <p className="text-xs leading-5 text-[#52616b] md:col-span-2">
        Recomendado <button type="button" className="font-semibold text-[#2f6f73]" onClick={() => { setCodeTouched(true); setForm({ ...form, code: suggestion.current }); }}>{suggestion.current}</button>.
        Si lo usas, el siguiente queda {suggestion.following}. El patrón es {minePrefix(mine?.name)}-NOD-01 y el número sigue creciendo.
      </p>
      <Label label="Mina">
        <select className={fieldClass} value={form.mineId} onChange={(event) => setForm({ ...form, mineId: event.target.value, zoneId: "" })}>
          {mines.map((item) => (
            <option key={item.id} value={item.id}>{item.name}</option>
          ))}
        </select>
      </Label>
      <Label label="Zona y hoja">
        <select className={fieldClass} value={form.zoneId} onChange={(event) => setForm({ ...form, zoneId: event.target.value })}>
          <option value="">Sin zona, se dibuja en la hoja 1</option>
          {zones.map((item) => (
            <option key={item.id} value={item.id}>Hoja {sheetOf(item)} · {item.name}</option>
          ))}
        </select>
      </Label>
      <Label label="Estado">
        <select className={fieldClass} value={form.status} onChange={(event) => setForm({ ...form, status: event.target.value })}>
          <option value="online">online</option>
          <option value="offline">offline</option>
          <option value="warning">warning</option>
        </select>
      </Label>
      <div className="md:col-span-2">
        <p className="mb-2 text-sm text-[#52616b]">Hoja {sheet} · {sheetLabels[sheet]}. Haz clic donde debe quedar el nodo. El nodo pertenece a esa zona y solo se ve en esa hoja.</p>
        <div className="overflow-hidden rounded border border-[#d8dee4]">
          <PlanPicker
            plan={planOfMine(mine?.name)}
            sheet={sheet}
            x={form.posX === "" ? null : Number(form.posX)}
            y={form.posY === "" ? null : Number(form.posY)}
            onPick={(point) => setForm({ ...form, posX: String(point.x), posY: String(point.y) })}
          />
        </div>
      </div>
      <Label label="Posición X del plano (0-100)">
        <input className={fieldClass} value={form.posX} onChange={(event) => setForm({ ...form, posX: event.target.value })} />
      </Label>
      <Label label="Posición Y del plano (0-100)">
        <input className={fieldClass} value={form.posY} onChange={(event) => setForm({ ...form, posY: event.target.value })} />
      </Label>
      <div className="flex items-center gap-2 md:col-span-2">
        <button disabled={saving} className="rounded bg-[#2f6f73] px-4 py-2 text-sm font-semibold text-white disabled:opacity-60">
          {saving ? "Guardando..." : record ? "Guardar nodo" : "Registrar nodo"}
        </button>
        {onDelete ? (
          <button type="button" onClick={() => void onDelete()} className="rounded border border-[#d59b9b] px-4 py-2 text-sm font-semibold text-[#8a2e2e]">
            Eliminar
          </button>
        ) : null}
      </div>
    </form>
  );
}

export function MineForm({
  record,
  onSubmit,
  onDelete
}: {
  record?: any;
  onSubmit: (value: any) => Promise<void>;
  onDelete?: () => Promise<void>;
}) {
  const [form, setForm] = useState({ name: record?.name ?? "", location: record?.location ?? "" });
  const [saving, setSaving] = useState(false);

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    setSaving(true);
    try {
      await onSubmit({ ...form, id: record?.id });
    } finally {
      setSaving(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} className="grid gap-3">
      <Label label="Nombre de la mina">
        <input className={fieldClass} value={form.name} onChange={(event) => setForm({ ...form, name: event.target.value })} required />
      </Label>
      <Label label="Ubicación">
        <input className={fieldClass} value={form.location} onChange={(event) => setForm({ ...form, location: event.target.value })} />
      </Label>
      <div className="flex gap-2">
        <button disabled={saving} className="rounded bg-[#2f6f73] px-4 py-2 text-sm font-semibold text-white disabled:opacity-60">
          {saving ? "Guardando..." : record ? "Guardar mina" : "Crear mina"}
        </button>
        {onDelete ? (
          <button type="button" onClick={() => void onDelete()} className="rounded border border-[#d59b9b] px-4 py-2 text-sm font-semibold text-[#8a2e2e]">
            Eliminar
          </button>
        ) : null}
      </div>
    </form>
  );
}

export function ZoneForm({
  mines = [],
  record,
  onSubmit
}: {
  mines?: any[];
  record?: any;
  onSubmit: (value: any) => Promise<void>;
}) {
  const initialSheet = (record?.sheetIndex ? sheetOf(record) : 1) as SheetIndex;
  const [form, setForm] = useState({
    name: record?.name ?? "",
    level: record?.level ?? `Nivel ${initialSheet}`,
    sheetIndex: initialSheet,
    anchorX: record?.anchorX ?? "",
    anchorY: record?.anchorY ?? ""
  });
  const [saving, setSaving] = useState(false);
  const mine = mines.find((item) => item.id === record?.mineId) ?? mines[0];
  const sheet = form.sheetIndex as SheetIndex;

  function chooseSheet(next: SheetIndex) {
    setForm((current) => ({
      ...current,
      sheetIndex: next,
      level: !current.level || /^Nivel \d$/.test(current.level) ? `Nivel ${next}` : current.level
    }));
  }

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    setSaving(true);
    try {
      await onSubmit({
        ...form,
        anchorX: form.anchorX === "" ? null : Number(form.anchorX),
        anchorY: form.anchorY === "" ? null : Number(form.anchorY),
        id: record?.id,
        mineId: record?.mineId
      });
    } finally {
      setSaving(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} className="grid gap-3">
      <p className="text-sm leading-6 text-[#52616b]">
        Cada mina tiene hasta cuatro hojas, una por nivel. La zona es un lugar dentro de una hoja. Al elegir la hoja, el mapa de la mina muestra ese nivel, y los nodos y equipos de la zona aparecen ahí.
      </p>
      <Label label="Nombre de la zona">
        <input className={fieldClass} value={form.name} onChange={(event) => setForm({ ...form, name: event.target.value })} required />
      </Label>
      <Label label="Hoja del plano">
        <select className={fieldClass} value={form.sheetIndex} onChange={(event) => chooseSheet(Number(event.target.value) as SheetIndex)}>
          {([1, 2, 3, 4] as SheetIndex[]).map((item) => (
            <option key={item} value={item}>Hoja {item} · {sheetLabels[item]}</option>
          ))}
        </select>
      </Label>
      <Label label="Nivel">
        <input className={fieldClass} value={form.level} onChange={(event) => setForm({ ...form, level: event.target.value })} placeholder="Nivel 1" />
      </Label>
      <div>
        <p className="mb-2 text-sm text-[#52616b]">Hoja {sheet} de {mine?.name ?? "la mina"}. Haz clic para marcar dónde queda esta zona.</p>
        <div className="overflow-hidden rounded border border-[#d8dee4]">
          <PlanPicker
            plan={planOfMine(mine?.name)}
            sheet={sheet}
            x={form.anchorX === "" ? null : Number(form.anchorX)}
            y={form.anchorY === "" ? null : Number(form.anchorY)}
            onPick={(point) => setForm({ ...form, anchorX: String(point.x), anchorY: String(point.y) })}
          />
        </div>
      </div>
      <button disabled={saving} className="w-fit rounded bg-[#2f6f73] px-4 py-2 text-sm font-semibold text-white disabled:opacity-60">
        {saving ? "Guardando..." : record?.id ? "Guardar zona" : "Agregar zona"}
      </button>
    </form>
  );
}

export function BulkImport({
  mines,
  miners,
  initialKind = "miners",
  fixedMineId,
  onPreview,
  onCommit
}: {
  mines: any[];
  miners: any[];
  initialKind?: "miners" | "devices";
  fixedMineId?: string;
  onPreview: (input: { kind: string; mineId: string; csv: string }) => Promise<any>;
  onCommit: (input: { kind: string; mineId: string; csv: string }) => Promise<any>;
}) {
  const [mineId, setMineId] = useState(fixedMineId || mines[0]?.id || "");
  const [kind, setKind] = useState<"miners" | "devices">(initialKind);
  const [csv, setCsv] = useState(initialKind === "devices" ? deviceTemplate : minerTemplate);
  const [preview, setPreview] = useState<any>(null);
  const [result, setResult] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (fixedMineId) setMineId(fixedMineId);
  }, [fixedMineId]);

  const mine = mines.find((item) => item.id === mineId) ?? mines[0];
  const documents = new Set(
    miners.filter((miner) => miner.mineId === mine?.id && miner.document).map((miner) => String(miner.document))
  );

  function choose(next: "miners" | "devices") {
    setKind(next);
    setCsv(next === "devices" ? deviceTemplate : minerTemplate);
    setPreview(null);
    setResult("");
  }

  async function previewCsv() {
    if (!mine) return;
    setBusy(true);
    setResult("");
    try {
      setPreview(await onPreview({ kind, mineId: mine.id, csv }));
    } catch (error) {
      setPreview(null);
      setResult((error as Error).message);
    } finally {
      setBusy(false);
    }
  }

  async function commitCsv() {
    if (!mine) return;
    setBusy(true);
    try {
      const response = await onCommit({ kind, mineId: mine.id, csv });
      setResult(`Creados ${response.created}. Actualizados ${response.updated}. Filas con error ${response.errors?.length ?? 0}.`);
      setPreview(null);
    } catch (error) {
      setResult((error as Error).message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div>
      <p className="text-sm leading-6 text-[#52616b]">
        {kind === "miners"
          ? "Una fila por persona. El documento identifica a quien ya existe en la mina elegida: si coincide, la fila actualiza esa ficha."
          : "Una fila por equipo. La columna documentoMinero es el documento de la persona en esta misma mina. Si coincide, el equipo queda en su ficha. Si está vacío o el documento no existe, el equipo entra libre."}
      </p>
      <p className="mt-2 text-xs leading-5 text-[#6b7a84]">
        {kind === "miners"
          ? "Columnas: nombre, documento, estado, telefono, oficio, cuadrilla, contacto, telefonoContacto. Estado: active, inactive, warning o emergency."
          : `Columnas: codigo, tipo, estado, documentoMinero. Tipos: ${deviceTypes.map(([value, label]) => `${value} (${label})`).join(", ")}. Estado: online, offline, warning o emergency.`}
      </p>
      {fixedMineId ? null : (
        <label className="mt-4 grid gap-1 text-sm">
          <span className="font-medium">Mina que recibe las filas</span>
          <select className={fieldClass} value={mine?.id ?? ""} onChange={(event) => { setMineId(event.target.value); setPreview(null); }}>
            {mines.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}
          </select>
        </label>
      )}
      <div className="mt-4 flex flex-wrap gap-2">
        <button type="button" onClick={() => choose("miners")} className={`rounded px-3 py-2 text-sm ${kind === "miners" ? "bg-[#2f6f73] text-white" : "border border-[#d8dee4]"}`}>
          Mineros
        </button>
        <button type="button" onClick={() => choose("devices")} className={`rounded px-3 py-2 text-sm ${kind === "devices" ? "bg-[#2f6f73] text-white" : "border border-[#d8dee4]"}`}>
          Dispositivos
        </button>
        <button type="button" onClick={() => downloadText(kind === "miners" ? "mineros.csv" : "dispositivos.csv", kind === "miners" ? minerTemplate : deviceTemplate)} className="rounded border border-[#d8dee4] px-3 py-2 text-sm">
          Descargar plantilla
        </button>
      </div>
      <input
        type="file"
        accept=".csv,text/csv"
        className="mt-3 block text-sm"
        onChange={async (event) => {
          const file = event.target.files?.[0];
          if (!file) return;
          setCsv(await file.text());
          setPreview(null);
        }}
      />
      <textarea className={`${fieldClass} mt-3 min-h-36 font-mono`} value={csv} onChange={(event) => { setCsv(event.target.value); setPreview(null); }} />
      <div className="mt-3 flex flex-wrap gap-2">
        <button type="button" disabled={busy || !mine} onClick={() => void previewCsv()} className="rounded border border-[#2f6f73] px-4 py-2 text-sm font-semibold text-[#2f6f73] disabled:opacity-60">
          Vista previa
        </button>
        <button type="button" disabled={busy || !preview} onClick={() => void commitCsv()} className="rounded bg-[#2f6f73] px-4 py-2 text-sm font-semibold text-white disabled:opacity-60">
          Cargar en {mine?.name ?? "la mina"}
        </button>
      </div>
      {preview ? (
        <div className="mt-4 text-sm">
          <p>{preview.ready?.length ?? 0} filas listas. {preview.errors?.length ?? 0} con error.</p>
          <div className="mt-2 max-h-48 overflow-auto rounded border border-[#e5e9ed]">
            {(preview.errors ?? []).map((error: any) => (
              <p key={`${error.line}-${error.message}`} className="border-b border-[#f0f2f4] px-3 py-2 text-[#8a2e2e]">
                Línea {error.line}: {error.message}
              </p>
            ))}
            {(preview.ready ?? []).map((row: any, index: number) => {
              const missingPerson = kind === "devices" && row.minerDocument && !documents.has(row.minerDocument);
              return (
                <p key={index} className="border-b border-[#f0f2f4] px-3 py-2 text-[#2f3b43]">
                  {kind === "miners"
                    ? `${row.fullName}${row.document ? ` · ${row.document}` : " · sin documento"}`
                    : `${row.code} · ${deviceLabel(row.type)} · ${row.minerDocument ? `documento ${row.minerDocument}` : "sin persona"}`}
                  {missingPerson ? " · ese documento no está en la mina, el equipo quedará libre" : ""}
                </p>
              );
            })}
          </div>
        </div>
      ) : null}
      {result ? <p className="mt-3 text-sm text-[#2f3b43]">{result}</p> : null}
    </div>
  );
}

export function MineDesk({
  mines,
  miners,
  devices,
  gateways,
  canWrite,
  onCreateMine,
  onEditMine,
  onCreateZone,
  onEditZone,
  onDeleteZone,
  onPreview,
  onCommit
}: {
  mines: any[];
  miners: any[];
  devices: any[];
  gateways: any[];
  canWrite: boolean;
  onCreateMine: () => void;
  onEditMine: (mine: any) => void;
  onCreateZone: (mineId: string) => void;
  onEditZone: (zone: any) => void;
  onDeleteZone: (zone: any) => void;
  onPreview: (input: { kind: string; mineId: string; csv: string }) => Promise<any>;
  onCommit: (input: { kind: string; mineId: string; csv: string }) => Promise<any>;
}) {
  const [mineId, setMineId] = useState(mines[0]?.id ?? "");
  const mine = mines.find((item) => item.id === mineId) ?? mines[0];

  const counts = useMemo(() => {
    if (!mine) return { miners: 0, devices: 0, gateways: 0 };
    return {
      miners: miners.filter((miner) => miner.mineId === mine.id).length,
      devices: devices.filter((device) => device.mineId === mine.id).length,
      gateways: gateways.filter((gateway) => gateway.mineId === mine.id).length
    };
  }, [mine, miners, devices, gateways]);

  return (
    <div className="space-y-5">
      <div className="mg-crest flex flex-col gap-3 rounded border border-[#d8dee4] bg-white p-5 md:flex-row md:items-center md:justify-between">
        <div>
          <h2 className="text-lg font-semibold">Operaciones mineras</h2>
          <p className="text-sm text-[#52616b]">Crea la mina, sus zonas y carga personal o dispositivos desde un CSV.</p>
        </div>
        {canWrite ? (
          <button onClick={onCreateMine} className="rounded bg-[#2f6f73] px-4 py-2 text-sm font-semibold text-white">
            Nueva mina
          </button>
        ) : null}
      </div>

      <div className="grid gap-5 xl:grid-cols-[280px_1fr]">
        <div className="max-h-80 space-y-2 overflow-y-auto overscroll-contain pr-1">
          {mines.map((item) => (
            <button
              key={item.id}
              onClick={() => setMineId(item.id)}
              className={`block w-full rounded border px-4 py-3 text-left ${item.id === mine?.id ? "border-[#2f6f73] bg-white" : "border-[#d8dee4] bg-white/80"}`}
            >
              <p className="font-semibold">{item.name}</p>
              <p className="text-xs text-[#52616b]">{item.location ?? "Sin ubicación"}</p>
            </button>
          ))}
        </div>

        {mine ? (
          <div className="space-y-5">
            <div className="rounded border border-[#d8dee4] bg-white p-5">
              <div className="flex flex-col gap-3 md:flex-row md:items-start md:justify-between">
                <div>
                  <h3 className="text-xl font-semibold">{mine.name}</h3>
                  <p className="text-sm text-[#52616b]">{mine.location ?? "Sin ubicación registrada"}</p>
                </div>
                {canWrite ? (
                  <button onClick={() => onEditMine(mine)} className="rounded border border-[#c7d0d8] px-3 py-2 text-sm font-semibold">
                    Editar mina
                  </button>
                ) : null}
              </div>
              <div className="mt-4 grid gap-3 sm:grid-cols-3">
                <Stat label="Mineros" value={counts.miners} />
                <Stat label="Dispositivos" value={counts.devices} />
                <Stat label="Nodos" value={counts.gateways} />
              </div>
            </div>

            <div className="rounded border border-[#d8dee4] bg-white p-5">
              <div className="flex items-center justify-between gap-3">
                <h3 className="font-semibold">Zonas del socavón</h3>
                {canWrite ? (
                  <button onClick={() => onCreateZone(mine.id)} className="rounded bg-[#2f6f73] px-3 py-2 text-sm font-semibold text-white">
                    Nueva zona
                  </button>
                ) : null}
              </div>
              <p className="mt-2 text-sm leading-6 text-[#52616b]">
                Las zonas se agrupan en cuatro hojas. Cada hoja es el plano de un nivel. En el mapa operativo eliges la hoja y ves sus zonas, sus nodos y la gente que está en ese nivel.
              </p>
              <div className="mt-4 grid max-h-80 gap-3 overflow-y-auto overscroll-contain pr-1">
                {([1, 2, 3, 4] as SheetIndex[]).map((sheet) => {
                  const zones = (mine.zones ?? []).filter((zone: any) => sheetOf(zone) === sheet);
                  return (
                    <div key={sheet} className="rounded border border-[#e5e9ed] p-3">
                      <p className="text-xs font-semibold uppercase tracking-[0.12em] text-[#6b7a84]">Hoja {sheet} · {sheetLabels[sheet]}</p>
                      <div className="mt-2 grid gap-2">
                        {zones.map((zone: any) => (
                  <div key={zone.id} className="flex items-center justify-between gap-3 rounded border border-[#e5e9ed] px-3 py-2">
                    <div>
                      <p className="font-medium">{zone.name}</p>
                      <p className="text-xs text-[#52616b]">{zone.level ?? "Sin nivel"}{typeof zone.anchorX === "number" ? ` · punto ${zone.anchorX}, ${zone.anchorY}` : " · sin punto en el plano"}</p>
                    </div>
                    {canWrite ? (
                      <div className="flex gap-2">
                        <button onClick={() => onEditZone(zone)} className="text-sm font-semibold text-[#2f6f73]">Editar</button>
                        <button onClick={() => onDeleteZone(zone)} className="text-sm font-semibold text-[#8a2e2e]">Quitar</button>
                      </div>
                    ) : null}
                  </div>
                        ))}
                        {zones.length === 0 ? <p className="text-sm text-[#52616b]">Esta hoja todavía no tiene zonas.</p> : null}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            {canWrite ? (
              <div className="rounded border border-[#d8dee4] bg-white p-5">
                <h3 className="font-semibold">Carga avanzada</h3>
                <p className="mt-1 text-sm text-[#52616b]">Varias personas o varios equipos a la vez, en {mine.name}.</p>
                <div className="mt-4">
                  <BulkImport mines={mines} miners={miners} fixedMineId={mine.id} onPreview={onPreview} onCommit={onCommit} />
                </div>
              </div>
            ) : null}
          </div>
        ) : (
          <div className="rounded border border-dashed border-[#b7c2cc] bg-white p-8 text-sm text-[#52616b]">
            No hay minas todavía.
          </div>
        )}
      </div>
    </div>
  );
}

export function MinerProfile({
  miner,
  history,
  devices,
  canWrite,
  onBack,
  onEdit,
  onSetOwner
}: {
  miner: any;
  history: any;
  devices: any[];
  canWrite: boolean;
  onBack: () => void;
  onEdit: () => void;
  onSetOwner: (deviceId: string, minerId: string | null) => void;
}) {
  const linked = devices.filter((item) => item.minerId === miner.id || item.miner?.id === miner.id);
  const device = linked.find((item) => item.vitalSigns?.[0]) ?? linked[0] ?? miner.devices?.[0];
  const [pick, setPick] = useState("");
  const vitals = device?.vitalSigns?.[0];
  const telemetry = device?.telemetry?.[0];
  const signal = device?.nodeSignals?.[0];
  const location = device?.locations?.[0];
  const heart = series(history?.vitals, "heartRate", vitals?.heartRate);
  const oxygen = series(history?.vitals, "spo2", vitals?.spo2);
  const battery = series(history?.telemetry, "battery", telemetry?.battery);
  const sameMineDevices = devices.filter((item) => item.mineId === miner.mineId);

  return (
    <div className="space-y-5">
      <div className="overflow-hidden rounded border border-[#d8dee4] bg-white">
        <div className="flex flex-col gap-4 border-b border-[#e5e9ed] bg-[#f8fafb] p-5 lg:flex-row lg:items-end lg:justify-between">
          <div>
            <button onClick={onBack} className="text-sm font-semibold text-[#2f6f73]">Volver a mineros</button>
            <h2 className="mt-2 text-3xl font-semibold tracking-tight">{miner.fullName}</h2>
            <p className="mt-1 text-sm text-[#52616b]">
              {miner.mine?.name ?? "Sin mina"} · {miner.document ?? "Sin documento"} · {miner.jobTitle ?? "Sin oficio"}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Chip>{miner.status}</Chip>
            <Chip>{miner.crew ?? "Sin cuadrilla"}</Chip>
            {canWrite ? (
              <button onClick={onEdit} className="rounded bg-[#2f6f73] px-4 py-2 text-sm font-semibold text-white">
                Editar ficha
              </button>
            ) : null}
          </div>
        </div>
        <div className="grid gap-4 p-5 lg:grid-cols-3">
          <LineChart title="Frecuencia cardiaca" unit="bpm" color="#a54848" values={heart} hint="Últimas lecturas del wearable" />
          <LineChart title="Oxigenación" unit="%" color="#2f6f73" values={oxygen} hint="SpO2 del mismo periodo" />
          <LineChart title="Batería" unit="%" color="#4b8f5a" values={battery} hint="Carga reportada por el dispositivo" />
        </div>
      </div>

      <div className="grid gap-5 xl:grid-cols-[1.1fr_0.9fr]">
        <section className="rounded border border-[#d8dee4] bg-white p-5">
          <h3 className="font-semibold">Ficha operativa</h3>
          <dl className="mt-4 grid gap-3 sm:grid-cols-2">
            <Fact label="Teléfono" value={miner.phone ?? "No registrado"} />
            <Fact label="Contacto de emergencia" value={miner.emergencyContact ?? "No registrado"} />
            <Fact label="Teléfono del contacto" value={miner.emergencyPhone ?? "No registrado"} />
            <Fact label="Última lectura" value={vitals?.receivedAt ? new Date(vitals.receivedAt).toLocaleString() : "Sin vitales"} />
            <Fact label="Nodo cercano" value={signal?.nearestNodeCode ?? "N/D"} />
            <Fact label="Coordenada" value={location ? `${Number(location.x).toFixed(1)}, ${Number(location.y).toFixed(1)}` : "Sin posición"} />
            <Fact label="Caída" value={vitals?.fallDetected ? "Detectada" : "No"} />
            <Fact label="Señal" value={telemetry?.signalRssi !== undefined && telemetry?.signalRssi !== null ? `${telemetry.signalRssi} dBm` : "N/D"} />
          </dl>
        </section>
        <section className="rounded border border-[#d8dee4] bg-white p-5">
          <h3 className="font-semibold">Equipos de esta persona</h3>
          <p className="mt-1 text-sm leading-6 text-[#52616b]">
            Cada dispositivo apunta a una sola persona. Esta ficha lista los que apuntan a {miner.fullName}. {device ? `Las gráficas usan ${device.code}.` : "Sin equipo, las gráficas esperan una lectura."}
          </p>
          <div className="mt-4 grid gap-2">
            {linked.length === 0 ? <p className="text-sm text-[#52616b]">Todavía no lleva ningún equipo.</p> : null}
            {linked.map((item) => (
              <div key={item.id} className="flex items-center justify-between gap-3 rounded border border-[#e5e9ed] px-3 py-2">
                <div>
                  <p className="font-medium">{item.code}</p>
                  <p className="text-xs text-[#52616b]">{deviceLabel(item.type)} · {item.status}{item.id === device?.id ? " · gráficas" : ""}</p>
                </div>
                {canWrite ? (
                  <button
                    type="button"
                    onClick={() => {
                      if (window.confirm(`¿Quitar ${item.code} de ${miner.fullName}? El equipo sigue existiendo y queda libre.`)) {
                        onSetOwner(item.id, null);
                      }
                    }}
                    className="text-sm font-semibold text-[#8a2e2e]"
                  >
                    Quitar
                  </button>
                ) : null}
              </div>
            ))}
          </div>
          {canWrite ? (
            <div className="mt-4 grid gap-2">
              <label className="grid gap-1 text-sm">
                <span className="font-medium">Asignar un equipo de {miner.mine?.name ?? "esta mina"}</span>
                <select className={fieldClass} value={pick} onChange={(event) => setPick(event.target.value)}>
                  <option value="">Elegir código</option>
                  {sameMineDevices.filter((item) => item.minerId !== miner.id && item.miner?.id !== miner.id).map((item) => (
                    <option key={item.id} value={item.id}>
                      {item.code} · {deviceLabel(item.type)} · {item.miner?.fullName ? `lo lleva ${item.miner.fullName}` : "libre"}
                    </option>
                  ))}
                </select>
              </label>
              <button
                type="button"
                disabled={!pick}
                onClick={() => {
                  const chosen = sameMineDevices.find((item) => item.id === pick);
                  if (!chosen) return;
                  if (chosen.miner?.fullName && !window.confirm(`${chosen.code} lo lleva ${chosen.miner.fullName}. ¿Pasarlo a ${miner.fullName}?`)) return;
                  onSetOwner(chosen.id, miner.id);
                  setPick("");
                }}
                className="w-fit rounded bg-[#2f6f73] px-4 py-2 text-sm font-semibold text-white disabled:opacity-60"
              >
                Asignar a esta persona
              </button>
            </div>
          ) : null}
          <div className="mt-4 grid gap-2 text-sm text-[#52616b]">
            <p>Estado del equipo de las gráficas: {device?.status ?? "N/D"}{device?.link === "offline" ? " · sin reporte reciente" : ""}</p>
            <p>Batería actual: {typeof telemetry?.battery === "number" ? `${telemetry.battery}%` : "N/D"}</p>
          </div>
        </section>
      </div>
    </div>
  );
}

export function ShiftReport({ data }: { data: any }) {
  const [mineId, setMineId] = useState("all");
  const mine = (data.mines ?? []).find((item: any) => item.id === mineId);
  const miners = mineId === "all" ? data.miners : data.miners.filter((miner: any) => miner.mineId === mineId);
  const alerts = mineId === "all" ? data.alerts : data.alerts.filter((alert: any) => alert.mineId === mineId);
  const openAlerts = alerts
    .filter((alert: any) => alert.status === "open" || alert.status === "acknowledged")
    .sort((a: any, b: any) => alertPriority(b) - alertPriority(a));
  const riskMiners = miners.filter((miner: any) => ["warning", "emergency"].includes(miner.status));
  const linked = miners.reduce((total: number, miner: any) => total + (miner.devices?.length ?? 0), 0);
  const fileSlug = mine ? String(mine.name).toLowerCase().replace(/[^a-z0-9]+/g, "-") : "todas";

  return (
    <div className="space-y-5">
      <div className="mg-crest flex flex-col gap-3 rounded border border-[#d8dee4] bg-white p-5 md:flex-row md:items-center md:justify-between">
        <div>
          <h2 className="text-lg font-semibold">Informe del momento</h2>
          <p className="text-sm text-[#52616b]">Se exportan {miners.length} mineros de {mine?.name ?? "todas las minas"}. El archivo lleva lo que estás viendo.</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <select className="rounded border border-[#c7d0d8] px-3 py-2 text-sm" value={mineId} onChange={(event) => setMineId(event.target.value)}>
            <option value="all">Todas las minas</option>
            {(data.mines ?? []).map((item: any) => (
              <option key={item.id} value={item.id}>{item.name}</option>
            ))}
          </select>
          <button onClick={() => downloadText(`mineros-${fileSlug}.csv`, minersCsv(miners))} className="rounded bg-[#2f6f73] px-4 py-2 text-sm font-semibold text-white">
            Exportar mineros
          </button>
          <button onClick={() => downloadText(`alertas-${fileSlug}.csv`, alertsCsv([...alerts].sort((a: any, b: any) => alertPriority(b) - alertPriority(a))))} className="rounded border border-[#2f6f73] px-4 py-2 text-sm font-semibold text-[#2f6f73]">
            Exportar alertas
          </button>
        </div>
      </div>
      <div className="grid gap-3 md:grid-cols-4">
        <Stat label="Personal activo" value={miners.filter((miner: any) => miner.status === "active").length} />
        <Stat label="En revisión" value={riskMiners.length} />
        <Stat label="Alertas vivas" value={openAlerts.length} />
        <Stat label="Dispositivos enlazados" value={linked} />
      </div>
      <div className="grid gap-4 lg:grid-cols-[0.8fr_1.2fr]">
        <BarChart
          title="Alertas vivas por severidad"
          items={[
            { label: "Críticas", value: openAlerts.filter((alert: any) => alert.severity === "critical").length, color: "#a54848" },
            { label: "Altas", value: openAlerts.filter((alert: any) => alert.severity === "high").length, color: "#b08a27" },
            { label: "Medias", value: openAlerts.filter((alert: any) => alert.severity === "medium").length, color: "#2f6f73" },
            { label: "Bajas", value: openAlerts.filter((alert: any) => alert.severity === "low").length, color: "#8aa0a6" }
          ]}
        />
        <div className="mg-crest rounded border border-[#d8dee4] bg-white p-5">
        <h3 className="font-semibold">Alertas que siguen abiertas</h3>
        <p className="mt-1 text-sm text-[#52616b]">Las críticas van primero, aunque ya estén atendidas. Las cerradas no entran en esta lista.</p>
        <div className="mt-3 divide-y divide-[#eef2f4]">
          {openAlerts.slice(0, 12).map((alert: any) => {
            const mineName = (data.mines ?? []).find((item: any) => item.id === alert.mineId)?.name ?? "Sin mina";
            return (
            <div key={alert.id} className={`flex flex-col gap-1 px-2 py-3 md:flex-row md:items-center md:justify-between ${alert.severity === "critical" ? "bg-[#fff6f6]" : alert.severity === "high" ? "bg-[#fffdf6]" : ""}`}>
              <div>
                <p className="font-medium">{alert.message}</p>
                <p className="text-xs text-[#52616b]">{mineName} · {alert.device?.miner?.fullName ?? "Sin minero"} · {alert.type} · {alert.status === "open" ? "sin atender" : "atendida"}</p>
              </div>
              <span className={`w-fit rounded border px-2 py-1 text-xs font-semibold uppercase ${severityChipClass(alert.severity)}`}>{severityLabel(alert.severity)}</span>
            </div>
            );
          })}
          {openAlerts.length === 0 ? <p className="py-4 text-sm text-[#52616b]">No hay alertas abiertas.</p> : null}
        </div>
        </div>
      </div>
    </div>
  );
}

function series(rows: any[] | undefined, key: string, fallback?: number | null) {
  const values = (rows ?? []).map((row) => row?.[key]).filter((value) => typeof value === "number");
  if (values.length === 0 && typeof fallback === "number") return [fallback];
  return values;
}

function Stat({ label, value }: { label: string; value: string | number }) {
  return (
    <div className="relative overflow-hidden rounded border border-[#d8dee4] bg-[#f8fafb] px-4 py-3">
      <span className="absolute inset-y-0 left-0 w-1 bg-[#2f6f73]" aria-hidden="true" />
      <p className="text-xs uppercase tracking-[0.12em] text-[#6b7a84]">{label}</p>
      <p className="mt-1 text-2xl font-semibold">{value}</p>
    </div>
  );
}

function Fact({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded border border-[#e5e9ed] bg-[#f8fafb] px-3 py-3">
      <dt className="text-xs uppercase tracking-[0.12em] text-[#6b7a84]">{label}</dt>
      <dd className="mt-1 font-medium text-[#172026]">{value}</dd>
    </div>
  );
}

function Chip({ children }: { children: React.ReactNode }) {
  return <span className="rounded border border-[#d8dee4] bg-white px-3 py-1 text-xs font-semibold text-[#2f3b43]">{children}</span>;
}

function downloadText(filename: string, content: string) {
  const blob = new Blob([content], { type: "text/csv;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  link.click();
  URL.revokeObjectURL(url);
}

function csvCell(value: unknown) {
  const text = value === null || value === undefined ? "" : String(value);
  return `"${text.replace(/"/g, "\"\"")}"`;
}

function minersCsv(miners: any[]) {
  const header = ["nombre", "documento", "estado", "mina", "telefono", "oficio", "cuadrilla", "contacto", "telefonoContacto", "dispositivo", "zona", "hoja"];
  const lines = miners.map((miner) =>
    [
      miner.fullName,
      miner.document,
      miner.status,
      miner.mine?.name,
      miner.phone,
      miner.jobTitle,
      miner.crew,
      miner.emergencyContact,
      miner.emergencyPhone,
      miner.devices?.[0]?.code,
      miner.devices?.[0]?.zone?.name,
      miner.devices?.[0]?.zone ? sheetOf(miner.devices[0].zone) : ""
    ].map(csvCell).join(",")
  );
  return [header.join(","), ...lines].join("\n");
}

function alertsCsv(alerts: any[]) {
  const header = ["creada", "estado", "severidad", "tipo", "mensaje", "dispositivo", "minero", "nota"];
  const lines = alerts.map((alert) =>
    [
      alert.createdAt,
      alert.status,
      alert.severity,
      alert.type,
      alert.message,
      alert.device?.code,
      alert.device?.miner?.fullName,
      alert.note
    ].map(csvCell).join(",")
  );
  return [header.join(","), ...lines].join("\n");
}
