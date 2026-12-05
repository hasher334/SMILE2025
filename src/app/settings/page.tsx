"use client";

import { useEffect, useState } from "react";
import { CATEGORIES, type Category } from "@/lib/demo/content";
import { AccountCard } from "@/components/account-card";
import { DEFAULT_SETTINGS, useSettings } from "@/components/settings-context";
import { FEASIBILITY, type FeatureStatus } from "@/lib/instagram/features";
import type { VerificationMode } from "@/lib/verification/types";

const MODES: Array<{ value: VerificationMode; title: string; body: string }> = [
  { value: "passive", title: "Passive (default)", body: "Indicators only. Nothing interrupts scrolling." },
  { value: "enhanced", title: "Enhanced awareness", body: "Misleading and contradicted claims are highlighted more prominently." },
  { value: "research", title: "Research mode", body: "Shows the explanation under each indicator and runs a second search for contradicting sources." },
];

const STATUS_LABEL: Record<FeatureStatus, string> = {
  supported: "Supported",
  restricted: "Restricted",
  unavailable: "Unavailable",
  prohibited: "Not permitted",
};

interface Status {
  verification: { aiProvider: string | null; evidenceProvider: string | null; evidenceConfigured: boolean };
  instagram: { configured: boolean };
}

export default function SettingsPage() {
  const { settings, update, ready } = useSettings();
  const [status, setStatus] = useState<Status | null>(null);
  const [statusError, setStatusError] = useState(false);

  useEffect(() => {
    fetch("/api/status")
      .then((r) => (r.ok ? r.json() : Promise.reject(new Error(String(r.status)))))
      .then((data: Status) => setStatus(data))
      .catch(() => setStatusError(true));
  }, []);

  const toggleCategory = (c: Category) => {
    const next = settings.categories.includes(c)
      ? settings.categories.filter((x) => x !== c)
      : [...settings.categories, c];
    update({ categories: next });
  };

  const resetLocal = () => {
    try {
      window.localStorage.removeItem("verifeye.settings.v1");
    } catch {
      /* storage unavailable */
    }
    update(DEFAULT_SETTINGS);
  };

  return (
    <section className="settings">
      <h1 className="page-title">Settings</h1>

      <div className="card">
        <h2 className="section-title">Verification</h2>
        <label className="switch-row">
          <span>
            <strong>Show verification indicators</strong>
            <span className="fineprint block">Turn off to browse with no indicators and no verification requests.</span>
          </span>
          <input
            type="checkbox"
            checked={settings.enabled}
            disabled={!ready}
            onChange={(e) => update({ enabled: e.target.checked })}
          />
        </label>

        <fieldset disabled={!settings.enabled || !ready}>
          <legend className="section-title">Mode</legend>
          {MODES.map((m) => (
            <label key={m.value} className="radio-row">
              <input
                type="radio"
                name="mode"
                value={m.value}
                checked={settings.mode === m.value}
                onChange={() => update({ mode: m.value })}
              />
              <span>
                <strong>{m.title}</strong>
                <span className="fineprint block">{m.body}</span>
              </span>
            </label>
          ))}

          <legend className="section-title">Categories that receive verification</legend>
          <div className="chips-row">
            {CATEGORIES.map((c) => (
              <label key={c} className="check-chip">
                <input type="checkbox" checked={settings.categories.includes(c)} onChange={() => toggleCategory(c)} />
                {c}
              </label>
            ))}
          </div>
        </fieldset>
      </div>

      <AccountCard signInConfigured={status ? status.instagram.configured : null} />

      <div className="card">
        <h2 className="section-title">Providers on this deployment</h2>
        {statusError && <p className="muted">Could not load provider status.</p>}
        {!status && !statusError && <p className="muted">Loading…</p>}
        {status && (
          <ul className="plain">
            <li>AI judge: {status.verification.aiProvider ?? "not configured"}</li>
            <li>Evidence sources: {status.verification.evidenceProvider ?? "not configured (claims stay pending)"}</li>
            <li>Instagram sign-in: {status.instagram.configured ? "configured" : "not configured"}</li>
          </ul>
        )}
        <p className="fineprint">
          What is sent to an AI provider: the text of factual sentences (up to 500 characters each) and the title and excerpt of retrieved sources.
          Nothing is sent when verification is off. Instagram tokens, passwords and account identifiers are never sent.
        </p>
      </div>

      <div className="card">
        <h2 className="section-title">What works with Instagram today</h2>
        <p className="fineprint">
          Status reflects the official route available for each capability. Unavailable items show what the app does instead.
        </p>
        <ul className="feasibility">
          {FEASIBILITY.map((f) => (
            <li key={f.id}>
              <div className="feas-head">
                <strong>{f.label}</strong>
                <span className={`status-tag s-${f.status}`}>{STATUS_LABEL[f.status]}</span>
              </div>
              <div className="fineprint">{f.route}</div>
              {f.status !== "supported" && <div className="fineprint">Instead: {f.fallback}</div>}
            </li>
          ))}
        </ul>
      </div>

      <div className="card">
        <h2 className="section-title">Disclaimers and policies</h2>
        <p className="fineprint">
          VerifEye is not made by, affiliated with, or endorsed by Instagram or Meta Platforms, Inc. Assessments are AI-assisted and can be wrong.
        </p>
        <p>
          <a href="/about">About and disclaimers</a> · <a href="/privacy">Privacy</a> · <a href="/terms">Terms</a>
        </p>
      </div>

      <div className="card">
        <h2 className="section-title">Local data</h2>
        <p className="fineprint">
          Resets the verification settings saved on this device. Likes and bookmarks in demo mode are kept in memory only and clear when the page reloads.
        </p>
        <button type="button" className="btn-secondary" onClick={resetLocal}>
          Reset local settings
        </button>
      </div>
    </section>
  );
}
