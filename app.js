
const API = "https://option-predictor-pro.onrender.com";

const tabs = [...document.querySelectorAll(".tab")];
const $ = id => document.getElementById(id);

let current = "NIFTY";
let expiry = null;
let refreshTimer = null;
let installPrompt = null;

const instruments = {
  NIFTY: { id: 13, segment: "IDX_I" }
};

function show(id, value) {
  const el = $(id);
  if (el) el.textContent = value;
}

function number(value, digits = 2) {
  const n = Number(value);
  return Number.isFinite(n) ? n.toFixed(digits) : "--";
}

async function api(path) {
  const response = await fetch(API + path);
  const data = await response.json();

  if (!response.ok) {
    throw new Error(data.detail || "API request failed");
  }

  return data;
}

function setStatus(text, type = "neutral") {
  show("marketState", text);

  const el = $("marketState");
  if (el) el.className = "pill " + type;

  const connection = $("connection");
  if (connection) {
    connection.textContent =
      text === "LIVE DATA" ? "DHAN API CONNECTED" : text.toUpperCase();

    connection.className =
      "pill " + (text === "LIVE DATA" ? "live" : type);
  }
}

function resetDashboard() {
  [
    "spot", "pcr", "iv", "cePremium", "pePremium",
    "ceGamma", "peGamma", "ceDelta", "peDelta",
    "ceSpeed", "peSpeed"
  ].forEach(id => show(id, "--"));

  show("ceStatus", "डेटा प्रतीक्षेत");
  show("peStatus", "डेटा प्रतीक्षेत");
  show("earlySignal", "डेटा उपलब्ध नाही");
  show("confirmedSignal", "डेटा उपलब्ध नाही");
  show("direction", "--");
  show("confidence", "--");
}

async function loadExpiry(config) {
  const result = await api(
    `/expirylist?underlying_scrip=${config.id}` +
    `&underlying_seg=${config.segment}`
  );

  const dates = result.data || [];

  if (!dates.length) {
    throw new Error("Expiry dates उपलब्ध नाहीत");
  }

  return dates[0];
}

function analyzeOptionChain(result) {
  const data = result.data || {};
  const chain = data.oc || {};
  const spot = Number(data.last_price);

  if (!Number.isFinite(spot) || !Object.keys(chain).length) {
    throw new Error("Option Chain data अपूर्ण आहे");
  }

  const strikes = Object.keys(chain)
    .map(Number)
    .filter(Number.isFinite);

  if (!strikes.length) {
    throw new Error("Strike data उपलब्ध नाही");
  }

  const atm = strikes.reduce((a, b) =>
    Math.abs(b - spot) < Math.abs(a - spot) ? b : a
  );

  const ce = chain[String(atm)]?.ce || {};
  const pe = chain[String(atm)]?.pe || {};

  // OPTION CHAIN TABLE
  let section = document.getElementById("optionChainSection");

  if (!section) {
    section = document.createElement("section");
    section.id = "optionChainSection";
    section.className = "signal-card";
    document.querySelector("main").appendChild(section);
  }

  const nearby = [...strikes]
    .sort((a, b) => a - b)
    .filter(k => Math.abs(k - atm) <= 500)
    .slice(0, 21);

  const rows = nearby.map(k => {
    const item = chain[String(k)] || {};
    const c = item.ce || {};
    const p = item.pe || {};
    const type = k === atm ? "ATM" : k < spot ? "ITM" : "OTM";

    return `<tr>
      <td>${k} ${type}</td>
      <td>${number(c.last_price)}</td>
      <td>${Number(c.oi || 0).toLocaleString("en-IN")}</td>
      <td>${number(c.greeks?.delta, 3)}</td>
      <td>${number(c.greeks?.gamma, 5)}</td>
      <td>${number(p.last_price)}</td>
      <td>${Number(p.oi || 0).toLocaleString("en-IN")}</td>
      <td>${number(p.greeks?.delta, 3)}</td>
      <td>${number(p.greeks?.gamma, 5)}</td>
    </tr>`;
  }).join("");

  section.innerHTML = `
    <h2>Option Chain - ${current}</h2>
    <p>ATM Strike: ${atm} | Spot: ${number(spot)}</p>
    <div style="overflow-x:auto">
      <table style="width:100%;min-width:850px">
        <thead><tr>
          <th>Strike</th><th>CE LTP</th><th>CE OI</th>
          <th>CE Delta</th><th>CE Gamma</th>
          <th>PE LTP</th><th>PE OI</th>
          <th>PE Delta</th><th>PE Gamma</th>
        </tr></thead>
        <tbody>${rows}</tbody>
      </table>
    </div>`;

  let totalCE = 0;
  let totalPE = 0;

  for (const strike of Object.values(chain)) {
    totalCE += Number(strike.ce?.oi || 0);
    totalPE += Number(strike.pe?.oi || 0);
  }

  const pcr = totalCE > 0 ? totalPE / totalCE : null;

  show("spot", number(spot));
  show("pcr", pcr === null ? "--" : number(pcr));
  show("iv", number(ce.implied_volatility || pe.implied_volatility));
  show("cePremium", number(ce.last_price));
  show("pePremium", number(pe.last_price));

  show("ceGamma", number(ce.greeks?.gamma));
  show("peGamma", number(pe.greeks?.gamma));
  show("ceDelta", number(ce.greeks?.delta));
  show("peDelta", number(pe.greeks?.delta));

  show("ceSpeed", "--");
  show("peSpeed", "--");

  show("ceStatus", "ATM CE डेटा");
  show("peStatus", "ATM PE डेटा");

  show("earlySignal", "अधिक विश्लेषण आवश्यक");
  show("confirmedSignal", "पुष्टी उपलब्ध नाही");
  show("direction", "Neutral");
  show("confidence", "--");

  setStatus("LIVE DATA", "live");
}

