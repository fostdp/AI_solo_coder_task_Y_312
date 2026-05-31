const sqlite3 = require('sqlite3').verbose();
const path = require('path');

const dbPath = path.join(__dirname, 'stone_mill.db');
const db = new sqlite3.Database(dbPath);

function initDatabase() {
  return new Promise((resolve, reject) => {
    db.serialize(() => {
      db.run(`CREATE TABLE IF NOT EXISTS grain_types (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        name TEXT NOT NULL,
        ancient_name TEXT,
        hardness REAL DEFAULT 1.0,
        moisture_content REAL DEFAULT 0.15,
        oil_content REAL DEFAULT 0.02,
        protein_content REAL DEFAULT 0.12,
        typical_fineness REAL DEFAULT 50,
        description TEXT,
        origin TEXT,
        era TEXT,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP
      )`);

      db.run(`CREATE TABLE IF NOT EXISTS process_params (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        name TEXT NOT NULL,
        grain_type_id INTEGER,
        gap REAL NOT NULL,
        speed REAL NOT NULL,
        friction_coeff REAL NOT NULL,
        shear_factor REAL NOT NULL,
        description TEXT,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (grain_type_id) REFERENCES grain_types(id)
      )`);

      db.run(`CREATE TABLE IF NOT EXISTS powder_snapshots (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        param_id INTEGER,
        grain_type_id INTEGER,
        gap REAL,
        wheel_wear REAL,
        fineness REAL NOT NULL,
        yield_rate REAL NOT NULL,
        grain_count INTEGER NOT NULL,
        powder_count INTEGER NOT NULL,
        powder_data TEXT NOT NULL,
        size_distribution TEXT,
        gap_size_distribution TEXT,
        sieve_analysis TEXT,
        statistics TEXT,
        gap_metrics TEXT,
        fineness_curve TEXT,
        process_duration REAL,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (param_id) REFERENCES process_params(id),
        FOREIGN KEY (grain_type_id) REFERENCES grain_types(id)
      )`);

      db.run(`CREATE TABLE IF NOT EXISTS processing_records (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        grain_type_id INTEGER,
        param_id INTEGER,
        snapshot_id INTEGER,
        input_weight REAL,
        output_weight REAL,
        actual_yield REAL,
        avg_fineness REAL,
        duration REAL,
        start_time DATETIME,
        end_time DATETIME,
        operator TEXT,
        notes TEXT,
        quality_rating INTEGER,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (grain_type_id) REFERENCES grain_types(id),
        FOREIGN KEY (param_id) REFERENCES process_params(id),
        FOREIGN KEY (snapshot_id) REFERENCES powder_snapshots(id)
      )`);

      db.run(`CREATE TABLE IF NOT EXISTS fineness_analysis (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        grain_type_id INTEGER,
        gap REAL,
        speed REAL,
        target_fineness REAL,
        measured_fineness REAL,
        deviation REAL,
        sieve_data TEXT,
        analysis_report TEXT,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (grain_type_id) REFERENCES grain_types(id)
      )`);

      db.run(`ALTER TABLE powder_snapshots ADD COLUMN IF NOT EXISTS grain_type_id INTEGER`, () => {});
      db.run(`ALTER TABLE powder_snapshots ADD COLUMN IF NOT EXISTS gap REAL`, () => {});
      db.run(`ALTER TABLE powder_snapshots ADD COLUMN IF NOT EXISTS wheel_wear REAL`, () => {});
      db.run(`ALTER TABLE powder_snapshots ADD COLUMN IF NOT EXISTS powder_count INTEGER`, () => {});
      db.run(`ALTER TABLE powder_snapshots ADD COLUMN IF NOT EXISTS gap_size_distribution TEXT`, () => {});
      db.run(`ALTER TABLE powder_snapshots ADD COLUMN IF NOT EXISTS sieve_analysis TEXT`, () => {});
      db.run(`ALTER TABLE powder_snapshots ADD COLUMN IF NOT EXISTS statistics TEXT`, () => {});
      db.run(`ALTER TABLE powder_snapshots ADD COLUMN IF NOT EXISTS gap_metrics TEXT`, () => {});
      db.run(`ALTER TABLE powder_snapshots ADD COLUMN IF NOT EXISTS fineness_curve TEXT`, () => {});
      db.run(`ALTER TABLE powder_snapshots ADD COLUMN IF NOT EXISTS process_duration REAL`, () => {});

      const defaultGrains = [
        ['小麦', '麦', 0.9, 0.14, 0.02, 0.13, 55, '北方主要粮食作物，可磨制白面', '中原地区', '先秦'],
        ['水稻', '稻', 0.85, 0.15, 0.01, 0.08, 60, '南方主要粮食作物，可磨制米粉', '江南地区', '新石器时代'],
        ['小米', '粟', 1.0, 0.13, 0.03, 0.10, 50, '古代北方杂粮，可磨制小米面', '黄河流域', '新石器时代'],
        ['玉米', '玉蜀黍', 0.95, 0.14, 0.04, 0.09, 48, '明代传入的高产作物', '美洲传入', '明代'],
        ['高粱', '蜀黍', 1.1, 0.12, 0.03, 0.10, 45, '耐旱作物，可酿酒或磨面', '北方地区', '元代'],
        ['大豆', '菽', 0.8, 0.13, 0.18, 0.36, 40, '重要油料和蛋白作物', '中原地区', '先秦'],
        ['大麦', '牟', 0.92, 0.13, 0.02, 0.11, 52, '古老麦类，多作饲料或酿酒', '西北地区', '先秦'],
        ['燕麦', '蘥', 0.88, 0.13, 0.05, 0.15, 53, '边塞杂粮，营养价值高', '北方边塞', '汉代']
      ];

      const grainStmt = db.prepare(`INSERT OR IGNORE INTO grain_types 
        (name, ancient_name, hardness, moisture_content, oil_content, protein_content, typical_fineness, description, origin, era) 
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`);
      
      let grainCompleted = 0;
      defaultGrains.forEach(grain => {
        grainStmt.run(grain, () => {
          grainCompleted++;
          if (grainCompleted === defaultGrains.length) {
            grainStmt.finalize();
          }
        });
      });

      const defaultParams = [
        ['标准工艺', 1, 2.0, 30.0, 0.6, 1.5, '通用粮食加工工艺'],
        ['细磨工艺', 1, 1.0, 45.0, 0.8, 2.0, '精细面粉加工'],
        ['粗磨工艺', 3, 4.0, 20.0, 0.4, 1.0, '粗粮加工，保留较多纤维'],
        ['水磨工艺', 2, 1.5, 25.0, 0.7, 1.8, '古代水磨工艺，米粉加工'],
        ['油磨工艺', 6, 2.5, 35.0, 0.9, 1.2, '含油作物加工，如大豆']
      ];

      const paramStmt = db.prepare(`INSERT OR IGNORE INTO process_params 
        (name, grain_type_id, gap, speed, friction_coeff, shear_factor, description) 
        VALUES (?, ?, ?, ?, ?, ?, ?)`);
      
      let paramCompleted = 0;
      defaultParams.forEach(param => {
        paramStmt.run(param, () => {
          paramCompleted++;
          if (paramCompleted === defaultParams.length) {
            paramStmt.finalize();
            resolve();
          }
        });
      });
    });
  });
}

