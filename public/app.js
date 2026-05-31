const canvas = document.getElementById('millCanvas');
const ctx = canvas.getContext('2d');
const curveCanvas = document.getElementById('finenessCurveCanvas');
const curveCtx = curveCanvas.getContext('2d');

const millFramework = new AncientMillPhysics.AncientMillFramework();

const state = {
    isRunning: false,
    gap: 2.0,
    speed: 30,
    frictionCoeff: 0.6,
    shearFactor: 1.5,
    wheelWear: 0,
    totalRuntime: 0,
    millAngle: 0,
    grains: [],
    powder: [],
    fineness: 0,
    yieldRate: 0,
    currentParamId: null,
    currentAnalysis: null,
    currentGrainTypeId: 1,
    currentGrain: null,
    finenessCurveData: [],
    historicalPoints: [],
    processStartTime: null
};

const millConfig = {
    centerX: 300,
    centerY: 250,
    baseRadius: 200,
    wheelRadius: 70,
    wheelWidth: 35,
    armLength: 120,
    grooveDepth: 5,
    maxWear: 10000
};

const curveConfig = {
    padding: { left: 50, right: 20, top: 20, bottom: 40 },
    gapMin: 0.5,
    gapMax: 5.0,
    finenessMin: 0,
    finenessMax: 100
};

class Grain {
    constructor(x, y, grainType) {
        this.x = x;
        this.y = y;
        this.size = 4 + Math.random() * 4;
        this.originalSize = this.size;
        this.grainType = grainType || state.currentGrainTypeId;
        this.hardness = state.currentGrain?.hardness || 1.0;
        this.color = this.getGrainColor();
        this.angle = Math.random() * Math.PI * 2;
        this.speed = 0.5 + Math.random() * 0.5;
        this.isGround = false;
    }

    getGrainColor() {
        const colors = ['#DAA520', '#CD853F', '#D2691E', '#BC8F8F', '#F4A460'];
        return colors[Math.floor(Math.random() * colors.length)];
    }

    update(millAngle) {
        const dx = this.x - millConfig.centerX;
        const dy = this.y - millConfig.centerY;
        const dist = Math.sqrt(dx * dx + dy * dy);
        
        if (dist < millConfig.baseRadius - 10) {
            this.angle += this.speed * 0.02;
            const spiralFactor = 0.998;
            this.x = millConfig.centerX + Math.cos(this.angle) * dist * spiralFactor;
            this.y = millConfig.centerY + Math.sin(this.angle) * dist * spiralFactor;
        }

        const wheelX = millConfig.centerX + Math.cos(millAngle) * millConfig.armLength;
        const wheelY = millConfig.centerY + Math.sin(millAngle) * millConfig.armLength;
        
        const wheelDx = this.x - wheelX;
        const wheelDy = this.y - wheelY;
        const wheelDist = Math.sqrt(wheelDx * wheelDx + wheelDy * wheelDy);
        
        const effectiveGap = state.gap * 5;
        const crushThreshold = millConfig.wheelRadius / 2 + effectiveGap;
        
        if (wheelDist < crushThreshold && !this.isGround) {
            const result = millFramework.processGrain(this);
            const hardnessFactor = 1 / this.hardness;
            
            if (result.crushed) {
                this.isGround = true;
                return { 
                    crushed: true, 
                    powderSize: result.powderSize * hardnessFactor,
                    particleCount: result.particleCount,
                    force: result.force
                };
            } else {
                this.size = result.newSize * hardnessFactor;
            }
        }
        return { crushed: false };
    }

    draw(ctx) {
        ctx.save();
        ctx.fillStyle = this.color;
        ctx.beginPath();
        ctx.ellipse(this.x, this.y, this.size, this.size * 0.6, this.angle, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
    }
}

class Powder {
    constructor(x, y, size) {
        this.x = x;
        this.y = y;
        this.size = size;
        this.color = this.getPowderColor();
        this.vx = (Math.random() - 0.5) * 2;
        this.vy = (Math.random() - 0.5) * 2;
        this.alpha = 1;
    }

    getPowderColor() {
        const colors = ['#F5DEB3', '#DEB887', '#D2B48C', '#C4A35A', '#E8D4A8'];
        return colors[Math.floor(Math.random() * colors.length)];
    }

    update() {
        this.x += this.vx;
        this.y += this.vy;
        this.vx *= 0.98;
        this.vy *= 0.98;
        
        const dx = this.x - millConfig.centerX;
        const dy = this.y - millConfig.centerY;
        const dist = Math.sqrt(dx * dx + dy * dy);
        
        if (dist > millConfig.baseRadius - 20) {
            const angle = Math.atan2(dy, dx);
            this.x = millConfig.centerX + Math.cos(angle) * (millConfig.baseRadius - 20);
            this.y = millConfig.centerY + Math.sin(angle) * (millConfig.baseRadius - 20);
            this.vx *= -0.5;
            this.vy *= -0.5;
        }
    }

