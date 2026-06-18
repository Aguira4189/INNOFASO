import { useMemo } from "react";
import { usePoints } from "../context/PointsContext";
import { parseFrDate } from "../map/labParser.js";

/**
 * Construit l'historique RÉEL par zone à partir des bulletins d'analyse
 * importés (fileEntries + fileResults issus de usePersistedFiles).
 *
 * Principe : chaque bulletin importé est un relevé réel et daté. Pour
 * chaque zone, on prend — pour chaque bulletin — la valeur UFC max parmi
 * les points de la zone présents dans ce bulletin (même logique que le
 * statut affiché sur la Cartographie). Les bulletins sont triés par date
 * réelle (extraite du document), pas par ordre d'import.
 *
 * Retourne : { [zoneMapId]: [{ ufc, date, dateLabel, weekNum, reportRef, fileId, fileName }] }
 * triés du plus ancien au plus récent.
 */
export function useBulletinHistory(fileEntries, fileResults) {
  const { pointsByZone } = usePoints();

  // pointId -> zoneMapId
  const zoneByPoint = useMemo(() => {
    const m = {};
    Object.entries(pointsByZone || {}).forEach(([zoneMapId, pts]) => {
      pts.forEach((p) => { m[p.id] = zoneMapId; });
    });
    return m;
  }, [pointsByZone]);

  return useMemo(() => {
    const bulletins = (fileEntries || [])
      .map((f) => ({
        fileId: f.id,
        fileName: f.name,
        date: parseFrDate(f.date),
        dateLabel: f.date ? f.date.slice(0, 5) : "—", // "JJ/MM"
        dateFull: f.date || "",
        weekNum: f.weekNum,
        reportRef: f.reportRef,
        results: (fileResults && fileResults[f.id]) || [],
      }))
      // Tri chronologique réel ; les bulletins sans date reconnue passent en premier
      .sort((a, b) => {
        if (a.date && b.date) return a.date - b.date;
        if (a.date) return 1;
        if (b.date) return -1;
        return Number(a.fileId) - Number(b.fileId);
      });

    const out = {};
    bulletins.forEach((b) => {
      const perZoneMax = {};
      b.results.forEach((r) => {
        if (r.numericValue === null || r.numericValue === undefined) return;
        const zoneMapId = zoneByPoint[r.pointId];
        if (!zoneMapId) return;
        if (perZoneMax[zoneMapId] === undefined || r.numericValue > perZoneMax[zoneMapId]) {
          perZoneMax[zoneMapId] = r.numericValue;
        }
      });
      Object.entries(perZoneMax).forEach(([zoneMapId, ufc]) => {
        if (!out[zoneMapId]) out[zoneMapId] = [];
        out[zoneMapId].push({
          ufc,
          date: b.date,
          dateLabel: b.dateLabel,
          dateFull: b.dateFull,
          weekNum: b.weekNum,
          reportRef: b.reportRef,
          fileId: b.fileId,
          fileName: b.fileName,
        });
      });
    });
    return out;
  }, [fileEntries, fileResults, zoneByPoint]);
}
