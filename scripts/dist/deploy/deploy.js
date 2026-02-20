import { spawn } from "child_process";
import fs from "fs";
import os from "os";
import path from "path";
import readline from "readline";
import { fileURLToPath } from "url";
import { NodeSSH } from "node-ssh";
const scriptDir = path.dirname(fileURLToPath(import.meta.url));
const APP_SERVER_PRIVATE_IP = "10.0.1.2";
function usage() {
    console.log(`Usage: bun scripts/deploy/deploy.ts [options]

Options:
  --auto-approve              Run terraform apply with -auto-approve
  --measurement-server-ip <ip> Override terraform output measurement_server_ip
  --ssh-user <user>           SSH user (default: root)
  --ssh-key <path>            SSH private key path
  --remote-path <path>        Remote deploy path (default: /opt/experiment)
  --terraform-dir <path>      Terraform dir (default: infrastructure/terraform)
  --repo-root <path>          Repo root (default: parent of scripts/)
  --help                      Show this help

Two-Server Architecture:
  - Measurement server (Helsinki): Public SSH access, runs Lighthouse
  - Application server (Nuremberg): Private network only (${APP_SERVER_PRIVATE_IP})

  All access to application server goes through measurement server as jump host.
`);
}
function expandHome(value) {
    if (value.startsWith("~")) {
        return path.join(os.homedir(), value.slice(1));
    }
    return value;
}
function parseArgs(argv) {
    const defaults = {
        autoApprove: false,
        repoRoot: path.resolve(scriptDir, "..", ".."),
        remotePath: "/opt/experiment",
        sshUser: "root",
        terraformDir: path.resolve(scriptDir, "..", "..", "infrastructure", "terraform"),
    };
    const provided = {
        measurementServerIp: false,
        sshKey: false,
        sshUser: false,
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
            case "--auto-approve":
                defaults.autoApprove = true;
                break;
            case "--measurement-server-ip":
                defaults.measurementServerIp = readValue("--measurement-server-ip");
                provided.measurementServerIp = true;
                break;
            case "--ssh-user":
                defaults.sshUser = readValue("--ssh-user");
                provided.sshUser = true;
                break;
            case "--ssh-key":
                defaults.sshKey = readValue("--ssh-key");
                provided.sshKey = true;
                break;
            case "--remote-path":
                defaults.remotePath = readValue("--remote-path");
                break;
            case "--terraform-dir":
                defaults.terraformDir = readValue("--terraform-dir");
                break;
            case "--repo-root":
                defaults.repoRoot = readValue("--repo-root");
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
    defaults.repoRoot = path.resolve(expandHome(defaults.repoRoot));
    defaults.terraformDir = path.resolve(expandHome(defaults.terraformDir));
    if (defaults.sshKey) {
        defaults.sshKey = path.resolve(expandHome(defaults.sshKey));
    }
    return { options: defaults, provided };
}
function createPrompter() {
    const rl = readline.createInterface({
        input: process.stdin,
        output: process.stdout,
    });
    const ask = (question) => new Promise((resolve) => {
        rl.question(question, (answer) => resolve(answer));
    });
    return {
        ask,
        close: () => rl.close(),
    };
}
async function promptRequired(ask, label, defaultValue) {
    const suffix = defaultValue ? ` [${defaultValue}]` : "";
    while (true) {
        const answer = (await ask(`${label}${suffix}: `)).trim();
        if (answer) {
            return answer;
        }
        if (defaultValue) {
            return defaultValue;
        }
        console.log(`${label} is required.`);
    }
}
async function promptOptional(ask, label, defaultValue) {
    const suffix = defaultValue ? ` [${defaultValue}]` : "";
    const answer = (await ask(`${label}${suffix}: `)).trim();
    if (answer) {
        return answer;
    }
    return defaultValue || undefined;
}
function defaultSshKeyPath() {
    const candidate = path.join(os.homedir(), ".ssh", "id_ed25519");
    return fs.existsSync(candidate) ? candidate : undefined;
}
async function run(cmd, args, options) {
    const child = spawn(cmd, args, {
        cwd: options?.cwd,
        stdio: "inherit",
    });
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
async function runCapture(cmd, args, options) {
    const child = spawn(cmd, args, {
        cwd: options?.cwd,
        stdio: ["ignore", "pipe", "inherit"],
    });
    const output = await new Promise((resolve, reject) => {
        let data = "";
        if (!child.stdout) {
            reject(new Error(`${cmd} did not provide stdout`));
            return;
        }
        child.stdout.setEncoding("utf8");
        child.stdout.on("data", (chunk) => {
            data += chunk;
        });
        child.on("error", reject);
        child.on("close", (code) => {
            if (code === 0) {
                resolve(data.trim());
            }
            else {
                reject(new Error(`${cmd} exited with code ${code ?? "unknown"}`));
            }
        });
    });
    return output;
}
function sleep(ms) {
    return new Promise((resolve) => setTimeout(resolve, ms));
}
const EXCLUDE_PATTERNS = [
    "node_modules",
    ".next",
    ".git",
    ".venv",
    ".terraform",
    "terraform.tfstate",
    "terraform.tfstate.backup",
    "terraform.tfvars",
    "results",
];
function shouldExclude(filePath) {
    return EXCLUDE_PATTERNS.some((pattern) => filePath.includes(pattern));
}
async function connectWithRetry(ssh, config, maxAttempts = 30, intervalMs = 10000) {
    for (let attempt = 1; attempt <= maxAttempts; attempt++) {
        try {
            await ssh.connect({
                ...config,
                readyTimeout: 30000,
                keepaliveInterval: 10000,
            });
            return;
        }
        catch (error) {
            if (attempt < maxAttempts) {
                process.stdout.write(`  Attempt ${attempt}/${maxAttempts} failed, retrying in ${intervalMs / 1000}s...\n`);
                await sleep(intervalMs);
            }
            else {
                throw error;
            }
        }
    }
}
async function connectViaJumpHost(jumpSsh, targetHost, username, privateKeyPath, maxAttempts = 30, intervalMs = 10000) {
    const targetSsh = new NodeSSH();
    for (let attempt = 1; attempt <= maxAttempts; attempt++) {
        try {
            const stream = await jumpSsh.forwardOut("127.0.0.1", 0, targetHost, 22);
            await targetSsh.connect({
                host: targetHost,
                username,
                privateKeyPath,
                sock: stream,
                readyTimeout: 30000,
                keepaliveInterval: 10000,
            });
            return targetSsh;
        }
        catch (error) {
            if (attempt < maxAttempts) {
                process.stdout.write(`  Attempt ${attempt}/${maxAttempts} failed, retrying in ${intervalMs / 1000}s...\n`);
                await sleep(intervalMs);
            }
            else {
                throw error;
            }
        }
    }
    throw new Error(`Failed to connect to ${targetHost} after ${maxAttempts} attempts`);
}
async function waitForCloudInit(ssh, host, maxAttempts = 60, intervalMs = 10000) {
    for (let attempt = 1; attempt <= maxAttempts; attempt++) {
        try {
            const result = await ssh.execCommand("cloud-init status 2>/dev/null || echo 'status: done'");
            if (result.stdout.includes("status: done")) {
                return;
            }
            if (result.stdout.includes("status: error")) {
                console.warn(`  Warning: cloud-init error on ${host}, continuing...`);
                return;
            }
            if (attempt < maxAttempts) {
                process.stdout.write(`  cloud-init ${attempt}/${maxAttempts}...\n`);
                await sleep(intervalMs);
            }
        }
        catch (error) {
            if (attempt < maxAttempts) {
                await sleep(intervalMs);
            }
            else {
                throw error;
            }
        }
    }
    throw new Error(`Cloud-init did not complete on ${host} after ${maxAttempts} attempts`);
}
async function main() {
    const parsed = parseArgs(process.argv.slice(2));
    const options = parsed.options;
    const provided = parsed.provided;
    if (!fs.existsSync(options.terraformDir)) {
        throw new Error(`Terraform dir not found: ${options.terraformDir}`);
    }
    if (!fs.existsSync(options.repoRoot)) {
        throw new Error(`Repo root not found: ${options.repoRoot}`);
    }
    console.log("Running terraform init/validate/plan/apply...");
    const terraformBaseArgs = [`-chdir=${options.terraformDir}`];
    await run("terraform", [...terraformBaseArgs, "init"]);
    await run("terraform", [...terraformBaseArgs, "validate"]);
    await run("terraform", [...terraformBaseArgs, "plan"]);
    if (options.autoApprove) {
        await run("terraform", [...terraformBaseArgs, "apply", "-auto-approve"]);
    }
    else {
        await run("terraform", [...terraformBaseArgs, "apply"]);
    }
    let measurementServerIp = options.measurementServerIp;
    if (!measurementServerIp) {
        measurementServerIp = await runCapture("terraform", [...terraformBaseArgs, "output", "-raw", "measurement_server_ip"]);
    }
    if (!measurementServerIp) {
        throw new Error("Terraform output measurement_server_ip is empty.");
    }
    let sshUser = options.sshUser;
    let sshKey = options.sshKey;
    const prompter = createPrompter();
    try {
        if (!provided.measurementServerIp) {
            measurementServerIp = await promptRequired(prompter.ask, "Measurement Server IP", measurementServerIp);
        }
        if (!provided.sshUser) {
            sshUser = await promptRequired(prompter.ask, "SSH user", sshUser);
        }
        if (!provided.sshKey) {
            const fallbackKey = sshKey ?? defaultSshKeyPath();
            const enteredKey = await promptOptional(prompter.ask, "SSH key path (leave blank to use SSH agent)", fallbackKey);
            sshKey = enteredKey ? path.resolve(expandHome(enteredKey)) : undefined;
        }
    }
    finally {
        prompter.close();
    }
    if (!sshKey) {
        throw new Error("SSH key path is required");
    }
    console.log(`\nConnecting to measurement server (${measurementServerIp})...`);
    const measurementSsh = new NodeSSH();
    await connectWithRetry(measurementSsh, {
        host: measurementServerIp,
        username: sshUser,
        privateKeyPath: sshKey,
    });
    await waitForCloudInit(measurementSsh, measurementServerIp);
    console.log(`Connecting to application server (${APP_SERVER_PRIVATE_IP}) via jump host...`);
    const appSsh = await connectViaJumpHost(measurementSsh, APP_SERVER_PRIVATE_IP, sshUser, sshKey);
    await waitForCloudInit(appSsh, APP_SERVER_PRIVATE_IP);
    console.log("\nDeploying measurement server...");
    await measurementSsh.execCommand(`mkdir -p ${options.remotePath}`);
    const measurementUploadResult = await measurementSsh.putDirectory(options.repoRoot, options.remotePath, {
        recursive: true,
        concurrency: 10,
        validate: (itemPath) => !shouldExclude(itemPath),
        tick: (localPath, remotePath, error) => {
            if (error) {
                console.error(`  Failed to upload ${localPath}: ${error.message}`);
            }
        },
    });
    if (!measurementUploadResult) {
        throw new Error("Failed to upload to measurement server");
    }
    const bunInstallResult = await measurementSsh.execCommand(`cd ${options.remotePath} && /root/.bun/bin/bun install`, { cwd: options.remotePath });
    if (bunInstallResult.code !== 0 && !bunInstallResult.stderr.includes("Saved lockfile")) {
        console.error("bun install failed:", bunInstallResult.stderr || bunInstallResult.stdout);
        throw new Error("bun install failed");
    }
    await measurementSsh.execCommand(`echo 'SERVER_URL=http://${APP_SERVER_PRIVATE_IP}' > ${options.remotePath}/.env`);
    console.log("  Measurement server ready.");
    console.log("Deploying application server...");
    await appSsh.execCommand(`mkdir -p ${options.remotePath}`);
    const appUploadResult = await appSsh.putDirectory(options.repoRoot, options.remotePath, {
        recursive: true,
        concurrency: 5,
        validate: (itemPath) => !shouldExclude(itemPath),
        tick: (localPath, remotePath, error) => {
            if (error) {
                console.error(`  Failed to upload ${localPath}: ${error.message}`);
            }
        },
    });
    if (!appUploadResult) {
        throw new Error("Failed to upload to application server");
    }
    const remoteInfraPath = path.posix.join(options.remotePath, "infrastructure");
    const buildResult = await appSsh.execCommand(`cd ${remoteInfraPath} && docker compose build`);
    if (buildResult.code !== 0) {
        console.error("Docker compose build failed:", buildResult.stderr || buildResult.stdout);
        throw new Error("Docker compose build failed");
    }
    const upResult = await appSsh.execCommand(`cd ${remoteInfraPath} && docker compose up -d`);
    if (upResult.code !== 0) {
        console.error("Docker compose up failed:", upResult.stderr || upResult.stdout);
        throw new Error("Docker compose up failed");
    }
    console.log("  Application server ready.");
    appSsh.dispose();
    measurementSsh.dispose();
    console.log(`\nDeployment complete. Measurement: ${measurementServerIp}, App: ${APP_SERVER_PRIVATE_IP}`);
}
main().catch((error) => {
    console.error("Deployment failed:", error);
    process.exit(1);
});