    draw(ctx) {
        ctx.save();
        ctx.globalAlpha = this.alpha;
        ctx.fillStyle = this.color;
        ctx.beginPath();
        ctx.arc(this.x, this.y, this.size, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
    }
}

function syncFrameworkParams() {
    millFramework.setProcessParams({
        gap: state.gap,
        speed: state.speed,
        frictionCoeff: state.frictionCoeff,
        shearFactor: state.shearFactor,
        wheelWear: state.wheelWear
    });
}

function updatePhysicsModel() {
    syncFrameworkParams();
    
    if (state.powder.length > 0) {
        state.currentAnalysis = millFramework.analyzePowder(state.powder, state.gap);
        state.fineness = state.currentAnalysis.finenessIndex;
    } else {
        state.currentAnalysis = null;
        state.fineness = 0;
    }
    
    state.yieldRate = millFramework.getYieldRate(state.grains.length, state.powder.length);
    state.wheelWear = millFramework.equation.params.wheelWear;
    
    updateDataDisplay();
    updateFinenessCurve();
}

function drawMillBase() {
    const gradient = ctx.createRadialGradient(
        millConfig.centerX, millConfig.centerY, 0,
        millConfig.centerX, millConfig.centerY, millConfig.baseRadius
    );
    gradient.addColorStop(0, '#8B7355');
    gradient.addColorStop(0.7, '#6B5344');
    gradient.addColorStop(1, '#4A3728');
    
    ctx.fillStyle = gradient;
    ctx.beginPath();
    ctx.arc(millConfig.centerX, millConfig.centerY, millConfig.baseRadius, 0, Math.PI * 2);
    ctx.fill();
    
    ctx.strokeStyle = '#3D2817';
    ctx.lineWidth = 3;
    ctx.stroke();
    
    ctx.fillStyle = '#5D4E37';
    ctx.beginPath();
    ctx.arc(millConfig.centerX, millConfig.centerY, 25, 0, Math.PI * 2);
    ctx.fill();
    
    ctx.fillStyle = '#8B7355';
    ctx.beginPath();
    ctx.arc(millConfig.centerX, millConfig.centerY, 15, 0, Math.PI * 2);
    ctx.fill();
}

function drawMillWheel(angle) {
    const wheelX = millConfig.centerX + Math.cos(angle) * millConfig.armLength;
    const wheelY = millConfig.centerY + Math.sin(angle) * millConfig.armLength;
    
    ctx.strokeStyle = '#4A3728';
    ctx.lineWidth = 12;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(millConfig.centerX, millConfig.centerY);
    ctx.lineTo(wheelX, wheelY);
    ctx.stroke();
    
    ctx.save();
    ctx.translate(wheelX, wheelY);
    ctx.rotate(angle + Math.PI / 2);
    
    const wearPercent = state.wheelWear / millConfig.maxWear;
    const wearFactor = Math.max(0.3, 1 - wearPercent);
    const effectiveWheelRadius = millConfig.wheelRadius / 2 * (0.8 + 0.2 * wearFactor);
    
    const wheelGradient = ctx.createLinearGradient(-millConfig.wheelWidth/2, 0, millConfig.wheelWidth/2, 0);
    wheelGradient.addColorStop(0, '#6B5344');
    wheelGradient.addColorStop(0.3, '#8B7355');
    wheelGradient.addColorStop(0.7, '#8B7355');
    wheelGradient.addColorStop(1, '#5D4E37');
    
    ctx.fillStyle = wheelGradient;
    ctx.beginPath();
    ctx.roundRect(-millConfig.wheelWidth/2, -effectiveWheelRadius, millConfig.wheelWidth, effectiveWheelRadius * 2, 5);
    ctx.fill();
    
    ctx.strokeStyle = '#4A3728';
    ctx.lineWidth = 2;
    ctx.stroke();
    
    const grooveCount = Math.floor(8 * wearFactor);
    const rotationAngle = state.millAngle * (millConfig.armLength / effectiveWheelRadius);
    for (let i = 0; i < grooveCount; i++) {
        const spokeAngle = rotationAngle + (i * Math.PI * 2 / grooveCount);
        ctx.strokeStyle = '#5D4E37';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.lineTo(
            Math.cos(spokeAngle) * millConfig.wheelWidth * 0.35,
            Math.sin(spokeAngle) * effectiveWheelRadius * 0.8
        );
        ctx.stroke();
    }
    
    ctx.restore();
}

function drawWearIndicator() {
    const wearPercent = Math.min(100, state.wheelWear / millConfig.maxWear * 100);
    ctx.fillStyle = '#333';
    ctx.fillRect(460, 20, 120, 20);
    ctx.fillStyle = wearPercent > 70 ? '#dc3545' : wearPercent > 40 ? '#ffc107' : '#28a745';
    ctx.fillRect(460, 20, 120 * (wearPercent / 100), 20);
    ctx.strokeStyle = '#fff';
    ctx.lineWidth = 2;
    ctx.strokeRect(460, 20, 120, 20);
    ctx.fillStyle = '#fff';
    ctx.font = 'bold 10px Arial';
    ctx.fillText('磨损: ' + wearPercent.toFixed(0) + '%', 465, 35);
}

function draw() {
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    
    drawMillBase();
    state.powder.forEach(p => p.draw(ctx));
    state.grains.forEach(grain => grain.draw(ctx));
    drawMillWheel(state.millAngle);
    drawWearIndicator();
}

function updateFinenessCurve() {
    const width = curveCanvas.width;
    const height = curveCanvas.height;
    const padding = curveConfig.padding;
    
    const plotWidth = width - padding.left - padding.right;
    const plotHeight = height - padding.top - padding.bottom;
    
    curveCtx.clearRect(0, 0, width, height);
    
    curveCtx.fillStyle = '#fafafa';
    curveCtx.fillRect(padding.left, padding.top, plotWidth, plotHeight);
    
    curveCtx.strokeStyle = '#e0e0e0';
    curveCtx.lineWidth = 1;
    
    for (let i = 0; i <= 5; i++) {
        const y = padding.top + (plotHeight / 5) * i;
        curveCtx.beginPath();
        curveCtx.moveTo(padding.left, y);
        curveCtx.lineTo(width - padding.right, y);
        curveCtx.stroke();
    }
    
    for (let i = 0; i <= 9; i++) {
        const x = padding.left + (plotWidth / 9) * i;
        curveCtx.beginPath();
        curveCtx.moveTo(x, padding.top);
        curveCtx.lineTo(x, height - padding.bottom);
        curveCtx.stroke();
    }
    
    curveCtx.strokeStyle = '#a5d6a7';
    curveCtx.lineWidth = 1;
    curveCtx.beginPath();
    state.finenessCurveData.forEach(function(point, i) {
        const x = padding.left + ((point.gap - curveConfig.gapMin) / (curveConfig.gapMax - curveConfig.gapMin)) * plotWidth;
        const yMax = padding.top + (1 - point.theoreticalMax / curveConfig.finenessMax) * plotHeight;
        const yMin = padding.top + (1 - point.theoreticalMin / curveConfig.finenessMax) * plotHeight;
        
        if (i === 0) {
            curveCtx.moveTo(x, yMax);
        } else {
            curveCtx.lineTo(x, yMax);
        }
    });
    for (let i = state.finenessCurveData.length - 1; i >= 0; i--) {
        const point = state.finenessCurveData[i];
        const x = padding.left + ((point.gap - curveConfig.gapMin) / (curveConfig.gapMax - curveConfig.gapMin)) * plotWidth;
        const yMin = padding.top + (1 - point.theoreticalMin / curveConfig.finenessMax) * plotHeight;
        curveCtx.lineTo(x, yMin);
    }
    curveCtx.closePath();
    curveCtx.fillStyle = 'rgba(165, 214, 167, 0.3)';
    curveCtx.fill();
    curveCtx.stroke();
    
    curveCtx.strokeStyle = '#667eea';
    curveCtx.lineWidth = 3;
    curveCtx.beginPath();
    state.finenessCurveData.forEach(function(point, i) {
        const x = padding.left + ((point.gap - curveConfig.gapMin) / (curveConfig.gapMax - curveConfig.gapMin)) * plotWidth;
        const y = padding.top + (1 - point.expectedFineness / curveConfig.finenessMax) * plotHeight;
        
        if (i === 0) {
            curveCtx.moveTo(x, y);
        } else {
            curveCtx.lineTo(x, y);
        }
    });
    curveCtx.stroke();
    
    curveCtx.strokeStyle = '#ff6b6b';
    curveCtx.lineWidth = 2;
    curveCtx.setLineDash([5, 5]);
    const currentX = padding.left + ((state.gap - curveConfig.gapMin) / (curveConfig.gapMax - curveConfig.gapMin)) * plotWidth;
    curveCtx.beginPath();
    curveCtx.moveTo(currentX, padding.top);
    curveCtx.lineTo(currentX, height - padding.bottom);
    curveCtx.stroke();
    curveCtx.setLineDash([]);
    
    curveCtx.fillStyle = '#ff6b6b';
    curveCtx.font = 'bold 11px Arial';
    curveCtx.textAlign = 'center';
    curveCtx.fillText('间隙=' + state.gap.toFixed(1) + 'mm', currentX, padding.top + 15);
    
    const currentPoint = state.finenessCurveData.find(function(p) {
        return Math.abs(p.gap - state.gap) < 0.15;
    });
    if (currentPoint) {
        const currentY = padding.top + (1 - currentPoint.expectedFineness / curveConfig.finenessMax) * plotHeight;
        curveCtx.fillStyle = '#ff6b6b';
        curveCtx.beginPath();
        curveCtx.arc(currentX, currentY, 6, 0, Math.PI * 2);
        curveCtx.fill();
        curveCtx.fillStyle = '#fff';
        curveCtx.beginPath();
        curveCtx.arc(currentX, currentY, 3, 0, Math.PI * 2);
        curveCtx.fill();
    }
    
    state.historicalPoints.forEach(function(point) {
        const x = padding.left + ((point.gap - curveConfig.gapMin) / (curveConfig.gapMax - curveConfig.gapMin)) * plotWidth;
        const y = padding.top + (1 - point.fineness / curveConfig.finenessMax) * plotHeight;
        
        curveCtx.fillStyle = '#ffa726';
        curveCtx.beginPath();
        curveCtx.arc(x, y, 4, 0, Math.PI * 2);
        curveCtx.fill();
        curveCtx.strokeStyle = '#fff';
        curveCtx.lineWidth = 1;
        curveCtx.stroke();
    });
    
    curveCtx.strokeStyle = '#333';
    curveCtx.lineWidth = 2;
    curveCtx.beginPath();
    curveCtx.moveTo(padding.left, padding.top);
    curveCtx.lineTo(padding.left, height - padding.bottom);
    curveCtx.lineTo(width - padding.right, height - padding.bottom);
    curveCtx.stroke();
    
    curveCtx.fillStyle = '#333';
    curveCtx.font = '11px Arial';
    curveCtx.textAlign = 'center';
    for (let i = 0; i <= 5; i++) {
        const y = padding.top + (plotHeight / 5) * i;
        const value = curveConfig.finenessMax - (curveConfig.finenessMax / 5) * i;
        curveCtx.textAlign = 'right';
        curveCtx.fillText(value.toFixed(0), padding.left - 8, y + 4);
    }
    
    for (let i = 0; i <= 9; i++) {
        const x = padding.left + (plotWidth / 9) * i;
        const value = curveConfig.gapMin + ((curveConfig.gapMax - curveConfig.gapMin) / 9) * i;
        curveCtx.textAlign = 'center';
        curveCtx.fillText(value.toFixed(1), x, height - padding.bottom + 20);
    }
    
    curveCtx.font = 'bold 12px Arial';
    curveCtx.textAlign = 'center';
    curveCtx.fillText('碾轮间隙 (mm)', width / 2, height - 8);
    
    curveCtx.save();
    curveCtx.translate(12, height / 2);
    curveCtx.rotate(-Math.PI / 2);
    curveCtx.fillText('细度指数', 0, 0);
    curveCtx.restore();
}

async function loadFinenessCurveData(grainTypeId) {
    try {
        const grainId = grainTypeId || state.currentGrainTypeId;
        const url = '/api/fineness-curve?min_gap=0.5&max_gap=5.0&grain_type_id=' + grainId;
        const response = await fetch(url);
        state.finenessCurveData = await response.json();
        updateFinenessCurve();
    } catch (err) {
        console.error('加载曲线数据失败:', err);
    }
}

async function loadHistoricalPoints() {
    try {
        const response = await fetch('/api/historical-fineness?limit=20');
        state.historicalPoints = await response.json();
        updateFinenessCurve();
    } catch (err) {
        console.error('加载历史数据失败:', err);
    }
}

async function loadGrainTypes() {
    try {
        const response = await fetch('/api/grains');
        const grains = await response.json();
        const select = document.getElementById('grainTypeSelect');
        
        select.innerHTML = grains.map(function(g) {
            return '<option value="' + g.id + '">' + g.name + ' (' + g.ancient_name + ')</option>';
        }).join('');
        
        select.value = state.currentGrainTypeId;
        await selectGrainType(state.currentGrainTypeId);
        
        select.addEventListener('change', function(e) {
            selectGrainType(parseInt(e.target.value));
        });
    } catch (err) {
        console.error('加载粮食种类失败:', err);
    }
}

async function selectGrainType(id) {
    try {
        const response = await fetch('/api/grains/' + id);
        state.currentGrain = await response.json();
        state.currentGrainTypeId = id;
        
        const info = document.getElementById('grainInfo');
        info.innerHTML = '<p><strong>古称:</strong> ' + state.currentGrain.ancient_name + '</p>' +
            '<p><strong>硬度:</strong> ' + state.currentGrain.hardness + ' | <strong>水分:</strong> ' + (state.currentGrain.moisture_content * 100).toFixed(0) + '%</p>' +
            '<p><strong>产地:</strong> ' + state.currentGrain.origin + ' | <strong>年代:</strong> ' + state.currentGrain.era + '</p>' +
            '<p style="margin-top:6px;color:#667eea;"><strong>' + state.currentGrain.description + '</strong></p>';
        
        await loadFinenessCurveData(id);
        updateFinenessCurve();
    } catch (err) {
        console.error('加载粮食详情失败:', err);
    }
}

let lastTime = Date.now();
function animate() {
    if (!state.isRunning) return;
    
    const now = Date.now();
    const deltaTime = (now - lastTime) / 1000;
    lastTime = now;
    
    const angularSpeed = (state.speed / 60) * 0.05;
    state.millAngle += angularSpeed;
    
    millFramework.updateWear(deltaTime);
    state.wheelWear = millFramework.equation.params.wheelWear;
    state.totalRuntime = millFramework.runtime.totalRuntime;
    
    state.grains = state.grains.filter(function(grain) {
        const result = grain.update(state.millAngle);
        if (result.crushed) {
            const powderSize = result.powderSize || 1;
            const particleCount = result.particleCount || Math.floor(3 + Math.random() * 5);
            for (let i = 0; i < particleCount; i++) {
                state.powder.push(new Powder(
                    grain.x,
                    grain.y,
                    powderSize * (0.8 + Math.random() * 0.4)
                ));
            }
            return false;
        }
        return true;
    });
    
    state.powder.forEach(function(p) { p.update(); });
    
    updatePhysicsModel();
    draw();
    
    requestAnimationFrame(animate);
}

function addGrains(count) {
    count = count || 30;
    for (let i = 0; i < count; i++) {
        const angle = Math.random() * Math.PI * 2;
        const dist = 50 + Math.random() * (millConfig.baseRadius - 80);
        const x = millConfig.centerX + Math.cos(angle) * dist;
        const y = millConfig.centerY + Math.sin(angle) * dist;
        state.grains.push(new Grain(x, y, state.currentGrainTypeId));
    }
    updateDataDisplay();
}

function updateDataDisplay() {
    document.getElementById('finenessDisplay').textContent = state.fineness.toFixed(2);
    document.getElementById('yieldDisplay').textContent = state.yieldRate.toFixed(2);
    document.getElementById('grainCountDisplay').textContent = state.grains.length;
    document.getElementById('powderCountDisplay').textContent = state.powder.length;
    
    if (state.currentAnalysis && state.currentAnalysis.sizeDistribution) {
        const sd = state.currentAnalysis.sizeDistribution;
        const finePct = sd.fine ? sd.fine.percentage.toFixed(1) : '0';
        const mediumPct = sd.medium ? sd.medium.percentage.toFixed(1) : '0';
        const coarsePct = sd.coarse ? sd.coarse.percentage.toFixed(1) : '0';
        const d50Value = state.currentAnalysis.statistics ? 
            (state.currentAnalysis.statistics.d50 || 0).toFixed(2) : '0';
        
        const distElement = document.getElementById('distributionDisplay');
        if (distElement) {
            distElement.innerHTML = '<div style="font-size:11px;color:#666;">细粉(' + finePct + '%) | 中粉(' + mediumPct + '%) | 粗粉(' + coarsePct + '%)<br>D50: ' + d50Value + ' μm</div>';
        }
    }
    
    const metrics = millFramework.getCurrentMetrics();
    const gapMetricsElement = document.getElementById('gapMetricsDisplay');
    if (gapMetricsElement) {
        gapMetricsElement.innerHTML = '<div style="font-size:10px;color:#667eea;">间隙效率: ' + 
            (metrics.gapEfficiency * 100).toFixed(1) + '% | 粉碎力: ' + 
            metrics.crushingForce.toFixed(2) + '<br>磨损因子: ' + 
            (metrics.wearFactor * 100).toFixed(1) + '% | 剪切率: ' + 
            metrics.shearRate.toFixed(2) + '</div>';
    }
}

function updateSliderDisplay() {
    document.getElementById('gapValue').textContent = state.gap.toFixed(1);
    document.getElementById('speedValue').textContent = state.speed;
    document.getElementById('frictionValue').textContent = state.frictionCoeff.toFixed(2);
    document.getElementById('shearValue').textContent = state.shearFactor.toFixed(1);
}

async function loadParams() {
    try {
        const response = await fetch('/api/params');
        const params = await response.json();
        const paramsList = document.getElementById('paramsList');
        
        if (params.length === 0) {
            paramsList.innerHTML = '<div class="loading">暂无参数</div>';
            return;
        }
        
        paramsList.innerHTML = params.map(function(p) {
            const grainInfo = p.grain_name ? ' [' + p.grain_name + ']' : '';
            return '<div class="list-item" data-id="' + p.id + '" onclick="loadParam(' + p.id + ')">' +
                '<div class="list-item-info">' +
                '<div class="list-item-name">' + p.name + grainInfo + '</div>' +
                '<div class="list-item-desc">间隙:' + p.gap + 'mm 转速:' + p.speed + 'RPM</div>' +
                '</div>' +
                '<button class="btn btn-danger" onclick="event.stopPropagation(); deleteParam(' + p.id + ')">删除</button>' +
                '</div>';
        }).join('');
    } catch (err) {
        console.error('加载参数失败:', err);
    }
}

async function loadSnapshots() {
    try {
        const response = await fetch('/api/snapshots');
        const snapshots = await response.json();
        const snapshotsList = document.getElementById('snapshotsList');
        
        if (snapshots.length === 0) {
            snapshotsList.innerHTML = '<div class="loading">暂无快照</div>';
            return;
        }
        
        snapshotsList.innerHTML = snapshots.map(function(s) {
            const fineness = s.fineness ? s.fineness.toFixed(1) : '0';
            const yieldRate = s.yield_rate ? s.yield_rate.toFixed(1) : '0';
            const gapInfo = s.gap ? ' 间隙:' + s.gap + 'mm' : '';
            const grainInfo = s.grain_name ? ' [' + s.grain_name + ']' : '';
            return '<div class="list-item" onclick="showSnapshotDetail(' + s.id + ')">' +
                '<div class="list-item-info">' +
                '<div class="list-item-name">' + (s.param_name || '快照') + ' #' + s.id + grainInfo + gapInfo + '</div>' +
                '<div class="list-item-desc">细度:' + fineness + ' 产率:' + yieldRate + '%</div>' +
                '</div>' +
                '<button class="btn btn-danger" onclick="event.stopPropagation(); deleteSnapshot(' + s.id + ')">删除</button>' +
                '</div>';
        }).join('');
    } catch (err) {
        console.error('加载快照失败:', err);
    }
}

async function loadProcessingRecords() {
    try {
        const response = await fetch('/api/processing-records');
        const records = await response.json();
        const recordsList = document.getElementById('recordsList');
        
        if (records.length === 0) {
            recordsList.innerHTML = '<div class="loading">暂无加工记录</div>';
            return;
        }
        
        recordsList.innerHTML = records.map(function(r) {
            const grainInfo = r.grain_name ? ' [' + r.grain_name + ']' : '';
            const quality = r.quality_rating ? ' ⭐'.repeat(r.quality_rating) : '';
            return '<div class="list-item">' +
                '<div class="list-item-info">' +
                '<div class="list-item-name">' + (r.param_name || '加工记录') + ' #' + r.id + grainInfo + quality + '</div>' +
                '<div class="list-item-desc">细度:' + (r.avg_fineness || 0).toFixed(1) + ' 产率:' + (r.actual_yield || 0).toFixed(1) + '%</div>' +
                '</div>' +
                '</div>';
        }).join('');
    } catch (err) {
        console.error('加载加工记录失败:', err);
    }
}

async function showSnapshotDetail(id) {
    try {
        const response = await fetch('/api/snapshots/' + id);
        if (!response.ok) return;
        const snapshot = await response.json();
        
        let sieveData = null;
        let statistics = null;
        let gapMetrics = null;
        
        try {
            if (snapshot.sieve_analysis) sieveData = JSON.parse(snapshot.sieve_analysis);
            if (snapshot.statistics) statistics = JSON.parse(snapshot.statistics);
            if (snapshot.gap_metrics) gapMetrics = JSON.parse(snapshot.gap_metrics);
        } catch(e) {
            sieveData = null;
        }
        
        let message = '快照 #' + id + ' 详细数据';
        if (snapshot.gap) message += '\n间隙: ' + snapshot.gap + ' mm';
        if (snapshot.grain_name) message += '\n粮食品种: ' + snapshot.grain_name + ' (' + snapshot.ancient_name + ')';
        if (snapshot.wheel_wear) message += '\n碾轮磨损: ' + (snapshot.wheel_wear).toFixed(0);
        
        if (sieveData && sieveData.sieves) {
            message += '\n\n=== 筛分分析 ===';
            sieveData.sieves.forEach(function(s) {
                message += '\n' + s.label + ': ' + s.count + ' (' + s.percentage.toFixed(1) + '%)';
            });
        }
        
        if (statistics) {
            message += '\n\n=== 统计特征 ===';
            message += '\nD10: ' + (statistics.d10 || 0).toFixed(3) + ' μm';
            message += '\nD50: ' + (statistics.d50 || 0).toFixed(3) + ' μm';
            message += '\nD90: ' + (statistics.d90 || 0).toFixed(3) + ' μm';
            message += '\n均匀度: ' + (statistics.uniformity || 0).toFixed(1) + '%';
        }
        
        if (gapMetrics) {
            message += '\n\n=== 间隙相关指标 ===';
            message += '\n间隙效率: ' + (gapMetrics.gapEfficiency * 100 || 0).toFixed(1) + '%';
            message += '\n粒径间隙比: ' + (gapMetrics.sizeToGapRatio || 0).toFixed(3);
            message += '\n预期粒径: ' + (gapMetrics.expectedSize || 0).toFixed(3) + ' μm';
            message += '\n偏差率: ' + (gapMetrics.deviation || 0).toFixed(1) + '%';
        }
        
        alert(message);
    } catch (err) {
        console.error('获取快照详情失败:', err);
    }
}

async function saveParam() {
    const name = document.getElementById('paramName').value || '未命名工艺';
    const description = document.getElementById('paramDescription').value || '';
    const data = {
        name: name,
        grain_type_id: state.currentGrainTypeId,
        gap: state.gap,
        speed: state.speed,
        friction_coeff: state.frictionCoeff,
        shear_factor: state.shearFactor,
        description: description
    };
    
    try {
        const response = await fetch('/api/params', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(data)
        });
        const result = await response.json();
        state.currentParamId = result.id;
        await loadParams();
        alert('工艺参数保存成功！');
    } catch (err) {
        console.error('保存参数失败:', err);
        alert('保存失败');
    }
}

async function loadParam(id) {
    try {
        const response = await fetch('/api/params/' + id);
        const param = await response.json();
        
        state.gap = param.gap;
        state.speed = param.speed;
        state.frictionCoeff = param.friction_coeff;
        state.shearFactor = param.shear_factor;
        state.currentParamId = param.id;
        
        if (param.grain_type_id) {
            state.currentGrainTypeId = param.grain_type_id;
            document.getElementById('grainTypeSelect').value = param.grain_type_id;
            await selectGrainType(param.grain_type_id);
        }
        
        syncFrameworkParams();
        
        document.getElementById('gapSlider').value = param.gap;
        document.getElementById('speedSlider').value = param.speed;
        document.getElementById('frictionSlider').value = param.friction_coeff;
        document.getElementById('shearSlider').value = param.shear_factor;
        document.getElementById('paramName').value = param.name;
        document.getElementById('paramDescription').value = param.description || '';
        
        updateSliderDisplay();
        updateFinenessCurve();
    } catch (err) {
        console.error('加载参数失败:', err);
    }
}

async function deleteParam(id) {
    if (!confirm('确定删除此工艺参数？')) return;
    try {
        await fetch('/api/params/' + id, { method: 'DELETE' });
        await loadParams();
    } catch (err) {
        console.error('删除参数失败:', err);
    }
}

async function takeSnapshot() {
    const powderData = JSON.stringify(state.powder.map(function(p) {
        return { x: p.x, y: p.y, size: p.size, color: p.color };
    }));
    
    const analysis = state.currentAnalysis || millFramework.analyzePowder(state.powder, state.gap);
    
    const sizeDist = JSON.stringify({
        fine: analysis.sizeDistribution.fine.count,
        medium: analysis.sizeDistribution.medium.count,
        coarse: analysis.sizeDistribution.coarse.count,
        finesPercent: analysis.sizeDistribution.fine.percentage,
        mediumPercent: analysis.sizeDistribution.medium.percentage,
        coarsePercent: analysis.sizeDistribution.coarse.percentage,
        d10: analysis.statistics.d10,
        d50: analysis.statistics.d50,
        d90: analysis.statistics.d90
    });
    
    const gapSizeDist = JSON.stringify({
        gap: state.gap,
        gapEfficiency: analysis.gapRelated.gapEfficiency,
        sizeToGapRatio: analysis.gapRelated.sizeToGapRatio,
        expectedSize: analysis.gapRelated.expectedSize,
        deviation: analysis.gapRelated.deviation,
        sizeDistribution: {
            fine: analysis.sizeDistribution.fine,
            medium: analysis.sizeDistribution.medium,
            coarse: analysis.sizeDistribution.coarse
        }
    });
    
    const sieveAnalysis = millFramework.sieve.formatForStorage(analysis);
    const statistics = JSON.stringify(analysis.statistics);
    const gapMetrics = JSON.stringify(analysis.gapRelated);
    const finenessCurve = JSON.stringify(state.finenessCurveData);
    
    const data = {
        param_id: state.currentParamId,
        grain_type_id: state.currentGrainTypeId,
        gap: state.gap,
        wheel_wear: state.wheelWear,
        fineness: state.fineness,
        yield_rate: state.yieldRate,
        grain_count: state.grains.length,
        powder_count: state.powder.length,
        powder_data: powderData,
        size_distribution: sizeDist,
        gap_size_distribution: gapSizeDist,
        sieve_analysis: sieveAnalysis,
        statistics: statistics,
        gap_metrics: gapMetrics,
        fineness_curve: finenessCurve,
        process_duration: state.totalRuntime
    };
    
    try {
        const response = await fetch('/api/snapshots', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(data)
        });
        const result = await response.json();
        
        state.historicalPoints.push({
            gap: state.gap,
            fineness: state.fineness,
            id: result.id
        });
        
        await loadSnapshots();
        await loadHistoricalPoints();
        alert('快照拍摄成功！包含完整的间隙关联粒径分布数据。\n数据点已添加到细度曲线。');
    } catch (err) {
        console.error('保存快照失败:', err);
        alert('保存失败');
    }
}

