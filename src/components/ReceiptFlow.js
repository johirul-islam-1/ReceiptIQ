"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import {
  AlertTriangle,
  Camera,
  Check,
  FileImage,
  ImagePlus,
  LoaderCircle,
  PencilLine,
  Plus,
  ReceiptText,
  RotateCcw,
  Save,
  Sparkles,
  Trash2,
  Upload,
  X,
} from "lucide-react";

import { auditReceipt, DEMO_RECEIPT, RECEIPT_CATEGORIES } from "@/lib/contract";

const MAX_IMAGE_BYTES = 6 * 1024 * 1024;
const ALLOWED_TYPES = new Set(["image/jpeg", "image/png", "image/webp"]);

function cloneDemoReceipt() {
  return JSON.parse(JSON.stringify(DEMO_RECEIPT));
}

function blankReceipt() {
  return {
    merchant: "",
    date: "",
    currency: "USD",
    items: [],
    subtotal: null,
    tax: null,
    tip: null,
    discount: null,
    total: null,
    category: "Other",
    warnings: ["Manual entry mode: verify the receipt details before saving."],
    needsReview: true,
  };
}

function toMoneyInput(value) {
  return value === null || value === undefined ? "" : String(value);
}

function parseInputNumber(value) {
  if (value === "") return null;
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : null;
}

