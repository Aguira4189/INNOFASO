import { useState, useMemo, useEffect } from "react";
import { useComputedZones } from "../hooks/useComputedZones";
import { useBulletinHistory } from "../hooks/useBulletinHistory";
import { usePersistedFiles } from "../map/usePersistedFiles.js";
import TrendChart from "../components/TrendChart";
import Icon from "../components/Icon";

const TABS = ["7j", "30j", "90j"];
// Le tableau et le CSV affichent toujours TOUT l'historique réel disponible.
// Le graphique, lui, se limite aux N derniers relevés réels selon l'onglet
// choisi (pas de données inventées pour "remplir" la période).
const TAB_COUNT = { "7j": 7, "30j": 30, "90j": 90 };

function statusOf(ufc, seuil) {
  if (ufc >= seuil)        return "critical";
  if (ufc >= seuil * 0.8)  return "warning";
  return "ok";
}

const STATUS_LABEL = { critical: "Critique", warning: "Surveillance", ok: "Conforme" };

function StatBox({ label, value, unit, colorClass }) {
  return (
    <div className="history-stat">
      <div className="history-stat-label">{label}</div>
      <div className={`history-stat-value${colorClass ? " " + colorClass : ""}`}>
        {value}
        {unit && <span className="hstat-unit"> {unit}</span>}
      </div>
    </div>
  );
}

