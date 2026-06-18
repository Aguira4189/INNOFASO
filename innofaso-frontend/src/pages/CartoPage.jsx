import { useState } from "react";
import { useComputedZones } from "../hooks/useComputedZones";
import { usePoints } from "../context/PointsContext";
import { usePersistedFiles } from "../map/usePersistedFiles.js";
import { useAuth } from "../context/AuthContext";
import FactoryMap from "../map/FactoryMap.jsx";
import MapSidebar from "../map/MapSidebar.jsx";
import FileSidebar from "../map/FileSidebar.jsx";
import TopBar from "../map/UploadPanel.jsx";

export default function CartoPage() {
  const { pointsByZone } = usePoints();
  const { activeResults, addFile, removeFile, clearAll, fileEntries, activeFileId, setActiveFileId, hydrated } = usePersistedFiles();
  const { computedZones } = useComputedZones(activeResults);
  const { user } = useAuth();

  const [selectedZone, setSelectedZone] = useState(null);
  const [selectedPoint, setSelectedPoint] = useState(null);
  const [isLoading, setIsLoading] = useState(false);

  const backendZones = computedZones.map(z => ({
    id: z.id, mapId: z.mapId, status: z.status, ufc: z.ufc,
    seuil: z.seuil, label: z.label, hasData: z.hasData,
  }));

  const activeBackendZone = selectedZone
    ? backendZones.find(bz => bz.mapId === selectedZone.id)
    : undefined;

  const activeFile = fileEntries.find(f => f.id === activeFileId);

  const handleFileUpload = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    
    // Vérifier si l'utilisateur est connecté en tant qu'administrateur
    if (!user) {
      alert('Vous devez être connecté en tant qu\'administrateur pour importer des fichiers.');
      return;
    }
    
    setIsLoading(true);
    try {
      const { parseFile } = await import('../map/labParser.js');
      const results = await parseFile(file);
      addFile(results, file.name);
      
      // Synchroniser avec le backend pour mettre à jour le dashboard
      try {
        const { labResultsAPI } = await import('../services/api.js');
        await labResultsAPI.import(Array.from(results));
        // Rafraîchir les données du dashboard
        window.location.reload();
      } catch (syncErr) {
        console.error('Erreur de synchronisation avec le backend:', syncErr);
        // Ne pas bloquer l'importation si la synchronisation échoue
      }
    } catch (err) {
      console.error('Error parsing file:', err);
      alert('Erreur lors de l\'analyse du fichier');
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', height: '100%', overflow: 'hidden', fontFamily: 'Inter, Arial, sans-serif' }}>
      <TopBar activeFile={activeFile} />
      <div style={{ display: 'flex', flex: 1, overflow: 'hidden' }}>
        <FileSidebar
          files={fileEntries}
          activeFileId={activeFileId}
          onSelectFile={setActiveFileId}
          onRemoveFile={removeFile}
          onClearAll={clearAll}
          onUpload={() => document.getElementById('file-input')?.click()}
          isLoading={isLoading}
        />
        <input
          id="file-input"
          type="file"
          accept=".docx,.csv,.xlsx,.xls"
          style={{ display: 'none' }}
          onChange={handleFileUpload}
        />
        <div style={{ flex: '1 1 auto', minWidth: 0, position: 'relative', overflow: 'hidden', transition: 'width 0.18s ease' }}>
          <FactoryMap
            results={activeResults}
            backendZones={backendZones}
            dynamicPoints={pointsByZone}
            selectedZone={selectedZone}
            onSelectZone={zone => { setSelectedZone(zone); setSelectedPoint(null); }}
            onSelectPoint={(pt, zone) => { setSelectedZone(zone); setSelectedPoint(pt); }}
          />
        </div>
        {selectedZone && (
          <MapSidebar
            zone={selectedZone}
            point={selectedPoint}
            results={activeResults}
            backendZone={activeBackendZone}
            onClose={() => { setSelectedZone(null); setSelectedPoint(null); }}
            onSelectPoint={setSelectedPoint}
            onBackToZone={() => setSelectedPoint(null)}
          />
        )}
      </div>
    </div>
  );
}