function formatFileSize(bytes) {
  if (!Number.isFinite(bytes)) return "";
  if (bytes < 1024 * 1024) return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

function localWarnings(receipt) {
  if (!receipt) return [];

  const warnings = [...(Array.isArray(receipt.warnings) ? receipt.warnings : [])];

  if (!receipt.merchant?.trim()) warnings.push("Merchant is required before saving.");
  if (!/^\d{4}-\d{2}-\d{2}$/.test(receipt.date || "")) {
    warnings.push("A valid YYYY-MM-DD date is required before saving.");
  }
  if (!/^[A-Z]{3}$/.test(receipt.currency || "")) {
    warnings.push("Use a 3-letter currency code such as USD or BDT.");
  }
  if (typeof receipt.total !== "number" || !Number.isFinite(receipt.total)) {
    warnings.push("Grand total is required before saving.");
  }

  try {
    const audit = auditReceipt(receipt);
    warnings.push(...(audit.warnings || []));
  } catch {
    // The server remains the final audit authority.
  }

  return [...new Set(warnings)];
}

function Field({ label, children, wide = false }) {
  return (
    <label className={wide ? "rf-field rf-field--wide" : "rf-field"}>
      <span>{label}</span>
      {children}
    </label>
  );
}

export default function ReceiptFlow({ onExpenseSaved }) {
  const uploadInputRef = useRef(null);
  const cameraInputRef = useRef(null);

  const [file, setFile] = useState(null);
  const [previewUrl, setPreviewUrl] = useState("");
  const [receipt, setReceipt] = useState(null);
  const [phase, setPhase] = useState("idle");
  const [message, setMessage] = useState("");
  const [saveState, setSaveState] = useState("idle");
  const [saveMessage, setSaveMessage] = useState("");

  const isDevelopment = process.env.NODE_ENV === "development";

  useEffect(() => {
    if (!file) {
      setPreviewUrl("");
      return undefined;
    }

    const url = URL.createObjectURL(file);
    setPreviewUrl(url);

    return () => URL.revokeObjectURL(url);
  }, [file]);

  const warnings = useMemo(() => localWarnings(receipt), [receipt]);

  const canSave = Boolean(
    receipt?.merchant?.trim() &&
      /^\d{4}-\d{2}-\d{2}$/.test(receipt?.date || "") &&
      /^[A-Z]{3}$/.test(receipt?.currency || "") &&
      typeof receipt?.total === "number" &&
      Number.isFinite(receipt.total) &&
      RECEIPT_CATEGORIES.includes(receipt?.category)
  );

  function resetFlow() {
    setFile(null);
    setReceipt(null);
    setPhase("idle");
    setMessage("");
    setSaveState("idle");
    setSaveMessage("");

    if (uploadInputRef.current) uploadInputRef.current.value = "";
    if (cameraInputRef.current) cameraInputRef.current.value = "";
  }

  function chooseFile(nextFile) {
    setMessage("");
    setSaveState("idle");
    setSaveMessage("");
    setReceipt(null);

    if (!nextFile) return;

    if (!ALLOWED_TYPES.has(nextFile.type)) {
      setPhase("error");
      setMessage("Unsupported image type. Choose a JPG, PNG, or WebP receipt.");
      return;
    }

    if (nextFile.size > MAX_IMAGE_BYTES) {
      setPhase("error");
      setMessage("This image is larger than 6 MB. Choose a smaller receipt photo.");
      return;
    }

    if (nextFile.size <= 0) {
      setPhase("error");
      setMessage("The selected image is empty.");
      return;
    }

    setFile(nextFile);
    setPhase("selected");
  }

  async function analyze() {
    if (!file || phase === "analyzing") return;

    setPhase("analyzing");
    setMessage("");
    setSaveState("idle");
    setSaveMessage("");

    try {
      const formData = new FormData();
      formData.append("file", file);

      const response = await fetch("/api/analyze", {
        method: "POST",
        body: formData,
      });

      const json = await response.json();

      if (!response.ok || !json.success) {
        throw new Error(json.message || "Receipt analysis failed.");
      }

      setReceipt(json.receipt);
      setPhase("review");
    } catch (error) {
      setPhase("error");
      setMessage(error.message || "Receipt analysis failed. You can enter it manually.");
    }
  }

  function startManualEntry() {
    setReceipt(blankReceipt());
    setPhase("review");
    setMessage("");
    setSaveState("idle");
    setSaveMessage("");
  }

  function loadDemoReceipt() {
    setReceipt(cloneDemoReceipt());
    setPhase("review");
    setMessage("");
    setSaveState("idle");
    setSaveMessage("");
  }

  function updateReceipt(key, value) {
    setReceipt((current) => ({
      ...current,
      [key]: value,
      needsReview: true,
    }));

    setSaveState("idle");
    setSaveMessage("");
  }

  function updateItem(index, key, value) {
    setReceipt((current) => {
      const items = current.items.map((item, itemIndex) =>
        itemIndex === index ? { ...item, [key]: value } : item
      );

      return {
        ...current,
        items,
        needsReview: true,
      };
    });

    setSaveState("idle");
    setSaveMessage("");
  }

  function addItem() {
    setReceipt((current) => ({
      ...current,
      items: [
        ...(current.items || []),
        { name: "", quantity: 1, unitPrice: null, total: 0 },
      ],
      needsReview: true,
    }));
  }

  function removeItem(index) {
    setReceipt((current) => ({
      ...current,
      items: current.items.filter((_, itemIndex) => itemIndex !== index),
      needsReview: true,
    }));
  }

  async function saveExpense() {
    if (!receipt || !canSave || saveState === "saving") return;

    setSaveState("saving");
    setSaveMessage("");

    const outgoingReceipt = {
      ...receipt,
      currency: receipt.currency.trim().toUpperCase(),
      warnings,
      needsReview: receipt.needsReview || warnings.length > 0,
    };

    try {
      const response = await fetch("/api/expenses", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify(outgoingReceipt),
      });

      const json = await response.json();

      if (response.status === 409 && json.error === "DUPLICATE_EXPENSE") {
        setSaveState("duplicate");
        setSaveMessage(json.message || "This expense appears to be a duplicate.");
        return;
      }

      if (!response.ok || !json.success) {
        const details = Array.isArray(json.details) ? ` ${json.details.join(" ")}` : "";
        throw new Error(`${json.message || "Expense could not be saved."}${details}`.trim());
      }

      setSaveState("success");
      setSaveMessage("Expense saved. The dashboard has been refreshed.");
      onExpenseSaved?.();
    } catch (error) {
      setSaveState("error");
      setSaveMessage(error.message || "Expense could not be saved. Your review data is still here.");
    }
  }

  return (
    <section className="rf-shell">
      <div className="rf-heading">
        <div>
          <span className="rf-kicker">
            <Sparkles size={16} /> AI receipt capture
          </span>
          <h2>Scan. Verify. Save.</h2>
          <p>AI extracts the receipt, but you stay in control before anything reaches the database.</p>
        </div>

        {phase !== "idle" ? (
          <button className="rf-reset" type="button" onClick={resetFlow}>
            <RotateCcw size={16} /> Start over
          </button>
        ) : null}
      </div>

      {phase === "idle" || phase === "selected" || phase === "analyzing" || phase === "error" ? (
        <div className="rf-capture-grid">
          <div className="rf-upload-card">
            <input
              ref={uploadInputRef}
              className="rf-hidden-input"
              type="file"
              accept="image/jpeg,image/png,image/webp"
              onChange={(event) => chooseFile(event.target.files?.[0])}
            />
            <input
              ref={cameraInputRef}
              className="rf-hidden-input"
              type="file"
              accept="image/jpeg,image/png,image/webp"
              capture="environment"
              onChange={(event) => chooseFile(event.target.files?.[0])}
            />

            <div className="rf-upload-icon">
              <ReceiptText size={28} />
            </div>
            <h3>Add a receipt</h3>
            <p>Use a clear JPG, PNG, or WebP image up to 6 MB.</p>

            <div className="rf-button-row">
              <button className="rf-primary" type="button" onClick={() => uploadInputRef.current?.click()}>
                <Upload size={17} /> Choose image
              </button>
              <button className="rf-secondary" type="button" onClick={() => cameraInputRef.current?.click()}>
                <Camera size={17} /> Take photo
              </button>
            </div>

            <button className="rf-text-button" type="button" onClick={startManualEntry}>
              <PencilLine size={15} /> Enter manually instead
            </button>

            {isDevelopment ? (
              <button className="rf-dev-button" type="button" onClick={loadDemoReceipt}>
                Development only: load demo receipt
              </button>
            ) : null}
          </div>

          <div className="rf-preview-card">
            {previewUrl ? (
              <>
                <img src={previewUrl} alt="Selected receipt preview" />
                <div className="rf-file-meta">
                  <div>
                    <strong>{file?.name}</strong>
                    <span>{formatFileSize(file?.size)}</span>
                  </div>
                  <button type="button" onClick={() => chooseFile(null)} aria-label="Remove selected image">
                    <X size={18} />
                  </button>
                </div>
              </>
            ) : (
              <div className="rf-empty-preview">
                <FileImage size={42} />
                <span>Your receipt preview will appear here.</span>
              </div>
            )}
          </div>

          <div className="rf-analyze-row">
            <button
              className="rf-analyze"
              type="button"
              disabled={!file || phase === "analyzing"}
              onClick={analyze}
            >
              {phase === "analyzing" ? (
                <>
                  <LoaderCircle className="rf-spin" size={18} /> Analyzing receipt…
                </>
              ) : (
                <>
                  <Sparkles size={18} /> Analyze with AI
                </>
              )}
            </button>

            {phase === "analyzing" ? (
              <span className="rf-progress-text">Extracting structured receipt fields with Cloudflare Workers AI.</span>
            ) : null}
          </div>

          {message ? (
            <div className="rf-error-box">
              <AlertTriangle size={18} />
              <div>
                <strong>Automatic analysis unavailable</strong>
                <span>{message}</span>
                <button type="button" onClick={startManualEntry}>Enter receipt manually</button>
              </div>
            </div>
          ) : null}
        </div>
      ) : null}

      {phase === "review" && receipt ? (
        <div className="rf-review-grid">
          <aside className="rf-review-preview">
            {previewUrl ? (
              <img src={previewUrl} alt="Receipt being reviewed" />
            ) : (
              <div className="rf-manual-art">
                <PencilLine size={34} />
                <strong>Manual receipt</strong>
                <span>No image is required to save manually entered details.</span>
              </div>
            )}

            <div className="rf-trust-card">
              <span className="rf-trust-title">Verification layer</span>
              {warnings.length === 0 ? (
                <div className="rf-check-line rf-check-line--ok">
                  <Check size={17} /> Arithmetic and required fields look consistent.
                </div>
              ) : (
                <>
                  <div className="rf-check-line rf-check-line--warn">
                    <AlertTriangle size={17} /> {warnings.length} item{warnings.length === 1 ? "" : "s"} need review.
                  </div>
                  <ul>
                    {warnings.slice(0, 5).map((warning) => (
                      <li key={warning}>{warning}</li>
                    ))}
                  </ul>
                </>
              )}
            </div>
          </aside>

          <div className="rf-editor">
            <div className="rf-editor-heading">
              <div>
                <span className="rf-kicker"><PencilLine size={15} /> Human review</span>
                <h3>Confirm extracted details</h3>
              </div>
              <span className={warnings.length ? "rf-badge rf-badge--warn" : "rf-badge rf-badge--ok"}>
                {warnings.length ? "Review needed" : "Looks verified"}
              </span>
            </div>

            <div className="rf-fields">
              <Field label="Merchant" wide>
                <input
                  value={receipt.merchant}
                  onChange={(event) => updateReceipt("merchant", event.target.value)}
                  placeholder="Starbucks"
                />
              </Field>

              <Field label="Date">
                <input
                  type="date"
                  value={receipt.date}
                  onChange={(event) => updateReceipt("date", event.target.value)}
                />
              </Field>

              <Field label="Currency">
                <input
                  value={receipt.currency}
                  maxLength={3}
                  onChange={(event) => updateReceipt("currency", event.target.value.toUpperCase())}
                  placeholder="USD"
                />
              </Field>

              <Field label="Category" wide>
                <select
                  value={receipt.category}
                  onChange={(event) => updateReceipt("category", event.target.value)}
                >
                  {RECEIPT_CATEGORIES.map((category) => (
                    <option key={category} value={category}>{category}</option>
                  ))}
                </select>
              </Field>
            </div>

            <div className="rf-section-heading">
              <div>
                <h4>Line items</h4>
                <span>{receipt.items.length} item{receipt.items.length === 1 ? "" : "s"}</span>
              </div>
              <button type="button" onClick={addItem}><Plus size={15} /> Add item</button>
            </div>

            <div className="rf-items">
              {receipt.items.length === 0 ? (
                <div className="rf-empty-items">No readable line items. You can still save a summary expense if the required fields and total are present.</div>
              ) : null}

              {receipt.items.map((item, index) => (
                <div className="rf-item" key={`${index}-${item.name}`}>
                  <input
                    className="rf-item-name"
                    value={item.name}
                    onChange={(event) => updateItem(index, "name", event.target.value)}
                    placeholder="Item name"
                  />
                  <input
                    type="number"
                    step="0.01"
                    value={toMoneyInput(item.quantity)}
                    onChange={(event) => updateItem(index, "quantity", parseInputNumber(event.target.value))}
                    placeholder="Qty"
                  />
                  <input
                    type="number"
                    step="0.01"
                    value={toMoneyInput(item.unitPrice)}
                    onChange={(event) => updateItem(index, "unitPrice", parseInputNumber(event.target.value))}
                    placeholder="Unit"
                  />
                  <input
                    type="number"
                    step="0.01"
                    value={toMoneyInput(item.total)}
                    onChange={(event) => updateItem(index, "total", parseInputNumber(event.target.value) ?? 0)}
                    placeholder="Total"
                  />
                  <button type="button" onClick={() => removeItem(index)} aria-label={`Remove item ${index + 1}`}>
                    <Trash2 size={16} />
                  </button>
                </div>
              ))}
            </div>

            <div className="rf-money-grid">
              {[
                ["subtotal", "Subtotal"],
                ["tax", "Tax"],
                ["tip", "Tip"],
                ["discount", "Discount"],
                ["total", "Grand total"],
              ].map(([key, label]) => (
                <Field key={key} label={label}>
                  <input
                    type="number"
                    step="0.01"
                    value={toMoneyInput(receipt[key])}
                    onChange={(event) => updateReceipt(key, parseInputNumber(event.target.value))}
                    placeholder="0.00"
                  />
                </Field>
              ))}
            </div>

            {saveMessage ? (
              <div className={`rf-save-message rf-save-message--${saveState}`}>
                {saveState === "success" ? <Check size={18} /> : <AlertTriangle size={18} />}
                <span>{saveMessage}</span>
              </div>
            ) : null}

            <div className="rf-save-row">
              <div>
                <strong>Ready to persist?</strong>
                <span>The server re-validates and audits this object before Neon accepts it.</span>
              </div>
              <button
                className="rf-save"
                type="button"
                disabled={!canSave || saveState === "saving" || saveState === "success"}
                onClick={saveExpense}
              >
                {saveState === "saving" ? (
                  <><LoaderCircle className="rf-spin" size={18} /> Saving…</>
                ) : saveState === "success" ? (
                  <><Check size={18} /> Saved</>
                ) : (
                  <><Save size={18} /> Save expense</>
                )}
              </button>
            </div>
          </div>
        </div>
      ) : null}

      <style jsx>{`
        .rf-shell { border: 1px solid #dbe3f0; border-radius: 28px; background: linear-gradient(135deg, #ffffff 0%, #f8fbff 100%); box-shadow: 0 22px 60px rgba(15, 23, 42, .08); padding: 26px; color: #0f172a; }
        .rf-heading { display:flex; align-items:flex-start; justify-content:space-between; gap:18px; margin-bottom:22px; }
        .rf-heading h2 { margin:5px 0 6px; font-size:clamp(25px,4vw,34px); letter-spacing:-.04em; }
        .rf-heading p { margin:0; color:#64748b; max-width:700px; line-height:1.6; }
        .rf-kicker { display:inline-flex; align-items:center; gap:7px; color:#4f46e5; font-size:12px; font-weight:800; text-transform:uppercase; letter-spacing:.12em; }
        .rf-reset,.rf-text-button,.rf-dev-button,.rf-section-heading button { border:0; background:transparent; cursor:pointer; font:inherit; }
        .rf-reset { display:inline-flex; gap:7px; align-items:center; color:#475569; padding:8px 10px; border-radius:10px; }
        .rf-reset:hover { background:#f1f5f9; }
        .rf-capture-grid { display:grid; grid-template-columns:minmax(0,1fr) minmax(0,1fr); gap:18px; }
        .rf-upload-card,.rf-preview-card { border:1px solid #e2e8f0; border-radius:22px; background:#fff; min-height:300px; }
        .rf-upload-card { padding:28px; display:flex; flex-direction:column; align-items:center; justify-content:center; text-align:center; }
        .rf-upload-icon { width:62px; height:62px; border-radius:20px; display:grid; place-items:center; background:#eef2ff; color:#4f46e5; margin-bottom:14px; }
        .rf-upload-card h3 { margin:0; font-size:21px; }
        .rf-upload-card p { color:#64748b; margin:8px 0 18px; }
        .rf-button-row { display:flex; flex-wrap:wrap; justify-content:center; gap:10px; }
        .rf-primary,.rf-secondary,.rf-analyze,.rf-save { border:0; border-radius:13px; padding:11px 15px; display:inline-flex; align-items:center; justify-content:center; gap:8px; font-weight:750; cursor:pointer; }
        .rf-primary,.rf-analyze,.rf-save { background:#4f46e5; color:#fff; }
        .rf-primary:hover,.rf-analyze:hover,.rf-save:hover { background:#4338ca; }
        .rf-secondary { background:#f1f5f9; color:#334155; }
        .rf-text-button { margin-top:14px; display:inline-flex; align-items:center; gap:6px; color:#475569; font-size:13px; }
        .rf-dev-button { margin-top:8px; color:#94a3b8; font-size:11px; text-decoration:underline; }
        .rf-hidden-input { display:none; }
        .rf-preview-card { overflow:hidden; position:relative; display:flex; align-items:center; justify-content:center; background:#f8fafc; }
        .rf-preview-card img,.rf-review-preview > img { width:100%; height:100%; object-fit:contain; max-height:430px; background:#0f172a; }
        .rf-empty-preview { display:flex; flex-direction:column; align-items:center; gap:12px; color:#94a3b8; font-size:13px; }
        .rf-file-meta { position:absolute; left:12px; right:12px; bottom:12px; display:flex; justify-content:space-between; gap:12px; align-items:center; padding:10px 12px; border-radius:13px; background:rgba(15,23,42,.86); color:#fff; backdrop-filter:blur(10px); }
        .rf-file-meta div { min-width:0; display:flex; flex-direction:column; }
        .rf-file-meta strong { overflow:hidden; text-overflow:ellipsis; white-space:nowrap; font-size:12px; }
        .rf-file-meta span { color:#cbd5e1; font-size:11px; }
        .rf-file-meta button { border:0; background:transparent; color:#fff; cursor:pointer; }
        .rf-analyze-row,.rf-error-box { grid-column:1/-1; }
        .rf-analyze-row { display:flex; align-items:center; flex-wrap:wrap; gap:12px; }
        .rf-analyze { padding:13px 19px; }
        button:disabled { opacity:.5; cursor:not-allowed; }
        .rf-progress-text { color:#64748b; font-size:13px; }
        .rf-error-box { display:flex; gap:10px; align-items:flex-start; padding:14px 16px; border:1px solid #fecaca; border-radius:15px; background:#fef2f2; color:#991b1b; }
        .rf-error-box div { display:flex; flex-direction:column; gap:3px; }
        .rf-error-box span { font-size:13px; color:#b91c1c; }
        .rf-error-box button { align-self:flex-start; margin-top:5px; border:0; padding:0; background:transparent; color:#7f1d1d; font-weight:750; text-decoration:underline; cursor:pointer; }
        .rf-review-grid { display:grid; grid-template-columns:minmax(260px,.72fr) minmax(0,1.28fr); gap:20px; }
        .rf-review-preview { display:flex; flex-direction:column; gap:14px; min-width:0; }
        .rf-review-preview > img,.rf-manual-art { border-radius:20px; border:1px solid #e2e8f0; min-height:320px; }
        .rf-manual-art { display:flex; flex-direction:column; justify-content:center; align-items:center; text-align:center; gap:8px; background:#f8fafc; color:#64748b; padding:30px; }
        .rf-manual-art strong { color:#334155; }
        .rf-trust-card { padding:16px; border:1px solid #e2e8f0; border-radius:18px; background:#fff; }
        .rf-trust-title { font-weight:800; font-size:13px; display:block; margin-bottom:9px; }
        .rf-check-line { display:flex; gap:7px; align-items:flex-start; font-size:13px; line-height:1.5; }
        .rf-check-line--ok { color:#047857; }
        .rf-check-line--warn { color:#b45309; }
        .rf-trust-card ul { margin:9px 0 0 18px; padding:0; color:#64748b; font-size:12px; line-height:1.55; }
        .rf-editor { border:1px solid #e2e8f0; border-radius:22px; background:#fff; padding:22px; min-width:0; }
        .rf-editor-heading,.rf-section-heading,.rf-save-row { display:flex; justify-content:space-between; gap:14px; align-items:center; }
        .rf-editor-heading h3 { margin:5px 0 0; font-size:22px; }
        .rf-badge { padding:6px 9px; border-radius:999px; font-size:11px; font-weight:800; white-space:nowrap; }
        .rf-badge--ok { background:#ecfdf5; color:#047857; }
        .rf-badge--warn { background:#fffbeb; color:#b45309; }
        .rf-fields,.rf-money-grid { display:grid; grid-template-columns:1fr 1fr; gap:13px; margin-top:20px; }
        .rf-field { display:flex; flex-direction:column; gap:6px; min-width:0; }
        .rf-field--wide { grid-column:1/-1; }
        .rf-field > span { font-size:12px; color:#64748b; font-weight:750; }
        .rf-field input,.rf-field select,.rf-item input { width:100%; box-sizing:border-box; border:1px solid #cbd5e1; border-radius:11px; padding:10px 11px; background:#fff; color:#0f172a; outline:none; font:inherit; font-size:14px; }
        .rf-field input:focus,.rf-field select:focus,.rf-item input:focus { border-color:#6366f1; box-shadow:0 0 0 3px rgba(99,102,241,.12); }
        .rf-section-heading { margin:22px 0 10px; border-top:1px solid #eef2f7; padding-top:18px; }
        .rf-section-heading h4 { margin:0; font-size:15px; }
        .rf-section-heading span { color:#94a3b8; font-size:11px; }
        .rf-section-heading button { display:inline-flex; align-items:center; gap:5px; color:#4f46e5; font-weight:750; }
        .rf-items { display:flex; flex-direction:column; gap:8px; }
        .rf-item { display:grid; grid-template-columns:minmax(120px,1.8fr) .6fr .8fr .8fr 34px; gap:7px; align-items:center; }
        .rf-item button { border:0; background:#fff1f2; color:#be123c; border-radius:9px; width:34px; height:34px; display:grid; place-items:center; cursor:pointer; }
        .rf-empty-items { border:1px dashed #cbd5e1; border-radius:12px; padding:14px; color:#64748b; font-size:12px; }
        .rf-money-grid { padding-top:18px; border-top:1px solid #eef2f7; }
        .rf-save-message { display:flex; align-items:flex-start; gap:8px; padding:11px 13px; margin-top:16px; border-radius:12px; font-size:13px; }
        .rf-save-message--success { background:#ecfdf5; color:#047857; }
        .rf-save-message--duplicate { background:#fffbeb; color:#a16207; }
        .rf-save-message--error { background:#fef2f2; color:#b91c1c; }
        .rf-save-row { margin-top:18px; border-top:1px solid #eef2f7; padding-top:18px; }
        .rf-save-row > div { display:flex; flex-direction:column; }
        .rf-save-row strong { font-size:13px; }
        .rf-save-row span { color:#64748b; font-size:11px; margin-top:2px; }
        .rf-save { min-width:145px; padding:12px 16px; }
        .rf-spin { animation:rf-spin 1s linear infinite; }
        @keyframes rf-spin { to { transform:rotate(360deg); } }
        @media (max-width: 820px) { .rf-capture-grid,.rf-review-grid { grid-template-columns:1fr; } .rf-preview-card { min-height:250px; } .rf-review-preview > img { max-height:330px; } }
        @media (max-width: 580px) { .rf-shell { padding:18px; border-radius:22px; } .rf-heading,.rf-editor-heading,.rf-save-row { align-items:flex-start; flex-direction:column; } .rf-fields,.rf-money-grid { grid-template-columns:1fr; } .rf-field--wide { grid-column:auto; } .rf-item { grid-template-columns:1fr 1fr; border:1px solid #eef2f7; border-radius:12px; padding:9px; } .rf-item-name { grid-column:1/-1; } .rf-item button { justify-self:end; } .rf-save { width:100%; } }
      `}</style>
    </section>
  );
}
