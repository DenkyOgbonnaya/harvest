import type {
  Bank,
  Cooperative,
  CooperativeDetail,
  Contribution,
  Farmer,
  Harvest,
  Settlement,
} from "./types";

const BASE =
  process.env.NEXT_PUBLIC_API_URL?.replace(/\/$/, "") ?? "http://localhost:3001";

async function req<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(`${BASE}${path}`, {
    ...init,
    headers: { "Content-Type": "application/json", ...(init?.headers ?? {}) },
    cache: "no-store",
  });
  if (!res.ok) {
    let detail = res.statusText;
    try {
      const body = await res.json();
      detail = body.message ?? JSON.stringify(body);
    } catch {
      /* ignore */
    }
    throw new Error(`${res.status}: ${detail}`);
  }
  return res.json() as Promise<T>;
}

export const api = {
  listCooperatives: () => req<Cooperative[]>("/cooperatives"),
  getCooperative: (id: string) =>
    req<CooperativeDetail>(`/cooperatives/${id}`),
  createCooperative: (name: string) =>
    req<Cooperative>("/cooperatives", {
      method: "POST",
      body: JSON.stringify({ name }),
    }),

  listBanks: () => req<Bank[]>("/banks"),

  createFarmer: (
    coopId: string,
    name: string,
    phoneE164: string,
    accountNumber: string,
    bankCode: string,
  ) =>
    req<Farmer>(`/cooperatives/${coopId}/farmers`, {
      method: "POST",
      body: JSON.stringify({ name, phoneE164, accountNumber, bankCode }),
    }),

  createHarvest: (coopId: string, label?: string) =>
    req<Harvest>(`/cooperatives/${coopId}/harvests`, {
      method: "POST",
      body: JSON.stringify({ label }),
    }),
  getHarvest: (id: string) => req<Harvest>(`/harvests/${id}`),
  addContribution: (harvestId: string, farmerId: string, weightUnits: number) =>
    req<Contribution>(`/harvests/${harvestId}/contributions`, {
      method: "POST",
      body: JSON.stringify({ farmerId, weightUnits }),
    }),

  listSettlements: (coopId: string) =>
    req<Settlement[]>(`/cooperatives/${coopId}/settlements`),
  getSettlement: (id: string) => req<Settlement>(`/settlements/${id}`),

  simulatePayment: (cooperativeId: string, amountNaira: number) =>
    req<{ requestId: string; result: { status: string } }>(
      "/dev/simulate-webhook",
      {
        method: "POST",
        body: JSON.stringify({ cooperativeId, amountNaira }),
      },
    ),
};