export default function HistoryPage() {
  const { computedZones: zones, loading } = useComputedZones();
  const { fileEntries, fileResults, hydrated } = usePersistedFiles();
  const historyByZone = useBulletinHistory(fileEntries, fileResults);

  const [selectedId, setSelectedId] = useState(null);
  const [tab, setTab] = useState("7j");

  useEffect(() => {
    if (zones.length && !selectedId) setSelectedId(zones[0].id);
  }, [zones, selectedId]);

  const zone = useMemo(() => zones.find((z) => z.id === selectedId) || zones[0] || null, [zones, selectedId]);

  // Historique RÉEL de la zone sélectionnée, construit à partir des bulletins importés
  const fullHistory = zone ? (historyByZone[zone.mapId] || []) : [];
  // Sous-ensemble affiché dans le graphique selon l'onglet (derniers N relevés réels)
  const chartHistory = useMemo(() => fullHistory.slice(-TAB_COUNT[tab]), [fullHistory, tab]);
  const ufcValues    = useMemo(() => chartHistory.map((h) => h.ufc), [chartHistory]);
  const chartLabels  = useMemo(() => chartHistory.map((h) => h.dateLabel), [chartHistory]);

  // Seuil le plus restrictif de la zone (min des seuils de types présents)
  const seuil = zone?.worstSeuil ?? zone?.seuil ?? 50;

  const stats = useMemo(() => {
    if (!ufcValues.length) return null;
    const avg   = Math.round(ufcValues.reduce((s, v) => s + v, 0) / ufcValues.length);
    const max   = Math.max(...ufcValues);
    const min   = Math.min(...ufcValues);
    const trend = ufcValues.length >= 2 ? ufcValues[ufcValues.length - 1] - ufcValues[0] : 0;
    return { avg, max, min, trend };
  }, [ufcValues]);

  const handleExportCSV = () => {
    if (!zone || !fullHistory.length) return;
    const headers = ["Date", "Semaine", "N° Bulletin", "UFC/cm²", "Seuil", "Statut", "Marge"];
    const rows = fullHistory.map((h) => {
      const st    = statusOf(h.ufc, seuil);
      const marge = seuil - h.ufc;
      return [h.dateFull || h.dateLabel, h.weekNum || "—", h.reportRef || "—", h.ufc, seuil, STATUS_LABEL[st], (marge > 0 ? "+" : "") + marge];
    });
    const csv  = [headers, ...rows].map(r => r.join(",")).join("\n");
    const blob = new Blob(["﻿" + csv], { type: "text/csv;charset=utf-8;" });
    const url  = URL.createObjectURL(blob);
    const a    = document.createElement("a");
    a.href     = url;
    a.download = `innofaso_${zone.label.replace(/\s+/g, "_")}_historique.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  if (loading || !hydrated) return (
    <div className="dash-loading">
      <div className="spinner" />
      Chargement de l'historique…
    </div>
  );

  return (
    <div className="history-page">
      <div className="history-page-header">
        <div>
          <div className="page-title">Historique des contrôles</div>
          <div className="page-sub">
            Évolution réelle des niveaux UFC/cm² par zone, basée sur les bulletins importés
            {fullHistory.length > 0 ? ` · ${fullHistory.length} relevé${fullHistory.length > 1 ? "s" : ""} réel${fullHistory.length > 1 ? "s" : ""}` : ""}
          </div>
        </div>
        <button className="history-export-btn" onClick={handleExportCSV} disabled={!zone || !fullHistory.length}>
          <Icon name="download" size={14} strokeWidth={2} />
          Exporter CSV
        </button>
      </div>

      {/* Sélecteur + Onglets */}
      <div className="history-controls">
        <select
          className="history-zone-select"
          value={zone?.id || ""}
          onChange={(e) => setSelectedId(e.target.value)}
        >
          <option value="" disabled>— Sélectionner une zone —</option>
          {zones.map((z) => (
            <option key={z.id} value={z.id}>{z.label}</option>
          ))}
        </select>

        <div className="tab-group">
          {TABS.map((t) => (
            <button
              key={t}
              className={`tab-btn${tab === t ? " active" : ""}`}
              onClick={() => setTab(t)}
            >
              {t}
            </button>
          ))}
        </div>
      </div>

      {!zone ? (
        <div className="dash-loading">Aucune zone disponible.</div>
      ) : fullHistory.length === 0 ? (
        <div className="panel" style={{ padding: "44px 24px", textAlign: "center" }}>
          <div style={{ fontSize: 14, fontWeight: 800, color: "var(--txt)", marginBottom: 8 }}>
            Aucun bulletin importé pour « {zone.label} »
          </div>
          <div style={{ fontSize: 12.5, color: "var(--txt3)", lineHeight: 1.7, maxWidth: 460, margin: "0 auto" }}>
            L'historique affiche désormais uniquement les vraies données issues des bulletins
            d'analyse (entérobactéries) importés depuis la Cartographie. Importez un bulletin
            couvrant un ou plusieurs points de cette zone pour voir apparaître son évolution ici.
          </div>
        </div>
      ) : (
        <>
          {/* Stats */}
          <div className="history-stats">
            <StatBox
              label="Moyenne"
              value={stats?.avg ?? "—"}
              unit="UFC/cm²"
              colorClass={stats?.avg >= seuil ? "red" : stats?.avg >= seuil * 0.8 ? "orange" : ""}
            />
            <StatBox
              label="Maximum"
              value={stats?.max ?? "—"}
              unit="UFC/cm²"
              colorClass={stats?.max >= seuil ? "red" : ""}
            />
            <StatBox
              label="Minimum"
              value={stats?.min ?? "—"}
              unit="UFC/cm²"
              colorClass=""
            />
            <StatBox
              label="Tendance"
              value={stats
                ? (stats.trend > 0 ? "+" : stats.trend < 0 ? "-" : "") + Math.abs(stats.trend)
                : "—"}
              unit="UFC/cm²"
              colorClass={stats?.trend > 0 ? "red" : stats?.trend < 0 ? "green" : ""}
            />
          </div>

          {/* Graphique */}
          <div className="panel history-chart-panel">
            <div className="panel-header">{zone.label} — Évolution UFC/cm² (relevés réels)</div>
            <div className="history-chart-wrap">
              <TrendChart history={ufcValues} labels={chartLabels} tab={tab} seuil={seuil} />
            </div>
          </div>

          {/* Tableau */}
          <div className="panel">
            <div className="panel-header">
              Bulletins importés ({fullHistory.length})
              <span className="panel-header-sub">Seuil : {seuil} UFC/cm²</span>
            </div>
            <div className="history-table-wrap">
              <table className="history-table">
                <thead>
                  <tr>
                    <th>Date</th>
                    <th>Semaine</th>
                    <th>UFC/cm²</th>
                    <th>Seuil</th>
                    <th>Statut</th>
                    <th>Marge</th>
                  </tr>
                </thead>
                <tbody>
                  {fullHistory.map((h, i) => {
                    const st    = statusOf(h.ufc, seuil);
                    const marge = seuil - h.ufc;
                    return (
                      <tr key={`${h.fileId}-${i}`} className={i % 2 === 0 ? "row-even" : ""}>
                        <td className="td-date">{h.dateFull || h.dateLabel}</td>
                        <td className="mono txt3">{h.weekNum || "—"}</td>
                        <td className={`mono ${st === "critical" ? "red" : st === "warning" ? "orange" : ""}`}>
                          {h.ufc}
                        </td>
                        <td className="mono txt3">{seuil}</td>
                        <td><span className={`status-badge ${st}`}>{STATUS_LABEL[st]}</span></td>
                        <td className={`mono ${marge < 0 ? "red" : marge < seuil * 0.2 ? "orange" : "green"}`}>
                          {marge > 0 ? "+" : ""}{marge}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
