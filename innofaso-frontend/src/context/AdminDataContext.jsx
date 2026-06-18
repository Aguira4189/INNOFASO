// src/context/AdminDataContext.jsx  — VERSION BACKEND + FALLBACK STATIC
import { createContext, useContext, useState, useEffect } from "react";
import { zonesAPI, settingsAPI } from "../services/api";

// Fallback static data for when backend is not available
const FALLBACK_ZONES = [
  { id: 1,  mapId: 'stockage_pf',        label: 'Stockage Produits Finis',  status: 'ok',      ufc: 0,  seuil: 500, responsible: 'Koné Ibrahim',     last_check: new Date().toLocaleDateString('fr-FR'), next_check: '—', alert_cls: 'good', alert_title: 'Zone conforme',  alert_desc: 'Niveaux dans les limites acceptables' },
  { id: 2,  mapId: 'conditionnement',    label: 'Conditionnement',           status: 'critical', ufc: 13, seuil: 10,  responsible: 'Sawadogo Marie',    last_check: new Date().toLocaleDateString('fr-FR'), next_check: '—', alert_cls: 'crit', alert_title: 'Action requise', alert_desc: 'Niveau critique – Action corrective immédiate obligatoire' },
  { id: 3,  mapId: 'melange',            label: 'Mélange',                   status: 'warning',  ufc: 0,  seuil: 10,  responsible: 'Traoré Amina',      last_check: new Date().toLocaleDateString('fr-FR'), next_check: '—', alert_cls: 'warn', alert_title: 'Surveillance requise', alert_desc: "Niveau d'attention – Renforcer la fréquence des contrôles" },
  { id: 4,  mapId: 'premix',             label: 'Pré-Mélange',               status: 'warning',  ufc: 0,  seuil: 10,  responsible: 'Ouédraogo Paul',    last_check: new Date().toLocaleDateString('fr-FR'), next_check: '—', alert_cls: 'warn', alert_title: 'Surveillance requise', alert_desc: "Niveau d'attention – Renforcer la fréquence des contrôles" },
  { id: 5,  mapId: 'pesage',             label: 'Pesage poudres',            status: 'critical', ufc: 11, seuil: 10,  responsible: 'Compaoré Jean',     last_check: new Date().toLocaleDateString('fr-FR'), next_check: '—', alert_cls: 'crit', alert_title: 'Action requise', alert_desc: 'Niveau critique – Action corrective immédiate obligatoire' },
  { id: 6,  mapId: 'huile',              label: 'Huile et pesage S+A+H',     status: 'ok',      ufc: 0,  seuil: 10,  responsible: 'Non assigné',       last_check: new Date().toLocaleDateString('fr-FR'), next_check: '—', alert_cls: 'good', alert_title: 'Zone conforme',  alert_desc: 'Niveaux dans les limites acceptables' },
  { id: 7,  mapId: 'sas_poudres',        label: 'SAS poudres',               status: 'warning',  ufc: 0,  seuil: 100, responsible: 'Non assigné',       last_check: new Date().toLocaleDateString('fr-FR'), next_check: '—', alert_cls: 'warn', alert_title: 'Surveillance requise', alert_desc: "Niveau d'attention – Renforcer la fréquence des contrôles" },
  { id: 8,  mapId: 'matieres_premieres', label: 'Matières Premières',        status: 'ok',      ufc: 0,  seuil: 500, responsible: 'Non assigné',       last_check: new Date().toLocaleDateString('fr-FR'), next_check: '—', alert_cls: 'good', alert_title: 'Zone conforme',  alert_desc: 'Niveaux dans les limites acceptables' },
  { id: 9,  mapId: 'laverie',            label: 'Laverie + buanderie',       status: 'ok',      ufc: 0,  seuil: 500, responsible: 'Non assigné',       last_check: new Date().toLocaleDateString('fr-FR'), next_check: '—', alert_cls: 'good', alert_title: 'Zone conforme',  alert_desc: 'Niveaux dans les limites acceptables' },
  { id: 10, mapId: 'vestiaire_laverie',  label: 'Vestiaire Laverie',         status: 'ok',      ufc: 0,  seuil: 500, responsible: 'Non assigné',       last_check: new Date().toLocaleDateString('fr-FR'), next_check: '—', alert_cls: 'good', alert_title: 'Zone conforme',  alert_desc: 'Niveaux dans les limites acceptables' },
  { id: 11, mapId: 'vestiaires_h',       label: 'Vestiaires H',              status: 'ok',      ufc: 0,  seuil: 500, responsible: 'Non assigné',       last_check: new Date().toLocaleDateString('fr-FR'), next_check: '—', alert_cls: 'good', alert_title: 'Zone conforme',  alert_desc: 'Niveaux dans les limites acceptables' },
  { id: 12, mapId: 'vestiaires_visiteur',label: 'Vestiaires Visiteur',       status: 'ok',      ufc: 0,  seuil: 500, responsible: 'Non assigné',       last_check: new Date().toLocaleDateString('fr-FR'), next_check: '—', alert_cls: 'good', alert_title: 'Zone conforme',  alert_desc: 'Niveaux dans les limites acceptables' },
  { id: 13, mapId: 'vestiaires_f',       label: 'Vestiaires F',              status: 'ok',      ufc: 0,  seuil: 500, responsible: 'Non assigné',       last_check: new Date().toLocaleDateString('fr-FR'), next_check: '—', alert_cls: 'good', alert_title: 'Zone conforme',  alert_desc: 'Niveaux dans les limites acceptables' },
];