function getAllGrainTypes() {
  return new Promise((resolve, reject) => {
    db.all('SELECT * FROM grain_types ORDER BY id', (err, rows) => {
      if (err) reject(err);
      else resolve(rows);
    });
  });
}

function getGrainTypeById(id) {
  return new Promise((resolve, reject) => {
    db.get('SELECT * FROM grain_types WHERE id = ?', [id], (err, row) => {
      if (err) reject(err);
      else resolve(row);
    });
  });
}

function getAllParams() {
  return new Promise((resolve, reject) => {
    db.all(`SELECT p.*, g.name as grain_name, g.ancient_name 
      FROM process_params p 
      LEFT JOIN grain_types g ON p.grain_type_id = g.id 
      ORDER BY p.created_at DESC`, (err, rows) => {
      if (err) reject(err);
      else resolve(rows);
    });
  });
}

function getParamById(id) {
  return new Promise((resolve, reject) => {
    db.get(`SELECT p.*, g.name as grain_name, g.ancient_name 
      FROM process_params p 
      LEFT JOIN grain_types g ON p.grain_type_id = g.id 
      WHERE p.id = ?`, [id], (err, row) => {
      if (err) reject(err);
      else resolve(row);
    });
  });
}

function createParam(data) {
  return new Promise((resolve, reject) => {
    const stmt = db.prepare(`INSERT INTO process_params 
      (name, grain_type_id, gap, speed, friction_coeff, shear_factor, description) 
      VALUES (?, ?, ?, ?, ?, ?, ?)`);
    stmt.run([data.name, data.grain_type_id || null, data.gap, data.speed, data.friction_coeff, data.shear_factor, data.description || null], 
      function(err) {
        if (err) reject(err);
        else resolve({ id: this.lastID, ...data });
      });
    stmt.finalize();
  });
}

