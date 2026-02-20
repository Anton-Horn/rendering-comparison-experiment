import { spawn } from "child_process";
import fs from "fs";
import os from "os";
import path from "path";
import readline from "readline";
import { fileURLToPath } from "url";
import { NodeSSH } from "node-ssh";

const APP_SERVER_PRIVATE_IP = "10.0.1.2";

type Options = {
  repoRoot: string;
  remotePath: string;
  measurementServerIp?: string;
  sshKey?: string;
  sshUser: string;
  terraformDir: string;
  fetchOnly: boolean;
};

type ProvidedFlags = {
  measurementServerIp: boolean;
  sshKey: boolean;
  sshUser: boolean;
};

type ParsedOptions = {
  options: Options;
  provided: ProvidedFlags;
};

const scriptDir = path.dirname(fileURLToPath(import.meta.url));

function usage(): void {
  console.log(`Usage: bun scripts/deploy/measure-remote.ts [options]

Options:
  --measurement-server-ip <ip>  Override terraform output measurement_server_ip
  --ssh-user <user>             SSH user (default: root)
  --ssh-key <path>              SSH private key path
  --remote-path <path>          Remote experiment path (default: /opt/experiment)
  --terraform-dir <path>        Terraform dir (default: infrastructure/terraform)
  --fetch-only                  Only fetch results (don't run measurements)
  --help                        Show this help

Application server is accessed via private network (${APP_SERVER_PRIVATE_IP}), no public IP.

Environment Variables (passed to remote measurement):
  RUNS              Number of measurement runs (default: 30)
  WARMUP_RUNS       Number of warmup runs (default: 2)
  NETWORKS          Network profiles to test (default: all)
  PRIMARY_NETWORK   Primary network for statistical analysis

Examples:
  # Run full measurement suite
  bun scripts/deploy/measure-remote.ts

  # Quick test with 3 runs, desktop only
  RUNS=3 WARMUP_RUNS=1 NETWORKS=desktop bun scripts/deploy/measure-remote.ts

  # Fetch results only
  bun scripts/deploy/measure-remote.ts --fetch-only
`);
}

function expandHome(value: string): string {
  if (value.startsWith("~")) {
    return path.join(os.homedir(), value.slice(1));
  }
  return value;
}

