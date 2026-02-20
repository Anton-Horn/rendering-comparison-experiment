import { spawn, spawnSync } from "child_process";
import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
function usage() {
    console.log(`Usage: bun scripts/assets/generate-images.ts [options]

Options:
  --out-dir <dir>    Output base directory (default: assets)
  --count <number>   Number of product images (default: 20)
  --size <WxH>       Product size (default: 400x400)
  --hero-size <WxH>  Hero size (default: 1200x400)
  --seed <number>    Random seed (default: 42)
  --help             Show this help
`);
}
function parseSize(value) {
    const parts = value.toLowerCase().replace("x", ":").split(":");
    if (parts.length !== 2) {
        throw new Error("Size must be WIDTHxHEIGHT");
    }
    const width = Number(parts[0]);
    const height = Number(parts[1]);
    if (!Number.isFinite(width) || !Number.isFinite(height) || width <= 0 || height <= 0) {
        throw new Error("Size must be positive numbers");
    }
    return [width, height];
}
function parseArgs(argv) {
    const defaults = {
        outDir: "assets",
        count: 20,
        size: [400, 400],
        heroSize: [1200, 400],
        seed: 42,
    };
    let i = 0;
    const readValue = (flag) => {
        const value = argv[++i];
        if (!value || value.startsWith("--")) {
            throw new Error(`Missing value for ${flag}`);
        }
        return value;
    };
    for (; i < argv.length; i += 1) {
        const arg = argv[i];
        switch (arg) {
            case "--out-dir":
                defaults.outDir = readValue("--out-dir");
                break;
            case "--count":
                defaults.count = Number(readValue("--count"));
                break;
            case "--size":
                defaults.size = parseSize(readValue("--size"));
                break;
            case "--hero-size":
                defaults.heroSize = parseSize(readValue("--hero-size"));
                break;
            case "--seed":
                defaults.seed = Number(readValue("--seed"));
                break;
            case "--help":
                usage();
                process.exit(0);
            default:
                if (arg.startsWith("--")) {
                    throw new Error(`Unknown option: ${arg}`);
                }
                break;
        }
    }
    if (!Number.isFinite(defaults.count) || defaults.count <= 0) {
        throw new Error("Count must be a positive number");
    }
    if (!Number.isFinite(defaults.seed)) {
        throw new Error("Seed must be a number");
    }
    return defaults;
}
function mulberry32(seed) {
    let t = seed >>> 0;
    return () => {
        t += 0x6d2b79f5;
        let r = Math.imul(t ^ (t >>> 15), 1 | t);
        r ^= r + Math.imul(r ^ (r >>> 7), 61 | r);
        return ((r ^ (r >>> 14)) >>> 0) / 4294967296;
    };
}
function randInt(rng, min, max) {
    return Math.floor(rng() * (max - min + 1)) + min;
}
function clampByte(value) {
    if (value < 0)
        return 0;
    if (value > 255)
        return 255;
    return value;
}
function buildPpmBuffer(size, rng) {
    const [width, height] = size;
    const header = Buffer.from(`P6\n${width} ${height}\n255\n`, "ascii");
    const data = Buffer.alloc(width * height * 3);
    const base = [randInt(rng, 30, 220), randInt(rng, 30, 220), randInt(rng, 30, 220)];
    const accent = [randInt(rng, 30, 220), randInt(rng, 30, 220), randInt(rng, 30, 220)];
    const widthDenom = Math.max(1, width - 1);
    const heightDenom = Math.max(1, height - 1);
    let offset = 0;
    for (let y = 0; y < height; y += 1) {
        const s = y / heightDenom;
        for (let x = 0; x < width; x += 1) {
            const t = x / widthDenom;
            const wave = 0.5 + 0.5 * Math.sin((x + y) * 0.08);
            const r = Math.floor(base[0] * (1 - t) + accent[0] * t * wave);
            const g = Math.floor(base[1] * (1 - s) + accent[1] * s * wave);
            const b = Math.floor(base[2] * (0.6 + 0.4 * wave));
            data[offset++] = clampByte(r);
            data[offset++] = clampByte(g);
            data[offset++] = clampByte(b);
        }
    }
    return Buffer.concat([header, data]);
}
function findConverter() {
    const candidates = ["magick", "convert"];
    for (const candidate of candidates) {
        const result = spawnSync("which", [candidate], { stdio: "ignore" });
        if (result.status === 0) {
            return candidate;
        }
    }
    return null;
}
async function run(cmd, args) {
    const child = spawn(cmd, args, { stdio: "inherit" });
    await new Promise((resolve, reject) => {
        child.on("error", reject);
        child.on("close", (code) => {
            if (code === 0) {
                resolve();
            }
            else {
                reject(new Error(`${cmd} exited with code ${code ?? "unknown"}`));
            }
        });
    });
}
async function convertToJpg(ppmPath, jpgPath) {
    const converter = findConverter();
    if (!converter) {
        throw new Error("ImageMagick not found (need magick or convert).");
    }
    if (converter === "magick") {
        await run("magick", ["convert", ppmPath, jpgPath]);
    }
    else {
        await run("convert", [ppmPath, jpgPath]);
    }
}
async function generateImage(target, size, rng) {
    const tmpDir = await mkdtemp(path.join(os.tmpdir(), "experiment-images-"));
    const ppmPath = path.join(tmpDir, `${path.basename(target, path.extname(target))}.ppm`);
    try {
        const buffer = buildPpmBuffer(size, rng);
        await writeFile(ppmPath, buffer);
        await convertToJpg(ppmPath, target);
    }
    finally {
        await rm(tmpDir, { recursive: true, force: true });
    }
}
async function main() {
    const options = parseArgs(process.argv.slice(2));
    const baseDir = path.resolve(process.cwd(), options.outDir);
    const productsDir = path.join(baseDir, "products");
    await mkdir(productsDir, { recursive: true });
    const rng = mulberry32(options.seed);
    await generateImage(path.join(baseDir, "hero.jpg"), options.heroSize, rng);
    for (let index = 1; index <= options.count; index += 1) {
        const target = path.join(productsDir, `product-${index}.jpg`);
        await generateImage(target, options.size, rng);
    }
}
main().catch((error) => {
    console.error("Image generation failed:", error);
    process.exit(1);
});
