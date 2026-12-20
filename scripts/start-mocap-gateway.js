/**
 * Bunkai Explorer — Local HTTPS Gateway for AI MoCap
 * 
 * Provides rock-solid, zero-internet local HTTPS for smartphone cameras
 * matching the proven architecture of Karate Motion Studio:
 * 1. Automatically detects active Wi-Fi LAN IP (or uses HOST_IP env)
 * 2. Uses SSL certificate with Subject Alternative Names (SAN) for the IP
 * 3. Proxies HTTPS and WebSockets to Vite (port 5173) and backend API (port 5000)
 * 4. Enables phone cameras in 1 tap over local Wi-Fi without chrome://flags!
 */

const https = require('https');
const http = require('http');
const net = require('net');
const fs = require('fs');
const path = require('path');
const dgram = require('dgram');

const HTTPS_PORT = process.env.MOCAP_HTTPS_PORT ? parseInt(process.env.MOCAP_HTTPS_PORT, 10) : 8443;
const VITE_PORT = process.env.VITE_PORT ? parseInt(process.env.VITE_PORT, 10) : 5173;
const TARGET_HOST = process.env.TARGET_HOST || '127.0.0.1';
const BACKEND_HOST = process.env.BACKEND_HOST || TARGET_HOST;
const BACKEND_PORT = process.env.BACKEND_PORT ? parseInt(process.env.BACKEND_PORT, 10) : 5000;
const MOCAP_HOST = process.env.MOCAP_HOST || 'mocap-studio';
const MOCAP_PORT = process.env.MOCAP_PORT ? parseInt(process.env.MOCAP_PORT, 10) : 8000;
const KATA_AI_HOST = process.env.KATA_AI_HOST || '127.0.0.1';
const KATA_AI_PORT = process.env.KATA_AI_PORT ? parseInt(process.env.KATA_AI_PORT, 10) : 8100;

const ROOT_DIR = path.resolve(__dirname, '..');
const SSL_DIR = path.join(ROOT_DIR, 'ssl');
const UPLOADS_DIR = path.join(ROOT_DIR, 'uploads');
const STATUS_FILE = path.join(UPLOADS_DIR, 'tunnel-info.json');

const CERT_PATH = path.join(SSL_DIR, 'ssl_cert.pem');
const KEY_PATH = path.join(SSL_DIR, 'ssl_key.pem');

// 1. Динамическое определение активного локального IP-адреса Wi-Fi / LAN
function detectLocalIp() {
  // Приоритет 1: актуальный файл статуса, записанный скриптом хоста (всегда содержит реальный IP хоста)
  try {
    if (fs.existsSync(STATUS_FILE)) {
      const data = JSON.parse(fs.readFileSync(STATUS_FILE, 'utf8'));
      if (data?.localIp && !data.localIp.startsWith('172.') && !data.localIp.startsWith('127.')) {
        return Promise.resolve(data.localIp);
      }
    }
  } catch (e) {}

  // Приоритет 2: переменная HOST_IP (если задана не 127.0.0.1 и не докерная сеть 172.)
  if (process.env.HOST_IP && process.env.HOST_IP.trim() && process.env.HOST_IP !== '127.0.0.1' && !process.env.HOST_IP.startsWith('172.')) {
    return Promise.resolve(process.env.HOST_IP.trim());
  }

  // Приоритет 3: определение через сокет (если запускается вне Docker на хосте)
  return new Promise((resolve) => {
    try {
      const socket = dgram.createSocket('udp4');
      socket.connect(80, '8.8.8.8', () => {
        const ip = socket.address().address;
        socket.close();
        if (ip.startsWith('172.') || ip.startsWith('127.')) {
          // Если внутри Docker и нет данных хоста, ищем в STATUS_FILE
          resolve('127.0.0.1');
        } else {
          resolve(ip);
        }
      });
      socket.on('error', () => {
        try { socket.close(); } catch (e) {}
        resolve('127.0.0.1');
      });
    } catch (e) {
      resolve('127.0.0.1');
    }
  });
}

