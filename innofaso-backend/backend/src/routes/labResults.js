const express = require("express");
const db      = require("../db");

const router = express.Router();

// POST /api/lab-results/import
// Import lab results from uploaded files and update points in the database
router.post("/import", async (req, res) => {
  const { results } = req.body;
  
  if (!Array.isArray(results)) {
    return res.status(400).json({ error: "Résultats invalides" });
  }

  try {
    // Update each point with the new UFC value from the lab results
    for (const result of results) {
      const { pointId, ufc } = result;
      
      if (!pointId || ufc === undefined || ufc === null) {
        continue;
      }

      // Update the point's UFC value in the database
      await db.query(
        `UPDATE points SET ufc = ? WHERE id = ?`,
        [ufc, pointId]
      );
    }

    res.json({ 
      message: "Résultats importés avec succès",
      count: results.length 
    });
  } catch (err) {
    console.error("Lab results import error:", err);
    res.status(500).json({ error: "Erreur lors de l'import des résultats" });
  }
});

module.exports = router;