const FALLBACK_THRESHOLDS = { critical: 50, warning: 40 };
const FALLBACK_SITE_INFO = {
  name: "Usine Plumpy'Nut La Grâce",
  city: "Ouagadougou",
  country: "Burkina Faso",
  contact: "contact@innofaso.bf",
  phone: "+226 00 00 00 00",
};

const AdminDataContext = createContext(null);

export function AdminDataProvider({ children }) {
  const [zones,      setZones]        = useState(FALLBACK_ZONES);
  const [thresholds, setThresholdsSt]  = useState(FALLBACK_THRESHOLDS);
  const [siteInfo,   setSiteInfoSt]    = useState(FALLBACK_SITE_INFO);
  const [loading,    setLoading]       = useState(false);
  const [error,      setError]         = useState(null);

  // ── Load everything on mount ──
  useEffect(() => {
    loadAll();
  }, []);

  const loadAll = async () => {
    setLoading(true);
    setError(null);
    try {
      const [z, t, s] = await Promise.all([
        zonesAPI.getAll().catch(() => null),
        settingsAPI.getThresholds().catch(() => null),
        settingsAPI.getSiteInfo().catch(() => null),
      ]);
      if (z) setZones(z);
      if (t) setThresholdsSt(t);
      if (s) setSiteInfoSt(s);
    } catch (err) {
      // Fallback to static data already set as initial state
      console.info("📡 Backend indisponible — utilisation des données statiques de démonstration");
    } finally {
      setLoading(false);
    }
  };

  // ── ZONES ──
  const addZone = async (zone) => {
    try {
      const created = await zonesAPI.create(zone);
      setZones((prev) => [...prev, created]);
      return created;
    } catch {
      throw new Error("Backend indisponible — impossible d'ajouter une zone");
    }
  };

  const updateZone = async (id, patch) => {
    const existing = zones.find((z) => z.id === id);
    const merged   = { ...existing, ...patch };
    try {
      const updated = await zonesAPI.update(id, {
        label: merged.label,
        ufc: merged.ufc,
        seuil: merged.seuil,
        responsible: merged.responsible,
        lastCheck: merged.lastCheck,
        nextCheck: merged.nextCheck,
      });
      setZones((prev) => prev.map((z) => (z.id === id ? updated : z)));
      return updated;
    } catch {
      // Fallback: update local state anyway
      setZones((prev) => prev.map((z) => (z.id === id ? merged : z)));
      return merged;
    }
  };

  const deleteZone = async (id) => {
    try {
      await zonesAPI.remove(id);
    } catch { /* ignore */ }
    setZones((prev) => prev.filter((z) => z.id !== id));
  };

  // ── THRESHOLDS ──
  const setThresholds = async (data) => {
    try {
      const updated = await settingsAPI.setThresholds(data);
      setThresholdsSt(updated);
      const refreshed = await zonesAPI.getAll();
      setZones(refreshed);
      return updated;
    } catch {
      setThresholdsSt(data);
      return data;
    }
  };

  // ── SITE INFO ──
  const setSiteInfo = async (data) => {
    try {
      await settingsAPI.setSiteInfo(data);
    } catch { /* ignore */ }
    setSiteInfoSt(data);
  };

  return (
    <AdminDataContext.Provider value={{
      zones, addZone, updateZone, deleteZone,
      thresholds, setThresholds,
      siteInfo, setSiteInfo,
      loading, error, reload: loadAll,
    }}>
      {children}
    </AdminDataContext.Provider>
  );
}

export function useAdminData() {
  return useContext(AdminDataContext);
}