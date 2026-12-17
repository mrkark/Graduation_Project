/**
 * AI MoCap Global Internet HTTPS Tunnel Service (Karate Bunkai Explorer)
 *
 * Создает валидный глобальный HTTPS-туннель к локальному AI MoCap серверу (порт 8000)
 * через Cloudflared (если установлен), Pinggy (SSH) или Localhost.run (резерв).
 *
 * Позволяет подключать смартфоны для захвата движения из ЛЮБОЙ сети мира (4G, 5G, LTE,
 * мобильный интернет, чужой Wi-Fi), БЕЗ необходимости находиться в одной сети с ПК!
 */

const { spawn, execFileSync } = require('child_process');
const fs = require('fs');
const path = require('path');
const http = require('http');
const https = require('https');

const PORT = process.env.TUNNEL_PORT ? parseInt(process.env.TUNNEL_PORT, 10) : 8000;
const ROOT_DIR = path.resolve(__dirname, '..');
const UPLOADS_DIR = path.join(ROOT_DIR, 'uploads');
const STATUS_FILE = path.join(UPLOADS_DIR, 'tunnel-info.json');

const KEEPALIVE_INTERVAL_MS = 20000; // 20 сек — предотвращает idle-таймаут (30с на localhost.run)
const STARTUP_TIMEOUT_MS = 15000;
const MAX_HEALTH_FAILURES = 3;

if (!fs.existsSync(UPLOADS_DIR)) {
  fs.mkdirSync(UPLOADS_DIR, { recursive: true });
}

function hasCommand(cmd) {
  try {
    const checker = process.platform === 'win32' ? 'where.exe' : 'which';
    execFileSync(checker, [cmd], { stdio: 'ignore' });
    return true;
  } catch {
    return false;
  }
}

function updateTunnelStatus(url, active = true) {
  let existing = {};
  try {
    if (fs.existsSync(STATUS_FILE)) {
      existing = JSON.parse(fs.readFileSync(STATUS_FILE, 'utf8'));
    }
  } catch {}

  const payload = {
    ...existing,
    active: true,
    publicUrl: url || null,
    tunnelUrl: url || null,
    tunnelActive: active,
    updatedAt: new Date().toISOString(),
  };

  try {
    fs.writeFileSync(STATUS_FILE, JSON.stringify(payload, null, 2), 'utf8');
  } catch (e) {
    console.error('[!] Ошибка записи tunnel-info.json:', e.message);
  }

  // Оповещаем Express API
  try {
    const postData = JSON.stringify(payload);
    const req = http.request(
      {
        hostname: '127.0.0.1',
        port: 5000,
        path: '/api/mocap/tunnel',
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Content-Length': Buffer.byteLength(postData),
        },
        timeout: 2500,
      },
      (res) => res.resume()
    );
    req.on('error', () => {});
    req.on('timeout', () => req.destroy());
    req.write(postData);
    req.end();
  } catch {}
}

const sshBin = process.platform === 'win32' ? 'ssh.exe' : 'ssh';
const SSH_COMMON_OPTS = [
  '-T',
  '-o', 'BatchMode=yes',
  '-o', 'StrictHostKeyChecking=no',
  '-o', 'ExitOnForwardFailure=yes',
  '-o', 'ConnectTimeout=10',
  '-o', 'ServerAliveInterval=15',
  '-o', 'ServerAliveCountMax=3',
];

const PROVIDERS = [];

if (hasCommand(process.platform === 'win32' ? 'cloudflared.exe' : 'cloudflared')) {
  PROVIDERS.push({
    name: 'Cloudflare',
    bin: process.platform === 'win32' ? 'cloudflared.exe' : 'cloudflared',
    args: (p) => ['tunnel', '--no-autoupdate', '--url', `http://127.0.0.1:${p}`],
    urlRegex: /https:\/\/[a-zA-Z0-9-]+\.trycloudflare\.com/i,
  });
}