async function loadDashboard() {
  const config = instruments[current];

  if (!config) {
    setStatus("Instrument mapping बाकी", "neutral");
    resetDashboard();
    return;
  }

  try {
    setStatus("डेटा मिळवत आहे...", "neutral");

    if (!expiry) {
      expiry = await loadExpiry(config);
    }

    const result = await api(
      `/optionchain?underlying_scrip=${config.id}` +
      `&underlying_seg=${config.segment}` +
      `&expiry=${encodeURIComponent(expiry)}`
    );

    analyzeOptionChain(result);

  } catch (error) {
    console.error(error);
    setStatus("API Error", "demo");
    show("marketState", error.message);
  }
}

function selectSymbol(symbol) {
  current = symbol;
  expiry = null;

  tabs.forEach(tab => {
    tab.classList.toggle(
      "active",
      tab.dataset.symbol === symbol
    );
  });

  show("selectedSymbol", symbol);
  resetDashboard();

  if (refreshTimer) clearInterval(refreshTimer);

  loadDashboard();
  refreshTimer = setInterval(loadDashboard, 10000);
}

tabs.forEach(tab => {
  tab.addEventListener("click", () => {
    selectSymbol(tab.dataset.symbol);
  });
});

window.addEventListener("beforeinstallprompt", event => {
  event.preventDefault();
  installPrompt = event;

  const button = $("installBtn");
  if (!button) return;

  button.hidden = false;
  button.onclick = async () => {
    if (!installPrompt) return;
    installPrompt.prompt();
    await installPrompt.userChoice;
    installPrompt = null;
    button.hidden = true;
  };
});

if ("serviceWorker" in navigator) {
  window.addEventListener("load", () => {
    navigator.serviceWorker.register("./sw.js").catch(console.error);
  });
}

$("notifyBtn")?.addEventListener("click", async () => {
  if (!("Notification" in window)) {
    alert("या Browser मध्ये Notifications उपलब्ध नाहीत.");
    return;
  }

  const permission = await Notification.requestPermission();

  alert(
    permission === "granted"
      ? "Notifications permission मिळाली."
      : "Notifications परवानगी मिळाली नाही."
  );
});

selectSymbol("NIFTY");
