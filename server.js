const express = require('express');
const cors = require('cors');
const path = require('path');
const {
  initDatabase,
  getAllGrainTypes,
  getGrainTypeById,
  getAllParams,
  getParamById,
  createParam,
  updateParam,
  deleteParam,
  getAllSnapshots,
  getSnapshotById,
  createSnapshot,
  deleteSnapshot,
  createProcessingRecord,
  getAllProcessingRecords,
  getFinenessAnalysisByGrain,
  createFinenessAnalysis,
  getFinenessCurveData,
  getHistoricalFinenessData
} = require('./database');

const app = express();
const PORT = 3002;

app.use(cors());
app.use(express.json({ limit: '10mb' }));
app.use(express.static(path.join(__dirname, 'public')));

app.get('/api/grains', async (req, res) => {
  try {
    const grains = await getAllGrainTypes();
    res.json(grains);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.get('/api/grains/:id', async (req, res) => {
  try {
    const grain = await getGrainTypeById(req.params.id);
    if (!grain) {
      return res.status(404).json({ error: '粮食种类不存在' });
    }
    res.json(grain);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.get('/api/params', async (req, res) => {
  try {
    const params = await getAllParams();
    res.json(params);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.get('/api/params/:id', async (req, res) => {
  try {
    const param = await getParamById(req.params.id);
    if (!param) {
      return res.status(404).json({ error: '参数不存在' });
    }
    res.json(param);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.post('/api/params', async (req, res) => {
  try {
    const result = await createParam(req.body);
    res.status(201).json(result);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.put('/api/params/:id', async (req, res) => {
  try {
    const result = await updateParam(req.params.id, req.body);
    res.json(result);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.delete('/api/params/:id', async (req, res) => {
  try {
    const result = await deleteParam(req.params.id);
    res.json(result);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.get('/api/snapshots', async (req, res) => {
  try {
    const snapshots = await getAllSnapshots();
    res.json(snapshots);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.post('/api/snapshots', async (req, res) => {
  try {
    const result = await createSnapshot(req.body);
    res.status(201).json(result);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.get('/api/snapshots/:id', async (req, res) => {
  try {
    const snapshot = await getSnapshotById(req.params.id);
    if (!snapshot) {
      return res.status(404).json({ error: '快照不存在' });
    }
    res.json(snapshot);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.delete('/api/snapshots/:id', async (req, res) => {
  try {
    const result = await deleteSnapshot(req.params.id);
    res.json(result);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.get('/api/processing-records', async (req, res) => {
  try {
    const records = await getAllProcessingRecords();
    res.json(records);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.post('/api/processing-records', async (req, res) => {
  try {
    const result = await createProcessingRecord(req.body);
    res.status(201).json(result);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.get('/api/fineness-analysis', async (req, res) => {
  try {
    const grainTypeId = req.query.grain_type_id || null;
    const analysis = await getFinenessAnalysisByGrain(grainTypeId);
    res.json(analysis);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.post('/api/fineness-analysis', async (req, res) => {
  try {
    const result = await createFinenessAnalysis(req.body);
    res.status(201).json(result);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.get('/api/fineness-curve', async (req, res) => {
  try {
    const grainTypeId = req.query.grain_type_id || null;
    const gapMin = req.query.min_gap ? parseFloat(req.query.min_gap) : null;
    const gapMax = req.query.max_gap ? parseFloat(req.query.max_gap) : null;
    const gapRange = (gapMin && gapMax) ? { min: gapMin, max: gapMax } : null;
    
    const curveData = await getFinenessCurveData(grainTypeId, gapRange);
    res.json(curveData);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.get('/api/historical-fineness', async (req, res) => {
  try {
    const limit = req.query.limit ? parseInt(req.query.limit) : 50;
    const data = await getHistoricalFinenessData(limit);
    res.json(data);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.get('/api/process-metrics', async (req, res) => {
  try {
    const gap = parseFloat(req.query.gap) || 2.0;
    const speed = parseFloat(req.query.speed) || 30;
    const friction = parseFloat(req.query.friction) || 0.6;
    const shear = parseFloat(req.query.shear) || 1.5;
    const wear = parseFloat(req.query.wear) || 0;

    const gapNorm = (gap - 0.5) / (5.0 - 0.5);
    const gapEfficiency = Math.max(0.1, 1 - gapNorm * 0.8);
    
    const wearRatio = wear / 10000;
    const grooveDepthFactor = Math.max(0.3, 1 - wearRatio * 0.7);
    const sharpnessFactor = Math.max(0.5, 1 - wearRatio * 0.5);
    const wearFactor = grooveDepthFactor * sharpnessFactor;
    
    const shearRate = 1.0 * (speed / 30) * shear * gapEfficiency * wearFactor;
    const frictionForce = 10.0 * friction * sharpnessFactor;
    const crushingForce = shearRate + frictionForce;
    
    const expectedFineness = 50 * gapEfficiency * wearFactor;
    const expectedYield = 85 * wearFactor;

    const d50Estimate = (100 - expectedFineness) / 15;
    
    res.json({
      gap: gap,
      gapEfficiency: gapEfficiency,
      wearFactor: wearFactor,
      grooveDepthFactor: grooveDepthFactor,
      sharpnessFactor: sharpnessFactor,
      shearRate: shearRate,
      frictionForce: frictionForce,
      crushingForce: crushingForce,
      expectedFineness: expectedFineness,
      expectedYield: expectedYield,
      estimatedD50: d50Estimate
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.get('/', (req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'index.html'));
});

initDatabase().then(() => {
  app.listen(PORT, () => {
    console.log(`石碾粉碎模拟器运行在 http://localhost:${PORT}`);
  });
}).catch(err => {
  console.error('数据库初始化失败:', err);
});
