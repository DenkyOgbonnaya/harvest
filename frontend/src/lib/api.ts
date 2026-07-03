import type {
  AuthResponse,
  AuthUser,
  Bank,
  Batch,
  BatchDetail,
  Buyer,
  Cooperative,
  CooperativeDetail,
  CreateBuyerInput,
  CreateCooperativeInput,
  CreateProduceInput,
  Contribution,
  Farmer,
  GenerateInvoiceInput,
  Harvest,
  ImportFarmerRow,
  ImportFarmersResult,
  Invoice,
  InvoiceDetail,
  MarketPrice,
  ProduceRecord,
  ProduceUnit,
  Settlement,
  SignupInput,
} from "./types";

// NEXT_PUBLIC_API_URL is inlined at BUILD time. Fail a production build loudly
// if it's missing rather than silently baking in localhost (a change to it
// requires a rebuild, not just a restart).
const RAW = process.env.NEXT_PUBLIC_API_URL?.replace(/\/$/, "");
if (!RAW && process.env.NODE_ENV === "production") {
  throw new Error(
    "NEXT_PUBLIC_API_URL must be set for a production build (point it at the backend URL).",
  );
}
const BASE = RAW ?? "http://localhost:3001";

// Bearer token kept in sync by AuthProvider (see src/lib/auth.tsx).
let authToken: string | null = null;
export function setAuthToken(token: string | null) {
  authToken = token;
}

async function req<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(`${BASE}${path}`, {
    ...init,
    headers: {
      "Content-Type": "application/json",
      ...(authToken ? { Authorization: `Bearer ${authToken}` } : {}),
      ...(init?.headers ?? {}),
    },
    cache: "no-store",
  });
  if (!res.ok) {
    // Session expired / not authenticated → clear and bounce to login.
    if (res.status === 401 && !path.startsWith("/auth")) {
      setAuthToken(null);
      if (typeof window !== "undefined") {
        localStorage.removeItem("harvest_token");
        if (window.location.pathname !== "/login") {
          window.location.href = "/login";
        }
      }
    }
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
  // --- auth ---
  signup: (input: SignupInput) =>
    req<AuthResponse>("/auth/signup", {
      method: "POST",
      body: JSON.stringify(input),
    }),
  login: (email: string, password: string) =>
    req<AuthResponse>("/auth/login", {
      method: "POST",
      body: JSON.stringify({ email, password }),
    }),
  me: () => req<AuthUser>("/auth/me"),

  listCooperatives: () => req<Cooperative[]>("/cooperatives"),
  getCooperative: (id: string) =>
    req<CooperativeDetail>(`/cooperatives/${id}`),
  createCooperative: (input: CreateCooperativeInput) =>
    req<Cooperative>("/cooperatives", {
      method: "POST",
      body: JSON.stringify(input),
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

  importFarmers: (coopId: string, farmers: ImportFarmerRow[]) =>
    req<ImportFarmersResult>(`/cooperatives/${coopId}/farmers/import`, {
      method: "POST",
      body: JSON.stringify({ farmers }),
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

  // --- produce intake ---
  listProduce: (
    coopId: string,
    filters?: { crop?: string; farmerId?: string; status?: string; q?: string },
  ) => {
    const qs = new URLSearchParams();
    if (filters?.crop) qs.set("crop", filters.crop);
    if (filters?.farmerId) qs.set("farmerId", filters.farmerId);
    if (filters?.status) qs.set("status", filters.status);
    if (filters?.q) qs.set("q", filters.q);
    const suffix = qs.toString() ? `?${qs.toString()}` : "";
    return req<ProduceRecord[]>(`/cooperatives/${coopId}/produce${suffix}`);
  },
  createProduce: (coopId: string, input: CreateProduceInput) =>
    req<ProduceRecord>(`/cooperatives/${coopId}/produce`, {
      method: "POST",
      body: JSON.stringify(input),
    }),
  updateProduce: (id: string, input: Partial<CreateProduceInput>) =>
    req<ProduceRecord>(`/produce/${id}`, {
      method: "PATCH",
      body: JSON.stringify(input),
    }),
  deleteProduce: (id: string) =>
    req<{ deleted: boolean }>(`/produce/${id}`, { method: "DELETE" }),

  listMarketPrices: (coopId: string) =>
    req<MarketPrice[]>(`/cooperatives/${coopId}/market-prices`),
  upsertMarketPrice: (
    coopId: string,
    crop: string,
    unit: ProduceUnit,
    unitPriceNaira: number,
  ) =>
    req<MarketPrice>(`/cooperatives/${coopId}/market-prices`, {
      method: "PUT",
      body: JSON.stringify({ crop, unit, unitPriceNaira }),
    }),

  // --- buyers ---
  listBuyers: (coopId: string) =>
    req<Buyer[]>(`/cooperatives/${coopId}/buyers`),
  createBuyer: (coopId: string, input: CreateBuyerInput) =>
    req<Buyer>(`/cooperatives/${coopId}/buyers`, {
      method: "POST",
      body: JSON.stringify(input),
    }),
  updateBuyer: (id: string, input: Partial<CreateBuyerInput>) =>
    req<Buyer>(`/buyers/${id}`, {
      method: "PATCH",
      body: JSON.stringify(input),
    }),
  deleteBuyer: (id: string) =>
    req<{ deleted: boolean }>(`/buyers/${id}`, { method: "DELETE" }),

  // --- batches ---
  listBatches: (coopId: string) =>
    req<Batch[]>(`/cooperatives/${coopId}/batches`),
  getBatch: (id: string) => req<BatchDetail>(`/batches/${id}`),
  createBatch: (coopId: string, name: string, produceRecordIds: string[]) =>
    req<BatchDetail>(`/cooperatives/${coopId}/batches`, {
      method: "POST",
      body: JSON.stringify({ name, produceRecordIds }),
    }),
  addBatchRecords: (batchId: string, produceRecordIds: string[]) =>
    req<BatchDetail>(`/batches/${batchId}/records`, {
      method: "POST",
      body: JSON.stringify({ produceRecordIds }),
    }),
  removeBatchRecord: (batchId: string, recordId: string) =>
    req<BatchDetail>(`/batches/${batchId}/records/${recordId}`, {
      method: "DELETE",
    }),
  markBatchReady: (batchId: string) =>
    req<BatchDetail>(`/batches/${batchId}/ready`, { method: "POST" }),

  // --- invoices ---
  listInvoices: (coopId: string) =>
    req<Invoice[]>(`/cooperatives/${coopId}/invoices`),
  getInvoice: (id: string) => req<InvoiceDetail>(`/invoices/${id}`),
  generateInvoice: (batchId: string, input: GenerateInvoiceInput) =>
    req<InvoiceDetail>(`/batches/${batchId}/invoice`, {
      method: "POST",
      body: JSON.stringify(input),
    }),
  sendInvoice: (id: string) =>
    req<InvoiceDetail>(`/invoices/${id}/send`, { method: "POST" }),
  cancelInvoice: (id: string) =>
    req<InvoiceDetail>(`/invoices/${id}/cancel`, { method: "POST" }),

  // Fetch the invoice PDF with auth and trigger a client-side download.
  downloadInvoicePdf: async (id: string, invoiceNumber: string) => {
    const res = await fetch(`${BASE}/invoices/${id}/pdf`, {
      headers: authToken ? { Authorization: `Bearer ${authToken}` } : {},
      cache: "no-store",
    });
    if (!res.ok) throw new Error(`${res.status}: failed to download PDF`);
    const blob = await res.blob();
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${invoiceNumber}.pdf`;
    a.click();
    URL.revokeObjectURL(url);
  },
};
