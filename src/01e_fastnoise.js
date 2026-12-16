// ======================= PACZKA L: FASTNOISE LITE =======================
// FastNoise Lite (MIT, Jordan Peck / Auburn) — przycięta wersja: tylko
// OpenSimplex2 2D + fraktal FBm, których używa gra (rozrzut drzew i krzewów,
// skupiska zasp). Pełna biblioteka ma 131 KB; ta wersja zachowuje ten sam
// algorytm i wyniki dla używanego trybu (zweryfikowane względem oryginału).
// MIT License
// Copyright(c) 2023 Jordan Peck (jordan.me2@gmail.com)
// Copyright(c) 2023 Contributors
// IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
class FastNoiseLite {
    static NoiseType = Object.freeze({ OpenSimplex2: "OpenSimplex2", OpenSimplex2S: "OpenSimplex2S", Cellular: "Cellular", Perlin: "Perlin", ValueCubic: "ValueCubic", Value: "Value" });
    static FractalType = Object.freeze({ None: "None", FBm: "FBm", Ridged: "Ridged", PingPong: "PingPong", DomainWarpProgressive: "DomainWarpProgressive", DomainWarpIndependent: "DomainWarpIndependent" });
    _Seed = 1337;
    _Frequency = 0.01;
    _NoiseType = FastNoiseLite.NoiseType.OpenSimplex2;
    _FractalType = FastNoiseLite.FractalType.None;
    _Octaves = 3;
    _Lacunarity = 2.0;
    _Gain = 0.5;
    _WeightedStrength = 0.0;
    _FractalBounding = 1 / 1.75;
    _PrimeX = 501125321;
    _PrimeY = 1136930381;
    constructor(seed) { if (seed !== undefined) this._Seed = seed; }
    SetSeed(seed) { this._Seed = seed; }
    SetFrequency(frequency) { this._Frequency = frequency; }
    SetNoiseType(noiseType) { this._NoiseType = noiseType; }
    SetFractalType(fractalType) { this._FractalType = fractalType; }
    SetFractalOctaves(octaves) { this._Octaves = octaves; this._CalculateFractalBounding(); }
    SetFractalLacunarity(lacunarity) { this._Lacunarity = lacunarity; }
    SetFractalGain(gain) { this._Gain = gain; this._CalculateFractalBounding(); }
    SetFractalWeightedStrength(weightedStrength) { this._WeightedStrength = weightedStrength; }
    static _Lerp(a, b, t) { return a + t * (b - a); }
    GetNoise(x, y) {
        x *= this._Frequency; y *= this._Frequency;
        const F2 = 0.5 * (1.7320508075688772935274463415059 - 1);
        const tt = (x + y) * F2; x += tt; y += tt;
        return this._FractalType === FastNoiseLite.FractalType.FBm
            ? this._GenFractalFBmR2(x, y) : this._GenNoiseSingleR2(this._Seed, x, y);
    }
    _Gradients2D = (() => { const b = [0.130526192220052,0.99144486137381,0.38268343236509,0.923879532511287,0.608761429008721,0.793353340291235,0.130526192220051,0.60876142900872]; return [..."abcdeffedcbgbodkfpenclajijklmnnmlkjijglcnemfkdibabcdeffedcbgbodkfpenclajijklmnnmlkjijglcnemfkdibabcdeffedcbgbodkfpenclajijklmnnmlkjijglcnemfkdibabcdeffedcbgbodkfpenclajijklmnnmlkjijglcnemfkdibabcdeffedcbgbodkfpenclajijklmnnmlkjijglcnemfkdibcddcdkclkllklckd"].map(c => { const i = c.charCodeAt(0) - 97; return i < 8 ? b[i] : -b[i - 8]; }); })();
    _CalculateFractalBounding() {
        let gain = Math.abs(this._Gain);
        let amp = gain;
        let ampFractal = 1.0;
        for (let i = 1; i < this._Octaves; i++) {
            ampFractal += amp;
            amp *= gain;
        }
        this._FractalBounding = 1 / ampFractal;
    }
    _HashR2(seed, xPrimed, yPrimed) {
        let hash = seed ^ xPrimed ^ yPrimed;
        hash = Math.imul(hash, 0x27d4eb2d);
        return hash;
    }
    _GradCoordR2(seed, xPrimed, yPrimed, xd, yd) {
        let hash = this._HashR2(seed, xPrimed, yPrimed);
        hash ^= hash >> 15;
        hash &= 127 << 1;
        let xg = this._Gradients2D[hash];
        let yg = this._Gradients2D[hash | 1];
        return xd * xg + yd * yg;
    }
    _GenNoiseSingleR2(seed, x, y) {
        switch (this._NoiseType) {
            case FastNoiseLite.NoiseType.OpenSimplex2:
                return this._SingleOpenSimplex2R2(seed, x, y);
            case FastNoiseLite.NoiseType.OpenSimplex2S:
                return this._SingleOpenSimplex2SR2(seed, x, y);
            case FastNoiseLite.NoiseType.Cellular:
                return this._SingleCellularR2(seed, x, y);
            case FastNoiseLite.NoiseType.Perlin:
                return this._SinglePerlinR2(seed, x, y);
            case FastNoiseLite.NoiseType.ValueCubic:
                return this._SingleValueCubicR2(seed, x, y);
            case FastNoiseLite.NoiseType.Value:
                return this._SingleValueR2(seed, x, y);
            default:
                return 0;
        }
    }
    _GenFractalFBmR2(x,y) {
        let seed = this._Seed;
        let sum = 0;
        let amp = this._FractalBounding;
        for (let i = 0; i < this._Octaves; i++) {
            let noise = this._GenNoiseSingleR2(seed++, x, y);
            sum += noise * amp;
            amp *= FastNoiseLite._Lerp(1.0, Math.min(noise + 1, 2) * 0.5, this._WeightedStrength);
            x *= this._Lacunarity;
            y *= this._Lacunarity;
            amp *= this._Gain;
        }
        return sum;
    }
    _SingleOpenSimplex2R2(seed,x,y) {
        const SQRT3 = 1.7320508075688772935274463415059;
        const G2 = (3 - SQRT3) / 6;
        let i = Math.floor(x);
        let j = Math.floor(y);
        let xi = x - i;
        let yi = y - j;
        let t = (xi + yi) * G2;
        let x0 = xi - t;
        let y0 = yi - t;
        i = Math.imul(i, this._PrimeX);
        j = Math.imul(j, this._PrimeY);
        let n0, n1, n2;
        let a = 0.5 - x0 * x0 - y0 * y0;
        if (a <= 0) {
            n0 = 0;
        } else {
            n0 = a * a * (a * a) * this._GradCoordR2(seed, i, j, x0, y0);
        }
        let c = 2 * (1 - 2 * G2) * (1 / G2 - 2) * t + (-2 * (1 - 2 * G2) * (1 - 2 * G2) + a);
        if (c <= 0) {
            n2 = 0;
        } else {
            let x2 = x0 + (2 * G2 - 1);
            let y2 = y0 + (2 * G2 - 1);
            n2 = c * c * (c * c) * this._GradCoordR2(seed, i + this._PrimeX, j + this._PrimeY, x2, y2);
        }
        if (y0 > x0) {
            let x1 = x0 + G2;
            let y1 = y0 + (G2 - 1);
            let b = 0.5 - x1 * x1 - y1 * y1;
            if (b <= 0) {
                n1 = 0;
            } else {
                n1 = b * b * (b * b) * this._GradCoordR2(seed, i, j + this._PrimeY, x1, y1);
            }
        } else {
            let x1 = x0 + (G2 - 1);
            let y1 = y0 + G2;
            let b = 0.5 - x1 * x1 - y1 * y1;
            if (b <= 0) {
                n1 = 0;
            } else {
                n1 = b * b * (b * b) * this._GradCoordR2(seed, i + this._PrimeX, j, x1, y1);
            }
        }
        return (n0 + n1 + n2) * 99.83685446303647;
    }
}
// Szum terenu gry: deterministyczne ziarno, dwie skale (skupiska + detal).
const NOISE = (() => {
  const a = new FastNoiseLite(20261216);
  a.SetNoiseType(FastNoiseLite.NoiseType.OpenSimplex2);
  a.SetFractalType(FastNoiseLite.FractalType.FBm);
  a.SetFractalOctaves(3); a.SetFrequency(0.004);
  const b = new FastNoiseLite(77031);
  b.SetNoiseType(FastNoiseLite.NoiseType.OpenSimplex2);
  b.SetFrequency(0.03);
  return { cluster: (x, z) => a.GetNoise(x, z), detail: (x, z) => b.GetNoise(x, z) };
})();