// 2. Обновление статуса в uploads/tunnel-info.json и отправка на backend
function updateGatewayStatus(info) {
  if (!fs.existsSync(UPLOADS_DIR)) {
    fs.mkdirSync(UPLOADS_DIR, { recursive: true });
  }

  let existing = {};
  try {
    if (fs.existsSync(STATUS_FILE)) {
      existing = JSON.parse(fs.readFileSync(STATUS_FILE, 'utf8'));
    }
  } catch (e) {}

  const finalIp = (existing.localIp && !existing.localIp.startsWith('172.') && !existing.localIp.startsWith('127.'))
    ? existing.localIp
    : info.localIp;

  const payload = {
    ...existing,
    active: true,
    localIp: finalIp,
    gatewayPort: HTTPS_PORT,
    gatewayUrl: `https://${finalIp}:${HTTPS_PORT}`,
    httpsPort: existing.httpsPort || 8088,
    httpsUrl: existing.httpsUrl || `https://${finalIp}:8088`,
    httpPort: VITE_PORT,
    httpUrl: `http://${finalIp}:${VITE_PORT}`,
    studioPort: 8000,
    studioUrl: `http://${finalIp}:8000/studio`,
    url: existing.httpsUrl || `https://${finalIp}:8088`,
    localIps: (Array.isArray(existing.localIps) && existing.localIps.length > 0)
      ? existing.localIps
      : [
          { name: 'Wi-Fi (Активный LAN)', ip: finalIp, isPrimary: true },
          { name: 'Localhost (ПК)', ip: '127.0.0.1', isPrimary: false },
        ],
    updatedAt: new Date().toISOString(),
  };

  try {
    fs.writeFileSync(STATUS_FILE, JSON.stringify(payload, null, 2), 'utf8');
  } catch (e) {
    console.warn('[!] Не удалось сохранить tunnel-info.json:', e.message);
  }

  // Оповещаем бэкенд (не передаём publicUrl/tunnelUrl/tunnelActive, чтобы не перезаписать данные туннеля при гонке)
  const postPayload = {
    active: payload.active,
    localIp: payload.localIp,
    gatewayPort: payload.gatewayPort,
    gatewayUrl: payload.gatewayUrl,
    httpsPort: payload.httpsPort,
    httpsUrl: payload.httpsUrl,
    httpPort: payload.httpPort,
    httpUrl: payload.httpUrl,
    studioPort: payload.studioPort,
    studioUrl: payload.studioUrl,
    url: payload.url,
    localIps: payload.localIps,
  };
  const postData = JSON.stringify(postPayload);
  const req = http.request(
    {
      hostname: BACKEND_HOST,
      port: BACKEND_PORT,
      path: '/api/mocap/tunnel',
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Content-Length': Buffer.byteLength(postData),
      },
      timeout: 2000,
    },
    (res) => res.resume()
  );
  req.on('error', () => {}); // Бэкенд может еще инициализироваться
  req.write(postData);
  req.end();
}