function updateParam(id, data) {
  return new Promise((resolve, reject) => {
    const stmt = db.prepare(`UPDATE process_params 
      SET name = ?, grain_type_id = ?, gap = ?, speed = ?, friction_coeff = ?, shear_factor = ?, description = ? 
      WHERE id = ?`);
    stmt.run([data.name, data.grain_type_id || null, data.gap, data.speed, data.friction_coeff, data.shear_factor, data.description || null, id], 
      function(err) {
        if (err) reject(err);
        else resolve({ id, ...data });
      });
    stmt.finalize();
  });
}

function deleteParam(id) {
  return new Promise((resolve, reject) => {
    db.run('DELETE FROM process_params WHERE id = ?', [id], function(err) {
      if (err) reject(err);
      else resolve({ deleted: this.changes });
    });
  });
}

function getAllSnapshots() {
  return new Promise((resolve, reject) => {
    db.all(`SELECT s.*, p.name as param_name, g.name as grain_name, g.ancient_name 
      FROM powder_snapshots s 
      LEFT JOIN process_params p ON s.param_id = p.id 
      LEFT JOIN grain_types g ON s.grain_type_id = g.id 
      ORDER BY s.created_at DESC`, (err, rows) => {
      if (err) reject(err);
      else resolve(rows);
    });
  });
}

function getSnapshotById(id) {
  return new Promise((resolve, reject) => {
    db.get(`SELECT s.*, p.name as param_name, g.name as grain_name, g.ancient_name 
      FROM powder_snapshots s 
      LEFT JOIN process_params p ON s.param_id = p.id 
      LEFT JOIN grain_types g ON s.grain_type_id = g.id 
      WHERE s.id = ?`, [id], (err, row) => {
      if (err) reject(err);
      else resolve(row);
    });
  });
}

function createSnapshot(data) {
  return new Promise((resolve, reject) => {
    const stmt = db.prepare(`INSERT INTO powder_snapshots 
      (param_id, grain_type_id, gap, wheel_wear, fineness, yield_rate, grain_count, powder_count, 
       powder_data, size_distribution, gap_size_distribution, sieve_analysis, statistics, gap_metrics, 
       fineness_curve, process_duration) 
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`);
    stmt.run([
      data.param_id || null,
      data.grain_type_id || null,
      data.gap || null,
      data.wheel_wear || null,
      data.fineness,
      data.yield_rate,
      data.grain_count,
      data.powder_count || 0,
      data.powder_data,
      data.size_distribution || null,
      data.gap_size_distribution || null,
      data.sieve_analysis || null,
      data.statistics || null,
      data.gap_metrics || null,
      data.fineness_curve || null,
      data.process_duration || null
    ], 
      function(err) {
        if (err) reject(err);
        else resolve({ id: this.lastID, ...data });
      });
    stmt.finalize();
  });
}

function deleteSnapshot(id) {
  return new Promise((resolve, reject) => {
    db.run('DELETE FROM powder_snapshots WHERE id = ?', [id], function(err) {
      if (err) reject(err);
      else resolve({ deleted: this.changes });
    });
  });
}

function createProcessingRecord(data) {
  return new Promise((resolve, reject) => {
    const stmt = db.prepare(`INSERT INTO processing_records 
      (grain_type_id, param_id, snapshot_id, input_weight, output_weight, 
       actual_yield, avg_fineness, duration, start_time, end_time, 
       operator, notes, quality_rating) 
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`);
    stmt.run([
      data.grain_type_id || null,
      data.param_id || null,
      data.snapshot_id || null,
      data.input_weight || null,
      data.output_weight || null,
      data.actual_yield || null,
      data.avg_fineness || null,
      data.duration || null,
      data.start_time || null,
      data.end_time || null,
      data.operator || null,
      data.notes || null,
      data.quality_rating || null
    ], 
      function(err) {
        if (err) reject(err);
        else resolve({ id: this.lastID, ...data });
      });
    stmt.finalize();
  });
}