function parseArgs(argv: string[]): ParsedOptions {
  const defaults: Options = {
    repoRoot: path.resolve(scriptDir, "..", ".."),
    remotePath: "/opt/experiment",
    sshUser: "root",
    terraformDir: path.resolve(scriptDir, "..", "..", "infrastructure", "terraform"),
    fetchOnly: false,
  };

  const provided: ProvidedFlags = {
    measurementServerIp: false,
    sshKey: false,
    sshUser: false,
  };

  let i = 0;
  const readValue = (flag: string): string => {
    const value = argv[++i];
    if (!value || value.startsWith("--")) {
      throw new Error(`Missing value for ${flag}`);
    }
    return value;
  };

  for (; i < argv.length; i += 1) {
    const arg = argv[i];
    switch (arg) {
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
      case "--fetch-only":
        defaults.fetchOnly = true;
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

function createPrompter(): {
  ask: (question: string) => Promise<string>;
  close: () => void;
} {
  const rl = readline.createInterface({
    input: process.stdin,
    output: process.stdout,
  });

  const ask = (question: string) =>
    new Promise<string>((resolve) => {
      rl.question(question, (answer) => resolve(answer));
    });

  return {
    ask,
    close: () => rl.close(),
  };
}

async function promptRequired(
  ask: (question: string) => Promise<string>,
  label: string,
  defaultValue?: string
): Promise<string> {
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

async function promptOptional(
  ask: (question: string) => Promise<string>,
  label: string,
  defaultValue?: string
): Promise<string | undefined> {
  const suffix = defaultValue ? ` [${defaultValue}]` : "";
  const answer = (await ask(`${label}${suffix}: `)).trim();
  if (answer) {
    return answer;
  }
  return defaultValue || undefined;
}

function defaultSshKeyPath(): string | undefined {
  const candidate = path.join(os.homedir(), ".ssh", "id_ed25519");
  return fs.existsSync(candidate) ? candidate : undefined;
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function runCapture(cmd: string, args: string[], options?: { cwd?: string }): Promise<string> {
  const child = spawn(cmd, args, {
    cwd: options?.cwd,
    stdio: ["ignore", "pipe", "inherit"],
  });

  const output = await new Promise<string>((resolve, reject) => {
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
      } else {
        reject(new Error(`${cmd} exited with code ${code ?? "unknown"}`));
      }
    });
  });

  return output;
}

async function connectWithRetry(
  ssh: NodeSSH,
  config: { host: string; username: string; privateKeyPath: string },
  maxAttempts = 30,
  intervalMs = 10000
): Promise<void> {
  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    try {
      await ssh.connect({
        ...config,
        readyTimeout: 30000,
        keepaliveInterval: 10000,
      });
      return;
    } catch (error) {
      if (attempt < maxAttempts) {
        process.stdout.write(`  Attempt ${attempt}/${maxAttempts} failed, retrying in ${intervalMs / 1000}s...\n`);
        await sleep(intervalMs);
      } else {
        throw error;
      }
    }
  }
}

async function downloadDirectory(ssh: NodeSSH, remotePath: string, localPath: string): Promise<void> {
  const result = await ssh.execCommand(
    `find ${remotePath} -type d -print0 && printf '\\n---\\n' && find ${remotePath} -type f -print0`
  );
  if (result.code !== 0) {
    throw new Error(`Failed to list remote directory ${remotePath}: ${result.stderr}`);
  }

  const [dirSection, fileSection] = result.stdout.split("\n---\n");

  const dirs = (dirSection || "").split("\0").filter(Boolean);
  for (const dir of dirs) {
    const relativePath = path.posix.relative(remotePath, dir);
    if (!relativePath) continue;
    fs.mkdirSync(path.join(localPath, relativePath), { recursive: true });
  }

  const files = (fileSection || "").split("\0").filter(Boolean);
  console.log(`  Downloading ${files.length} files...`);
  for (const file of files) {
    const relativePath = path.posix.relative(remotePath, file);
    if (!relativePath) continue;
    const localTarget = path.join(localPath, relativePath);
    fs.mkdirSync(path.dirname(localTarget), { recursive: true });
    await ssh.getFile(localTarget, file);
  }
}

async function main(): Promise<void> {
  const parsed = parseArgs(process.argv.slice(2));
  const options = parsed.options;
  const provided = parsed.provided;

  if (!fs.existsSync(options.terraformDir)) {
    throw new Error(`Terraform dir not found: ${options.terraformDir}`);
  }
  if (!fs.existsSync(options.repoRoot)) {
    throw new Error(`Repo root not found: ${options.repoRoot}`);
  }

  const terraformBaseArgs = [`-chdir=${options.terraformDir}`];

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
      const enteredKey = await promptOptional(
        prompter.ask,
        "SSH key path (leave blank to use SSH agent)",
        fallbackKey
      );
      sshKey = enteredKey ? path.resolve(expandHome(enteredKey)) : undefined;
    }
  } finally {
    prompter.close();
  }

  if (!sshKey) {
    throw new Error("SSH key path is required");
  }

  console.log(`\nConnecting to ${measurementServerIp}...`);
  const ssh = new NodeSSH();
  await connectWithRetry(ssh, {
    host: measurementServerIp,
    username: sshUser,
    privateKeyPath: sshKey,
  });

  const envVars: string[] = [
    `SERVER_URL=http://${APP_SERVER_PRIVATE_IP}`,
  ];

  if (process.env.RUNS) {
    envVars.push(`RUNS=${process.env.RUNS}`);
  }
  if (process.env.WARMUP_RUNS) {
    envVars.push(`WARMUP_RUNS=${process.env.WARMUP_RUNS}`);
  }
  if (process.env.NETWORKS) {
    envVars.push(`NETWORKS=${process.env.NETWORKS}`);
  }
  if (process.env.PRIMARY_NETWORK) {
    envVars.push(`PRIMARY_NETWORK=${process.env.PRIMARY_NETWORK}`);
  }

  try {
    if (!options.fetchOnly) {
      const measureCommand = `cd ${options.remotePath} && ${envVars.join(" ")} /root/.bun/bin/bun scripts/pipeline/lighthouse/measure-all.ts`;
      console.log(`Running measurements...`);
      const result = await ssh.execCommand(measureCommand, {
        onStdout: (chunk) => process.stdout.write(chunk),
        onStderr: (chunk) => process.stderr.write(chunk),
      });

      if (result.code !== 0) {
        throw new Error(`Remote measurement failed with exit code ${result.code}`);
      }

    }

    const localResultsPath = path.join(options.repoRoot, "results");
    const remoteResultsPath = path.posix.join(options.remotePath, "results");

    if (fs.existsSync(localResultsPath)) {
      fs.rmSync(localResultsPath, { recursive: true });
    }
    fs.mkdirSync(localResultsPath, { recursive: true });

    console.log(`Fetching results...`);
    await downloadDirectory(ssh, remoteResultsPath, localResultsPath);
    console.log(`Done. Results saved to ${localResultsPath}`);
  } finally {
    ssh.dispose();
  }
}

main().catch((error) => {
  console.error("Remote measurement failed:", error);
  process.exit(1);
});
