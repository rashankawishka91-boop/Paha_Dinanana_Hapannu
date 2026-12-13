import { NextResponse } from "next/server";
import crypto from "crypto";

const DEFAULT_GATEWAY_URLS = [
  "https://www.traccar.org/sms/",
  "http://192.168.117.143:8082",
  "http://10.101.247.118:8082",
];
const DEFAULT_CLOUD_TOKEN =
  "cZSDTOYuSESgtZuHOKgtkU:APA91bH6knVZcDsCNMwEf3D0M74Hq-rpyLTZc6MYcNW8GtXA-nSxmmMaWbH3N0rcAvCfjsUg8TKh6cDhy2f81YT64_oDX1gBjJIR4tqdfRd4eTfc11qCqWg";
const DEFAULT_LOCAL_KEY = "15c520a7-375b-41bf-bc5a-b4511e0c866f";
const OTP_SECRET =
  process.env.OTP_SECRET ||
  process.env.TRACCAR_SMS_KEY ||
  "paha-dinana-hapannu-otp-secret-2026";

function normalizeSriLankaPhone(raw) {
  const digits = String(raw || "").replace(/\D/g, "");
  if (digits.startsWith("94") && digits.length === 11) return `+${digits}`;
  if (digits.startsWith("0") && digits.length === 10) return `+94${digits.slice(1)}`;
  if (digits.length === 9 && digits.startsWith("7")) return `+94${digits}`;
  return digits ? `+${digits}` : "";
}

function signToken(payloadObj) {
  const payload = Buffer.from(JSON.stringify(payloadObj)).toString("base64url");
  const sig = crypto
    .createHmac("sha256", OTP_SECRET)
    .update(payload)
    .digest("base64url");
  return `${payload}.${sig}`;
}

function verifySignedToken(token) {
  if (!token || !token.includes(".")) return null;
  const [payload, sig] = token.split(".");
  const expected = crypto
    .createHmac("sha256", OTP_SECRET)
    .update(payload)
    .digest("base64url");
  if (sig !== expected) return null;
  try {
    return JSON.parse(Buffer.from(payload, "base64url").toString("utf8"));
  } catch {
    return null;
  }
}

async function sendViaTraccar(urls, customApiKey, to, message) {
  let lastError = null;
  for (const rawUrl of urls) {
    const url = rawUrl.trim();
    if (!url) continue;
    const isCloud = url.includes("traccar.org");
    const targetUrl = isCloud ? (url.endsWith("/") ? url : `${url}/`) : url.replace(/\/+$/, "");
    const authHeader =
      customApiKey || (isCloud ? DEFAULT_CLOUD_TOKEN : DEFAULT_LOCAL_KEY);
    try {
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 8000);
      const res = await fetch(targetUrl, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: authHeader,
        },
        body: JSON.stringify({ to, message }),
        signal: controller.signal,
      });
      clearTimeout(timeout);
      if (res.ok) {
        return { ok: true, usedUrl: targetUrl };
      }
      lastError = `HTTP ${res.status} from ${targetUrl}`;
    } catch (err) {
      lastError = `${targetUrl}: ${err?.name === "AbortError" ? "timeout" : err?.message || "network error"}`;
    }
  }
  return { ok: false, error: lastError || "Could not reach Traccar SMS Gateway" };
}

export async function POST(req) {
  try {
    const body = await req.json();
    const action = body?.action || "send";
    const to = normalizeSriLankaPhone(body?.phone);

    if (!to || to.length < 11) {
      return NextResponse.json(
        { ok: false, error: "වලංගු දුරකථන අංකයක් ඇතුළත් කරන්න." },
        { status: 400 }
      );
    }

    if (action === "verify") {
      const code = String(body?.code || "").trim();
      const decoded = verifySignedToken(body?.otpToken);
      if (!decoded) {
        return NextResponse.json(
          { ok: false, error: "OTP කේතය වලංගු නොවේ. නැවත උත්සාහ කරන්න." },
          { status: 400 }
        );
      }
      if (Date.now() > Number(decoded.exp || 0)) {
        return NextResponse.json(
          { ok: false, error: "OTP කේතයේ කාලය අවසන්. අලුත් OTP එකක් ලබාගන්න." },
          { status: 400 }
        );
      }
      if (decoded.to !== to || decoded.code !== code) {
        return NextResponse.json(
          { ok: false, error: "ඇතුළත් කළ OTP කේතය වැරදියි." },
          { status: 400 }
        );
      }
      return NextResponse.json({ ok: true, verified: true, phone: to });
    }

    // action === "send"
    const code = String(Math.floor(100000 + Math.random() * 900000));
    const otpToken = signToken({
      to,
      code,
      exp: Date.now() + 5 * 60 * 1000, // 5 minutes validity
    });

    const configuredUrls = String(
      body?.gatewayUrl || process.env.TRACCAR_SMS_URL || ""
    )
      .split(/[\n,]+/)
      .map((s) => s.trim())
      .filter(Boolean);
    const urls = configuredUrls.length > 0 ? configuredUrls : DEFAULT_GATEWAY_URLS;
    const apiKey = String(
      body?.apiKey || process.env.TRACCAR_SMS_KEY || ""
    ).trim();

    // Keep message <= 160 GSM-7 ASCII chars (1 single SMS segment) so Android SmsManager never drops >70-char Unicode SMS
    const message = `Paha Dinana Hapannu OTP: ${code} (Valid 5 min)`;

    const sendResult = await sendViaTraccar(urls, apiKey, to, message);
    if (!sendResult.ok) {
      return NextResponse.json(
        {
          ok: false,
          error:
            "SMS Gateway (Traccar) වෙත සම්බන්ධ වීමට නොහැකි විය. දුරකථනයේ Traccar SMS Gateway app එක ක්‍රියාත්මක දැයි පරීක්ෂා කරන්න.",
          detail: sendResult.error,
        },
        { status: 502 }
      );
    }

    return NextResponse.json({
      ok: true,
      otpToken,
      expiresIn: 300,
    });
  } catch (err) {
    return NextResponse.json(
      { ok: false, error: err?.message || "Server error" },
      { status: 500 }
    );
  }
}