PROVIDERS.push(
  {
    name: 'Pinggy',
    bin: sshBin,
    args: (p) => ['-p', '443', ...SSH_COMMON_OPTS, '-R', `0:127.0.0.1:${p}`, 'a.pinggy.io'],
    urlRegex: /https:\/\/[a-zA-Z0-9_.-]+\.(?:free\.pinggy\.net|run\.pinggy-free\.link|a\.free\.pinggy\.link)/i,
  },
  {
    name: 'LocalhostRun',
    bin: sshBin,
    args: (p) => [...SSH_COMMON_OPTS, '-R', `80:127.0.0.1:${p}`, 'nokey@localhost.run'],
    urlRegex: /https:\/\/[a-zA-Z0-9_.-]+\.lhr\.life/i,
  }
);

let currentProcess = null;
let reconnectTimer = null;
let healthCheckTimer = null;
let startupTimer = null;
let currentUrl = null;
let providerIndex = 0;
let consecutiveFailures = 0;
let isShuttingDown = false;
let sessionStartTime = 0;

function clearTimers() {
  if (startupTimer) {
    clearTimeout(startupTimer);
    startupTimer = null;
  }
  if (reconnectTimer) {
    clearTimeout(reconnectTimer);
    reconnectTimer = null;
  }
  if (healthCheckTimer) {
    clearInterval(healthCheckTimer);
    healthCheckTimer = null;
  }
}

function stopCurrentProcess() {
  const proc = currentProcess;
  currentProcess = null;
  if (proc) {
    try {
      proc.kill('SIGTERM');
    } catch {}
  }
}

function checkTunnelHealth() {
  if (!currentUrl || isShuttingDown) return;
  const activeUrl = currentUrl;
  const testUrl = `${activeUrl}/status`;

  const req = https.get(testUrl, { timeout: 10000 }, (res) => {
    res.resume();
    if (activeUrl !== currentUrl) return;

    if (res.statusCode >= 200 && res.statusCode < 500) {
      consecutiveFailures = 0;
    } else {
      consecutiveFailures++;
      console.warn(`[!] Туннель вернул статус ${res.statusCode} (сбоев: ${consecutiveFailures}/${MAX_HEALTH_FAILURES})`);
      if (consecutiveFailures >= MAX_HEALTH_FAILURES) {
        console.warn('[!] Туннель перестал отвечать. Переподключение...');
        switchProviderAndRestart();
      }
    }
  });

  req.on('timeout', () => {
    req.destroy();
    if (activeUrl !== currentUrl) return;
    consecutiveFailures++;
    console.warn(`[!] Таймаут проверки туннеля (сбоев: ${consecutiveFailures}/${MAX_HEALTH_FAILURES})`);
    if (consecutiveFailures >= MAX_HEALTH_FAILURES) {
      switchProviderAndRestart();
    }
  });

  req.on('error', (err) => {
    if (activeUrl !== currentUrl) return;
    consecutiveFailures++;
    console.warn(`[!] Ошибка проверки туннеля: ${err.message} (сбоев: ${consecutiveFailures}/${MAX_HEALTH_FAILURES})`);
    if (consecutiveFailures >= MAX_HEALTH_FAILURES) {
      switchProviderAndRestart();
    }
  });
}

function switchProviderAndRestart(delayMs = 2000) {
  if (isShuttingDown) return;
  consecutiveFailures = 0;
  clearTimers();
  stopCurrentProcess();
  currentUrl = null;
  updateTunnelStatus(null, false);
  providerIndex = (providerIndex + 1) % PROVIDERS.length;
  reconnectTimer = setTimeout(startTunnel, delayMs);
}