async function deleteSnapshot(id) {
    if (!confirm('确定删除此快照？')) return;
    try {
        await fetch('/api/snapshots/' + id, { method: 'DELETE' });
        await loadSnapshots();
        await loadHistoricalPoints();
    } catch (err) {
        console.error('删除快照失败:', err);
    }
}

async function recordProcessing() {
    const inputWeight = prompt('请输入投料重量(kg):', '100');
    if (!inputWeight) return;
    
    const outputWeight = prompt('请输入成品重量(kg):', String(parseFloat(inputWeight) * 0.85));
    if (!outputWeight) return;
    
    const operator = prompt('请输入操作人员:', '古代工匠');
    const qualityRating = prompt('请输入质量评分(1-5):', '4');
    const notes = prompt('请输入备注(可选):', '');
    
    const data = {
        grain_type_id: state.currentGrainTypeId,
        param_id: state.currentParamId,
        snapshot_id: null,
        input_weight: parseFloat(inputWeight),
        output_weight: parseFloat(outputWeight),
        actual_yield: state.yieldRate,
        avg_fineness: state.fineness,
        duration: state.totalRuntime,
        start_time: state.processStartTime ? state.processStartTime.toISOString() : new Date().toISOString(),
        end_time: new Date().toISOString(),
        operator: operator,
        notes: notes,
        quality_rating: parseInt(qualityRating) || 3
    };
    
    try {
        await fetch('/api/processing-records', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(data)
        });
        await loadProcessingRecords();
        alert('加工记录已保存！');
    } catch (err) {
        console.error('保存加工记录失败:', err);
        alert('保存失败');
    }
}