async function main() {
  const localIp = await detectLocalIp();

  if (!fs.existsSync(CERT_PATH) || !fs.existsSync(KEY_PATH)) {
    console.error(`[!] SSL сертификаты не найдены в ${SSL_DIR}`);
    console.error('Пожалуйста, убедитесь, что ssl_cert.pem и ssl_key.pem присутствуют.');
    process.exit(1);
  }

  const sslOptions = {
    key: fs.readFileSync(KEY_PATH),
    cert: fs.readFileSync(CERT_PATH),
  };

  // HTTPS Прокси для HTTP запросов
  const server = https.createServer(sslOptions, (clientReq, clientRes) => {
    const isKataAi = clientReq.url.startsWith('/ai-kata');
    const isMocap =
      clientReq.url.startsWith('/cam') ||
      clientReq.url.startsWith('/ws/stream') ||
      clientReq.url.startsWith('/qr/') ||
      clientReq.url === '/studio' ||
      clientReq.url.startsWith('/assets/') ||
      clientReq.url === '/karateka_lowpoly.glb';
    const isBackend = clientReq.url.startsWith('/api') || clientReq.url.startsWith('/socket.io');

    const destHost = isKataAi ? KATA_AI_HOST : (isMocap ? MOCAP_HOST : (isBackend ? BACKEND_HOST : TARGET_HOST));
    const destPort = isKataAi ? KATA_AI_PORT : (isMocap ? MOCAP_PORT : (isBackend ? BACKEND_PORT : VITE_PORT));

    const options = {
      hostname: destHost,
      port: destPort,
      path: clientReq.url,
      method: clientReq.method,
      headers: {
        ...clientReq.headers,
        host: `${destHost}:${destPort}`,
        'x-forwarded-proto': 'https',
        'x-forwarded-host': clientReq.headers.host || `${localIp}:${HTTPS_PORT}`,
      },
    };

    const proxyReq = http.request(options, (proxyRes) => {
      clientRes.writeHead(proxyRes.statusCode, proxyRes.headers);
      proxyRes.pipe(clientRes);
    });

    proxyReq.on('error', (err) => {
      clientRes.writeHead(502, { 'Content-Type': 'text/html; charset=utf-8' });
      clientRes.end(`
        <div style="font-family: sans-serif; padding: 24px; text-align: center; color: #fff; background: #121214; min-height: 100vh;">
          <h2 style="color: #ef4444;">⚠️ Ошибка соединения с ${destHost}:${destPort}</h2>
          <p>Убедитесь, что контейнеры Bunkai Explorer запущены.</p>
          <p style="color: #888;">${err.message}</p>
        </div>
      `);
    });

    clientReq.pipe(proxyReq);
  });

  // WebSocket Upgrade Прокси для Socket.IO, Vite HMR и AI MoCap Stream
  server.on('upgrade', (req, clientSocket, head) => {
    const isMocap = req.url.startsWith('/ws/stream') || req.url.startsWith('/cam');
    const isBackend = req.url.startsWith('/socket.io');

    const destHost = isMocap ? MOCAP_HOST : (isBackend ? BACKEND_HOST : TARGET_HOST);
    const destPort = isMocap ? MOCAP_PORT : (isBackend ? BACKEND_PORT : VITE_PORT);

    const proxySocket = net.connect(destPort, destHost, () => {
      proxySocket.write(
        `${req.method} ${req.url} HTTP/${req.httpVersion}\r\n` +
          Object.entries(req.headers)
            .map(([k, v]) => `${k}: ${v}`)
            .join('\r\n') +
          '\r\n\r\n'
      );
      if (head && head.length) proxySocket.write(head);
      proxySocket.pipe(clientSocket);
      clientSocket.pipe(proxySocket);
    });

    proxySocket.on('error', () => {
      clientSocket.destroy();
    });
    clientSocket.on('error', () => {
      proxySocket.destroy();
    });
  });

  server.listen(HTTPS_PORT, '0.0.0.0', () => {
    updateGatewayStatus({ localIp });

    console.log('\n========================================================');
    console.log('🥋 Karate Bunkai Explorer — Local HTTPS Gateway (AI MoCap)');
    console.log('========================================================');
    console.log(`[+] Локальный IP компьютера в сети Wi-Fi: ${localIp}`);
    console.log(`[+] Проксирование фронтенда (Vite):         ${TARGET_HOST}:${VITE_PORT}`);
    console.log(`[+] Проксирование бэкенда (API/Socket):    ${BACKEND_HOST}:${BACKEND_PORT}`);
    console.log(`[+] Защищенный порт шлюза (SSL):           ${HTTPS_PORT}`);
    console.log('--------------------------------------------------------');
    console.log(`✔ ШЛЮЗ АКТИВЕН: https://${localIp}:${HTTPS_PORT}`);
    console.log(`📱 Ссылка для камеры телефона:`);
    console.log(`   https://${localIp}:${HTTPS_PORT}/phone-camera`);
    console.log('--------------------------------------------------------');
    console.log('✔ Телефон и компьютер подключаются напрямую через Wi-Fi');
    console.log('✔ Камера включается нативно БЕЗ флагов и без туннелей!');
    console.log('✔ При первом переходе подтвердите сертификат:');
    console.log('  "Дополнительно" -> "Перейти на сайт (небезопасно)"');
    console.log('========================================================\n');
  });

  // Периодическое обновление статуса раз в 15 секунд
  setInterval(async () => {
    const curIp = await detectLocalIp();
    updateGatewayStatus({ localIp: curIp });
  }, 15000);

  function cleanup() {
    console.log('\n[+] Остановка HTTPS шлюза...');
    try {
      const payload = { active: false, updatedAt: new Date().toISOString() };
      fs.writeFileSync(STATUS_FILE, JSON.stringify(payload, null, 2), 'utf8');
    } catch (e) {}
    server.close(() => process.exit(0));
  }

  process.on('SIGINT', cleanup);
  process.on('SIGTERM', cleanup);
}

main().catch((err) => {
  console.error('[!] Критическая ошибка запуска Local HTTPS Gateway:', err);
  process.exit(1);
});
