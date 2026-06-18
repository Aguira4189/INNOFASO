import { createContext, useContext, useState, useEffect } from "react";
import { pointsAPI } from "../services/api";
import { ZONES } from "../map/factoryData.js";

function toFrontend(p) {
  return {
    id:          p.id,
    zoneMapId:   p.zone_map_id,
    label:       p.label,
    x:           Number(p.x),
    y:           Number(p.y),
    pointType:   p.point_type,
    description: p.description,
    ufc:         p.ufc !== null && p.ufc !== undefined ? Number(p.ufc) : null,
  };
}

// Build fallback points from static factoryData.ts
function buildFallbackPoints() {
  const pts = [];
  ZONES.forEach(zone => {
    zone.points.forEach(p => {
      pts.push({
        id: p.id,
        zone_map_id: zone.id,
        label: p.label,
        x: p.x,
        y: p.y,
        point_type: p.pointType,
        description: p.description,
        ufc: p.ufc ?? null,
      });
    });
  });
  return pts;
}

const FALLBACK_POINTS = buildFallbackPoints();

const PointsContext = createContext(null);

export function PointsProvider({ children }) {
  const [points,  setPoints]  = useState(FALLBACK_POINTS.map(toFrontend));
  const [loading, setLoading] = useState(false);

  useEffect(() => { load(); }, []);

  const load = async () => {
    setLoading(true);
    try {
      const data = await pointsAPI.getAll();
      if (data && data.length > 0) {
        setPoints(data.map(toFrontend));
      }
    } catch {
      // Fallback to static points already set as initial state
      console.info("📡 Points: Backend indisponible — utilisation des données statiques");
    } finally {
      setLoading(false);
    }
  };

  // Record<zoneMapId, SamplingPoint[]> — format attendu par FactoryMap
  const pointsByZone = points.reduce((acc, p) => {
    const { zoneMapId, ...pt } = p;
    if (!acc[zoneMapId]) acc[zoneMapId] = [];
    acc[zoneMapId].push(pt);
    return acc;
  }, {});

  // Record<zoneMapId, number|null> — UFC max par zone
  const ufcByZone = Object.fromEntries(
    Object.entries(pointsByZone).map(([zoneId, pts]) => {
      const measured = pts.filter(p => p.ufc !== null).map(p => p.ufc);
      return [zoneId, measured.length > 0 ? Math.max(...measured) : null];
    })
  );

  const addPoint = async (data) => {
    try {
      const created = await pointsAPI.create(data);
      setPoints(prev => [...prev, toFrontend(created)]);
    } catch {
      // Fallback: add locally
      const fakeCreated = { id: `local_${Date.now()}`, ...data };
      setPoints(prev => [...prev, toFrontend(fakeCreated)]);
    }
  };

  const updatePoint = async (id, data) => {
    try {
      const updated = await pointsAPI.update(id, data);
      setPoints(prev => prev.map(p => p.id === id ? toFrontend(updated) : p));
    } catch {
      // Fallback: update locally
      setPoints(prev => prev.map(p => p.id === id ? { ...p, ...data } : p));
    }
  };

  const deletePoint = async (id) => {
    try {
      await pointsAPI.remove(id);
    } catch { /* ignore */ }
    setPoints(prev => prev.filter(p => p.id !== id));
  };

  return (
    <PointsContext.Provider value={{ points, pointsByZone, ufcByZone, addPoint, updatePoint, deletePoint, loading, reload: load }}>
      {children}
    </PointsContext.Provider>
  );
}

export function usePoints() {
  return useContext(PointsContext);
}