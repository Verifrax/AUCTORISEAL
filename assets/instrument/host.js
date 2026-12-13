/*
 * auctoriseal.verifrax.net: what this host does.
 *
 * It answers one question: who may authorize? It lists the authority objects, seals and ledger events this
 * repository publishes, opens any of them, and points to where a seal was used.
 * It is a reference. It issues nothing here, executes nothing and verifies no proof.
 */
import { start } from "../system/system.js";

const R = "assets/instrument/records/";
const SOURCE = "https://github.com/Verifrax/AUCTORISEAL/blob/main/";
const RUNTIME = "https://corpiform.verifrax.net/";
const when = (ms, ui) => (Number.isFinite(ms) ? ui.fmtTime(new Date(ms).toISOString()) : null);
const tone = (status) => (/active/i.test(String(status)) ? "proven" : /revok|expired|frozen/i.test(String(status)) ? "failed" : "self");

start({
  name: "auctoriseal.verifrax.net",
  role: "authority",
  async instrument({ ui, Proof, controls }) {
    const { h } = ui;
    const [authority, digest, seal, genesis, object, ledger] = await Promise.all([
      ui.readJson(`${R}authority/AUTHORITY-0001.json`), ui.readOwn(`${R}authority/AUTHORITY-0001.digest.txt`),
      ui.readJson(`${R}seals/seal_9c1568bb9ef7423283ca56ecdb7dc278.json`), ui.readJson(`${R}genesis/SEAL-0001.json`),
      ui.readJson(`${R}objects/authority-object-0001.json`), ui.readJson(`${R}authority-ledger.json`)
    ]);
    /* The published digest of the authority object is recomputed here from the published object, the way its own note describes. */
    const recomputed = await Proof.sha256Hex(Proof.utf8(Proof.canonical(authority.json)));
    const stated = digest.text.trim();

    const sealEntry = (file, source) => {
      const s = file.json;
      return {
        id: s.seal_id, kind: "seal", title: s.seal_id, summary: `Seal · ${s.status} · issued to ${s.issued_to} · ${(s.scope || []).join(", ")}`,
        search: JSON.stringify(s),
        view: () => ({
          verdict: { kicker: "Authority seal", word: String(s.status).toUpperCase(), tone: tone(s.status), line: `${s.issued_by} permits ${s.issued_to} to act within: ${(s.scope || []).join(", ") || "no scope"}.` },
          facts: [["Seal", h("span", { class: "mono" }, s.seal_id)], ["Issued by", s.issued_by], ["Issued to", s.issued_to], ["Scope", (s.scope || []).join(", ")],
            ["Constraints", Object.entries(s.constraints || {}).map(([k, v]) => `${k}: ${v}`).join(", ")], ["Issued", when(s.issued_at, ui)],
            ["Expires", s.expires_at === null ? "no expiry stated" : when(s.expires_at, ui)], ["Note", (s.metadata || {}).notes]],
          related: s.seal_id === "seal_9c1568bb9ef7423283ca56ecdb7dc278" ? [{ label: "What ran under this seal", href: `${RUNTIME}#id=execution-receipt-0001` }] : [],
          raw: s, source: SOURCE + source, report: { status: s.status, issued_to: s.issued_to, scope: s.scope }
        })
      };
    };
    const a = authority.json;
    const o = object.json;
    const entries = [
      {
        id: a.authority_id, kind: "authority", title: a.authority_id, summary: `Authority · ${a.status} · ${(a.subject || {}).scope || ""}`, search: JSON.stringify(a),
        view: () => ({
          verdict: { kicker: "Current authority object", word: String(a.status).toUpperCase(), tone: tone(a.status), line: `${a.issued_by} holds authority over ${(a.governed_repositories || []).length} governed repositories.` },
          facts: [["Authority", h("span", { class: "mono" }, a.authority_id)], ["Type", a.authority_type], ["Issued by", a.issued_by], ["Issued", when(a.issued_at, ui)],
            ["Subject", `${(a.subject || {}).organization || ""}: ${(a.subject || {}).scope || ""}`], ["Governs", (a.governed_repositories || []).join(", ")], ["Finality", typeof a.finality === "string" ? a.finality : JSON.stringify(a.finality)],
            ["Published digest", h("span", { class: "mono" }, stated)],
            ["Digest here", recomputed === stated ? "the published object reproduces the published digest on this device" : "this device computes a different digest from the published object"]],
          raw: a, source: `${SOURCE}public/authority/AUTHORITY-0001.json`, report: { status: a.status, digest_reproduces: recomputed === stated, digest: stated }
        })
      },
      {
        id: o.authority_object_id, kind: "authority object", title: o.authority_object_id, summary: `Authority object · ${o.status} · ${o.authority_scope}`, search: JSON.stringify(o),
        view: () => ({
          verdict: { kicker: "Authority object", word: String(o.authority_status || o.status).replace(/_/g, " "), tone: tone(o.authority_status || o.status), line: o.purpose },
          facts: [["Object", h("span", { class: "mono" }, o.authority_object_id)], ["Scope", o.authority_scope], ["Chain stage", String(o.chain_stage)],
            ["May issue authority for this scope", o.may_issue_authority_for_scope ? "yes" : "no"], ["May change law", o.may_mutate_law ? "yes" : "no"], ["May change accepted state", o.may_mutate_accepted_state ? "yes" : "no"],
            ...["subject_ref", "law_version_ref", "freeze_object_ref", "accepted_epoch_ref", "chain_lock_ref"].filter((k) => typeof o[k] === "string")
              .map((k) => [k.replace(/_ref$/, "").replace(/_/g, " "), h("a", { href: o[k], rel: "noopener" }, o[k].split("/").slice(-1)[0])])],
          raw: o, source: `${SOURCE}authorities/current/authority-object-0001.json`, report: { status: o.status, authority_status: o.authority_status }
        })
      },
      sealEntry(seal, "public/seals/seal_9c1568bb9ef7423283ca56ecdb7dc278.json"),
      sealEntry(genesis, "public/genesis/SEAL-0001.json"),
      ...(ledger.json.events || []).map((e) => ({
        id: e.event_id, kind: "ledger event", title: e.event_id, summary: `Ledger event · ${e.event_type} · by ${e.issued_by}`, search: JSON.stringify(e),
        view: () => ({
          verdict: { kicker: "Ledger event", word: String(e.event_type).split(".").pop().replace(/_/g, " ").toUpperCase(), tone: "self", line: `Recorded by ${e.issued_by}. The ledger is a chain: each event names the hash of the one before it.` },
          facts: [["Event", h("span", { class: "mono" }, e.event_id)], ["Type", e.event_type], ["Issued by", e.issued_by], ["Issued", when(e.issued_at, ui)],
            ["Event hash", h("span", { class: "mono" }, e.event_hash)], ["Payload hash", h("span", { class: "mono" }, e.payload_hash)], ["Previous hash", e.previous_hash === null ? "none: this is the first event" : h("span", { class: "mono" }, e.previous_hash)]],
          related: e.payload && e.payload.seal ? [{ label: `Open ${e.payload.seal.seal_id}`, href: `#id=${encodeURIComponent(e.payload.seal.seal_id)}` }] : [],
          raw: e, source: `${SOURCE}authority-ledger.json`, report: { event_type: e.event_type }
        })
      }))
    ];
    ui.catalog({ controls, entries, label: "Search the authority records", placeholder: "Search by id, holder or scope" });
    controls.append(ui.note("Current authority object: ", h("a", { href: `#id=${encodeURIComponent(a.authority_id)}` }, a.authority_id), ". ", String(entries.length), " records are published here."));
  }
});
