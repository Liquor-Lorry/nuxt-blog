const crypto = require("crypto");
const fs = require("fs");
const path = require("path");

const dataDir = path.resolve(__dirname, "../data");
const secretFile = path.join(dataDir, ".auth-secret");

// token 有效期 7 天
const TOKEN_TTL = 7 * 24 * 60 * 60 * 1000;

let cachedSecret = null;

// 签名密钥：优先环境变量 AUTH_SECRET；否则首次启动生成随机密钥并持久化，
// 保证服务重启后已登录用户不会被踢出（文件不在版本库中）
function getSecret() {
  if (cachedSecret) return cachedSecret;
  if (process.env.AUTH_SECRET) {
    cachedSecret = process.env.AUTH_SECRET;
    return cachedSecret;
  }
  try {
    if (fs.existsSync(secretFile)) {
      const s = fs.readFileSync(secretFile, "utf8").trim();
      if (s) {
        cachedSecret = s;
        return cachedSecret;
      }
    }
    if (!fs.existsSync(dataDir)) fs.mkdirSync(dataDir, { recursive: true });
    const generated = crypto.randomBytes(32).toString("hex");
    fs.writeFileSync(secretFile, generated, { encoding: "utf8", mode: 0o600 });
    cachedSecret = generated;
  } catch (e) {
    // 极端情况下退化为进程内随机密钥：仅本次进程有效，不影响安全性
    cachedSecret = crypto.randomBytes(32).toString("hex");
  }
  return cachedSecret;
}

function hashPassword(password, salt) {
  const useSalt = salt || crypto.randomBytes(16).toString("hex");
  const hash = crypto.scryptSync(String(password), useSalt, 64).toString("hex");
  return { salt: useSalt, hash };
}

function verifyPassword(password, salt, hash) {
  try {
    const computed = crypto.scryptSync(String(password), salt, 64);
    const expected = Buffer.from(hash, "hex");
    if (computed.length !== expected.length) return false;
    return crypto.timingSafeEqual(computed, expected);
  } catch (e) {
    return false;
  }
}

function b64url(buf) {
  return Buffer.from(buf)
    .toString("base64")
    .replace(/\+/g, "-")
    .replace(/\//g, "_")
    .replace(/=+$/, "");
}

function b64urlDecode(str) {
  const pad = str.length % 4 === 0 ? "" : "=".repeat(4 - (str.length % 4));
  return Buffer.from(str.replace(/-/g, "+").replace(/_/g, "/") + pad, "base64");
}

function signToken(payload) {
  const body = b64url(
    JSON.stringify({ ...payload, exp: Date.now() + TOKEN_TTL })
  );
  const sig = b64url(
    crypto.createHmac("sha256", getSecret()).update(body).digest()
  );
  return `${body}.${sig}`;
}

function verifyToken(token) {
  if (!token || typeof token !== "string") return null;
  const parts = token.split(".");
  if (parts.length !== 2) return null;
  const [body, sig] = parts;
  const expectedSig = b64url(
    crypto.createHmac("sha256", getSecret()).update(body).digest()
  );
  if (sig.length !== expectedSig.length) return null;
  try {
    if (
      !crypto.timingSafeEqual(Buffer.from(sig), Buffer.from(expectedSig))
    ) {
      return null;
    }
    const payload = JSON.parse(b64urlDecode(body).toString("utf8"));
    if (!payload || typeof payload.exp !== "number" || payload.exp < Date.now()) {
      return null;
    }
    return payload;
  } catch (e) {
    return null;
  }
}

// 从请求头解析 Bearer token 并校验，成功返回 payload
function getUserFromRequest(req) {
  const header = req.headers && req.headers.authorization;
  if (!header) return null;
  const match = /^Bearer\s+(.+)$/i.exec(header);
  if (!match) return null;
  return verifyToken(match[1].trim());
}

// Express 中间件：保护写操作接口
function requireAuth(req, res, next) {
  const user = getUserFromRequest(req);
  if (!user) {
    return res.status(401).json({
      code: "error",
      message: "未登录或登录已过期，请重新登录",
    });
  }
  req.user = user;
  next();
}

module.exports = {
  hashPassword,
  verifyPassword,
  signToken,
  verifyToken,
  getUserFromRequest,
  requireAuth,
  TOKEN_TTL,
};