function getAllProcessingRecords() {
  return new Promise((resolve, reject) => {
    db.all(`SELECT r.*, g.name as grain_name, p.name as param_name 
      FROM processing_records r 
      LEFT JOIN grain_types g ON r.grain_type_id = g.id 
      LEFT JOIN process_params p ON r.param_id = p.id 
      ORDER BY r.created_at DESC`, (err, rows) => {
      if (err) reject(err);
      else resolve(rows);
    });
  });
}

function getFinenessAnalysisByGrain(grainTypeId) {
  return new Promise((resolve, reject) => {
    const whereClause = grainTypeId ? 'WHERE grain_type_id = ?' : '';
    const params = grainTypeId ? [grainTypeId] : [];
    db.all(`SELECT * FROM fineness_analysis ${whereClause} ORDER BY created_at DESC`, params, (err, rows) => {
      if (err) reject(err);
      else resolve(rows);
    });
  });
}

function createFinenessAnalysis(data) {
  return new Promise((resolve, reject) => {
    const stmt = db.prepare(`INSERT INTO fineness_analysis 
      (grain_type_id, gap, speed, target_fineness, measured_fineness, deviation, sieve_data, analysis_report) 
      VALUES (?, ?, ?, ?, ?, ?, ?, ?)`);
    stmt.run([
      data.grain_type_id || null,
      data.gap || null,
      data.speed || null,
      data.target_fineness || null,
      data.measured_fineness || null,
      data.deviation || null,
      data.sieve_data || null,
      data.analysis_report || null
    ], 
      function(err) {
        if (err) reject(err);
        else resolve({ id: this.lastID, ...data });
      });
    stmt.finalize();
  });
}

function getFinenessCurveData(grainTypeId, gapRange) {
  return new Promise((resolve, reject) => {
    const gapMin = gapRange?.min || 0.5;
    const gapMax = gapRange?.max || 5.0;
    const gapStep = (gapMax - gapMin) / 20;
    
    let baseFineness = 50;
    let hardnessFactor = 1.0;
    
    if (grainTypeId) {
      db.get('SELECT typical_fineness, hardness FROM grain_types WHERE id = ?', [grainTypeId], (err, row) => {
        if (err) {
          reject(err);
          return;
        }
        if (row) {
          baseFineness = row.typical_fineness || 50;
          hardnessFactor = row.hardness || 1.0;
        }
        generateCurve();
      });
    } else {
      generateCurve();
    }
    
    function generateCurve() {
      const curveData = [];
      for (let gap = gapMin; gap <= gapMax; gap += gapStep) {
        const gapNorm = (gap - 0.5) / (5.0 - 0.5);
        const gapEfficiency = Math.max(0.1, 1 - gapNorm * 0.8);
        const hardnessAdjustment = Math.max(0.7, 1.3 - hardnessFactor * 0.3);
        const expectedFineness = baseFineness * gapEfficiency * hardnessAdjustment;
        
        curveData.push({
          gap: parseFloat(gap.toFixed(2)),
          efficiency: parseFloat(gapEfficiency.toFixed(4)),
          expectedFineness: parseFloat(expectedFineness.toFixed(2)),
          theoreticalMin: parseFloat((expectedFineness * 0.85).toFixed(2)),
          theoreticalMax: parseFloat((expectedFineness * 1.15).toFixed(2)),
          baseFineness: baseFineness,
          hardnessFactor: hardnessFactor
        });
      }
      resolve(curveData);
    }
  });
}

function getHistoricalFinenessData(limit) {
  return new Promise((resolve, reject) => {
    limit = limit || 50;
    db.all(`SELECT id, gap, fineness, yield_rate, created_at 
      FROM powder_snapshots 
      WHERE gap IS NOT NULL 
      ORDER BY created_at DESC 
      LIMIT ?`, [limit], (err, rows) => {
      if (err) reject(err);
      else resolve(rows);
    });
  });
}

module.exports = {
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
};
