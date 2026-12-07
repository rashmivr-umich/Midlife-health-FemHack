"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { dashboardAPI, forms, modules, patientDay, type DetailValue, type Entry, type Kind, type ModuleName } from "../config";
import { HistoricalTrends, PeriodCalendar } from "./trends";

type Panel = { entries: Entry[]; cycle_intervals: { start: string; next_start: string; days: number }[];
  symptom_overlay: Entry[]; truncated: boolean };
type ImportResult = { inserted: number; duplicates: number; conflicts: number };
const selectStyle = "min-h-11 rounded-xl border border-line bg-panel px-3";

export function ModuleDetail({ module }: { module: ModuleName }) {
  const [result, setResult] = useState<{ path: string; panel?: Panel; error?: string } | null>(null);
  const [days, setDays] = useState(365);
  const [kind, setKind] = useState<Kind>(modules[module].kinds[0]);
  const [editing, setEditing] = useState<Entry | null>(null);
  const [formKey, setFormKey] = useState(0);
  const [pending, setPending] = useState(false);
  const [selectedDelete, setSelectedDelete] = useState("");
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [formDay, setFormDay] = useState("");
  const formRef = useRef<HTMLFormElement>(null);
  const entryKey = useRef<string | null>(null);

  const path = `/modules/${module}?days=${days}`;

  const current = result?.path === path ? result : null;
  const panel = current?.panel;

  useEffect(() => {
    const controller = new AbortController();
    dashboardAPI<Panel>(path, { signal: controller.signal }).then((panel) => {
      if (!controller.signal.aborted) setResult({ path, panel });
    }).catch((failure) => {
      if (!controller.signal.aborted) setResult({ path, error: failure instanceof Error ? failure.message : "Could not load the module." });
    });
    return () => controller.abort();
  }, [path]);

  function resetForm(entry: Entry | null = null) {
    setEditing(entry);
    setKind(entry?.kind ?? modules[module].kinds[0]);
    setFormDay(entry?.observed_on ?? patientDay());
    entryKey.current = null;
    setFormKey((value) => value + 1);
  }

  async function refresh() {
    window.dispatchEvent(new Event("hercircle:health-changed"));
    try {
      setResult({ path, panel: await dashboardAPI<Panel>(path) });
    } catch {
      setError("Your change was saved, but history could not refresh. Reload to see the latest entries.");
    }
  }

  async function action(task: () => Promise<void>) {
    setPending(true);
    setError("");
    setMessage("");
    try {
      await task();
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : "The request failed.");
    } finally {
      setPending(false);
    }
  }

  function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const details: Record<string, DetailValue> = {};
    for (const field of forms[kind].fields) {
      const value = form.get(field.key);
      if (typeof value !== "string" || !value.trim()) continue;
      details[field.key] = field.type === "number" ? Number(value) : field.type === "boolean" ? value === "yes" : value.trim();
    }
    if (module === "cycle-hormones" && kind === "lab") details.category = "hormonal";
    const notes = form.get("notes");
    if (typeof notes === "string" && notes.trim()) details.notes = notes.trim();
    const body = { observed_on: form.get("observed_on"), label: form.get("label"), details, private: form.has("private") };
    void action(async () => {
      entryKey.current ??= crypto.randomUUID();
      await dashboardAPI(editing ? `/entries/${editing.id}` : "/entries", {
        method: editing ? "PUT" : "POST",
        body: JSON.stringify(editing ? { ...body, version: editing.version } : { ...body, kind, id: entryKey.current }),
      });
      resetForm();
      setMessage(editing ? "Entry updated." : "Entry saved.");
      await refresh();
    });
  }

  function importRecords(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const file = form.get("file");
    if (!(file instanceof File) || !file.size || file.size > 100_000) {
      setError("Choose a synthetic CSV or XML file under 100 KB.");
      return;
    }
    const format = file.name.split(".").pop()?.toLowerCase();
    if (format !== "csv" && format !== "xml") {
      setError("Choose a CSV or XML file.");
      return;
    }
    void action(async () => {
      const result = await dashboardAPI<ImportResult>("/import", {
        method: "POST", body: JSON.stringify({ format, content: await file.text() }),
      });
      setMessage(`Imported ${result.inserted}. Skipped ${result.duplicates} duplicates and ${result.conflicts} conflicting records.`);
      await refresh();
    });
  }

  return <div className="space-y-5">
    {message && <p role="status" className="rounded-xl bg-lavender p-3">{message}</p>}
    {error && <p role="alert" className="rounded-xl border border-line bg-panel p-3 text-error">{error}</p>}
    <div className="flex flex-wrap items-center justify-between gap-3">
      <label className="flex items-center gap-3 text-sm font-semibold">History window
        <select className={selectStyle} value={days} disabled={pending} onChange={(event) => {
          setResult(null); setDays(Number(event.target.value));
        }}>
          <option value={30}>30 days</option><option value={90}>90 days</option><option value={365}>1 year</option><option value={730}>2 years</option>
        </select>
      </label>
      <a className="inline-flex min-h-12 items-center font-semibold text-primary underline" href="#log-observation"
        onClick={() => { if (!editing && !formDay) setFormDay(patientDay()); }}>Log an observation</a>
    </div>
    {!current && <p role="status">Loading health history…</p>}
    {current?.error && <p role="alert" className="text-error">{current.error}</p>}
    {panel?.truncated && <p className="text-sm text-muted">The history limit was reached. Choose a shorter window to see a complete period.</p>}
    {panel && module === "cycle-hormones" && <PeriodCalendar entries={panel.entries} intervals={panel.cycle_intervals} />}
    {panel && <HistoricalTrends entries={panel.entries} overlay={panel.symptom_overlay} module={module} />}
    <Card className="space-y-3">
      <h2 className="font-display text-2xl" id="log-observation">{editing ? "Edit entry" : "Log an observation"}</h2>
      <p className="text-sm text-muted">Only the observation name and date are required. Entries are private to your account.</p>
      <form key={formKey} ref={formRef} onSubmit={save} className="grid gap-3 sm:grid-cols-2">
        <label className="grid gap-1 text-sm font-semibold">Record type
          <select className={selectStyle} value={kind} disabled={Boolean(editing) || pending} onChange={(event) => {
            setKind(event.target.value as Kind); setFormKey((value) => value + 1); entryKey.current = null;
          }}>
            {modules[module].kinds.map((value) => <option key={value} value={value}>{forms[value].name}</option>)}
          </select>
        </label>
        <label className="grid gap-1 text-sm font-semibold">{kind === "lab" ? "Collection date" : "Observation date"}
          <input type="date" name="observed_on" required defaultValue={editing?.observed_on ?? formDay} />
        </label>
        <label className="grid gap-1 text-sm font-semibold">{kind === "lab" ? "Test name" : kind === "treatment" ? "Treatment name" : "Observation name"}
          <input name="label" required maxLength={100} defaultValue={editing?.label} />
        </label>
        {forms[kind].fields.filter((field) => !(module === "cycle-hormones" && field.key === "category")).map((field) => {
          const value = editing?.details[field.key];
          return <label key={field.key} className="grid gap-1 text-sm font-semibold">{field.label}
            {field.type === "select" || field.type === "boolean" ?
              <select name={field.key} className={selectStyle} defaultValue={field.type === "boolean" && typeof value === "boolean" ? value ? "yes" : "no" : String(value ?? "")}>
                <option value="">Unknown</option>
                {(field.options ?? ["yes", "no"]).map((option) => <option key={option}>{option}</option>)}
              </select>
              : <input name={field.key} type={field.type ?? "text"} min={field.min} max={field.max} step={field.step}
                maxLength={300} defaultValue={typeof value === "boolean" ? "" : value} />}
          </label>;
        })}
        <label className="grid gap-1 text-sm font-semibold sm:col-span-2">Notes
          <textarea name="notes" className="min-h-20 rounded-xl border border-line bg-panel p-3" maxLength={500}
            defaultValue={String(editing?.details.notes ?? "")} />
        </label>
        <label className="flex min-h-12 items-center gap-2 text-sm sm:col-span-2">
          <input type="checkbox" name="private" className="size-5 min-h-0" defaultChecked={editing?.private} />
          Keep this entry private, including from the support circle
        </label>
        <div className="flex flex-wrap gap-2 sm:col-span-2">
          <Button type="submit" disabled={pending}>{editing ? "Save changes" : "Save observation"}</Button>
          {editing && <Button type="button" disabled={pending} onClick={() => resetForm()}>Cancel edit</Button>}
        </div>
      </form>
    </Card>
    <Card className="space-y-3">
      <h2 className="font-display text-2xl">Observations</h2>
      {panel && !panel.entries.length && <p className="text-sm text-muted">No observations in this time window.</p>}
      <ul className="divide-y divide-line">
        {panel?.entries.map((entry) => <li key={entry.id} className="space-y-2 py-4">
          <h3 className="font-semibold">{entry.label}</h3>
          <p className="text-sm text-muted">
            {entry.observed_on ?? `Confirmed ${entry.created_at.slice(0, 10)} · occurrence date unknown`} · {entry.source}
            {entry.source_ref && ` · ${entry.source_ref}`}{entry.private && " · private"}
            {entry.updated_at && entry.updated_at !== entry.created_at && ` · updated ${entry.updated_at.slice(0, 10)}`}
          </p>
          <dl className="grid gap-1 text-sm sm:grid-cols-2">
            {Object.entries(entry.details).map(([key, value]) => <div key={key} className="flex flex-wrap gap-2">
              <dt className="capitalize text-muted">{key.replaceAll("_", " ")}:</dt>
              <dd className="break-words">{typeof value === "boolean" ? value ? "Yes" : "No" : value}</dd>
            </div>)}
          </dl>
          {entry.version !== null && <div className="flex flex-wrap gap-2">
            <Button disabled={pending} onClick={() => {
              resetForm(entry);
              formRef.current?.scrollIntoView({ block: "center" });
            }}>Edit</Button>
            {selectedDelete === entry.id ? <>
              <Button disabled={pending} onClick={() => action(async () => {
                await dashboardAPI(`/entries/${entry.id}?version=${entry.version}`, { method: "DELETE" });
                if (editing?.id === entry.id) resetForm();
                setSelectedDelete(""); setMessage("Entry removed."); await refresh();
              })}>Confirm removal</Button>
              <Button disabled={pending} onClick={() => setSelectedDelete("")}>Keep entry</Button>
            </> : <Button disabled={pending} onClick={() => setSelectedDelete(entry.id)}>Remove</Button>}
          </div>}
        </li>)}
      </ul>
    </Card>
    <Card className="space-y-3">
      <h2 className="font-display text-2xl">Synthetic file import</h2>
      <p className="text-sm text-muted">Import up to 100 fictional records. Use the same source reference when retrying an import.</p>
      <p className="text-sm"><a className="font-semibold text-primary underline" href="/samples/health-demo.csv" download>CSV example</a>
        {" · "}<a className="font-semibold text-primary underline" href="/samples/health-demo.xml" download>XML example</a></p>
      <form className="grid gap-2" onSubmit={importRecords}>
        <label className="grid gap-1 text-sm font-semibold">Synthetic file<input type="file" name="file" accept=".csv,.xml" required /></label>
        <Button type="submit" disabled={pending}>Import records</Button>
      </form>
    </Card>
  </div>;
}