function startTunnel() {
  if (isShuttingDown) return;
  clearTimers();
  stopCurrentProcess();

  const provider = PROVIDERS[providerIndex];
  console.log('\n========================================================');
  console.log('Karate Bunkai Explorer — AI MoCap Global Internet Tunnel');
  console.log('========================================================');
  console.log(`[+] Создание глобального HTTPS-туннеля через ${provider.name} для порта ${PORT}...`);

  const args = provider.args(PORT);
  const proc = spawn(provider.bin, args, { stdio: ['ignore', 'pipe', 'pipe'] });
  currentProcess = proc;
  sessionStartTime = Date.now();

  let buffer = '';
  let gotUrl = false;

  startupTimer = setTimeout(() => {
    if (proc !== currentProcess || gotUrl || isShuttingDown) return;
    console.warn(`[!] ${provider.name} не выдал URL за ${STARTUP_TIMEOUT_MS / 1000} сек. Переключаемся на резервный провайдер...`);
    switchProviderAndRestart(1500);
  }, STARTUP_TIMEOUT_MS);

  const handleData = (chunk) => {
    if (proc !== currentProcess || gotUrl || isShuttingDown) return;
    buffer += chunk.toString();
    if (buffer.length > 16384) {
      buffer = buffer.slice(-8192);
    }

    const match = buffer.match(provider.urlRegex);
    if (match) {
      gotUrl = true;
      if (startupTimer) {
        clearTimeout(startupTimer);
        startupTimer = null;
      }
      consecutiveFailures = 0;
      currentUrl = match[0];
      updateTunnelStatus(currentUrl, true);

      console.log('\n--------------------------------------------------------');
      console.log(`✔ ГЛОБАЛЬНЫЙ ИНТЕРНЕТ-ТУННЕЛЬ УСПЕШНО АКТИВИРОВАН (${provider.name})!`);
      console.log(`🌐 Публичный адрес:      ${currentUrl}`);
      console.log('--------------------------------------------------------');
      console.log(`📱 Камера 1 (Фронт):     ${currentUrl}/cam1`);
      console.log(`📱 Камера 2 (Слева +90°):  ${currentUrl}/cam2`);
      console.log(`📱 Камера 3 (Справа -90°): ${currentUrl}/cam3`);
      console.log(`🥋 3D Додзё студия:      ${currentUrl}/studio`);
      console.log('--------------------------------------------------------');
      console.log('✔ Смартфон может быть в ЛЮБОЙ сети (4G / 5G / LTE / другой Wi-Fi)!');
      console.log('✔ Keep-alive проверка каждые 20 сек (авто-восстановление включено).');
      console.log('========================================================\n');

      healthCheckTimer = setInterval(checkTunnelHealth, KEEPALIVE_INTERVAL_MS);
    }
  };

  proc.stdout.on('data', handleData);
  proc.stderr.on('data', handleData);

  proc.on('close', (code) => {
    if (proc !== currentProcess || isShuttingDown) return;
    currentProcess = null;
    clearTimers();

    const aliveSec = Math.round((Date.now() - sessionStartTime) / 1000);
    currentUrl = null;
    updateTunnelStatus(null, false);

    // Если туннель упал быстро (< 45с) или не успел выдать URL — переключаемся на следующий провайдер
    if (!gotUrl || aliveSec < 45) {
      console.warn(`[!] ${provider.name} закрылся (код ${code}, жил ${aliveSec}с). Переключаемся на резервный провайдер...`);
      providerIndex = (providerIndex + 1) % PROVIDERS.length;
    } else {
      console.log(`[!] Туннель ${provider.name} закрылся (код ${code}, жил ${aliveSec}с). Переподключение через 3 секунды...`);
    }
    reconnectTimer = setTimeout(startTunnel, 3000);
  });

  proc.on('error', (err) => {
    if (proc !== currentProcess || isShuttingDown) return;
    currentProcess = null;
    clearTimers();
    currentUrl = null;
    updateTunnelStatus(null, false);
    console.error(`[!] Ошибка запуска ${provider.name} (${provider.bin}): ${err.message}`);
    providerIndex = (providerIndex + 1) % PROVIDERS.length;
    reconnectTimer = setTimeout(startTunnel, 3000);
  });
}

function cleanup() {
  if (isShuttingDown) return;
  isShuttingDown = true;
  console.log('\n[+] Остановка интернет-туннеля...');
  clearTimers();
  updateTunnelStatus(null, false);
  stopCurrentProcess();
  process.exit(0);
}

process.on('SIGINT', cleanup);
process.on('SIGTERM', cleanup);
process.on('exit', () => {
  if (!isShuttingDown) {
    isShuttingDown = true;
    updateTunnelStatus(null, false);
  }
});

startTunnel();
