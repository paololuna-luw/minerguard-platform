"use client";

import dynamic from "next/dynamic";
import { FormEvent, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { planOfMine, sheetLabels, type SheetIndex } from "@minerguard/shared";
import { sheetOf } from "../components/asset-codes";
import type { OperationalPoint } from "../components/operational-map";
import { BrandLogo } from "../components/BrandLogo";
import { BarChart, DonutChart } from "../components/charts";
import {
  BulkImport,
  DeviceForm,
  EditorModal,
  GatewayForm,
  MineDesk,
  MineForm,
  MinerForm,
  MinerProfile,
  ShiftReport,
  ZoneForm,
  alertPriority,
  deviceTypes,
  severityChipClass,
  severityLabel
} from "../components/operations-ui";

const OperationalMap = dynamic(() => import("../components/operational-map"), {
  ssr: false,
  loading: () => <div className="grid h-[560px] place-items-center bg-[#e7eef0] text-sm text-[#52616b]">Cargando plano...</div>
});

function getApiUrl() {
  return process.env.NEXT_PUBLIC_API_URL ?? `http://${window.location.hostname}:4000`;
}

type ViewKey = "overview" | "miners" | "devices" | "gateways" | "alerts" | "map" | "mines" | "report" | "users" | "settings";
type Draft =
  | { kind: "mine"; record?: any }
  | { kind: "zone"; mineId: string; record?: any }
  | { kind: "miner"; record?: any }
  | { kind: "device"; record?: any }
  | { kind: "gateway"; record?: any }
  | { kind: "bulk"; subject: "miners" | "devices" };

type User = {
  id: string;
  username: string;
  email: string | null;
  fullName: string | null;
  status: string;
  mustChangePassword: boolean;
  roles: Array<{ name: string; description: string | null }>;
};

type DashboardData = {
  organization?: { name: string };
  summary: {
    minersActive: number;
    devicesLinked: number;
    gatewaysOnline: number;
    alertsOpen: number;
  };
  miners: any[];
  devices: any[];
  gateways: any[];
  alerts: any[];
  mines: any[];
};

const navItems: Array<{ key: ViewKey; label: string; adminOnly?: boolean }> = [
  { key: "overview", label: "Resumen" },
  { key: "miners", label: "Mineros" },
  { key: "devices", label: "Dispositivos" },
  { key: "gateways", label: "Nodos" },
  { key: "alerts", label: "Alertas" },
  { key: "map", label: "Mapa operativo" },
  { key: "mines", label: "Minas" },
  { key: "report", label: "Informe" },
  { key: "users", label: "Usuarios", adminOnly: true },
  { key: "settings", label: "Perfil" }
];

const navGroups = [
  { title: "Turno", keys: ["overview", "map", "miners", "alerts"] },
  { title: "Activos", keys: ["devices", "gateways", "mines", "report"] },
  { title: "Cuenta", keys: ["users", "settings"] }
];

const phoneNavKeys = ["overview", "alerts", "miners", "map", "devices", "gateways", "mines", "report", "users", "settings"];

const listPane = "max-h-[calc(100dvh-28rem)] min-h-[220px] space-y-3 overflow-y-auto overscroll-contain pr-1";

const planCaption = {
  esperanza: "El acceso de Esperanza queda en la hoja 1. Las hojas 2, 3 y 4 son los niveles de abajo.",
  sur: "La rampa de San Rafael queda en la hoja 1. Cada hoja siguiente es un nivel distinto.",
  roble: "La hoja 1 es el corte general. Las hojas 2, 3 y 4 separan producción, profundización y fondo.",
  generico: "Plano de referencia, con una hoja por nivel."
};

const fixedNodes: Record<string, { x: number; y: number }> = {
  "GW-ENTRADA-001": { x: 12, y: 18 },
  "GW-NORTE-002": { x: 50, y: 34 },
  "GW-REFUGIO-003": { x: 78, y: 66 },
  "GW-AVANCE-005": { x: 12, y: 18 },
  "GW-SUR-001": { x: 50, y: 34 },
  "GW-RAMPA-002": { x: 78, y: 66 },
  "GW-ESTE-003": { x: 32, y: 76 },
  "GW-VENT-004": { x: 84, y: 44 }
};

function statusClass(status: string) {
  if (["active", "online", "resolved"].includes(status)) return "border-[#8bbf9f] bg-[#eef8f1] text-[#285b35]";
  if (status === "acknowledged") return "border-[#b7cfd2] bg-[#f3f7f8] text-[#24575a]";
  if (["warning", "open"].includes(status)) return "border-[#d8ba6a] bg-[#fff8df] text-[#765600]";
  if (["emergency", "critical", "offline"].includes(status)) return "border-[#d59b9b] bg-[#fff1f1] text-[#8a2e2e]";
  return "border-[#c7d0d8] bg-[#f6f8f9] text-[#52616b]";
}

function heartRateLevel(value?: number | null) {
  if (value === undefined || value === null) return "unknown";
  if (value < 50 || value > 130) return "critical";
  if (value < 60 || value > 110) return "warning";
  return "normal";
}

function spo2Level(value?: number | null) {
  if (value === undefined || value === null) return "unknown";
  if (value < 90) return "critical";
  if (value < 94) return "warning";
  return "normal";
}

function vitalClass(level: string) {
  if (level === "normal") return "border-[#8bbf9f] bg-[#eef8f1] text-[#285b35]";
  if (level === "warning") return "border-[#d8ba6a] bg-[#fff8df] text-[#765600]";
  if (level === "critical") return "border-[#d59b9b] bg-[#fff1f1] text-[#8a2e2e]";
  return "border-[#c7d0d8] bg-[#f6f8f9] text-[#52616b]";
}

function vitalBarClass(level: string) {
  if (level === "normal") return "bg-[#4b8f5a]";
  if (level === "warning") return "bg-[#b08a27]";
  if (level === "critical") return "bg-[#a54848]";
  return "bg-[#9aa8b0]";
}

function vitalPercent(value: number | undefined | null, min: number, max: number) {
  if (value === undefined || value === null) return 0;
  return Math.min(100, Math.max(6, ((value - min) / (max - min)) * 100));
}

function riskLevelFromDevice(device?: any) {
  const vitals = device?.vitalSigns?.[0];
  const telemetry = device?.telemetry?.[0];
  if (!device) return 1;
  if (device.status === "emergency") return 4;
  if (heartRateLevel(vitals?.heartRate) === "critical" || spo2Level(vitals?.spo2) === "critical") return 4;
  if (device.status === "offline" || device.status === "warning" || heartRateLevel(vitals?.heartRate) === "warning" || spo2Level(vitals?.spo2) === "warning" || (telemetry?.battery ?? 100) < 25) return 3;
  if (device.status === "online" || device.status === "active") return 1;
  return 2;
}

function minerRisk(miner: any) {
  return Math.max(statusRisk(miner.status), riskLevelFromDevice(miner.devices?.[0]));
}

function statusRisk(status?: string) {
  if (["emergency", "critical", "offline"].includes(status ?? "")) return 4;
  if (["warning", "open", "high"].includes(status ?? "")) return 3;
  if (["inactive", "medium"].includes(status ?? "")) return 2;
  return 1;
}

function riskLabel(level: number) {
  if (level >= 4) return "Crítico";
  if (level === 3) return "Revisión";
  if (level === 2) return "Atención";
  return "Estable";
}

function prioritySort<T>(items: T[], score: (item: T) => number) {
  return [...items].sort((a, b) => score(b) - score(a));
}

function startsWithA(name?: string) {
  const first = String(name ?? "")
    .trim()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .charAt(0)
    .toLowerCase();
  return first === "a";
}

function minerHasReadings(miner: any) {
  const device = miner.devices?.[0];
  const vitals = device?.vitalSigns?.[0];
  const signal = device?.nodeSignals?.[0];
  return vitals?.heartRate != null && vitals?.spo2 != null && Boolean(signal?.nearestNodeCode);
}

function compareMinersForList(a: any, b: any) {
  const aNamed = startsWithA(a.fullName) ? 1 : 0;
  const bNamed = startsWithA(b.fullName) ? 1 : 0;
  if (aNamed !== bNamed) return bNamed - aNamed;
  if (aNamed) {
    const principal = (/roble/i.test(String(b.mine?.name ?? "")) ? 1 : 0) - (/roble/i.test(String(a.mine?.name ?? "")) ? 1 : 0);
    if (principal !== 0) return principal;
    const ready = (minerHasReadings(b) ? 1 : 0) - (minerHasReadings(a) ? 1 : 0);
    if (ready !== 0) return ready;
  }
  const risk = minerRisk(b) - minerRisk(a);
  if (risk !== 0) return risk;
  return String(a.fullName ?? "").localeCompare(String(b.fullName ?? ""), "es");
}

function orderMines(mines: any[]) {
  return [...(mines ?? [])].sort((a, b) => {
    const rank = (mine: any) => (/roble/i.test(String(mine?.name ?? "")) ? 0 : 1);
    return rank(a) - rank(b) || String(a?.name ?? "").localeCompare(String(b?.name ?? ""), "es");
  });
}

const defaultCompanyName = "Compañía Minera Cordillera Andina";

const zonePalette = ["#1f4d6e", "#2f6f73", "#3d7a4a", "#8a5a2b", "#6b4c7a", "#a54848"];

function zonesOnSheet(zones: any[]) {
  return [...zones].sort((a, b) => {
    const place = (zone: any) => {
      const y = typeof zone.anchorY === "number" ? zone.anchorY : 1000;
      const x = typeof zone.anchorX === "number" ? zone.anchorX : 1000;
      return y * 1000 + x;
    };
    return place(a) - place(b) || String(a.name ?? "").localeCompare(String(b.name ?? ""), "es");
  });
}

function latestVitalsFromMiner(miner: any) {
  return miner.devices?.[0]?.vitalSigns?.[0];
}

function average(values: Array<number | null | undefined>) {
  const valid = values.filter((value): value is number => typeof value === "number");
  if (valid.length === 0) return null;
  return Math.round(valid.reduce((sum, value) => sum + value, 0) / valid.length);
}

function batteryRisk(device: any) {
  const battery = device.telemetry?.[0]?.battery;
  if (typeof battery !== "number") return 0;
  if (battery < 15) return 4;
  if (battery < 25) return 3;
  if (battery < 40) return 2;
  return 0;
}

function alertStateLine(alert: any) {
  const state = alert.status === "open" ? "Sin atender" : alert.status === "acknowledged" ? "Atendida, sigue viva" : "Cerrada";
  return alert.note ? `${state} · ${alert.note}` : state;
}

function UserIcon({ size = 20 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <circle cx="12" cy="8" r="4" stroke="currentColor" strokeWidth="2" />
      <path d="M4 21c1.6-4.2 4.2-6 8-6s6.4 1.8 8 6" stroke="currentColor" strokeLinecap="round" strokeWidth="2" />
    </svg>
  );
}

function ShieldIcon({ size = 14 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path d="M12 3 20 6v6c0 5-3.2 8-8 9-4.8-1-8-4-8-9V6l8-3Z" stroke="currentColor" strokeLinejoin="round" strokeWidth="2" />
      <path d="m8.5 12 2.2 2.2 4.8-5" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" />
    </svg>
  );
}

function LogoutIcon({ size = 16 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path d="M10 6H6v12h4" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" />
      <path d="M13 12h7" stroke="currentColor" strokeLinecap="round" strokeWidth="2" />
      <path d="m17 8 4 4-4 4" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" />
    </svg>
  );
}

export default function DashboardPage() {
  const [view, setView] = useState<ViewKey>("overview");
  const [token, setToken] = useState("");
  const [user, setUser] = useState<User | null>(null);
  const [data, setData] = useState<DashboardData | null>(null);
  const [users, setUsers] = useState<any[]>([]);
  const [roles, setRoles] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [message, setMessage] = useState("");
  const [form, setForm] = useState({ username: "", password: "", fullName: "", role: "viewer", mineIds: [] as string[] });
  const [draft, setDraft] = useState<Draft | null>(null);
  const [history, setHistory] = useState<any>(null);
  const [mapMineId, setMapMineId] = useState("");
  const [passwordForm, setPasswordForm] = useState({ currentPassword: "", newPassword: "", confirmPassword: "" });
  const [selectedMiner, setSelectedMiner] = useState<any | null>(null);
  const [filters, setFilters] = useState({
    search: "",
    status: "all",
    mine: "all",
    type: "all",
    severity: "all"
  });
  const [sessionOpen, setSessionOpen] = useState(false);
  const sessionButtonRef = useRef<HTMLButtonElement>(null);
  const [sessionBox, setSessionBox] = useState<{ top: number; right: number } | null>(null);
  const [companyDraft, setCompanyDraft] = useState<string | null>(null);

  const boardRef = useRef<HTMLDivElement>(null);
  const skipViewWrite = useRef(true);
  const skipMineWrite = useRef(true);

  useEffect(() => {
    const storedView = window.sessionStorage.getItem("minerguard_view");
    if (storedView && navItems.some((item) => item.key === storedView)) {
      setView(storedView as ViewKey);
    }
    const storedMine = window.sessionStorage.getItem("minerguard_mine");
    if (storedMine) setFilters((current) => ({ ...current, mine: storedMine }));
  }, []);

  useEffect(() => {
    if (skipViewWrite.current) {
      skipViewWrite.current = false;
      return;
    }
    window.sessionStorage.setItem("minerguard_view", view);
  }, [view]);

  useEffect(() => {
    boardRef.current?.scrollTo({ top: 0 });
  }, [view, selectedMiner?.id]);

  useEffect(() => {
    if (skipMineWrite.current) {
      skipMineWrite.current = false;
      return;
    }
    window.sessionStorage.setItem("minerguard_mine", filters.mine);
  }, [filters.mine]);

  useEffect(() => {
    if (!data) return;
    if (filters.mine !== "all" && !data.mines.some((mine) => mine.id === filters.mine)) {
      setFilters((current) => ({ ...current, mine: "all" }));
    }
  }, [data, filters.mine]);

  useEffect(() => {
    if (user && view === "users" && !user.roles.some((role) => role.name === "admin")) {
      setView("overview");
    }
  }, [user, view]);

  useEffect(() => {
    if (!message) return;
    const timer = window.setTimeout(() => setMessage(""), 5000);
    return () => window.clearTimeout(timer);
  }, [message]);

  const isAdmin = useMemo(() => user?.roles.some((role) => role.name === "admin") ?? false, [user]);
  const canWrite = useMemo(() => user?.roles.some((role) => role.name === "admin" || role.name === "editor") ?? false, [user]);
  const canOperate = useMemo(
    () => user?.roles.some((role) => ["admin", "editor", "operator"].includes(role.name)) ?? false,
    [user]
  );
  const primaryRole = user?.roles[0]?.name ?? "viewer";

  useEffect(() => {
    const storedToken = localStorage.getItem("minerguard_token");
    if (!storedToken) {
      window.location.href = "/login";
      return;
    }

    setToken(storedToken);
    void load(storedToken);
  }, []);

  useEffect(() => {
    if (!token) return;

    const interval = window.setInterval(() => {
      void refreshDashboard();
    }, 3000);

    return () => window.clearInterval(interval);
  }, [token]);

  async function api(path: string, options: RequestInit = {}) {
      const response = await fetch(`${getApiUrl()}${path}`, {
      ...options,
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${token || localStorage.getItem("minerguard_token")}`,
        ...(options.headers ?? {})
      }
    });

    if (response.status === 401) {
      localStorage.removeItem("minerguard_token");
      window.location.href = "/login";
      throw new Error("Sesion expirada");
    }

    if (!response.ok) {
      const body = await response.json().catch(() => null);
      const raw = body?.message;
      const text = Array.isArray(raw) ? raw.join(", ") : raw;
      throw new Error(text || `HTTP ${response.status}`);
    }
    return response.json();
  }

  async function saveCompany() {
    const name = companyDraft?.trim() ?? "";
    if (!name) {
      setMessage("Escribe el nombre de la empresa");
      return;
    }
    try {
      const saved = await api("/api/organization", {
        method: "PATCH",
        body: JSON.stringify({ name })
      });
      setData((current) => (current ? { ...current, organization: { name: saved.name } } : current));
      setCompanyDraft(null);
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "No se pudo guardar la empresa");
    }
  }

  async function load(authToken: string) {
    setLoading(true);
    try {
      const meResponse = await fetch(`${getApiUrl()}/api/auth/me`, {
        headers: { Authorization: `Bearer ${authToken}` }
      });
      if (!meResponse.ok) throw new Error("Sesion invalida");
      const me = await meResponse.json();
      setUser(me.user);
      localStorage.setItem("minerguard_user", JSON.stringify(me.user));

      const dashboard = await fetch(`${getApiUrl()}/api/dashboard`, {
        headers: { Authorization: `Bearer ${authToken}` }
      }).then((response) => response.json());
      setData(dashboard);

      if (me.user.roles.some((role: { name: string }) => role.name === "admin")) {
        const [usersResponse, rolesResponse] = await Promise.all([
          fetch(`${getApiUrl()}/api/users`, { headers: { Authorization: `Bearer ${authToken}` } }),
          fetch(`${getApiUrl()}/api/users/roles`, { headers: { Authorization: `Bearer ${authToken}` } })
        ]);
        setUsers(await usersResponse.json());
        setRoles(await rolesResponse.json());
      }
    } catch (error) {
      setMessage((error as Error).message);
    } finally {
      setLoading(false);
    }
  }

  async function refreshDashboard() {
    try {
      const dashboard = await api("/api/dashboard");
      setData(dashboard);
      setSelectedMiner((current: any) => (current ? dashboard.miners.find((miner: any) => miner.id === current.id) ?? null : current));
    } catch {
      return;
    }
  }

  async function mutate(path: string, options: RequestInit, okMessage: string) {
    try {
      setMessage("");
      const result = await api(path, options);
      await refreshDashboard();
      setMessage(okMessage);
      return result;
    } catch (error) {
      setMessage((error as Error).message);
      return null;
    }
  }

  async function createUser(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setMessage("");
    await api("/api/users", {
      method: "POST",
      body: JSON.stringify({
        username: form.username,
        password: form.password,
        fullName: form.fullName,
        roles: [form.role],
        mineIds: form.mineIds
      })
    });
    setForm({ username: "", password: "", fullName: "", role: "viewer", mineIds: [] });
    setUsers(await api("/api/users"));
    setMessage("Usuario creado correctamente");
  }

  async function updateUserRole(userId: string, role: string) {
    await api(`/api/users/${userId}/roles`, {
      method: "PATCH",
      body: JSON.stringify({ roles: [role] })
    });
    setUsers(await api("/api/users"));
  }

  async function updateUserMines(userId: string, mineIds: string[]) {
    await api(`/api/users/${userId}/mines`, {
      method: "PATCH",
      body: JSON.stringify({ mineIds })
    });
    setUsers(await api("/api/users"));
  }

  async function saveMiner(input: any) {
    const path = input.id ? `/api/miners/${input.id}` : "/api/miners";
    const result = await mutate(path, { method: input.id ? "PATCH" : "POST", body: JSON.stringify(input) }, input.id ? "Minero actualizado" : "Minero registrado");
    if (result) setDraft(null);
  }

  async function removeMiner(id: string) {
    if (!window.confirm("¿Eliminar este minero? Sus dispositivos quedarán sin asignar.")) return;
    const result = await mutate(`/api/miners/${id}`, { method: "DELETE" }, "Minero eliminado");
    if (result) {
      setDraft(null);
      setSelectedMiner(null);
    }
  }

  async function saveDevice(input: any) {
    const path = input.id ? `/api/devices/${input.id}` : "/api/devices";
    const result = await mutate(path, { method: input.id ? "PATCH" : "POST", body: JSON.stringify(input) }, input.id ? "Dispositivo actualizado" : "Dispositivo registrado");
    if (result) setDraft(null);
  }

  async function removeDevice(id: string) {
    if (!window.confirm("¿Eliminar este dispositivo y su historial?")) return;
    const result = await mutate(`/api/devices/${id}`, { method: "DELETE" }, "Dispositivo eliminado");
    if (result) setDraft(null);
  }

  async function saveGateway(input: any) {
    const path = input.id ? `/api/gateways/${input.id}` : "/api/gateways";
    const result = await mutate(path, { method: input.id ? "PATCH" : "POST", body: JSON.stringify(input) }, input.id ? "Nodo actualizado" : "Nodo registrado");
    if (result) setDraft(null);
  }

  async function removeGateway(id: string) {
    if (!window.confirm("¿Eliminar este nodo?")) return;
    const result = await mutate(`/api/gateways/${id}`, { method: "DELETE" }, "Nodo eliminado");
    if (result) setDraft(null);
  }

  async function saveMine(input: any) {
    const path = input.id ? `/api/mines/${input.id}` : "/api/mines";
    const result = await mutate(path, { method: input.id ? "PATCH" : "POST", body: JSON.stringify(input) }, input.id ? "Mina actualizada" : "Mina creada");
    if (result) setDraft(null);
  }

  async function removeMine(id: string) {
    if (!window.confirm("Solo se puede eliminar una mina vacía. ¿Continuar?")) return;
    const result = await mutate(`/api/mines/${id}`, { method: "DELETE" }, "Mina eliminada");
    if (result) setDraft(null);
  }

  async function saveZone(input: any) {
    const path = input.id ? `/api/zones/${input.id}` : `/api/mines/${input.mineId}/zones`;
    const result = await mutate(path, { method: input.id ? "PATCH" : "POST", body: JSON.stringify(input) }, input.id ? "Zona actualizada" : "Zona creada");
    if (result) setDraft(null);
  }

  async function removeZone(zone: any) {
    if (!window.confirm(`¿Quitar la zona ${zone.name}?`)) return;
    await mutate(`/api/zones/${zone.id}`, { method: "DELETE" }, "Zona eliminada");
  }

  async function updateAlert(id: string, status: string) {
    await mutate(`/api/alerts/${id}`, { method: "PATCH", body: JSON.stringify({ status }) }, status === "resolved" ? "Alerta cerrada" : "Alerta atendida");
  }

  async function setDeviceOwner(deviceId: string, minerId: string | null) {
    await api(`/api/devices/${deviceId}`, { method: "PATCH", body: JSON.stringify({ minerId }) });
    await refreshDashboard();
    setMessage(minerId ? "Ese dispositivo quedó con esta persona" : "Ese dispositivo quedó libre");
  }

  async function changePassword(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setMessage("");

    if (passwordForm.newPassword !== passwordForm.confirmPassword) {
      setMessage("Las contrasenas no coinciden");
      return;
    }

    if (passwordForm.newPassword.length < 8) {
      setMessage("La nueva contrasena debe tener al menos 8 caracteres");
      return;
    }

    try {
      await api("/api/auth/change-password", {
        method: "POST",
        body: JSON.stringify({
          currentPassword: passwordForm.currentPassword,
          newPassword: passwordForm.newPassword
        })
      });

      setPasswordForm({ currentPassword: "", newPassword: "", confirmPassword: "" });
      setUser((current) => current ? { ...current, mustChangePassword: false } : current);
      setMessage("Contrasena actualizada correctamente");
    } catch {
      setMessage("No se pudo cambiar la contrasena. Revisa la contrasena actual.");
    }
  }

  function logout() {
    localStorage.removeItem("minerguard_token");
    localStorage.removeItem("minerguard_user");
    window.location.href = "/login";
  }

  useEffect(() => {
    if (!token || !selectedMiner) {
      setHistory(null);
      return;
    }

    let cancelled = false;
    void api(`/api/miners/${selectedMiner.id}/history`)
      .then((payload) => {
        if (!cancelled) setHistory(payload);
      })
      .catch(() => undefined);

    return () => {
      cancelled = true;
    };
  }, [token, selectedMiner?.id, data]);

  useLayoutEffect(() => {
    if (!sessionOpen) return;
    function place() {
      const button = sessionButtonRef.current;
      if (!button) return;
      const rect = button.getBoundingClientRect();
      setSessionBox({ top: rect.bottom + 10, right: Math.max(16, window.innerWidth - rect.right) });
    }
    place();
    window.addEventListener("resize", place);
    return () => window.removeEventListener("resize", place);
  }, [sessionOpen]);

  function openView(key: ViewKey) {
    setSessionOpen(false);
    setView(key);
    if (key === "miners") setSelectedMiner(null);
  }

  if (loading || !data || !user) {
    return <main className="network-bg grid min-h-screen place-items-center bg-[#f4f6f8] text-[#52616b]">Cargando MinerGuard...</main>;
  }

  const visibleNav = navItems.filter((item) => !item.adminOnly || isAdmin);
  const mines = orderMines(data.mines);
  const selectedMine = mines.find((mine) => mine.id === mapMineId) ?? mines[0];
  const companyName = data.organization?.name || defaultCompanyName;

  return (
    <main className="network-bg h-dvh bg-[#f4f6f8] text-[#172026]">
      <div className="flex h-full min-h-0 flex-col overflow-hidden">
      <header className="mg-crest z-[80] shrink-0 border-b border-[#d8dee4] bg-white">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-3 px-4 py-3 md:py-4">
          <div className="flex min-w-0 items-center gap-4">
            <button type="button" onClick={() => openView("overview")} className="rounded" aria-label="Ir al resumen">
              <BrandLogo />
            </button>
            <div className="hidden min-w-0 border-l border-[#d8dee4] pl-4 md:block">
              <p className="text-sm font-medium text-[#172026]">Centro de monitoreo operativo</p>
              {companyDraft === null ? (
                <p className="flex items-center gap-2 text-xs text-[#52616b]">
                  <span>LoRa y signos vitales · {companyName}</span>
                  {canWrite ? (
                    <button type="button" onClick={() => setCompanyDraft(companyName)} className="font-semibold text-[#2f6f73]">
                      Editar empresa
                    </button>
                  ) : null}
                </p>
              ) : (
                <form
                  className="mt-1 flex flex-wrap items-center gap-2"
                  onSubmit={(event) => {
                    event.preventDefault();
                    void saveCompany();
                  }}
                >
                  <input
                    value={companyDraft}
                    onChange={(event) => setCompanyDraft(event.target.value)}
                    maxLength={80}
                    aria-label="Nombre de la empresa"
                    className="w-64 rounded border border-[#d8dee4] px-2 py-1 text-xs text-[#172026]"
                  />
                  <button type="submit" className="text-xs font-semibold text-[#2f6f73]">Guardar</button>
                  <button type="button" onClick={() => setCompanyDraft(null)} className="text-xs text-[#52616b]">Cancelar</button>
                </form>
              )}
            </div>
          </div>
          <div className="flex shrink-0 items-center text-sm">
            <div className="relative">
              <button
                ref={sessionButtonRef}
                onClick={() => setSessionOpen((value) => !value)}
                className="grid h-11 w-11 place-items-center rounded border border-[#d8dee4] bg-[#f8fafb] text-[#2f6f73] transition hover:border-[#2f6f73] hover:bg-white md:flex md:h-auto md:w-auto md:items-center md:gap-3 md:px-3 md:py-2 md:text-left"
                aria-expanded={sessionOpen}
                aria-label={`Sesión de ${user.fullName ?? user.username}`}
              >
                <div className="grid h-9 w-9 place-items-center rounded text-[#2f6f73] md:bg-white md:shadow-sm">
                  <UserIcon size={22} />
                </div>
                <div className="hidden min-w-0 md:block">
                  <p className="truncate font-semibold leading-tight text-[#172026]">{user.fullName ?? user.username}</p>
                  <p className="text-xs text-[#52616b]">@{user.username}</p>
                </div>
                <span className="hidden items-center gap-1 rounded border border-[#8bbf9f] bg-[#eef8f1] px-2 py-1 text-xs font-semibold text-[#285b35] md:flex">
                  <ShieldIcon />
                  {primaryRole}
                </span>
              </button>

              {sessionOpen && sessionBox
                ? createPortal(
                    <div
                      data-session-menu
                      className="w-[min(360px,calc(100vw-2rem))] rounded border border-[#d8dee4] bg-white p-4 text-sm shadow-2xl"
                      style={{ position: "fixed", top: sessionBox.top, right: sessionBox.right, zIndex: 200 }}
                    >
                      <div className="flex items-start gap-3 border-b border-[#e5e9ed] pb-3">
                        <div className="grid h-10 w-10 place-items-center rounded bg-[#eef8f1] text-[#2f6f73]">
                          <UserIcon size={22} />
                        </div>
                        <div className="min-w-0">
                          <p className="truncate font-semibold text-[#172026]">{user.fullName ?? "Usuario sin nombre"}</p>
                          <p className="text-xs text-[#52616b]">@{user.username}</p>
                        </div>
                      </div>
                      <div className="mt-3 grid gap-2">
                        <InfoLine label="Rol" value={user.roles.map((role) => role.name).join(", ")} />
                        <InfoLine label="Estado" value={user.status} />
                        <InfoLine label="Correo" value={user.email ?? "No registrado"} />
                      </div>
                      <button
                        onClick={logout}
                        className="mt-3 flex w-full items-center justify-center gap-2 rounded border border-[#d59b9b] bg-[#fff1f1] px-3 py-2 font-semibold text-[#8a2e2e] transition hover:bg-white"
                      >
                        <LogoutIcon />
                        Salir
                      </button>
                    </div>,
                    document.body
                  )
                : null}
            </div>
          </div>
        </div>
      </header>

      <div ref={boardRef} className="min-h-0 flex-1 overflow-y-auto lg:overflow-hidden">
      <div className="mx-auto grid w-full max-w-7xl gap-5 px-4 py-5 lg:h-full lg:grid-cols-[220px_1fr] lg:overflow-hidden">
        <nav className="mg-crest flex flex-col rounded border border-[#d8dee4] bg-white p-2 lg:min-h-0 lg:overflow-hidden" aria-label="Secciones">
          <div className="lg:min-h-0 lg:flex-1 lg:overflow-y-auto">
          <div className="mg-nav-scroll flex gap-2 overflow-x-auto lg:hidden">
            {phoneNavKeys.map((key) => visibleNav.find((item) => item.key === key)).filter((item): item is (typeof visibleNav)[number] => Boolean(item)).map((item) => (
              <button
                key={item.key}
                type="button"
                onClick={() => openView(item.key)}
                className={`inline-flex shrink-0 items-center gap-2 rounded-full px-3 py-1.5 text-sm ${
                  view === item.key ? "bg-[#2f6f73] font-semibold text-white" : "bg-[#f4f6f8] text-[#2f3b43]"
                }`}
              >
                {item.label}
                {item.key === "alerts" && data.summary.alertsOpen > 0 ? (
                  <span className={`rounded-full px-1.5 text-[10px] font-bold ${view === item.key ? "bg-white/25" : "bg-[#fff1f1] text-[#8a2e2e]"}`}>{data.summary.alertsOpen}</span>
                ) : null}
              </button>
            ))}
          </div>
          <div className="hidden lg:grid lg:grid-cols-1 lg:gap-0">
            {navGroups.map((group) => {
              const items = group.keys
                .map((key) => visibleNav.find((item) => item.key === key))
                .filter((item): item is (typeof visibleNav)[number] => Boolean(item));
              if (items.length === 0) return null;
              return (
                <div key={group.title} role="group" aria-label={group.title} className="mt-2 grid gap-1 border-t border-[#d5dee3] pt-2 first:mt-0 first:border-t-0 first:pt-0">
                  <div className="mb-1 flex items-center gap-2 px-1">
                    <span className="pointer-events-none rounded-full bg-[#d5e3e6] px-2 py-0.5 text-[10px] font-bold uppercase tracking-[0.18em] text-[#1f4a4e]">{group.title}</span>
                    <span className="h-px flex-1 bg-[#d5dee3]" aria-hidden="true" />
                  </div>
                  {items.map((item) => (
                    <button
                      key={item.key}
                      type="button"
                      onClick={() => openView(item.key)}
                      className={`flex w-full items-center justify-between gap-2 rounded px-3 py-2 text-left text-sm transition ${
                        view === item.key
                          ? "bg-[#2f6f73] font-semibold text-white shadow-sm"
                          : "text-[#2f3b43] hover:bg-[#eef2f4]"
                      }`}
                    >
                      <span>{item.label}</span>
                      {item.key === "alerts" && data.summary.alertsOpen > 0 ? (
                        <span className={`rounded-full px-1.5 text-[10px] font-bold ${view === item.key ? "bg-white/25" : "bg-[#fff1f1] text-[#8a2e2e]"}`}>{data.summary.alertsOpen}</span>
                      ) : null}
                    </button>
                  ))}
                </div>
              );
            })}
          </div>
          </div>
          <div className="mt-2 hidden shrink-0 border-t border-[#e5e9ed] pt-2 lg:grid" aria-label="Cifras del turno">
            <p className="px-2 pb-1 text-[10px] font-bold uppercase tracking-[0.16em] text-[#6b7a84]">Del turno</p>
            <SignalRow label="Minas" value={String(mines.length)} onClick={() => openView("mines")} />
            <SignalRow label="Personal activo" value={String(data.summary.minersActive)} onClick={() => openView("miners")} />
            <SignalRow label="Nodos en línea" value={String(data.summary.gatewaysOnline)} onClick={() => openView("gateways")} />
            <SignalRow label="Alertas vivas" value={String(data.summary.alertsOpen)} tone={data.summary.alertsOpen > 0 ? "warn" : "ok"} onClick={() => openView("alerts")} />
            <SignalRow label="Críticas" value={String(data.alerts.filter((alert) => alert.severity === "critical" && alert.status !== "resolved").length)} tone="bad" onClick={() => openView("alerts")} />
          </div>
        </nav>

        <section key={view === "miners" && selectedMiner ? `miner-${selectedMiner.id}` : view} className="soft-in min-h-0 min-w-0 lg:overflow-y-auto">
          {view === "overview" && <Overview data={data} mines={mines} filters={filters} setFilters={setFilters} setView={setView} />}
          {view === "miners" && (
            selectedMiner ? (
              <MinerProfile
                miner={selectedMiner}
                history={history}
                devices={data.devices}
                canWrite={canWrite}
                onBack={() => setSelectedMiner(null)}
                onEdit={() => setDraft({ kind: "miner", record: selectedMiner })}
                onSetOwner={(deviceId, minerId) => void setDeviceOwner(deviceId, minerId)}
              />
            ) : (
              <Miners
                miners={data.miners}
                mines={mines}
                filters={filters}
                setFilters={setFilters}
                canWrite={canWrite}
                onSelectMiner={setSelectedMiner}
                onCreate={() => setDraft({ kind: "miner" })}
                onBulk={() => setDraft({ kind: "bulk", subject: "miners" })}
                onEdit={(miner) => setDraft({ kind: "miner", record: miner })}
              />
            )
          )}
          {view === "devices" && (
            <Devices
              devices={data.devices}
              mines={mines}
              filters={filters}
              setFilters={setFilters}
              canWrite={canWrite}
              onCreate={() => setDraft({ kind: "device" })}
              onBulk={() => setDraft({ kind: "bulk", subject: "devices" })}
              onEdit={(device) => setDraft({ kind: "device", record: device })}
            />
          )}
          {view === "gateways" && (
            <Gateways
              gateways={data.gateways}
              mines={mines}
              filters={filters}
              setFilters={setFilters}
              canWrite={canWrite}
              onCreate={() => setDraft({ kind: "gateway" })}
              onEdit={(gateway) => setDraft({ kind: "gateway", record: gateway })}
            />
          )}
          {view === "alerts" && (
            <Alerts
              alerts={data.alerts}
              mines={mines}
              filters={filters}
              setFilters={setFilters}
              canOperate={canOperate}
              onUpdate={(id, status) => void updateAlert(id, status)}
            />
          )}
          {view === "map" && (
            <MineMap
              mines={mines}
              mine={selectedMine}
              devices={data.devices}
              gateways={data.gateways}
              onSelectMine={setMapMineId}
            />
          )}
          {view === "mines" && (
            <MineDesk
              mines={mines}
              miners={data.miners}
              devices={data.devices}
              gateways={data.gateways}
              canWrite={canWrite}
              onCreateMine={() => setDraft({ kind: "mine" })}
              onEditMine={(mine) => setDraft({ kind: "mine", record: mine })}
              onCreateZone={(mineId) => setDraft({ kind: "zone", mineId, record: { mineId } })}
              onEditZone={(zone) => setDraft({ kind: "zone", mineId: zone.mineId, record: zone })}
              onDeleteZone={(zone) => void removeZone(zone)}
              onPreview={(input) => api("/api/import/preview", { method: "POST", body: JSON.stringify(input) })}
              onCommit={async (input) => {
                const result = await api("/api/import/commit", { method: "POST", body: JSON.stringify(input) });
                await refreshDashboard();
                return result;
              }}
            />
          )}
          {view === "report" && <ShiftReport data={{ ...data, mines }} />}
          {view === "users" && isAdmin && (
            <UsersAdmin
              users={users}
              roles={roles}
              mines={mines}
              form={form}
              setForm={setForm}
              createUser={createUser}
              updateUserRole={updateUserRole}
              updateUserMines={updateUserMines}
            />
          )}
          {view === "settings" && (
            <Settings
              user={user}
              passwordForm={passwordForm}
              setPasswordForm={setPasswordForm}
              changePassword={changePassword}
            />
          )}
        </section>
      </div>
      </div>
      </div>
      {draft?.kind === "miner" ? (
        <EditorModal title={draft.record ? "Editar minero" : "Registrar minero"} onClose={() => setDraft(null)}>
          <MinerForm
            mines={mines}
            miners={data.miners}
            record={draft.record}
            onSubmit={saveMiner}
            onDelete={draft.record ? () => removeMiner(draft.record.id) : undefined}
          />
        </EditorModal>
      ) : null}
      {draft?.kind === "device" ? (
        <EditorModal wide title={draft.record ? "Editar dispositivo" : "Registrar dispositivo"} onClose={() => setDraft(null)}>
          <DeviceForm
            mines={mines}
            miners={data.miners}
            devices={data.devices}
            record={draft.record}
            onSubmit={saveDevice}
            onDelete={draft.record ? () => removeDevice(draft.record.id) : undefined}
          />
        </EditorModal>
      ) : null}
      {draft?.kind === "gateway" ? (
        <EditorModal wide title={draft.record ? "Editar nodo" : "Registrar nodo"} onClose={() => setDraft(null)}>
          <GatewayForm
            mines={mines}
            gateways={data.gateways}
            record={draft.record}
            onSubmit={saveGateway}
            onDelete={draft.record ? () => removeGateway(draft.record.id) : undefined}
          />
        </EditorModal>
      ) : null}
      {draft?.kind === "mine" ? (
        <EditorModal title={draft.record ? "Editar mina" : "Nueva mina"} onClose={() => setDraft(null)}>
          <MineForm
            record={draft.record}
            onSubmit={saveMine}
            onDelete={draft.record ? () => removeMine(draft.record.id) : undefined}
          />
        </EditorModal>
      ) : null}
      {message ? (
        <div
          className="pointer-events-none z-[140] w-[min(360px,calc(100vw-2rem))]"
          style={{ position: "fixed", right: 20, bottom: 20 }}
        >
          <div className="pointer-events-auto flex items-start justify-between gap-3 rounded border border-[#d8ba6a] bg-[#fff8df] px-4 py-3 text-sm text-[#765600] shadow-lg">
            <p>{message}</p>
            <button type="button" onClick={() => setMessage("")} className="font-semibold">
              Cerrar
            </button>
          </div>
        </div>
      ) : null}
      {draft?.kind === "zone" ? (
        <EditorModal wide title={draft.record?.id ? "Editar zona" : "Nueva zona"} onClose={() => setDraft(null)}>
          <ZoneForm mines={mines} record={draft.record} onSubmit={saveZone} />
        </EditorModal>
      ) : null}
      {draft?.kind === "bulk" ? (
        <EditorModal title="Carga avanzada" onClose={() => setDraft(null)}>
          <BulkImport
            mines={mines}
            miners={data.miners}
            initialKind={draft.subject}
            onPreview={(input) => api("/api/import/preview", { method: "POST", body: JSON.stringify(input) })}
            onCommit={async (input) => {
              const result = await api("/api/import/commit", { method: "POST", body: JSON.stringify(input) });
              await refreshDashboard();
              return result;
            }}
          />
        </EditorModal>
      ) : null}
    </main>
  );
}

function mineLabel(mines: any[], mineId?: string) {
  if (!mineId) return "";
  return mines.find((mine) => mine.id === mineId)?.name ?? "";
}

function Overview({ data, mines, filters, setFilters, setView }: { data: DashboardData; mines: any[]; filters: any; setFilters: (filters: any) => void; setView: (view: ViewKey) => void }) {
  const inScope = (item: { mineId?: string }) => filters.mine === "all" || item.mineId === filters.mine;
  const miners = data.miners.filter(inScope);
  const devices = data.devices.filter(inScope);
  const gateways = data.gateways.filter(inScope);
  const alerts = data.alerts.filter(inScope);
  const scopeName = filters.mine === "all" ? "Todas las minas" : mineLabel(mines, filters.mine) || "Mina";
  const minersWithVitals = miners.filter((miner) => latestVitalsFromMiner(miner));
  const riskMiners = miners.filter((miner) => minerRisk(miner) >= 3);
  const lowBatteryDevices = devices.filter((device) => batteryRisk(device) >= 3);
  const onlineGateways = gateways.filter((gateway) => gateway.status === "online").length;
  const coverage = gateways.length > 0 ? Math.round((onlineGateways / gateways.length) * 100) : 0;
  const avgHeartRate = average(miners.map((miner) => latestVitalsFromMiner(miner)?.heartRate));
  const avgSpo2 = average(miners.map((miner) => latestVitalsFromMiner(miner)?.spo2));
  const avgBattery = average(devices.map((device) => device.telemetry?.[0]?.battery));
  const avgRssi = average(devices.map((device) => device.telemetry?.[0]?.signalRssi));
  const openAlerts = alerts.filter((alert) => alert.status === "open" || alert.status === "acknowledged");
  const activeMiners = miners.filter((miner) => miner.status === "active").length;
  const priorityAlerts = prioritySort(alerts.filter((alert) => alert.status !== "resolved"), alertPriority).slice(0, 3);
  const cards = [
    { label: "Personal activo", value: activeMiners, detail: `${riskMiners.length} en revisión`, target: "miners" as ViewKey, tone: riskMiners.length > 0 ? "warning" : "normal" },
    { label: "Salud monitoreada", value: minersWithVitals.length, detail: `${avgHeartRate ?? "N/D"} bpm / ${avgSpo2 ?? "N/D"}% SpO2`, target: "miners" as ViewKey, tone: "normal" },
    { label: "Cobertura LoRa", value: `${coverage}%`, detail: `${onlineGateways}/${gateways.length} nodos online`, target: "gateways" as ViewKey, tone: coverage < 80 ? "warning" : "normal" },
    { label: "Alertas abiertas", value: openAlerts.length, detail: `${alerts.filter((alert) => alert.severity === "critical" && alert.status !== "resolved").length} criticas`, target: "alerts" as ViewKey, tone: openAlerts.length > 0 ? "critical" : "normal" }
  ];

  return (
    <div className="space-y-5">
      <div className="mg-crest flex flex-col gap-3 rounded border border-[#d8dee4] bg-white p-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.14em] text-[#6b7a84]">Resumen</p>
          <h2 className="text-lg font-semibold">{scopeName}</h2>
          <p className="text-sm text-[#52616b]">{filters.mine === "all" ? "Cifras de las minas de la empresa, juntas." : "Cifras de esta mina."}</p>
        </div>
        <select className="rounded border border-[#c7d0d8] bg-white px-3 py-2 text-sm" value={filters.mine} onChange={(event) => setFilters({ ...filters, mine: event.target.value })} aria-label="Mina del resumen">
          <option value="all">Todas las minas</option>
          {mines.map((mine) => <option key={mine.id} value={mine.id}>{mine.name}</option>)}
        </select>
      </div>
      <div className="grid gap-4 xl:grid-cols-[1.1fr_0.9fr]">
        <BarChart
          title="Alertas por severidad"
          items={[
            { label: "Críticas", value: alerts.filter((alert) => alert.severity === "critical" && alert.status !== "resolved").length, color: "#a54848" },
            { label: "Altas", value: alerts.filter((alert) => alert.severity === "high" && alert.status !== "resolved").length, color: "#b08a27" },
            { label: "Medias", value: alerts.filter((alert) => alert.severity === "medium" && alert.status !== "resolved").length, color: "#2f6f73" },
            { label: "Bajas", value: alerts.filter((alert) => alert.severity === "low" && alert.status !== "resolved").length, color: "#8aa0a6" }
          ]}
        />
        <BarChart
          title="Personal por estado"
          items={[
            { label: "Activos", value: miners.filter((miner) => miner.status === "active").length, color: "#4b8f5a" },
            { label: "En revisión", value: miners.filter((miner) => miner.status === "warning").length, color: "#b08a27" },
            { label: "Emergencia", value: miners.filter((miner) => miner.status === "emergency").length, color: "#a54848" },
            { label: "Inactivos", value: miners.filter((miner) => miner.status === "inactive").length, color: "#8aa0a6" }
          ]}
        />
      </div>
      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
        {cards.map((card) => (
          <button key={card.label} onClick={() => setView(card.target)} className="soft-in rounded border border-[#d8dee4] bg-white p-4 text-left transition hover:-translate-y-0.5 hover:border-[#2f6f73] hover:shadow-sm">
            <div className="flex items-center justify-between gap-3">
              <p className="text-sm text-[#52616b]">{card.label}</p>
              <span className={`h-2.5 w-2.5 rounded-full ${card.tone === "critical" ? "bg-[#a54848]" : card.tone === "warning" ? "bg-[#b08a27]" : "bg-[#4b8f5a]"}`} />
            </div>
            <p className="mt-3 text-3xl font-semibold">{card.value}</p>
            <p className="mt-1 text-xs text-[#6b7a84]">{card.detail}</p>
          </button>
        ))}
      </div>
      <div className="grid gap-5 xl:grid-cols-[1.1fr_0.9fr]">
        <Panel title="Pulso operativo" subtitle="Lectura rapida de salud, bateria y comunicacion">
          <div className="grid gap-3 md:grid-cols-3">
            <SignalMetric label="Frecuencia media" value={avgHeartRate ? `${avgHeartRate} bpm` : "N/D"} level={heartRateLevel(avgHeartRate)} percent={vitalPercent(avgHeartRate, 40, 150)} />
            <SignalMetric label="Oxigenacion media" value={avgSpo2 ? `${avgSpo2}%` : "N/D"} level={spo2Level(avgSpo2)} percent={vitalPercent(avgSpo2, 80, 100)} />
            <SignalMetric label="Bateria media" value={avgBattery ? `${avgBattery}%` : "N/D"} level={(avgBattery ?? 100) < 25 ? "warning" : "normal"} percent={avgBattery ?? 0} />
          </div>
          <div className="grid gap-3 md:grid-cols-3">
            <Info label="Dispositivos baja bateria" value={String(lowBatteryDevices.length)} />
            <Info label="RSSI promedio" value={avgRssi ? `${avgRssi} dBm` : "N/D"} />
            <Info label="Mineros con vitales" value={`${minersWithVitals.length}/${miners.length}`} />
          </div>
        </Panel>
        <Panel title="Prioridad actual" subtitle="Las tres vivas más graves. Una crítica atendida va antes que una baja abierta.">
          {priorityAlerts.map((alert) => (
            <Row key={alert.id} title={alert.message} meta={`${mineLabel(mines, alert.mineId) || "Sin mina"} · ${alert.type} - ${alert.device?.miner?.fullName ?? alert.device?.code ?? "Operacion"}`} status={alert.status} severity={alert.severity} detail={alertStateLine(alert)} />
          ))}
          {priorityAlerts.length === 0 ? <EmptyState /> : null}
          <button type="button" onClick={() => setView("alerts")} className="text-sm font-semibold text-[#2f6f73]">Abrir el centro de alertas</button>
        </Panel>
      </div>
    </div>
  );
}

function Miners({ miners, mines, filters, setFilters, canWrite, onSelectMiner, onCreate, onBulk, onEdit }: { miners: any[]; mines: any[]; filters: any; setFilters: (filters: any) => void; canWrite: boolean; onSelectMiner: (miner: any) => void; onCreate: () => void; onBulk: () => void; onEdit: (miner: any) => void }) {
  const filtered = miners
    .filter((miner) => {
      const text = `${miner.fullName} ${miner.document ?? ""} ${miner.mine?.name ?? ""}`;
      return matchesText(text, filters.search) && (filters.status === "all" || miner.status === filters.status) && (filters.mine === "all" || miner.mineId === filters.mine);
    })
    .sort(compareMinersForList);
  const withVitals = filtered.filter((miner) => miner.devices?.[0]?.vitalSigns?.[0]).length;

  return (
    <Panel title="Mineros registrados" subtitle="Estado, signos vitales y nodo cercano del personal">
      <div className="mb-4 flex flex-wrap justify-end gap-2">
        {canWrite ? <button onClick={onBulk} className="rounded border border-[#2f6f73] px-4 py-2 text-sm font-semibold text-[#2f6f73]">Carga avanzada</button> : null}
        {canWrite ? <button onClick={onCreate} className="rounded bg-[#2f6f73] px-4 py-2 text-sm font-semibold text-white">Registrar minero</button> : null}
      </div>
      <MiniStats items={[["Resultados", filtered.length], ["Con vitales", withVitals], ["Activos", filtered.filter((miner) => miner.status === "active").length], ["En riesgo", filtered.filter((miner) => ["warning", "emergency"].includes(miner.status)).length]]} />
      <FilterBar filters={filters} setFilters={setFilters} mines={mines} statuses={uniqueValues(miners, (miner) => miner.status)} placeholder="Buscar minero, documento o mina" />
      <div className={listPane}>
      {filtered.map((miner) => {
        const primaryDevice = miner.devices?.[0];
        const vitals = primaryDevice?.vitalSigns?.[0];
        const signal = primaryDevice?.nodeSignals?.[0];
        const heartLevel = heartRateLevel(vitals?.heartRate);
        const oxygenLevel = spo2Level(vitals?.spo2);
        return (
          <div key={miner.id} className="soft-in rounded border border-[#d8dee4] bg-white p-4 text-left transition hover:border-[#2f6f73]">
            <div className="flex flex-col gap-4 xl:flex-row xl:items-center xl:justify-between">
              <div className="min-w-[220px]">
                <div className="flex flex-wrap items-center gap-2">
                  <p className="font-semibold">{miner.fullName}</p>
                  <span className={`rounded border px-2 py-0.5 text-xs font-semibold ${statusClass(miner.status)}`}>{statusLabel(miner.status)}</span>
                  <span className={`rounded border px-2 py-0.5 text-xs font-semibold ${vitalClass(minerRisk(miner) >= 4 ? "critical" : minerRisk(miner) === 3 ? "warning" : "normal")}`}>
                    {riskLabel(minerRisk(miner))}
                  </span>
                </div>
                <p className="mt-1 text-sm text-[#52616b]">{miner.document ?? "Sin documento"} - {miner.mine?.name ?? "Sin mina"}</p>
                <div className="mt-2 flex gap-3">
                  <button type="button" onClick={() => onSelectMiner(miner)} className="text-sm font-semibold text-[#2f6f73]">Ver ficha</button>
                  {canWrite ? <button type="button" onClick={() => onEdit(miner)} className="text-sm font-semibold text-[#52616b]">Editar</button> : null}
                </div>
                <p className="mt-1 text-xs text-[#6b7a84]">Nodo cercano: {signal?.nearestNodeCode ?? "N/D"} · {primaryDevice ? `Lleva ${primaryDevice.code}` : "Sin dispositivo. Se asigna en la ficha o al registrar el equipo."}</p>
              </div>

              <div className="grid flex-1 gap-3 md:grid-cols-2">
                <VitalCard
                  label="Frecuencia cardiaca"
                  value={vitals?.heartRate}
                  unit="bpm"
                  level={heartLevel}
                  percent={vitalPercent(vitals?.heartRate, 40, 150)}
                  hint={heartLevel === "normal" ? "Rango estable" : heartLevel === "warning" ? "Observación" : heartLevel === "critical" ? "Crítico" : "Sin datos"}
                />
                <VitalCard
                  label="Oxigenacion SpO2"
                  value={vitals?.spo2}
                  unit="%"
                  level={oxygenLevel}
                  percent={vitalPercent(vitals?.spo2, 80, 100)}
                  hint={oxygenLevel === "normal" ? "Saturación normal" : oxygenLevel === "warning" ? "Baja moderada" : oxygenLevel === "critical" ? "Baja crítica" : "Sin datos"}
                />
              </div>
            </div>
          </div>
        );
      })}
      </div>
      {filtered.length === 0 ? <EmptyState /> : null}
    </Panel>
  );
}

function matchesText(value: string, search: string) {
  return value.toLowerCase().includes(search.trim().toLowerCase());
}

function uniqueValues(items: any[], selector: (item: any) => string | undefined | null) {
  return Array.from(new Set(items.map(selector).filter(Boolean) as string[])).sort();
}

function FilterBar({
  filters,
  setFilters,
  mines = [],
  statuses = [],
  types = [],
  severities = [],
  placeholder = "Buscar"
}: {
  filters: any;
  setFilters: (filters: any) => void;
  mines?: any[];
  statuses?: string[];
  types?: string[];
  severities?: string[];
  placeholder?: string;
}) {
  const dirty = Boolean(filters.search) || filters.mine !== "all" || filters.status !== "all" || filters.type !== "all" || filters.severity !== "all";
  return (
    <div className="mb-4 rounded border border-[#d8dee4] bg-[#f8fafb] p-3">
      <div className="mb-2 flex items-center justify-between gap-3">
        <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-[#6b7a84]">Filtros</p>
        {dirty ? (
          <button
            type="button"
            onClick={() => setFilters({ ...filters, search: "", status: "all", mine: "all", type: "all", severity: "all" })}
            className="text-xs font-semibold text-[#2f6f73]"
          >
            Limpiar
          </button>
        ) : null}
      </div>
      <div className="grid gap-3 md:grid-cols-[1.5fr_1fr_1fr_1fr]">
      <input
        className="rounded border border-[#c7d0d8] bg-white px-3 py-2 text-sm outline-none focus:border-[#2f6f73]"
        placeholder={placeholder}
        value={filters.search}
        onChange={(event) => setFilters({ ...filters, search: event.target.value })}
      />
      {mines.length > 0 ? (
        <select className="rounded border border-[#c7d0d8] bg-white px-3 py-2 text-sm" value={filters.mine} onChange={(event) => setFilters({ ...filters, mine: event.target.value })} aria-label="Filtrar por mina">
          <option value="all">Todas las minas</option>
          {mines.map((mine) => <option key={mine.id} value={mine.id}>{mine.name}</option>)}
        </select>
      ) : null}
      {statuses.length > 0 ? (
        <select className="rounded border border-[#c7d0d8] bg-white px-3 py-2 text-sm" value={filters.status} onChange={(event) => setFilters({ ...filters, status: event.target.value })} aria-label="Filtrar por estado">
          <option value="all">Todos los estados</option>
          {statuses.map((status) => <option key={status} value={status}>{statusLabel(status)}</option>)}
        </select>
      ) : null}
      {types.length > 0 ? (
        <select className="rounded border border-[#c7d0d8] bg-white px-3 py-2 text-sm" value={filters.type} onChange={(event) => setFilters({ ...filters, type: event.target.value })} aria-label="Filtrar por tipo">
          <option value="all">Todos los tipos</option>
          {types.map((type) => <option key={type} value={type}>{typeLabel(type)}</option>)}
        </select>
      ) : null}
      {severities.length > 0 ? (
        <select className="rounded border border-[#c7d0d8] bg-white px-3 py-2 text-sm" value={filters.severity} onChange={(event) => setFilters({ ...filters, severity: event.target.value })} aria-label="Filtrar por severidad">
          <option value="all">Toda severidad</option>
          {severities.map((severity) => <option key={severity} value={severity}>{severityLabel(severity)}</option>)}
        </select>
      ) : null}
      </div>
    </div>
  );
}

function typeLabel(type: string) {
  return deviceTypes.find(([value]) => value === type)?.[1] ?? type;
}

function statTone(label: string) {
  const text = label.toLowerCase();
  if (text.includes("sin enlace") || text.includes("crit") || text.includes("emerg") || text.includes("offline")) return "#a54848";
  if (text.includes("abiert") || text.includes("revis") || text.includes("riesgo") || text.includes("bater") || text.includes("warning")) return "#b08a27";
  if (text.includes("resuelt") || text.includes("activ") || text.includes("línea") || text.includes("online") || text.includes("vital")) return "#3d7a4a";
  return "#2f6f73";
}

function MiniStats({ items }: { items: Array<[string, string | number]> }) {
  return (
    <div className="mb-4 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
      {items.map(([label, value]) => (
        <div key={label} className="relative overflow-hidden rounded border border-[#d8dee4] bg-white px-4 py-3">
          <span className="absolute inset-y-0 left-0 w-1" style={{ background: statTone(label) }} aria-hidden="true" />
          <p className="text-xs uppercase tracking-[0.12em] text-[#6b7a84]">{label}</p>
          <p className="mt-1 text-xl font-semibold">{value}</p>
        </div>
      ))}
    </div>
  );
}

function EmptyState() {
  return (
    <div className="rounded border border-dashed border-[#b7c2cc] bg-[#f8fafb] px-4 py-8 text-center text-sm text-[#52616b]">
      <span className="mg-diamond mb-3" aria-hidden="true" />
      <p>Nada coincide con esta vista.</p>
      <p className="mt-1 text-xs">Prueba otra mina o usa Limpiar en los filtros.</p>
    </div>
  );
}

function VitalCard({
  label,
  value,
  unit,
  level,
  percent,
  hint
}: {
  label: string;
  value?: number | null;
  unit: string;
  level: string;
  percent: number;
  hint: string;
}) {
  return (
    <div className={`rounded border p-3 ${vitalClass(level)}`}>
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.12em] opacity-80">{label}</p>
          <p className="mt-1 text-2xl font-semibold">
            {value ?? "N/D"} <span className="text-sm font-medium">{value === undefined || value === null ? "" : unit}</span>
          </p>
        </div>
        <span className="rounded border border-current px-2 py-1 text-xs font-semibold">{hint}</span>
      </div>
      <div className="mt-3 h-2 overflow-hidden rounded bg-white/70">
        <div className={`h-full rounded ${vitalBarClass(level)}`} style={{ width: `${percent}%` }} />
      </div>
    </div>
  );
}

function SignalMetric({ label, value, level, percent }: { label: string; value: string; level: string; percent: number }) {
  return (
    <div className={`rounded border p-4 ${vitalClass(level)}`}>
      <p className="text-xs font-semibold uppercase tracking-[0.12em] opacity-80">{label}</p>
      <p className="mt-2 text-2xl font-semibold">{value}</p>
      <div className="mt-3 h-2 overflow-hidden rounded bg-white/70">
        <div className={`h-full rounded ${vitalBarClass(level)}`} style={{ width: `${Math.min(100, Math.max(6, percent))}%` }} />
      </div>
    </div>
  );
}

function QuickStat({ label, value, tone }: { label: string; value: string | number; tone: string }) {
  return (
    <div className={`rounded border px-4 py-3 ${vitalClass(tone)}`}>
      <p className="text-xs font-semibold uppercase tracking-[0.12em] opacity-80">{label}</p>
      <p className="mt-1 text-lg font-semibold">{value}</p>
    </div>
  );
}

function Devices({ devices, mines, filters, setFilters, canWrite, onCreate, onBulk, onEdit }: { devices: any[]; mines: any[]; filters: any; setFilters: (filters: any) => void; canWrite: boolean; onCreate: () => void; onBulk: () => void; onEdit: (device: any) => void }) {
  const filtered = prioritySort(
    devices.filter((device) => {
      const text = `${device.code} ${device.type} ${device.miner?.fullName ?? ""} ${device.mine?.name ?? ""}`;
      return matchesText(text, filters.search) && (filters.status === "all" || device.status === filters.status) && (filters.mine === "all" || device.mineId === filters.mine) && (filters.type === "all" || device.type === filters.type);
    }),
    (device) => Math.max(statusRisk(device.status), batteryRisk(device), riskLevelFromDevice(device))
  );

  return (
    <Panel title="Dispositivos enlazados" subtitle="Cada equipo apunta a una persona de su mina, o queda libre">
      <div className="mb-4 flex flex-wrap justify-end gap-2">
        {canWrite ? <button onClick={onBulk} className="rounded border border-[#2f6f73] px-4 py-2 text-sm font-semibold text-[#2f6f73]">Carga avanzada</button> : null}
        {canWrite ? <button onClick={onCreate} className="rounded bg-[#2f6f73] px-4 py-2 text-sm font-semibold text-white">Registrar dispositivo</button> : null}
      </div>
      <MiniStats items={[["Resultados", filtered.length], ["En línea", filtered.filter((device) => device.status === "online").length], ["Con minero", filtered.filter((device) => Boolean(device.minerId)).length], ["Batería baja", filtered.filter((device) => (device.telemetry?.[0]?.battery ?? 100) < 25).length]]} />
      <FilterBar filters={filters} setFilters={setFilters} mines={mines} statuses={uniqueValues(devices, (device) => device.status)} types={uniqueValues(devices, (device) => device.type)} placeholder="Buscar dispositivo, tipo o minero" />
      <div className={listPane}>
      {filtered.map((device) => {
        const telemetry = device.telemetry?.[0];
        const vitals = device.vitalSigns?.[0];
        const location = device.locations?.[0];
        return (
          <div key={device.id} className="space-y-2">
            <Row
              title={device.code}
              meta={`${typeLabel(device.type)} - ${device.miner?.fullName ?? "Sin asignar"}`}
              status={device.link === "offline" ? "offline" : device.status}
              detail={`${device.zone ? `${device.zone.name} · hoja ${sheetOf(device.zone)} · ` : ""}Batería ${telemetry?.battery ?? "N/D"}% - RSSI ${telemetry?.signalRssi ?? "N/D"} - BPM ${vitals?.heartRate ?? "N/D"} - (${typeof device.posX === "number" ? device.posX : location?.x?.toFixed?.(1) ?? "?"}, ${typeof device.posY === "number" ? device.posY : location?.y?.toFixed?.(1) ?? "?"})`}
            />
            {canWrite ? (
              <div className="flex justify-end">
                <button onClick={() => onEdit(device)} className="text-sm font-semibold text-[#2f6f73]">Editar dispositivo</button>
              </div>
            ) : null}
          </div>
        );
      })}
      </div>
      {filtered.length === 0 ? <EmptyState /> : null}
    </Panel>
  );
}

function Gateways({ gateways, mines, filters, setFilters, canWrite, onCreate, onEdit }: { gateways: any[]; mines: any[]; filters: any; setFilters: (filters: any) => void; canWrite: boolean; onCreate: () => void; onEdit: (gateway: any) => void }) {
  const filtered = prioritySort(
    gateways.filter((gateway) => {
      const text = `${gateway.name} ${gateway.code} ${gateway.mine?.name ?? ""}`;
      return matchesText(text, filters.search) && (filters.status === "all" || gateway.status === filters.status) && (filters.mine === "all" || gateway.mineId === filters.mine);
    }),
    (gateway) => statusRisk(gateway.status)
  );

  return (
    <Panel title="Nodos y gateways" subtitle="Puntos de comunicacion LoRa/MQTT de la operacion">
      <div className="mb-4 flex justify-end">
        {canWrite ? <button onClick={onCreate} className="rounded bg-[#2f6f73] px-4 py-2 text-sm font-semibold text-white">Registrar nodo</button> : null}
      </div>
      <MiniStats items={[["Resultados", filtered.length], ["En línea", filtered.filter((gateway) => gateway.status === "online").length], ["Revisión", filtered.filter((gateway) => gateway.status === "warning").length], ["Sin enlace", filtered.filter((gateway) => gateway.status === "offline").length]]} />
      <FilterBar filters={filters} setFilters={setFilters} mines={mines} statuses={uniqueValues(gateways, (gateway) => gateway.status)} placeholder="Buscar nodo, codigo o mina" />
      <div className={listPane}>
      {filtered.map((gateway) => (
        <div key={gateway.id} className="space-y-2">
          <Row title={gateway.name} meta={`${gateway.code} - ${gateway.mine?.name ?? "Sin mina"}`} status={gateway.status} detail={`${gateway.zone ? `${gateway.zone.name} · hoja ${sheetOf(gateway.zone)}` : "Sin zona, hoja 1"}${gateway.posX !== null && gateway.posX !== undefined ? ` · plano ${gateway.posX}, ${gateway.posY}` : ""}`} />
          {canWrite ? <div className="flex justify-end"><button onClick={() => onEdit(gateway)} className="text-sm font-semibold text-[#2f6f73]">Editar nodo</button></div> : null}
        </div>
      ))}
      </div>
      {filtered.length === 0 ? <EmptyState /> : null}
    </Panel>
  );
}

const alertLanes = [
  { id: "all", label: "Todas", status: "all", severity: "all" },
  { id: "open", label: "Sin atender", status: "open", severity: "all" },
  { id: "critical", label: "Críticas", status: "all", severity: "critical" },
  { id: "acknowledged", label: "Atendidas", status: "acknowledged", severity: "all" },
  { id: "resolved", label: "Cerradas", status: "resolved", severity: "all" }
];

const severityKeys: Record<string, string> = {
  Críticas: "critical",
  Altas: "high",
  Medias: "medium",
  Bajas: "low"
};

function ageLabel(value?: string) {
  if (!value) return "";
  const minutes = Math.floor((Date.now() - new Date(value).getTime()) / 60000);
  if (!Number.isFinite(minutes) || minutes < 0) return "";
  if (minutes < 1) return "ahora";
  if (minutes < 60) return `hace ${minutes} min`;
  const hours = Math.floor(minutes / 60);
  if (hours < 48) return `hace ${hours} h`;
  return `hace ${Math.floor(hours / 24)} d`;
}

function Alerts({ alerts, mines = [], compact = false, filters, setFilters, canOperate = false, onUpdate }: { alerts: any[]; mines?: any[]; compact?: boolean; filters?: any; setFilters?: (filters: any) => void; canOperate?: boolean; onUpdate?: (id: string, status: string) => void }) {
  const [sort, setSort] = useState<"prioridad" | "recientes" | "mina">("mina");
  const [kind, setKind] = useState("all");
  const scopeName = !filters || filters.mine === "all" ? "Todas las minas" : mineLabel(mines, filters.mine) || "Mina";
  const inMine = alerts.filter((alert) => !filters || filters.mine === "all" || alert.mineId === filters.mine);
  const types = uniqueValues(inMine, (alert) => alert.type);
  const activeKind = types.includes(kind) ? kind : "all";
  const filtered = filters
    ? inMine.filter((alert) => {
        const mineName = mineLabel(mines, alert.mineId);
        const text = `${alert.message} ${alert.type} ${alert.device?.code ?? ""} ${alert.device?.miner?.fullName ?? ""} ${mineName}`;
        return matchesText(text, filters.search) && (filters.status === "all" || alert.status === filters.status) && (filters.severity === "all" || alert.severity === filters.severity) && (activeKind === "all" || alert.type === activeKind);
      })
    : inMine;
  const ordered = sort === "recientes"
    ? [...filtered].sort((a, b) => new Date(b.createdAt ?? 0).getTime() - new Date(a.createdAt ?? 0).getTime())
    : sort === "mina"
      ? [...filtered].sort((a, b) => mineRank(a.mineId, mines) - mineRank(b.mineId, mines) || mineLabel(mines, a.mineId).localeCompare(mineLabel(mines, b.mineId), "es") || alertPriority(b) - alertPriority(a))
      : prioritySort(filtered, alertPriority);
  const groups = new Map<string, any[]>();
  if (sort === "mina") {
    for (const alert of ordered) {
      const name = mineLabel(mines, alert.mineId) || "Sin mina";
      groups.set(name, [...(groups.get(name) ?? []), alert]);
    }
  }
  const showGroups = groups.size > 1;

  function renderAlert(alert: any) {
    const when = ageLabel(alert.createdAt);
    return (
      <div key={alert.id} className="space-y-2">
        <Row title={alert.message} meta={`${mineLabel(mines, alert.mineId) || "Sin mina"} · ${alert.type} - ${alert.device?.miner?.fullName ?? alert.device?.code ?? "Operacion"}`} status={alert.status} severity={alert.severity} detail={[when, alertStateLine(alert)].filter(Boolean).join(" · ")} />
        {canOperate && onUpdate && alert.status !== "resolved" ? (
          <div className="flex justify-end gap-2">
            {alert.status === "open" ? <button onClick={() => onUpdate(alert.id, "acknowledged")} className="rounded border border-[#d8ba6a] px-3 py-1 text-xs font-semibold text-[#765600]">Atender</button> : null}
            <button onClick={() => onUpdate(alert.id, "resolved")} className="rounded border border-[#8bbf9f] px-3 py-1 text-xs font-semibold text-[#285b35]">Cerrar</button>
          </div>
        ) : null}
      </div>
    );
  }

  if (compact || !filters || !setFilters) {
    const compactList = prioritySort(alerts, alertPriority);
    return (
      <Panel title="Alertas recientes" subtitle="Las críticas van primero.">
        <div className={listPane}>
          {compactList.map(renderAlert)}
        </div>
        {compactList.length === 0 ? <EmptyState /> : null}
      </Panel>
    );
  }

  const severityItems = [
    { label: "Críticas", value: inMine.filter((alert) => alert.severity === "critical").length, color: "#a54848" },
    { label: "Altas", value: inMine.filter((alert) => alert.severity === "high").length, color: "#b08a27" },
    { label: "Medias", value: inMine.filter((alert) => alert.severity === "medium").length, color: "#2f6f73" },
    { label: "Bajas", value: inMine.filter((alert) => alert.severity === "low").length, color: "#8aa0a6" }
  ];
  const mineItems = mines.map((mine, index) => ({
    label: mine.name,
    value: inMine.filter((alert) => alert.mineId === mine.id).length,
    color: ["#1f4d6e", "#2f6f73", "#8a5a2b", "#6b4c7a"][index % 4]
  }));

  return (
    <div className="space-y-4">
      <div className="mg-crest flex flex-col gap-3 rounded border border-[#d8dee4] bg-white p-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <p className="flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.14em] text-[#6b7a84]">
            <span className="mg-diamond" aria-hidden="true" />
            Centro de alertas
          </p>
          <h2 className="text-lg font-semibold">{scopeName}</h2>
          <p className="text-sm text-[#52616b]">{filters.mine === "all" ? "Los gráficos juntan las minas. La lista respeta la búsqueda, el estado y el tipo." : "Los gráficos son de esta mina. La lista respeta la búsqueda, el estado y el tipo."}</p>
        </div>
        <label className="grid gap-1 text-xs font-semibold uppercase tracking-[0.12em] text-[#6b7a84]">
          Orden
          <select className="rounded border border-[#c7d0d8] bg-white px-3 py-2 text-sm font-normal normal-case tracking-normal text-[#172026]" value={sort} onChange={(event) => setSort(event.target.value as "prioridad" | "recientes" | "mina")} aria-label="Orden de las alertas">
            <option value="mina">Por mina</option>
            <option value="prioridad">Por gravedad</option>
            <option value="recientes">Más nuevas primero</option>
          </select>
        </label>
      </div>
      <MiniStats items={[["Resultados", filtered.length], ["Sin atender", filtered.filter((alert) => alert.status === "open").length], ["Criticas", filtered.filter((alert) => alert.severity === "critical").length], ["Cerradas", filtered.filter((alert) => alert.status === "resolved").length]]} />
      <div className="grid gap-4 lg:grid-cols-3">
        <DonutChart
          title="Por estado"
          items={[
            { key: "open", label: "Sin atender", value: inMine.filter((alert) => alert.status === "open").length, color: "#a54848" },
            { key: "acknowledged", label: "Atendidas", value: inMine.filter((alert) => alert.status === "acknowledged").length, color: "#2f6f73" },
            { key: "resolved", label: "Cerradas", value: inMine.filter((alert) => alert.status === "resolved").length, color: "#3d7a4a" }
          ]}
          onSelect={(status) => setFilters({ ...filters, status, severity: "all" })}
        />
        <BarChart title="Por severidad" items={severityItems} onSelect={(label) => setFilters({ ...filters, status: "all", severity: severityKeys[label] ?? "all" })} />
        <BarChart
          title="Por mina"
          items={mineItems}
          onSelect={(label) => {
            const mine = mines.find((item) => item.name === label);
            if (mine) setFilters({ ...filters, mine: mine.id });
          }}
        />
      </div>
      <p className="text-xs text-[#52616b]">Pulsa un estado, una severidad o una mina del gráfico para acotar la lista.</p>
      <div className="flex flex-wrap gap-2">
        {alertLanes.map((lane) => {
          const active = filters.status === lane.status && filters.severity === lane.severity;
          return (
            <button key={lane.id} type="button" onClick={() => setFilters({ ...filters, status: lane.status, severity: lane.severity })} className={`rounded-full border px-3 py-1 text-xs font-semibold ${active ? "border-[#2f6f73] bg-[#e7f3f1] text-[#24575a]" : "border-[#d8dee4] bg-white text-[#52616b]"}`}>
              {lane.label}
            </button>
          );
        })}
      </div>
      <div className="flex flex-wrap gap-2">
        <button type="button" onClick={() => setKind("all")} className={`rounded-full border px-3 py-1 text-xs font-semibold ${activeKind === "all" ? "border-[#1f4d6e] bg-[#eef3f6] text-[#1f4d6e]" : "border-[#d8dee4] bg-white text-[#52616b]"}`}>
          Todos los tipos
        </button>
        {types.map((type) => (
          <button key={type} type="button" onClick={() => setKind(type)} className={`rounded-full border px-3 py-1 text-xs font-semibold ${activeKind === type ? "border-[#1f4d6e] bg-[#eef3f6] text-[#1f4d6e]" : "border-[#d8dee4] bg-white text-[#52616b]"}`}>
            {type} · {inMine.filter((alert) => alert.type === type).length}
          </button>
        ))}
      </div>
      <FilterBar filters={filters} setFilters={setFilters} mines={mines} statuses={uniqueValues(alerts, (alert) => alert.status)} severities={uniqueValues(alerts, (alert) => alert.severity)} placeholder="Buscar alerta, dispositivo, minero o mina" />
      <div className="mg-crest space-y-3 rounded border border-[#d8dee4] bg-white p-4">
        {showGroups
          ? [...groups.entries()].map(([name, items]) => (
              <section key={name} className="space-y-3">
                <div className="flex items-center justify-between gap-3 rounded bg-[#f8fafb] px-3 py-2">
                  <p className="flex items-center gap-2 text-sm font-semibold">
                    <span className="mg-diamond" aria-hidden="true" />
                    {name}
                  </p>
                  <p className="text-xs text-[#52616b]">{items.length} en esta vista</p>
                </div>
                {items.map(renderAlert)}
              </section>
            ))
          : ordered.map(renderAlert)}
        {ordered.length === 0 ? <EmptyState /> : null}
      </div>
    </div>
  );
}

function mineRank(mineId: string | undefined, mines: any[]) {
  const name = mineLabel(mines, mineId);
  return /roble/i.test(name) ? 0 : 1;
}

function MineMap({
  mines,
  mine,
  devices,
  gateways,
  onSelectMine
}: {
  mines: any[];
  mine: any;
  devices: any[];
  gateways: any[];
  onSelectMine: (mineId: string) => void;
}) {
  const [sheet, setSheet] = useState<SheetIndex>(1);
  const [zoneId, setZoneId] = useState("");
  const plan = planOfMine(mine?.name);
  const visibleDevices = devices.filter((device) => device.mineId === mine?.id);
  const visibleGateways = gateways.filter((gateway) => gateway.mineId === mine?.id);
  const zones = zonesOnSheet((mine?.zones ?? []).filter((zone: any) => sheetOf(zone) === sheet));
  const selectedZone = zones.find((zone: any) => zone.id === zoneId) ?? null;
  const points = mapPoints(visibleDevices, visibleGateways, zones, sheet, zoneId);
  const listed = points
    .filter((point) => point.kind !== "zone" && !point.dim)
    .sort((a, b) => toneRank(a.tone) - toneRank(b.tone) || a.title.localeCompare(b.title, "es"));
  const listedNodes = listed.filter((point) => point.kind === "node");
  const listedDevices = listed.filter((point) => point.kind === "device");

  function chooseMine(nextId: string) {
    setSheet(1);
    setZoneId("");
    onSelectMine(nextId);
  }

  function chooseSheet(next: SheetIndex) {
    setSheet(next);
    setZoneId("");
  }

  return (
    <div className="mg-crest rounded border border-[#d8dee4] bg-white p-5">
      <div className="flex flex-col gap-2 border-b border-[#e5e9ed] pb-4 md:flex-row md:items-center md:justify-between">
        <div>
          <h2 className="text-lg font-semibold">Mapa operativo</h2>
          <p className="text-sm text-[#52616b]">
            {mine?.name ?? "Sin mina seleccionada"}
            {/roble/i.test(mine?.name ?? "") ? <span className="ml-2 rounded border border-[#c5ddd8] bg-[#e7f3f1] px-2 py-0.5 text-[10px] font-semibold uppercase tracking-[0.12em] text-[#24575a]">Principal</span> : null}
          </p>
        </div>
        <select className="rounded border border-[#c7d0d8] px-3 py-2 text-sm" value={mine?.id ?? ""} onChange={(event) => chooseMine(event.target.value)}>
          {mines.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}
        </select>
      </div>
      <p className="mt-4 text-sm leading-6 text-[#52616b]">{planCaption[plan]} La hoja que eliges es el nivel que estás viendo. Un nodo o una persona de otra hoja no se dibuja aquí. La posición sigue siendo la del plano, no un GPS.</p>
      <div className="mt-4 flex flex-wrap items-end gap-1">
        {([1, 2, 3, 4] as SheetIndex[]).map((item) => (
          <button
            key={item}
            type="button"
            onClick={() => chooseSheet(item)}
            className={`rounded-t border px-3 py-2 text-left ${item === sheet ? "border-[#2f6f73] bg-white" : "border-[#d8dee4] bg-[#e7eef0] text-[#52616b]"}`}
          >
            <span className="block text-[10px] font-semibold uppercase tracking-[0.14em]">Hoja {item}</span>
            <span className="text-sm font-semibold">{sheetLabels[item]}</span>
          </button>
        ))}
      </div>
      <div className="grid gap-4 border border-[#d8dee4] p-3 lg:grid-cols-[1fr_320px]">
        <div className="overflow-hidden rounded border border-[#d8dee4]">
          <OperationalMap
            plan={plan}
            sheet={sheet}
            points={points}
            onSelectPoint={(point) => {
              if (point.kind === "zone") setZoneId(point.id === zoneId ? "" : point.id);
            }}
          />
        </div>
        <div className="max-h-[560px] space-y-3 overflow-y-auto overscroll-contain pr-1">
          <div className="sticky top-0 z-10 bg-white pb-1">
            <div className="flex items-center justify-between gap-2">
              <p className="text-xs font-semibold uppercase tracking-[0.12em] text-[#6b7a84]">Zonas de esta hoja</p>
              {selectedZone ? <button type="button" onClick={() => setZoneId("")} className="rounded border border-[#c5ddd8] bg-[#e7f3f1] px-2 py-1 text-[11px] font-semibold text-[#24575a]">Ver toda la hoja</button> : null}
            </div>
            <p className="mt-1 text-xs text-[#52616b]">En orden, de la entrada hacia el fondo. El color es el mismo del plano.</p>
          </div>
          {zones.map((zone: any, index: number) => {
            const color = zonePalette[index % zonePalette.length];
            const nodesHere = visibleGateways.filter((gateway) => gateway.zoneId === zone.id).length;
            const peopleHere = visibleDevices.filter((device) => device.zoneId === zone.id).length;
            const active = zone.id === zoneId;
            return (
              <button
                key={zone.id}
                type="button"
                onClick={() => setZoneId(active ? "" : zone.id)}
                className="block w-full rounded px-3 py-2 text-left"
                style={{
                  borderStyle: "solid",
                  borderTopWidth: 1,
                  borderRightWidth: 1,
                  borderBottomWidth: 1,
                  borderLeftWidth: 4,
                  borderTopColor: active ? color : "#e5e9ed",
                  borderRightColor: active ? color : "#e5e9ed",
                  borderBottomColor: active ? color : "#e5e9ed",
                  borderLeftColor: color,
                  background: active ? `${color}18` : "#f8fafb"
                }}
              >
                <div className="flex items-start justify-between gap-2">
                  <p className="font-semibold text-[#172026]">{zone.name}</p>
                  <span className="rounded-full px-2 py-0.5 text-[10px] font-semibold text-white" style={{ background: color }}>{index + 1}</span>
                </div>
                <p className="mt-0.5 text-xs text-[#52616b]">{zone.level ?? sheetLabels[sheet]}</p>
                <div className="mt-2 flex flex-wrap gap-1">
                  <span className="rounded border border-[#d8dee4] bg-white px-2 py-0.5 text-[11px] text-[#2f3b43]">{nodesHere} {nodesHere === 1 ? "nodo" : "nodos"}</span>
                  <span className="rounded border border-[#d8dee4] bg-white px-2 py-0.5 text-[11px] text-[#2f3b43]">{peopleHere} {peopleHere === 1 ? "equipo" : "equipos"}</span>
                </div>
              </button>
            );
          })}
          {zones.length === 0 ? <p className="text-sm text-[#52616b]">Esta hoja todavía no tiene zonas.</p> : null}
          <div className="rounded border border-[#e5e9ed] bg-[#f8fafb] p-3">
            <p className="text-xs font-semibold uppercase tracking-[0.12em] text-[#6b7a84]">{selectedZone ? selectedZone.name : `Hoja ${sheet} · ${sheetLabels[sheet]}`}</p>
            <MapPointList title="Nodos" points={listedNodes} />
            <MapPointList title="Equipos" points={listedDevices} />
            {listed.length === 0 ? <p className="mt-2 text-sm text-[#52616b]">Nada asignado en esta vista.</p> : null}
          </div>
        </div>
      </div>
    </div>
  );
}

function toneRank(tone: string) {
  if (tone === "critical") return 0;
  if (tone === "warning") return 1;
  return 2;
}

function toneSwatch(tone: string) {
  if (tone === "critical") return "#a54848";
  if (tone === "warning") return "#b08a27";
  return "#2f6f73";
}

function toneWord(tone: string) {
  if (tone === "critical") return "Crítico";
  if (tone === "warning") return "Revisión";
  return "Estable";
}

function MapPointList({ title, points }: { title: string; points: OperationalPoint[] }) {
  if (points.length === 0) return null;
  return (
    <div className="mt-3">
      <p className="text-[10px] font-semibold uppercase tracking-[0.14em] text-[#6b7a84]">{title}</p>
      <div className="mt-1 space-y-1">
        {points.map((point) => (
          <div key={point.id} className="flex items-start gap-2 rounded bg-white px-2 py-1.5">
            <span className="mt-1.5 h-2 w-2 shrink-0 rounded-full" style={{ background: toneSwatch(point.tone) }} />
            <div className="min-w-0">
              <p className="truncate text-sm font-medium text-[#172026]">{point.title}</p>
              <p className="text-xs text-[#52616b]">{toneWord(point.tone)}</p>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

function onThisSheet(entity: { zone?: { sheetIndex?: number | null; level?: string | null } | null }, sheet: SheetIndex) {
  if (entity.zone) return sheetOf(entity.zone) === sheet;
  return sheet === 1;
}

function mapPoints(devices: any[], gateways: any[], zones: any[], sheet: SheetIndex, selectedZoneId: string): OperationalPoint[] {
  const zonePoints = zones.flatMap((zone, index) => {
    if (typeof zone.anchorX !== "number" || typeof zone.anchorY !== "number") return [];
    return [{
      id: zone.id,
      kind: "zone" as const,
      title: zone.name,
      subtitle: `${zone.level ?? sheetLabels[sheet]} · hoja ${sheet}. Toca para ver sus nodos y equipos.`,
      x: placeOnPlan(zone.anchorX),
      y: placeOnPlan(zone.anchorY),
      tone: "ok" as const,
      zoneId: zone.id,
      color: zonePalette[index % zonePalette.length],
      hot: Boolean(selectedZoneId) && zone.id === selectedZoneId,
      dim: Boolean(selectedZoneId) && zone.id !== selectedZoneId
    }];
  });
  const nodes = gateways.flatMap((gateway) => {
    if (!onThisSheet(gateway, sheet)) return [];
    const fixed = fixedNodes[gateway.code];
    const x = typeof gateway.posX === "number" ? gateway.posX : fixed?.x;
    const y = typeof gateway.posY === "number" ? gateway.posY : fixed?.y;
    if (typeof x !== "number" || typeof y !== "number") return [];
    const tone = gateway.status === "offline" ? "critical" : gateway.status === "warning" ? "warning" : "ok";
    return [{
      id: gateway.id,
      kind: "node" as const,
      title: gateway.code,
      subtitle: `${gateway.name} · ${gateway.zone?.name ?? "sin zona"} · hoja ${sheet}`,
      x: placeOnPlan(x),
      y: placeOnPlan(y),
      tone: tone as OperationalPoint["tone"],
      zoneId: gateway.zoneId ?? "",
      dim: Boolean(selectedZoneId) && gateway.zoneId !== selectedZoneId
    }];
  });
  const wearables = devices.flatMap((device) => {
    if (!onThisSheet(device, sheet)) return [];
    const location = device.locations?.[0];
    const x = typeof device.posX === "number" ? device.posX : location?.x;
    const y = typeof device.posY === "number" ? device.posY : location?.y;
    if (typeof x !== "number" || typeof y !== "number") return [];
    const vitals = device.vitalSigns?.[0];
    const heartLevel = heartRateLevel(vitals?.heartRate);
    const oxygenLevel = spo2Level(vitals?.spo2);
    const tone = heartLevel === "critical" || oxygenLevel === "critical" || device.status === "offline" || device.status === "emergency"
      ? "critical"
      : heartLevel === "warning" || oxygenLevel === "warning" || device.status === "warning"
        ? "warning"
        : "ok";
    return [{
      id: device.id,
      kind: "device" as const,
      title: device.code,
      subtitle: `${device.miner?.fullName ?? "Sin minero"} · ${device.zone?.name ?? "sin zona"} · ${vitals?.heartRate ?? "N/D"} bpm`,
      x: placeOnPlan(x),
      y: placeOnPlan(y),
      tone: tone as OperationalPoint["tone"],
      zoneId: device.zoneId ?? "",
      dim: Boolean(selectedZoneId) && device.zoneId !== selectedZoneId
    }];
  });
  return [...zonePoints, ...nodes, ...wearables];
}

function placeOnPlan(value: number) {
  return Math.min(97, Math.max(3, value));
}

function UsersAdmin({ users, roles, mines, form, setForm, createUser, updateUserRole, updateUserMines }: any) {
  return (
    <div className="grid gap-5 xl:grid-cols-[380px_1fr]">
      <form onSubmit={createUser} className="rounded border border-[#d8dee4] bg-white p-5">
        <h2 className="text-lg font-semibold">Crear cuenta</h2>
        <input className="mt-4 w-full rounded border px-3 py-2" placeholder="Usuario" value={form.username} onChange={(e) => setForm({ ...form, username: e.target.value })} />
        <input className="mt-3 w-full rounded border px-3 py-2" placeholder="Nombre completo" value={form.fullName} onChange={(e) => setForm({ ...form, fullName: e.target.value })} />
        <input className="mt-3 w-full rounded border px-3 py-2" placeholder="Contrasena inicial" type="password" value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} />
        <select className="mt-3 w-full rounded border px-3 py-2" value={form.role} onChange={(e) => setForm({ ...form, role: e.target.value })}>
          {roles.map((role: any) => <option key={role.id} value={role.name}>{role.name}</option>)}
        </select>
        <div className="mt-3 grid gap-1 text-sm">
          <span className="font-medium">Minas visibles</span>
          <p className="text-xs text-[#52616b]">Si no marcas ninguna, la cuenta ve todas las minas.</p>
          {mines.map((mine: any) => (
            <label key={mine.id} className="flex items-center gap-2">
              <input
                type="checkbox"
                checked={form.mineIds.includes(mine.id)}
                onChange={(event) => {
                  const mineIds = event.target.checked
                    ? [...form.mineIds, mine.id]
                    : form.mineIds.filter((id: string) => id !== mine.id);
                  setForm({ ...form, mineIds });
                }}
              />
              {mine.name}
            </label>
          ))}
        </div>
        <button className="mt-4 w-full rounded bg-[#2f6f73] px-4 py-2 text-sm font-semibold text-white">Crear usuario</button>
      </form>
      <Panel title="Usuarios y jerarquia" subtitle="Solo administradores pueden crear cuentas y asignar roles">
        <div className={listPane}>
        {users.map((user: any) => (
          <div key={user.id} className="rounded border border-[#d8dee4] p-4">
            <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
              <div>
                <p className="font-semibold">{user.fullName ?? user.username}</p>
                <p className="text-sm text-[#52616b]">{user.username} - {user.status}</p>
                <p className="text-xs text-[#6b7a84]">{user.mines?.length ? user.mines.map((link: any) => link.mine.name).join(", ") : "Todas las minas"}</p>
              </div>
              <div className="flex flex-col gap-2 md:items-end">
                <select className="rounded border border-[#c7d0d8] px-3 py-2 text-sm" value={user.roles?.[0]?.role?.name ?? "viewer"} onChange={(event) => updateUserRole(user.id, event.target.value)}>
                  {roles.map((role: any) => <option key={role.id} value={role.name}>{role.name}</option>)}
                </select>
                <select className="rounded border border-[#c7d0d8] px-3 py-2 text-sm" value={user.mines?.[0]?.mine?.id ?? ""} onChange={(event) => updateUserMines(user.id, event.target.value ? [event.target.value] : [])}>
                  <option value="">Todas las minas</option>
                  {mines.map((mine: any) => <option key={mine.id} value={mine.id}>{mine.name}</option>)}
                </select>
              </div>
            </div>
          </div>
        ))}
        </div>
      </Panel>
    </div>
  );
}

function Settings({
  user,
  passwordForm,
  setPasswordForm,
  changePassword
}: {
  user: User;
  passwordForm: { currentPassword: string; newPassword: string; confirmPassword: string };
  setPasswordForm: (form: { currentPassword: string; newPassword: string; confirmPassword: string }) => void;
  changePassword: (event: FormEvent<HTMLFormElement>) => void;
}) {
  return (
    <div className="grid gap-5 xl:grid-cols-[0.9fr_1.1fr]">
      <div className="mg-crest rounded border border-[#d8dee4] bg-white p-5">
        <h2 className="text-lg font-semibold">Perfil operativo</h2>
        <p className="text-sm text-[#52616b]">Informacion visible para la sesion actual.</p>
        <div className="mt-4 grid gap-3 text-sm">
          <Info label="Usuario" value={`@${user.username}`} />
          <Info label="Nombre" value={user.fullName ?? "Sin nombre"} />
          <Info label="Correo" value={user.email ?? "No registrado"} />
          <Info label="Roles" value={user.roles.map((role) => role.name).join(", ")} />
          <Info label="Estado" value={user.status} />
        </div>
        {user.mustChangePassword ? (
          <div className="mt-4 rounded border border-[#fff0c2] bg-[#fff8df] px-3 py-2 text-sm text-[#765600]">
            Esta cuenta usa una contrasena inicial. Actualizala antes de operar en produccion.
          </div>
        ) : null}
      </div>

      <form onSubmit={changePassword} className="mg-crest rounded border border-[#d8dee4] bg-white p-5">
        <h2 className="text-lg font-semibold">Seguridad de cuenta</h2>
        <p className="text-sm text-[#52616b]">Cambia tu contrasena sin afectar los datos de operacion.</p>
        <div className="mt-4 grid gap-3">
          <label className="grid gap-1 text-sm">
            <span className="font-medium text-[#2f3b43]">Contrasena actual</span>
            <input
              className="rounded border border-[#c7d0d8] px-3 py-2 outline-none focus:border-[#2f6f73]"
              type="password"
              value={passwordForm.currentPassword}
              onChange={(event) => setPasswordForm({ ...passwordForm, currentPassword: event.target.value })}
              required
            />
          </label>
          <label className="grid gap-1 text-sm">
            <span className="font-medium text-[#2f3b43]">Nueva contrasena</span>
            <input
              className="rounded border border-[#c7d0d8] px-3 py-2 outline-none focus:border-[#2f6f73]"
              type="password"
              minLength={8}
              value={passwordForm.newPassword}
              onChange={(event) => setPasswordForm({ ...passwordForm, newPassword: event.target.value })}
              required
            />
          </label>
          <label className="grid gap-1 text-sm">
            <span className="font-medium text-[#2f3b43]">Confirmar nueva contrasena</span>
            <input
              className="rounded border border-[#c7d0d8] px-3 py-2 outline-none focus:border-[#2f6f73]"
              type="password"
              minLength={8}
              value={passwordForm.confirmPassword}
              onChange={(event) => setPasswordForm({ ...passwordForm, confirmPassword: event.target.value })}
              required
            />
          </label>
        </div>
        <button className="mt-4 w-full rounded bg-[#2f6f73] px-4 py-2 text-sm font-semibold text-white transition hover:bg-[#24575a]">
          Actualizar contrasena
        </button>
        <p className="mt-3 text-xs text-[#6b7a84]">Minimo 8 caracteres. La sesion sigue abierta despues del cambio.</p>
      </form>
    </div>
  );
}

function Panel({ title, subtitle, children }: { title: string; subtitle: string; children: React.ReactNode }) {
  return (
    <div className="mg-crest rounded border border-[#d8dee4] bg-white p-5">
      <div className="border-b border-[#e5e9ed] pb-4">
        <h2 className="text-lg font-semibold">{title}</h2>
        <p className="text-sm text-[#52616b]">{subtitle}</p>
      </div>
      <div className="mt-4 space-y-3">{children}</div>
    </div>
  );
}

function statusLabel(status: string) {
  const names: Record<string, string> = {
    open: "Sin atender",
    acknowledged: "Atendida",
    resolved: "Cerrada",
    active: "Activo",
    inactive: "Inactivo",
    warning: "En revisión",
    emergency: "Emergencia",
    online: "En línea",
    offline: "Sin enlace"
  };
  return names[status] ?? status;
}

function Row({ title, meta, status, detail, severity }: { title: string; meta: string; status: string; detail: string; severity?: string }) {
  const frame = severity === "critical" ? "border-[#e4b4b4] bg-[#fff6f6]" : severity === "high" ? "border-[#ead7a4] bg-[#fffdf6]" : "border-[#d8dee4]";
  return (
    <article className={`soft-in relative overflow-hidden rounded border p-4 transition hover:border-[#2f6f73] ${frame}`}>
      {severity === "critical" || severity === "high" ? (
        <span className={`absolute inset-y-0 left-0 w-1 ${severity === "critical" ? "bg-[#a54848]" : "bg-[#b08a27]"}`} />
      ) : null}
      <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
        <div>
          <p className="font-semibold">{title}</p>
          <p className="text-sm text-[#52616b]">{meta}</p>
          <p className="mt-1 text-xs text-[#6b7a84]">{detail}</p>
        </div>
        <div className="flex flex-row gap-2 md:flex-col md:items-end">
          {severity ? <span className={`w-fit rounded border px-3 py-1 text-xs font-semibold uppercase ${severityChipClass(severity)}`}>{severityLabel(severity)}</span> : null}
          <span className={`w-fit rounded border px-3 py-1 text-xs font-semibold ${statusClass(status)}`}>{statusLabel(status)}</span>
        </div>
      </div>
    </article>
  );
}

function Info({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded border border-[#d8dee4] p-3">
      <p className="text-xs uppercase tracking-[0.12em] text-[#6b7a84]">{label}</p>
      <p className="mt-1 font-medium">{value}</p>
    </div>
  );
}

function SignalRow({ label, value, tone = "ok", onClick }: { label: string; value: string; tone?: "ok" | "warn" | "bad"; onClick: () => void }) {
  const dot = tone === "bad" ? "bg-[#a54848]" : tone === "warn" ? "bg-[#b08a27]" : "bg-[#3d7a4a]";
  return (
    <button type="button" onClick={onClick} className="flex w-full items-center justify-between gap-2 rounded px-2 py-1.5 text-left hover:bg-[#f4f6f8]">
      <span className="flex min-w-0 items-center gap-2 text-[11px] text-[#52616b]">
        <span className={`h-1.5 w-1.5 shrink-0 rounded-full ${dot}`} aria-hidden="true" />
        <span className="truncate">{label}</span>
      </span>
      <span className="text-sm font-semibold text-[#172026]">{value}</span>
    </button>
  );
}

function InfoLine({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-start justify-between gap-3 rounded bg-[#f8fafb] px-3 py-2">
      <span className="text-xs uppercase tracking-[0.12em] text-[#6b7a84]">{label}</span>
      <span className="max-w-[180px] truncate text-right font-medium text-[#172026]" title={value}>{value}</span>
    </div>
  );
}
