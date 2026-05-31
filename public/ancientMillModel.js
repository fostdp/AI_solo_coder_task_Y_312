const AncientMillPhysics = (function() {
    'use strict';

    const MILL_CONSTANTS = {
        GRAIN_INITIAL_SIZE_MIN: 4.0,
        GRAIN_INITIAL_SIZE_MAX: 8.0,
        MINIMUM_GRAIN_SIZE: 1.0,
        GAP_MIN: 0.5,
        GAP_MAX: 5.0,
        MAX_WEAR: 10000,
        WEAR_RATE_BASE: 0.001,
        SHEAR_RATE_BASE: 1.0,
        FRICTION_BASE: 10.0,
        SIEVE_FINE_THRESHOLD: 0.8,
        SIEVE_MEDIUM_THRESHOLD: 1.5,
        POWDER_BASE_SIZE: 0.5,
        POWDER_SIZE_VARIANCE: 2.0,
        PARTICLE_COUNT_MIN: 3,
        PARTICLE_COUNT_MAX: 8
    };

    class AncientMillEquation {
        constructor() {
            this.params = {
                gap: 2.0,
                speed: 30,
                frictionCoeff: 0.6,
                shearFactor: 1.5,
                wheelWear: 0
            };
        }

        setParams(params) {
            Object.assign(this.params, params);
        }

        calculateGapEfficiency() {
            const gap = this.params.gap;
            const gapNorm = (gap - MILL_CONSTANTS.GAP_MIN) / (MILL_CONSTANTS.GAP_MAX - MILL_CONSTANTS.GAP_MIN);
            return Math.max(0.1, 1 - gapNorm * 0.8);
        }

        calculateWearFactor() {
            const wearRatio = this.params.wheelWear / MILL_CONSTANTS.MAX_WEAR;
            const grooveDepthFactor = Math.max(0.3, 1 - wearRatio * 0.7);
            const sharpnessFactor = Math.max(0.5, 1 - wearRatio * 0.5);
            return {
                overall: grooveDepthFactor * sharpnessFactor,
                grooveDepth: grooveDepthFactor,
                sharpness: sharpnessFactor
            };
        }

        calculateShearRate() {
            const speedRatio = this.params.speed / 30;
            const gapEff = this.calculateGapEfficiency();
            const wearFactors = this.calculateWearFactor();
            return MILL_CONSTANTS.SHEAR_RATE_BASE * speedRatio * this.params.shearFactor * gapEff * wearFactors.overall;
        }

        calculateFrictionForce() {
            const wearFactors = this.calculateWearFactor();
            return MILL_CONSTANTS.FRICTION_BASE * this.params.frictionCoeff * wearFactors.sharpness;
        }

        calculateCrushingForce() {
            const shear = this.calculateShearRate();
            const friction = this.calculateFrictionForce();
            return shear + friction;
        }

        calculateTargetSizeReduction(currentSize) {
            const force = this.calculateCrushingForce();
            const gapFactor = 1 + (this.params.gap - MILL_CONSTANTS.GAP_MIN) * 0.15;
            return currentSize - force * 0.05;
        }

        calculatePowderSize(grainOriginalSize) {
            const gap = this.params.gap;
            const wearFactors = this.calculateWearFactor();
            const gapFactor = Math.max(0.3, 1 + (gap - MILL_CONSTANTS.GAP_MIN) * 0.2);
            const wearAdjustment = Math.max(0.5, 1 - (this.params.wheelWear / MILL_CONSTANTS.MAX_WEAR) * 0.5);
            const baseSize = MILL_CONSTANTS.POWDER_BASE_SIZE * gapFactor / wearAdjustment;
            const randomVariance = Math.random() * MILL_CONSTANTS.POWDER_SIZE_VARIANCE * gapFactor;
            return baseSize + randomVariance;
        }

        calculateParticleCount(crushForce) {
            const base = MILL_CONSTANTS.PARTICLE_COUNT_MIN;
            const range = MILL_CONSTANTS.PARTICLE_COUNT_MAX - MILL_CONSTANTS.PARTICLE_COUNT_MIN;
            const forceFactor = Math.min(1, crushForce / 10);
            return Math.floor(base + Math.random() * range * forceFactor);
        }

        calculateWearIncrement(deltaTime) {
            const wearRate = this.params.speed * this.params.frictionCoeff * MILL_CONSTANTS.WEAR_RATE_BASE;
            return wearRate * deltaTime;
        }

        getCrushResult(grain) {
            const crushForce = this.calculateCrushingForce();
            const newSize = this.calculateTargetSizeReduction(grain.size);
            const isCrushed = newSize <= MILL_CONSTANTS.MINIMUM_GRAIN_SIZE;
            
            return {
                newSize: Math.max(MILL_CONSTANTS.MINIMUM_GRAIN_SIZE * 0.5, newSize),
                crushed: isCrushed,
                force: crushForce,
                powderSize: isCrushed ? this.calculatePowderSize(grain.originalSize) : null,
                particleCount: isCrushed ? this.calculateParticleCount(crushForce) : 0
            };
        }
    }

    class ParticleSieveAnalysis {
        constructor() {
            this.sieves = [
                { name: 'fine', label: '细粉', min: 0, max: MILL_CONSTANTS.SIEVE_FINE_THRESHOLD, color: '#F5DEB3' },
                { name: 'medium', label: '中粉', min: MILL_CONSTANTS.SIEVE_FINE_THRESHOLD, max: MILL_CONSTANTS.SIEVE_MEDIUM_THRESHOLD, color: '#DEB887' },
                { name: 'coarse', label: '粗粉', min: MILL_CONSTANTS.SIEVE_MEDIUM_THRESHOLD, max: Infinity, color: '#D2B48C' }
            ];
        }

        analyze(powderParticles, currentGap) {
            const sizes = powderParticles.map(p => p.size).sort((a, b) => a - b);
            const total = sizes.length;

            if (total === 0) {
                return this.emptyResult();
            }

            const result = {
                totalParticles: total,
                sizeDistribution: {}
            };

            let cumulative = 0;
            this.sieves.forEach(sieve => {
                const count = sizes.filter(s => s >= sieve.min && s < sieve.max).length;
                result.sizeDistribution[sieve.name] = {
                    label: sieve.label,
                    count: count,
                    percentage: count / total * 100,
                    min: sieve.min,
                    max: sieve.max,
                    color: sieve.color
                };
                cumulative += count;
            });

            const avgSize = sizes.reduce((a, b) => a + b, 0) / total;
            const variance = sizes.reduce((sum, s) => sum + Math.pow(s - avgSize, 2), 0) / total;
            const stdDev = Math.sqrt(variance);

            result.statistics = {
                min: sizes[0],
                max: sizes[total - 1],
                mean: avgSize,
                median: sizes[Math.floor(total * 0.5)],
                d10: sizes[Math.floor(total * 0.1)],
                d50: sizes[Math.floor(total * 0.5)],
                d90: sizes[Math.floor(total * 0.9)],
                variance: variance,
                stdDev: stdDev,
                uniformity: Math.max(0, 100 - stdDev * 50)
            };

            const gapRelated = this.calculateGapRelatedMetrics(sizes, avgSize, currentGap);
            result.gapRelated = gapRelated;

            result.finenessIndex = this.calculateFinenessIndex(result);

            return result;
        }

        emptyResult() {
            const result = {
                totalParticles: 0,
                sizeDistribution: {},
                statistics: {
                    min: 0,
                    max: 0,
                    mean: 0,
                    median: 0,
                    d10: 0,
                    d50: 0,
                    d90: 0,
                    variance: 0,
                    stdDev: 0,
                    uniformity: 0
                },
                gapRelated: {
                    gapEfficiency: 0,
                    sizeToGapRatio: 0,
                    expectedSize: 0,
                    deviation: 0
                },
                finenessIndex: 0
            };

            this.sieves.forEach(sieve => {
                result.sizeDistribution[sieve.name] = {
                    label: sieve.label,
                    count: 0,
                    percentage: 0,
                    min: sieve.min,
                    max: sieve.max,
                    color: sieve.color
                };
            });

            return result;
        }

        calculateGapRelatedMetrics(sizes, avgSize, currentGap) {
            const gap = currentGap || 2.0;
            const gapNorm = (gap - MILL_CONSTANTS.GAP_MIN) / (MILL_CONSTANTS.GAP_MAX - MILL_CONSTANTS.GAP_MIN);
            const gapEff = Math.max(0.1, 1 - gapNorm * 0.8);
            const sizeToGapRatio = avgSize / gap;
            const gapFactor = Math.max(0.3, 1 + (gap - MILL_CONSTANTS.GAP_MIN) * 0.2);
            const expectedSize = MILL_CONSTANTS.POWDER_BASE_SIZE * gapFactor;
            const deviation = Math.abs(avgSize - expectedSize) / expectedSize * 100;

            return {
                gapEfficiency: gapEff,
                sizeToGapRatio: sizeToGapRatio,
                expectedSize: expectedSize,
                deviation: deviation
            };
        }

        calculateFinenessIndex(analysis) {
            if (analysis.totalParticles === 0) return 0;
            const finePct = analysis.sizeDistribution.fine.percentage;
            const mediumPct = analysis.sizeDistribution.medium.percentage;
            const uniformity = analysis.statistics.uniformity;
            const d50 = analysis.statistics.d50;
            
            const sizeFactor = Math.max(0, 100 - d50 * 15);
            
            return (finePct * 1.0 + mediumPct * 0.5 + uniformity * 0.3) * (sizeFactor / 100);
        }

        formatForStorage(analysis) {
            return JSON.stringify({
                sieves: this.sieves.map(s => ({
                    name: s.name,
                    label: s.label,
                    count: analysis.sizeDistribution[s.name]?.count || 0,
                    percentage: analysis.sizeDistribution[s.name]?.percentage || 0,
                    min: s.min,
                    max: s.max
                })),
                statistics: analysis.statistics,
                gapRelated: analysis.gapRelated,
                finenessIndex: analysis.finenessIndex
            });
        }

        parseFromStorage(jsonString) {
            try {
                return JSON.parse(jsonString);
            } catch(e) {
                return null;
            }
        }
    }

    class AncientMillFramework {
        constructor() {
            this.equation = new AncientMillEquation();
            this.sieve = new ParticleSieveAnalysis();
            this.runtime = {
                totalRuntime: 0,
                totalGrainsProcessed: 0,
                totalPowderProduced: 0,
                history: []
            };
        }

        setProcessParams(params) {
            this.equation.setParams(params);
        }

        updateWear(deltaTime) {
            const wearIncrement = this.equation.calculateWearIncrement(deltaTime);
            this.equation.params.wheelWear += wearIncrement;
            this.runtime.totalRuntime += deltaTime;
            return wearIncrement;
        }

        processGrain(grain) {
            const result = this.equation.getCrushResult(grain);
            
            if (result.crushed) {
                this.runtime.totalGrainsProcessed++;
                this.runtime.totalPowderProduced += result.particleCount;
            }
            
            return result;
        }

        analyzePowder(powderParticles, currentGap) {
            const gap = currentGap || this.equation.params.gap;
            const analysis = this.sieve.analyze(powderParticles, gap);
            
            analysis.gapRelated = this.sieve.calculateGapRelatedMetrics(
                powderParticles.map(p => p.size),
                analysis.statistics.mean,
                gap
            );
            analysis.finenessIndex = this.sieve.calculateFinenessIndex(analysis);
            
            return analysis;
        }

        getYieldRate(grainCount, powderCount) {
            const total = grainCount + powderCount;
            if (total === 0) return 0;
            return (powderCount / total) * 100;
        }

        getWearPercentage() {
            return Math.min(100, this.equation.params.wheelWear / MILL_CONSTANTS.MAX_WEAR * 100);
        }

        getCurrentMetrics() {
            const gapEff = this.equation.calculateGapEfficiency();
            const shearRate = this.equation.calculateShearRate();
            const friction = this.equation.calculateFrictionForce();
            const wearFactor = this.equation.calculateWearFactor();
            
            return {
                gapEfficiency: gapEff,
                shearRate: shearRate,
                frictionForce: friction,
                wearFactor: wearFactor.overall,
                grooveDepthFactor: wearFactor.grooveDepth,
                sharpnessFactor: wearFactor.sharpness,
                wearPercentage: this.getWearPercentage(),
                crushingForce: this.equation.calculateCrushingForce()
            };
        }

        reset() {
            this.equation.params.wheelWear = 0;
            this.runtime = {
                totalRuntime: 0,
                totalGrainsProcessed: 0,
                totalPowderProduced: 0,
                history: []
            };
        }

        getFrameworkInfo() {
            return {
                name: '古代石碾粉碎模型',
                version: '2.0',
                description: '整合剪切、间隙、磨损三位一体的古代粉碎物理模型',
                constants: MILL_CONSTANTS
            };
        }
    }

    return {
        AncientMillFramework: AncientMillFramework,
        AncientMillEquation: AncientMillEquation,
        ParticleSieveAnalysis: ParticleSieveAnalysis,
        MILL_CONSTANTS: MILL_CONSTANTS
    };
})();

if (typeof module !== 'undefined' && module.exports) {
    module.exports = AncientMillPhysics;
}
