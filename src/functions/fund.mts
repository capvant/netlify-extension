import type { Config } from "@netlify/functions";

const API = "https://api.capvant.com/partner/v1/sessions";
const COUNTRIES: Record<string, string> = {
  AU: "Australia", BE: "Belgium", CA: "Canada", DK: "Denmark", DE: "Germany", IE: "Ireland", NL: "Netherlands", PL: "Poland", ES: "Spain", SE: "Sweden", GB: "United Kingdom", US: "United States",
};
const PURPOSES = ["Working Capital", "Equipment Purchase", "Inventory", "Expansion / Growth", "Debt Refinancing", "Hiring / Payroll", "Marketing", "Unpaid invoices / late-paying customers", "Acquisition or property", "Other"];
type Answers = Record<string, string>;

const safe = (s: string) => s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const options = (list: [string, string][], picked: string) =>
  ['<option value="">Please choose</option>', ...list.map(([v, name]) => `<option value="${safe(v)}"${v === picked ? " selected" : ""}>${safe(name)}</option>`)].join("");

function page(a: Answers, error = "", status = 200) {
  const number = (name: string, label: string) => `<label for="${name}">${label}</label><input id="${name}" name="${name}" inputmode="numeric" autocomplete="off" maxlength="15" value="${safe(a[name] ?? "")}">`;
  return new Response(`<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><meta name="robots" content="noindex"><title>Business funding</title>
<style>
*{box-sizing:border-box}body{margin:0;padding:32px 20px;background:#f4f6f4;color:#111827;font:16px/1.5 system-ui,"Segoe UI",Roboto,Helvetica,Arial,sans-serif}
main{max-width:480px;margin:0 auto;padding:24px;background:#fff;border:1px solid #d5d9d6;border-radius:12px}
h1{margin:0 0 8px;font-size:24px;line-height:1.25;text-wrap:balance}p{margin:0 0 8px}label{display:block;margin:14px 0 4px;font-weight:600;font-size:14px}
select,input{width:100%;height:44px;padding:0 12px;border:1px solid #d5d9d6;border-radius:8px;background:#fff;color:inherit;font:inherit}
button{width:100%;margin:20px 0 0;padding:12px 16px;border:0;border-radius:8px;background:#006a34;color:#fff;font:inherit;font-weight:600;cursor:pointer}button:hover{background:#0c5a23}
:focus-visible{outline:2px solid #006a34;outline-offset:2px}.error{margin:12px 0 0;color:#a11616;font-weight:600}.small{margin:14px 0 0;color:#4b5563;font-size:13px}a{color:#006a34}
</style></head><body><main>
<h1>Compare business funding options</h1>
<p>Tell us a little about your business. On the next page you can check and change everything before you send your request.</p>
${error ? `<p class="error" role="alert">${safe(error)}</p>` : ""}
<form method="post" action="">
<label for="country">Where is your business based?</label><select id="country" name="country" required>${options(Object.entries(COUNTRIES), a.country ?? "")}</select>
${number("amount", "How much do you need?")}
<label for="purpose">What is it for?</label><select id="purpose" name="purpose">${options(PURPOSES.map((p) => [p, p]), a.purpose ?? "")}</select>
${number("months_trading", "How many months have you been trading?")}
${number("monthly_revenue", "How much do you sell in a month?")}
<button>Continue to Capvant</button>
</form>
<p class="small">Only the country is needed, you can leave the rest empty. Capvant is a financial technology platform, not a bank or lender. Funding providers decide on approval and terms. <a href="https://capvant.com/privacy-policy">Privacy policy</a></p>
</main></body></html>`, {
    status,
    headers: {
      "content-type": "text/html; charset=utf-8", "cache-control": "no-store", "x-content-type-options": "nosniff", "x-frame-options": "DENY",
      // The browser follows the redirect to the funding link from this form, so https has to be allowed here.
      "content-security-policy": "default-src 'none'; style-src 'unsafe-inline'; base-uri 'none'; frame-ancestors 'none'; form-action 'self' https:",
      // With no-referrer the browser would send "Origin: null" and the check below could not work.
      "referrer-policy": "same-origin",
    },
  });
}

export default async (req: Request) => {
  if (req.method === "GET" || req.method === "HEAD") return page({});
  if (req.method !== "POST") return new Response(null, { status: 405, headers: { allow: "GET, POST" } });
  const { origin } = new URL(req.url);
  // Only the form on this website may create links with the owner's key.
  if (req.headers.get("origin") !== origin) return page({}, "Please send the form again.", 403);

  let form: FormData;
  try { form = await req.formData(); } catch { return page({}, "Please fill in the form.", 400); }
  const a: Answers = {};
  for (const name of ["country", "amount", "purpose", "months_trading", "monthly_revenue"]) a[name] = String(form.get(name) ?? "").trim().slice(0, 60);

  if (!Object.hasOwn(COUNTRIES, a.country)) return page(a, "Please choose your country.", 400);
  if (a.purpose && !PURPOSES.includes(a.purpose)) return page(a, "Please choose what the money is for.", 400);
  const numbers: Record<string, number | undefined> = {};
  for (const name of ["amount", "months_trading", "monthly_revenue"]) {
    if (!a[name]) continue;
    // "25,000" is fine. "25.000" could mean two things, so the visitor writes it again.
    const plain = a[name].replace(/^[£$€]\s*/, "").replace(/[,\s](?=\d{3}(\D|$))/g, "");
    if (!/^\d{1,10}$/.test(plain)) return page(a, "Please write numbers with digits only, for example 25000.", 400);
    numbers[name] = Number(plain);
  }

  const key = process.env.CAPVANT_PARTNER_KEY;
  const unavailable = "This does not work right now. Please try again a little later.";
  if (!key) { console.error("Capvant: CAPVANT_PARTNER_KEY is missing."); return page(a, unavailable, 503); }
  let link: string | undefined;
  try {
    const r = await fetch(API, {
      method: "POST", redirect: "error", signal: AbortSignal.timeout(8000),
      headers: { "content-type": "application/json", accept: "application/json", "x-api-key": key },
      body: JSON.stringify({
        country: a.country, return_url: origin.startsWith("https:") ? `${origin}/` : undefined,
        funding: { amount: numbers.amount, purpose: a.purpose || undefined },
        trading: { monthly_revenue: numbers.monthly_revenue, months_trading: numbers.months_trading },
      }),
    });
    const answer: any = await r.json().catch(() => null);
    if (r.ok) link = answer?.launch_url;
    else {
      // The code says what is wrong, for example unauthorized. The answers of the visitor are never logged.
      console.error(`Capvant answered ${r.status} ${String(answer?.code ?? "").replace(/[^a-z_]/g, "").slice(0, 40)}`);
      if (answer?.code === "market_not_open") return page(a, "Funding is not open in this country yet.", 422);
    }
  } catch { console.error("Capvant did not answer."); }
  if (!link || !URL.canParse(link) || new URL(link).protocol !== "https:") return page(a, unavailable, 502);
  return new Response(null, { status: 303, headers: { location: link, "cache-control": "no-store", "referrer-policy": "no-referrer" } });
};

export const config: Config = {
  path: "/capvant/fund",
  rateLimit: { windowLimit: 20, windowSize: 60, aggregateBy: ["ip", "domain"] },
};