function resetSimulation() {
    state.isRunning = false;
    state.millAngle = 0;
    state.grains = [];
    state.powder = [];
    state.fineness = 0;
    state.yieldRate = 0;
    state.currentAnalysis = null;
    state.processStartTime = null;
    millFramework.reset();
    state.wheelWear = millFramework.equation.params.wheelWear;
    state.totalRuntime = millFramework.runtime.totalRuntime;
    lastTime = Date.now();
    updateDataDisplay();
    draw();
    updateFinenessCurve();
}

function repairWheel() {
    millFramework.equation.params.wheelWear = 0;
    state.wheelWear = 0;
    alert('碾轮已修复！磨损归零，沟槽恢复');
    draw();
    updateFinenessCurve();
}

function startProcess() {
    if (!state.processStartTime) {
        state.processStartTime = new Date();
    }
    if (!state.isRunning) {
        state.isRunning = true;
        lastTime = Date.now();
        animate();
    }
}

function initEventListeners() {
    document.getElementById('startBtn').addEventListener('click', startProcess);
    
    document.getElementById('pauseBtn').addEventListener('click', function() {
        state.isRunning = false;
    });
    
    document.getElementById('resetBtn').addEventListener('click', resetSimulation);
    
    document.getElementById('addGrainBtn').addEventListener('click', function() {
        addGrains(30);
    });
    
    document.getElementById('repairBtn').addEventListener('click', repairWheel);
    document.getElementById('recordBtn').addEventListener('click', recordProcessing);
    
    document.getElementById('gapSlider').addEventListener('input', function(e) {
        state.gap = parseFloat(e.target.value);
        syncFrameworkParams();
        updateSliderDisplay();
        updateFinenessCurve();
    });
    
    document.getElementById('speedSlider').addEventListener('input', function(e) {
        state.speed = parseInt(e.target.value);
        syncFrameworkParams();
        updateSliderDisplay();
    });
    
    document.getElementById('frictionSlider').addEventListener('input', function(e) {
        state.frictionCoeff = parseFloat(e.target.value);
        syncFrameworkParams();
        updateSliderDisplay();
    });
    
    document.getElementById('shearSlider').addEventListener('input', function(e) {
        state.shearFactor = parseFloat(e.target.value);
        syncFrameworkParams();
        updateSliderDisplay();
    });
    
    document.getElementById('saveParamBtn').addEventListener('click', saveParam);
    document.getElementById('takeSnapshotBtn').addEventListener('click', takeSnapshot);
}

async function init() {
    syncFrameworkParams();
    initEventListeners();
    updateSliderDisplay();
    updateDataDisplay();
    
    await loadGrainTypes();
    await loadFinenessCurveData();
    await loadHistoricalPoints();
    
    addGrains(50);
    draw();
    updateFinenessCurve();
    
    await loadParams();
    await loadSnapshots();
    await loadProcessingRecords();
    
    console.log('古代石碾粉碎模型已加载:', millFramework.getFrameworkInfo());
}

window.loadParam = loadParam;
window.deleteParam = deleteParam;
window.deleteSnapshot = deleteSnapshot;
window.showSnapshotDetail = showSnapshotDetail;
window.repairWheel = repairWheel;

init();
