function mean(values) {
    return values.reduce((sum, value) => sum + value, 0) / values.length;
}
function sampleVariance(values, valueMean = mean(values)) {
    const n = values.length;
    if (n < 2) {
        return 0;
    }
    const sumSquares = values.reduce((sum, value) => sum + Math.pow(value - valueMean, 2), 0);
    return sumSquares / (n - 1);
}
function erf(x) {
    const sign = Math.sign(x) || 1;
    const absX = Math.abs(x);
    const a1 = 0.254829592;
    const a2 = -0.284496736;
    const a3 = 1.421413741;
    const a4 = -1.453152027;
    const a5 = 1.061405429;
    const p = 0.3275911;
    const t = 1 / (1 + p * absX);
    const y = 1 - (((((a5 * t + a4) * t + a3) * t + a2) * t + a1) * t * Math.exp(-absX * absX));
    return sign * y;
}
function normalCdf(x) {
    return 0.5 * (1 + erf(x / Math.SQRT2));
}
function inverseNormal(p) {
    if (p <= 0 || p >= 1) {
        throw new Error('Inverse normal requires 0 < p < 1.');
    }
    const a = [
        -3.969683028665376e+01,
        2.209460984245205e+02,
        -2.759285104469687e+02,
        1.383577518672690e+02,
        -3.066479806614716e+01,
        2.506628277459239e+00
    ];
    const b = [
        -5.447609879822406e+01,
        1.615858368580409e+02,
        -1.556989798598866e+02,
        6.680131188771972e+01,
        -1.328068155288572e+01
    ];
    const c = [
        -7.784894002430293e-03,
        -3.223964580411365e-01,
        -2.400758277161838e+00,
        -2.549732539343734e+00,
        4.374664141464968e+00,
        2.938163982698783e+00
    ];
    const d = [
        7.784695709041462e-03,
        3.224671290700398e-01,
        2.445134137142996e+00,
        3.754408661907416e+00
    ];
    const plow = 0.02425;
    const phigh = 1 - plow;
    if (p < plow) {
        const q = Math.sqrt(-2 * Math.log(p));
        return (((((c[0] * q + c[1]) * q + c[2]) * q + c[3]) * q + c[4]) * q + c[5]) /
            ((((d[0] * q + d[1]) * q + d[2]) * q + d[3]) * q + 1);
    }
    if (p > phigh) {
        const q = Math.sqrt(-2 * Math.log(1 - p));
        return -(((((c[0] * q + c[1]) * q + c[2]) * q + c[3]) * q + c[4]) * q + c[5]) /
            ((((d[0] * q + d[1]) * q + d[2]) * q + d[3]) * q + 1);
    }
    const q = p - 0.5;
    const r = q * q;
    return (((((a[0] * r + a[1]) * r + a[2]) * r + a[3]) * r + a[4]) * r + a[5]) * q /
        (((((b[0] * r + b[1]) * r + b[2]) * r + b[3]) * r + b[4]) * r + 1);
}
function logGamma(z) {
    const coefficients = [
        676.5203681218851,
        -1259.1392167224028,
        771.32342877765313,
        -176.61502916214059,
        12.507343278686905,
        -0.13857109526572012,
        9.9843695780195716e-6,
        1.5056327351493116e-7
    ];
    if (z < 0.5) {
        return Math.log(Math.PI) - Math.log(Math.sin(Math.PI * z)) - logGamma(1 - z);
    }
    const adjusted = z - 1;
    let x = 0.99999999999980993;
    for (let i = 0; i < coefficients.length; i += 1) {
        x += coefficients[i] / (adjusted + i + 1);
    }
    const t = adjusted + coefficients.length - 0.5;
    return 0.5 * Math.log(2 * Math.PI) + (adjusted + 0.5) * Math.log(t) - t + Math.log(x);
}
function betacf(a, b, x) {
    const maxIterations = 200;
    const eps = 3e-7;
    let qab = a + b;
    let qap = a + 1;
    let qam = a - 1;
    let c = 1;
    let d = 1 - (qab * x) / qap;
    if (Math.abs(d) < 1e-30) {
        d = 1e-30;
    }
    d = 1 / d;
    let h = d;
    for (let m = 1; m <= maxIterations; m += 1) {
        const m2 = 2 * m;
        let aa = (m * (b - m) * x) / ((qam + m2) * (a + m2));
        d = 1 + aa * d;
        if (Math.abs(d) < 1e-30) {
            d = 1e-30;
        }
        c = 1 + aa / c;
        if (Math.abs(c) < 1e-30) {
            c = 1e-30;
        }
        d = 1 / d;
        h *= d * c;
        aa = (-(a + m) * (qab + m) * x) / ((a + m2) * (qap + m2));
        d = 1 + aa * d;
        if (Math.abs(d) < 1e-30) {
            d = 1e-30;
        }
        c = 1 + aa / c;
        if (Math.abs(c) < 1e-30) {
            c = 1e-30;
        }
        d = 1 / d;
        const delta = d * c;
        h *= delta;
        if (Math.abs(delta - 1) < eps) {
            break;
        }
    }
    return h;
}
function betai(a, b, x) {
    if (x <= 0) {
        return 0;
    }
    if (x >= 1) {
        return 1;
    }
    const bt = Math.exp(logGamma(a + b) - logGamma(a) - logGamma(b) + a * Math.log(x) + b * Math.log(1 - x));
    if (x < (a + 1) / (a + b + 2)) {
        return (bt * betacf(a, b, x)) / a;
    }
    return 1 - (bt * betacf(b, a, 1 - x)) / b;
}
function tCdf(t, df) {
    const x = df / (df + t * t);
    const ib = betai(df / 2, 0.5, x);
    if (t >= 0) {
        return 1 - 0.5 * ib;
    }
    return 0.5 * ib;
}
function fCdf(f, df1, df2) {
    const x = (df1 * f) / (df1 * f + df2);
    return betai(df1 / 2, df2 / 2, x);
}
export function calculateCohenD(group1, group2) {
    if (group1.length < 2 || group2.length < 2) {
        return 0;
    }
    const mean1 = mean(group1);
    const mean2 = mean(group2);
    const var1 = sampleVariance(group1, mean1);
    const var2 = sampleVariance(group2, mean2);
    const pooled = Math.sqrt(((group1.length - 1) * var1 + (group2.length - 1) * var2) /
        (group1.length + group2.length - 2));
    if (pooled === 0) {
        return 0;
    }
    return (mean1 - mean2) / pooled;
}
export function welchTTest(group1, group2, alpha = 0.05) {
    if (group1.length < 2 || group2.length < 2) {
        return {
            testName: "Welch's t-test",
            statistic: 0,
            pValue: 1,
            significant: false,
            alpha
        };
    }
    const mean1 = mean(group1);
    const mean2 = mean(group2);
    const var1 = sampleVariance(group1, mean1);
    const var2 = sampleVariance(group2, mean2);
    const n1 = group1.length;
    const n2 = group2.length;
    const numerator = mean1 - mean2;
    const denominator = Math.sqrt(var1 / n1 + var2 / n2);
    const t = denominator === 0 ? 0 : numerator / denominator;
    const dfNumerator = Math.pow(var1 / n1 + var2 / n2, 2);
    const dfDenominator = (Math.pow(var1 / n1, 2) / (n1 - 1)) + (Math.pow(var2 / n2, 2) / (n2 - 1));
    const df = dfDenominator === 0 ? n1 + n2 - 2 : dfNumerator / dfDenominator;
    const pValue = Math.min(1, 2 * (1 - tCdf(Math.abs(t), df)));
    return {
        testName: "Welch's t-test",
        statistic: t,
        pValue,
        significant: pValue < alpha,
        alpha
    };
}
export function oneWayANOVA(groups, alpha = 0.05) {
    const validGroups = groups.filter(group => group.length > 0);
    const totalN = validGroups.reduce((sum, group) => sum + group.length, 0);
    if (validGroups.length < 2 || totalN === 0) {
        return {
            testName: 'One-way ANOVA',
            statistic: 0,
            pValue: 1,
            significant: false,
            alpha
        };
    }
    const groupMeans = validGroups.map(group => mean(group));
    const grandMean = validGroups.reduce((sum, group, index) => sum + groupMeans[index] * group.length, 0) / totalN;
    let ssBetween = 0;
    let ssWithin = 0;
    validGroups.forEach((group, index) => {
        const groupMean = groupMeans[index];
        ssBetween += group.length * Math.pow(groupMean - grandMean, 2);
        ssWithin += group.reduce((sum, value) => sum + Math.pow(value - groupMean, 2), 0);
    });
    const dfBetween = validGroups.length - 1;
    const dfWithin = totalN - validGroups.length;
    const msBetween = ssBetween / dfBetween;
    const msWithin = dfWithin === 0 ? 0 : ssWithin / dfWithin;
    const f = msWithin === 0 ? 0 : msBetween / msWithin;
    const pValue = Math.min(1, 1 - fCdf(f, dfBetween, dfWithin));
    return {
        testName: 'One-way ANOVA',
        statistic: f,
        pValue,
        significant: pValue < alpha,
        alpha
    };
}
export function bonferroniCorrection(pValues, alpha = 0.05) {
    const m = pValues.length || 1;
    return pValues.map(pValue => Math.min(1, pValue * m));
}
export function shapiroWilkTest(values, alpha = 0.05) {
    if (values.length < 3) {
        return {
            testName: 'Shapiro-Wilk',
            statistic: 1,
            pValue: 1,
            significant: false,
            alpha,
            interpretation: 'Insufficient sample size for normality test.'
        };
    }
    const sorted = [...values].sort((a, b) => a - b);
    const n = sorted.length;
    const sampleMean = mean(sorted);
    const denominator = sorted.reduce((sum, value) => sum + Math.pow(value - sampleMean, 2), 0);
    const m = sorted.map((_, index) => {
        const position = (index + 1 - 0.375) / (n + 0.25);
        return inverseNormal(position);
    });
    const norm = Math.sqrt(m.reduce((sum, value) => sum + value * value, 0));
    const a = m.map(value => value / norm);
    const numerator = Math.pow(sorted.reduce((sum, value, index) => sum + a[index] * value, 0), 2);
    const w = denominator === 0 ? 1 : numerator / denominator;
    if (w >= 1) {
        return {
            testName: 'Shapiro-Wilk',
            statistic: w,
            pValue: 1,
            significant: false,
            alpha
        };
    }
    const lnN = Math.log(n);
    const y = Math.log(1 - w);
    let mu;
    let sigma;
    if (n <= 11) {
        mu = -0.0006714 * Math.pow(n, 3) + 0.025054 * Math.pow(n, 2) - 0.39978 * n + 0.5440;
        sigma = Math.exp(-0.0020322 * Math.pow(n, 3) + 0.062767 * Math.pow(n, 2) - 0.77857 * n + 1.3822);
    }
    else {
        mu = -1.5861 + 0.31082 * lnN - 0.083751 * Math.pow(lnN, 2) + 0.0038915 * Math.pow(lnN, 3);
        sigma = Math.exp(-0.4803 + 0.082676 * lnN - 0.041832 * Math.pow(lnN, 2) + 0.0030302 * Math.pow(lnN, 3));
    }
    const z = (y - mu) / sigma;
    const pValue = Math.max(0, Math.min(1, normalCdf(z)));
    return {
        testName: 'Shapiro-Wilk',
        statistic: w,
        pValue,
        significant: pValue < alpha,
        alpha,
        interpretation: 'Approximate p-value'
    };
}
export function calculatePower(effectSize, n, alpha = 0.05) {
    if (n <= 0 || effectSize === 0) {
        return 0;
    }
    const zAlpha = inverseNormal(1 - alpha / 2);
    const nonCentrality = effectSize * Math.sqrt(n / 2);
    const beta = normalCdf(zAlpha - nonCentrality) - normalCdf(-zAlpha - nonCentrality);
    return Math.max(0, Math.min(1, 1 - beta));
}
function runSanityChecks() {
    const sampleA = [120, 130, 125, 140, 150, 135];
    const sampleB = [160, 155, 170, 165, 172, 168];
    const tTest = welchTTest(sampleA, sampleB);
    const anova = oneWayANOVA([sampleA, sampleB]);
    const normality = shapiroWilkTest(sampleA);
    const power = calculatePower(0.5, 30);
    console.log('Statistical tests sanity check:');
    console.log({ tTest, anova, normality, power });
}
const isMain = Boolean(import.meta.main);
if (isMain) {
    runSanityChecks();
}
