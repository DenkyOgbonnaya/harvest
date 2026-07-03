"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useAuth } from "@/lib/auth";
import { NIGERIA_LGAS, NIGERIA_STATES } from "@/lib/nigeria";
import { AuthShell } from "@/components/auth-shell";
import { Button, Input } from "@/components/ui";

const selectClass =
  "w-full rounded-lg border border-black/15 bg-white px-3 py-2 text-sm outline-none focus:border-emerald-600 focus:ring-2 focus:ring-emerald-600/20";

export default function SignupPage() {
  const router = useRouter();
  const { signup, user, loading } = useAuth();

  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("+234");
  const [password, setPassword] = useState("");
  const [cooperativeName, setCooperativeName] = useState("");
  const [cacNumber, setCacNumber] = useState("");
  const [state, setState] = useState("");
  const [lga, setLga] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!loading && user) router.replace("/dashboard");
  }, [loading, user, router]);

  const phoneOk = /^\+[1-9]\d{7,14}$/.test(phone.trim());
  const emailOk = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim());
  const valid =
    name.trim().length >= 2 &&
    emailOk &&
    phoneOk &&
    password.length >= 8 &&
    cooperativeName.trim().length >= 2 &&
    state !== "" &&
    lga.trim().length >= 2;

  const onSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!valid) return;
    setError(null);
    setSubmitting(true);
    try {
      await signup({
        name: name.trim(),
        email: email.trim(),
        phone: phone.trim(),
        password,
        cooperativeName: cooperativeName.trim(),
        cacNumber: cacNumber.trim() || undefined,
        state,
        lga: lga.trim(),
      });
      router.replace("/dashboard");
    } catch (err) {
      setError((err as Error).message.replace(/^\d+:\s*/, ""));
      setSubmitting(false);
    }
  };

  return (
    <AuthShell
      wide
      title="Create your account"
      subtitle="Register your cooperative and start paying farmers instantly. A Nomba pool account is provisioned automatically."
      footer={
        <>
          Already have an account?{" "}
          <Link href="/login" className="font-medium text-emerald-700 hover:underline">
            Log in
          </Link>
        </>
      }
    >
      <form className="space-y-4" onSubmit={onSubmit}>
        <p className="text-xs font-semibold uppercase tracking-wide text-black/40">
          Your details
        </p>
        <Input
          label="Full name"
          placeholder="Grace Terhemba"
          value={name}
          onChange={(e) => setName(e.target.value)}
        />
        <div className="grid gap-4 sm:grid-cols-2">
          <Input
            label="Email"
            type="email"
            autoComplete="email"
            placeholder="you@cooperative.ng"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
          />
          <Input
            label="Phone (E.164)"
            placeholder="+2348012345678"
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
          />
        </div>
        <Input
          label="Password (min 8 characters)"
          type="password"
          autoComplete="new-password"
          placeholder="••••••••"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
        />

        <p className="pt-2 text-xs font-semibold uppercase tracking-wide text-black/40">
          Your cooperative
        </p>
        <Input
          label="Cooperative name"
          placeholder="Benue Cassava Union"
          value={cooperativeName}
          onChange={(e) => setCooperativeName(e.target.value)}
        />
        <div className="grid gap-4 sm:grid-cols-2">
          <Input
            label="CAC / reg. number (optional)"
            placeholder="RC-1234567"
            value={cacNumber}
            onChange={(e) => setCacNumber(e.target.value)}
          />
          <label className="block text-sm">
            <span className="mb-1 block font-medium text-black/70">State</span>
            <select
              value={state}
              onChange={(e) => {
                setState(e.target.value);
                setLga(""); // reset LGA when the state changes
              }}
              className={selectClass}
            >
              <option value="">Select state…</option>
              {NIGERIA_STATES.map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </select>
          </label>
        </div>
        <label className="block text-sm">
          <span className="mb-1 block font-medium text-black/70">
            LGA (Local Government Area)
          </span>
          <select
            value={lga}
            onChange={(e) => setLga(e.target.value)}
            disabled={!state}
            className={`${selectClass} disabled:cursor-not-allowed disabled:bg-black/3 disabled:text-black/40`}
          >
            <option value="">
              {state ? "Select LGA…" : "Select a state first"}
            </option>
            {(NIGERIA_LGAS[state] ?? []).map((l) => (
              <option key={l} value={l}>
                {l}
              </option>
            ))}
          </select>
        </label>

        {error ? <p className="text-sm text-red-600">{error}</p> : null}
        <Button
          type="submit"
          className="w-full"
          disabled={submitting || !valid}
        >
          {submitting ? "Creating account…" : "Create account & register"}
        </Button>
      </form>
    </AuthShell>
  );
}
