// ===============================
// API CONFIG
// ===============================
const API_URL = "http://localhost:8080/sales";

let previewTimeout;

// Guarda el último preview del backend
SaleDraft.previewData = null;
SaleDraft.previewTotal = 0;
SaleDraft.previewIGTF = 0;
SaleDraft.lastPaymentSimulation = null;

// ===============================
// HELPERS
// ===============================
function safeNumber(v) {
  const n = Number(v);
  return Number.isFinite(n) ? n : 0;
}

function round2(n) {
  return Math.round((safeNumber(n) + Number.EPSILON) * 100) / 100;
}

function toCentsSafe(value) {
  return Math.round(round2(value) * 100);
}

function fromCents(cents) {
  return round2(cents / 100);
}

function setText(id, value) {
  const el = document.getElementById(id);
  if (el) el.innerText = value;
}

function setHTML(id, value) {
  const el = document.getElementById(id);
  if (el) el.innerHTML = value;
}

function getSaleCurrency() {
  return document.getElementById("currency")?.value || SaleDraft.currency || "USD";
}

function getExchangeRate() {
  return safeNumber(SaleDraft.exchangeRate || window.exchangeRate || 1);
}

function getIGTFRate() {
  return safeNumber(SaleDraft.previewData?.igtf?.rate ?? 0.03);
}

function getIGTFAmount(data) {
  return round2(data?.igtf?.amount ?? data?.igtfAmount ?? 0);
}

function usdToBs(amountUsd) {
  return round2(safeNumber(amountUsd) * getExchangeRate());
}

function bsToUsd(amountBs) {
  return round2(safeNumber(amountBs) / getExchangeRate());
}

function convertMoney(amountUsd) {
  const usd = round2(amountUsd);
  return {
    usd,
    bs: usdToBs(usd),
  };
}

function formatMoneyUSD(value) {
  return `$${round2(value).toFixed(2)}`;
}

function formatMoneyBs(value) {
  return `Bs. ${formatVES(value)}`;
}

function formatUSD(value) {
  return safeNumber(value).toLocaleString("en-US", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
}

function formatVES(value) {
  return safeNumber(value).toLocaleString("es-VE", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
}

function renderMoneyPair(amount) {
  const currency = getSaleCurrency();
  const rate = getExchangeRate();
  const value = round2(amount);

  if (currency === "VES") {
    return `
      <div>
        Bs. ${formatVES(value)}
        <small>$${formatUSD(round2(value / rate))}</small>
      </div>
    `;
  }

  return `
    <div>
      $${formatUSD(value)}
      <small>Bs. ${formatVES(round2(value * rate))}</small>
    </div>
  `;
}

function renderMoneyPairHtml(amount) {
  const currency = getSaleCurrency();
  const rate = getExchangeRate();
  const value = round2(amount);

  if (currency === "VES") {
    return `
      <div class="money-stack">
        <div class="money-bs">Bs. ${formatVES(value)}</div>
        <div class="money-divider"></div>
        <div class="money-usd">$${formatUSD(round2(value / rate))}</div>
      </div>
    `;
  }

  return `
    <div class="money-stack">
      <div class="money-usd">$${formatUSD(value)}</div>
      <div class="money-divider"></div>
      <div class="money-bs">Bs. ${formatVES(round2(value * rate))}</div>
    </div>
  `;
}

function renderMoneyPairExplicit(amountUsd, amountVes) {
  const currency = getSaleCurrency();
  const usd = round2(amountUsd);
  const ves = round2(amountVes);

  if (currency === "VES") {
    return `
      <div class="money-stack">
        <div class="money-bs">Bs. ${formatVES(ves)}</div>
        <div class="money-divider"></div>
        <div class="money-usd">$${formatUSD(usd)}</div>
      </div>
    `;
  }

  return `
    <div class="money-stack">
      <div class="money-usd">$${formatUSD(usd)}</div>
      <div class="money-divider"></div>
      <div class="money-bs">Bs. ${formatVES(ves)}</div>
    </div>
  `;
}

function convertAmount(value, from, to) {
  const rate = getExchangeRate();
  const amount = safeNumber(value);

  if (from === to) return round2(amount);

  if (from === "USD" && to === "VES") return round2(amount * rate);
  if (from === "VES" && to === "USD") return round2(amount / rate);

  return round2(amount);
}

function normalizeToUSD(amount, currency) {
  if (currency === "USD") return round2(amount);
  return bsToUsd(amount);
}

function normalizeToVES(amount, currency) {
  if (currency === "VES") return round2(amount);
  return usdToBs(amount);
}

function normalizePaymentToSaleCurrency(amount, paymentCurrency) {
  return getSaleCurrency() === "VES"
    ? normalizeToVES(amount, paymentCurrency)
    : normalizeToUSD(amount, paymentCurrency);
}

function getPaymentEffectiveAmounts(amount, paymentCurrency, paymentMethod) {
  const base = normalizePaymentToSaleCurrency(amount, paymentCurrency);
  const isUsdCash = paymentMethod === "CASH" && paymentCurrency === "USD";
  const igtf = isUsdCash ? round2(base * getIGTFRate()) : 0;

  return {
    base,
    igtf,
    total: round2(base + igtf),
    isUsdCash,
  };
}

function calculateLocalIGTFFromPayments() {
  const saleCurrency = getSaleCurrency();
  const rate = getExchangeRate();
  const igtfRate = getIGTFRate();

  let usdBase = 0;
  let saleCurrencyIGTF = 0;

  for (const p of SaleDraft.payments || []) {
    if (p.paymentMethod === "CASH" && p.currency === "USD") {
      const usd = safeNumber(p.amountUsd ?? p.amountPaid ?? 0);
      usdBase = round2(usdBase + usd);
      saleCurrencyIGTF = round2(saleCurrencyIGTF + safeNumber(p.igtfAmount ?? 0));
    }
  }

  const usd = round2(usdBase * igtfRate);
  const ves = round2(usd * rate);

  return {
    base: usdBase,
    rate: igtfRate,
    usd,
    ves,
    amount: saleCurrency === "VES" ? ves : usd,
    saleCurrencyAmount: saleCurrency === "VES" ? ves : usd,
  };
}

function calculateLocalPaymentSummary() {
  const saleCurrency = getSaleCurrency();
  const rate = getExchangeRate();
  const totalBase = round2(SaleDraft.previewTotal || 0);

  let totalUSD = 0;
  let totalVES = 0;

  if (saleCurrency === "USD") {
    totalUSD = totalBase;
    totalVES = round2(totalBase * rate);
  } else {
    totalUSD = round2(totalBase / rate);
    totalVES = totalBase;
  }

  let paidUSD = 0;
  let paidVES = 0;
  let igtfUSD = 0;
  let igtfVES = 0;

  for (const p of SaleDraft.payments || []) {
    const pPaidUSD = safeNumber(p.totalPaidUsd ?? (p.amountUsd + (p.igtfAmount || 0)));
    const pPaidVES = safeNumber(p.totalPaidVes ?? (p.amountVes + (p.igtfAmountVes || 0)));

    paidUSD = round2(paidUSD + pPaidUSD);
    paidVES = round2(paidVES + pPaidVES);

    igtfUSD = round2(igtfUSD + safeNumber(p.igtfAmount || 0));
    igtfVES = round2(igtfVES + safeNumber(p.igtfAmountVes || 0));
  }

  const grandTotalUSD = round2(totalUSD + igtfUSD);
  const grandTotalVES = round2(totalVES + igtfVES);

  const remainingUSD = round2(grandTotalUSD - paidUSD);
  const remainingVES = round2(grandTotalVES - paidVES);

  // For backward compatibility and local remaining check in sale currency
  const remaining = saleCurrency === "VES" ? remainingVES : remainingUSD;
  const grandTotal = saleCurrency === "VES" ? grandTotalVES : grandTotalUSD;
  const paid = saleCurrency === "VES" ? paidVES : paidUSD;
  const igtf = saleCurrency === "VES" ? igtfVES : igtfUSD;

  return {
    currency: saleCurrency,
    total: totalBase,
    igtf,
    grandTotal,
    paid,
    remaining,
    remainingCents: toCentsSafe(remaining),

    // Detailed USD / VES breakdown
    totalUSD,
    totalVES,
    igtfUSD,
    igtfVES,
    grandTotalUSD,
    grandTotalVES,
    paidUSD,
    paidVES,
    remainingUSD,
    remainingVES,

    status: remainingUSD <= 0.005 && remainingVES <= 0.005 ? "PAID" : (paidUSD > 0 || paidVES > 0 ? "PARTIAL" : "PENDING"),
  };
}

function getCurrentRemaining() {
  const summary = calculateLocalPaymentSummary();
  return {
    cents: summary.remainingCents,
    value: summary.remaining,
  };
}

// ===============================
// PAYMENT PRECALCULATION
// ===============================
function updatePaymentPrecalculation() {
  const method = document.getElementById("paymentMethod")?.value;
  const currency = document.getElementById("paymentCurrency")?.value;
  const amount = safeNumber(document.getElementById("paymentAmount")?.value);

  const box = document.getElementById("paymentPrecalc");
  const amountEl = document.getElementById("precalcAmount");
  const igtfEl = document.getElementById("precalcIGTF");
  const totalEl = document.getElementById("precalcTotal");
  const addBtn = document.getElementById("addPayment");

  if (addBtn) addBtn.disabled = true;

  if (!method || !currency || amount <= 0) {
    if (box) box.classList.add("hidden");
    return;
  }

  const isUsdCash = method === "CASH" && currency === "USD";

  if (isUsdCash) {
    const rate = getExchangeRate();
    const igtfRate = getIGTFRate();

    const igtfUsd = round2(amount * igtfRate);
    const totalUsd = round2(amount + igtfUsd);

    const amountBs = round2(amount * rate);
    const igtfBs = round2(igtfUsd * rate);
    const totalBs = round2(totalUsd * rate);

    if (amountEl) {
      amountEl.innerHTML = `
        $${formatUSD(amount)}
        <small>Bs. ${formatVES(amountBs)}</small>
      `;
    }

    if (igtfEl) {
      igtfEl.innerHTML = `
        $${formatUSD(igtfUsd)}
        <small>Bs. ${formatVES(igtfBs)}</small>
      `;
    }

    if (totalEl) {
      totalEl.innerHTML = `
        $${formatUSD(totalUsd)}
        <small>Bs. ${formatVES(totalBs)}</small>
      `;
    }

    if (box) box.classList.remove("hidden");
    if (addBtn) addBtn.disabled = false;
    return;
  }

  if (box) box.classList.add("hidden");
  if (addBtn) addBtn.disabled = false;
}

// ===============================
// PREVIEW BACKEND (VENTAS)
// ===============================
function sendPreviewToBackend() {
  clearTimeout(previewTimeout);

  previewTimeout = setTimeout(async () => {
    try {
      const payload = buildPreviewPayload();

      const res = await fetch(`${API_URL}/preview`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      if (!res.ok) {
        const err = await res.text();
        console.error("PREVIEW ERROR:", err);
        throw new Error("Error en preview backend");
      }

      const data = await res.json();
      applyBackendPreview(data);
    } catch (err) {
      console.error(err);
    }
  }, 400);
}

// ===============================
// BUILD PREVIEW PAYLOAD
// ===============================
function buildPreviewPayload() {
  return {
    customerId: safeNumber(document.getElementById("customer")?.value),
    currency: getSaleCurrency(),
    items: (SaleDraft.lines || []).map((l) => ({
      productId: l.productId,
      variantId: l.variantId,
      quantity: safeNumber(l.qty),
      unitPrice: safeNumber(l.price),
      discount: safeNumber(l.discount),
    })),
    transactions: [],
  };
}

// ===============================
// ADD PAYMENT
// ===============================
function addPayment() {
  const amount = safeNumber(document.getElementById("paymentAmount")?.value);
  const method = document.getElementById("paymentMethod")?.value;
  const paymentCurrency = document.getElementById("paymentCurrency")?.value;

  if (!method || !paymentCurrency) {
    Swal.fire({
      icon: "warning",
      title: "Datos incompletos",
      text: "Selecciona método y moneda.",
    });
    return;
  }

  if (amount <= 0) {
    Swal.fire({
      icon: "error",
      title: "Monto inválido",
      text: "Debes ingresar un monto mayor a cero.",
    });
    return;
  }

  const totalLoaded = round2(SaleDraft.previewTotal || 0);
  if (toCentsSafe(totalLoaded) <= 0) {
    Swal.fire({
      icon: "warning",
      title: "No hay total válido",
      text: "Primero carga la venta antes de agregar pagos.",
    });
    return;
  }

  const summaryBefore = calculateLocalPaymentSummary();

  const remainingCentsUSD = toCentsSafe(summaryBefore.remainingUSD);
  const remainingCentsVES = toCentsSafe(summaryBefore.remainingVES);

  if (remainingCentsUSD <= 0 && remainingCentsVES <= 0) {
    Swal.fire({
      icon: "info",
      title: "Venta ya pagada",
      text: "No puedes agregar más pagos porque ya está totalmente pagada.",
    });
    return;
  }

  const { base, igtf, total, isUsdCash } = getPaymentEffectiveAmounts(
    amount,
    paymentCurrency,
    method,
  );

  const saleCurrency = getSaleCurrency();
  const remainingInPaymentCurrency = paymentCurrency === "VES" ? summaryBefore.remainingVES : summaryBefore.remainingUSD;

  const paymentIGTF = isUsdCash ? round2(amount * getIGTFRate()) : 0;
  const effectiveAmountInPaymentCurrency = round2(amount + paymentIGTF);

  const remainingCentsInPaymentCurrency = toCentsSafe(remainingInPaymentCurrency);
  const effectiveCentsInPaymentCurrency = toCentsSafe(effectiveAmountInPaymentCurrency);

  console.log("===== VALIDATION FIXED =====");
  console.log("amount:", amount);
  console.log("method:", method);
  console.log("paymentCurrency:", paymentCurrency);
  console.log("saleCurrency:", saleCurrency);
  console.log("base:", base);
  console.log("igtf:", igtf);
  console.log("totalEffective:", total);
  console.log("remaining (Sale Currency):", summaryBefore.remaining);
  console.log("remaining (Payment Currency):", remainingInPaymentCurrency);
  console.log("effective (Payment Currency):", effectiveAmountInPaymentCurrency);

  if (effectiveCentsInPaymentCurrency > remainingCentsInPaymentCurrency) {
    const diffVal = fromCents(effectiveCentsInPaymentCurrency - remainingCentsInPaymentCurrency);
    const diffFormatted = paymentCurrency === "VES" ? formatMoneyBs(diffVal) : formatMoneyUSD(diffVal);
    Swal.fire({
      icon: "error",
      title: "Monto excedido",
      text: `El monto a pagar excede el restante por ${diffFormatted}.`,
    });
    return;
  }

  const amountUsd = paymentCurrency === "USD" ? round2(amount) : round2(bsToUsd(amount));
  const amountVes = paymentCurrency === "VES" ? round2(amount) : round2(usdToBs(amountUsd));

  const igtfUsd = isUsdCash ? round2(amountUsd * getIGTFRate()) : 0;
  const igtfVes = round2(igtfUsd * getExchangeRate());

  const effectiveUsd = round2(amountUsd + igtfUsd);
  const effectiveVes = round2(amountVes + igtfVes);

  const payment = {
    transactionType: "PAYMENT",
    paymentMethod: method,
    currency: paymentCurrency,

    amountPaid: round2(amount),

    amountUsd,
    amountVes,

    igtfAmount: igtfUsd,
    igtfAmountVes: igtfVes,

    totalPaidUsd: effectiveUsd,
    totalPaidVes: effectiveVes,

    isForeignCurrencyCash: isUsdCash,
    reference: null,
  };

  SaleDraft.payments.push(payment);

  simulatePayments();
  renderPayments();
  renderFinalRequest();
  resetPaymentForm();
}

window.addPayment = addPayment;

// ===============================
// APPLY PREVIEW RESPONSE
// ===============================
function applyBackendPreview(data) {
  console.log("BACKEND DATA:", data);
  console.log("EXCHANGE RATE:", data.exchangeRate);

  const rate = safeNumber(data.exchangeRate ?? SaleDraft.exchangeRate ?? 1);
  SaleDraft.exchangeRate = rate;
  window.exchangeRate = rate;

  SaleDraft.previewData = data;

  const currency = getSaleCurrency();
  SaleDraft.currency = currency;

  const subtotal = safeNumber(data.subtotal ?? 0);
  const discount = safeNumber(data.discountTotal ?? 0);
  const net = safeNumber(data.net ?? subtotal - discount);
  const tax = safeNumber(data.tax ?? 0);
  const localIGTF = calculateLocalIGTFFromPayments();
  const igtf = localIGTF.usd > 0 ? localIGTF.usd : getIGTFAmount(data);

  const total = round2(safeNumber(data.total ?? SaleDraft.previewTotal ?? 0));
  const grandTotal = round2(total + igtf);

  const conv = (v) => ({
    usd: round2(v),
    bs: round2(v * rate),
  });

  const subtotalConv = conv(subtotal);
  const discountConv = conv(discount);
  const netConv = conv(net);
  const taxConv = conv(tax);
  const igtfConv = conv(igtf);
  const totalConv = conv(total);
  const grandTotalConv = conv(grandTotal);

  SaleDraft.previewTotal = total;
  SaleDraft.previewIGTF = igtf;

  const isUSD = currency === "USD";

  const subtotalEl = document.getElementById("subtotal");
  if (subtotalEl) {
    subtotalEl.innerText = isUSD
      ? `$${subtotalConv.usd.toFixed(2)}`
      : `Bs. ${subtotalConv.bs.toFixed(2)}`;
  }

  const discountEl = document.getElementById("discount");
  if (discountEl) {
    discountEl.innerText = isUSD
      ? `-$${discountConv.usd.toFixed(2)}`
      : `Bs. ${discountConv.bs.toFixed(2)}`;
  }

  const netEl = document.getElementById("net");
  if (netEl) {
    netEl.innerText = isUSD
      ? `$${netConv.usd.toFixed(2)}`
      : `Bs. ${netConv.bs.toFixed(2)}`;
  }

  const taxEl = document.getElementById("tax");
  if (taxEl) {
    taxEl.innerText = isUSD
      ? `$${taxConv.usd.toFixed(2)}`
      : `Bs. ${taxConv.bs.toFixed(2)}`;
  }

  const igtfEl = document.getElementById("igtf");
  if (igtfEl) {
    igtfEl.innerText = isUSD
      ? `$${igtfConv.usd.toFixed(2)}`
      : `Bs. ${igtfConv.bs.toFixed(2)}`;
  }

  const totalEl = document.getElementById("total");
  if (totalEl) {
    totalEl.innerText = isUSD
      ? `$${grandTotalConv.usd.toFixed(2)}`
      : `Bs. ${grandTotalConv.bs.toFixed(2)}`;
  }

  const subtotalVesEl = document.getElementById("subtotalVES");
  if (subtotalVesEl) {
    subtotalVesEl.innerText = isUSD
      ? `Bs. ${subtotalConv.bs.toFixed(2)}`
      : `$${subtotalConv.usd.toFixed(2)}`;
  }

  const discountVesEl = document.getElementById("discountVES");
  if (discountVesEl) {
    discountVesEl.innerText = isUSD
      ? `Bs. ${discountConv.bs.toFixed(2)}`
      : `$${discountConv.usd.toFixed(2)}`;
  }

  const netVesEl = document.getElementById("netVES");
  if (netVesEl) {
    netVesEl.innerText = isUSD
      ? `Bs. ${netConv.bs.toFixed(2)}`
      : `$${netConv.usd.toFixed(2)}`;
  }

  const taxVesEl = document.getElementById("taxVES");
  if (taxVesEl) {
    taxVesEl.innerText = isUSD
      ? `Bs. ${taxConv.bs.toFixed(2)}`
      : `$${taxConv.usd.toFixed(2)}`;
  }

  const igtfVesEl = document.getElementById("igtfVES");
  if (igtfVesEl) {
    igtfVesEl.innerText = isUSD
      ? `Bs. ${igtfConv.bs.toFixed(2)}`
      : `$${igtfConv.usd.toFixed(2)}`;
  }

  const totalVesEl = document.getElementById("totalVES");
  if (totalVesEl) {
    totalVesEl.innerText = isUSD
      ? `Bs. ${grandTotalConv.bs.toFixed(2)}`
      : `$${grandTotalConv.usd.toFixed(2)}`;
  }

  const jsonEl = document.getElementById("jsonPreview");
  if (jsonEl) {
    jsonEl.innerText = JSON.stringify(data, null, 2);
  }

  updateSummaryTotals(data, igtf, grandTotal);
  renderFinalRequest();
  if (typeof renderGrid === "function") {
    renderGrid();
  }
}

async function simulatePayments() {
  try {
    const payload = buildPaymentSimulationPayload();

    const res = await fetch(`${API_URL}/payment-simulation`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });

    if (!res.ok) {
      const err = await res.text();
      console.error("PAYMENT ERROR:", err);
      throw new Error("Error en payment-simulation");
    }

    const data = await res.json();
    SaleDraft.lastPaymentSimulation = data;

    renderFinalRequest();

    setTimeout(() => {
      applyPaymentSimulation(data);
    }, 0);
  } catch (err) {
    console.error("simulatePayments error:", err);
  }
}

window.simulatePayments = simulatePayments;

// ===============================
// BUILD PAYMENT PAYLOAD
// ===============================
function buildPaymentSimulationPayload() {
  return {
    total: round2(SaleDraft.previewTotal || 0),
    currency: getSaleCurrency(),
    transactions: (SaleDraft.payments || []).map((p) => ({
      transactionType: "PAYMENT",
      paymentMethod: p.paymentMethod,
      currency: p.currency,
      amountPaid: round2(p.amountPaid || 0),
      reference: p.reference || null,
    })),
  };
}

// ===============================
// APPLY PAYMENT SIMULATION
// ===============================
function applyPaymentSimulation(data) {
  const paymentPreview = document.getElementById("paymentPreview");
  if (paymentPreview) {
    paymentPreview.innerText = JSON.stringify(data, null, 2);
  }

  const rate = safeNumber(
    data.exchangeRate ?? SaleDraft.exchangeRate ?? window.exchangeRate ?? 1,
  );

  SaleDraft.exchangeRate = rate;
  window.exchangeRate = rate;

  const summary = calculateLocalPaymentSummary();
  const localIGTF = calculateLocalIGTFFromPayments();

  SaleDraft.summary = {
    total: summary.grandTotal,
    paid: summary.paid,
    remaining: summary.remaining,
    status: summary.status,
  };

  setHTML("summaryTotal", renderMoneyPairExplicit(summary.grandTotalUSD, summary.grandTotalVES));
  setHTML("summaryPaid", renderMoneyPairExplicit(summary.paidUSD, summary.paidVES));
  setHTML("summaryRemaining", renderMoneyPairExplicit(Math.max(0, summary.remainingUSD), Math.max(0, summary.remainingVES)));
  setText("summaryStatus", summary.status);

  const saleCurrency = getSaleCurrency();
  const isUSD = saleCurrency === "USD";

  const conv = (v) => ({
    usd: round2(v),
    bs: round2(v * rate),
  });

  const grandTotalConv = conv(summary.grandTotal);
  const igtfConv = conv(localIGTF.amount);

  const totalEl = document.getElementById("total");
  if (totalEl) {
    totalEl.innerText = isUSD
      ? `$${grandTotalConv.usd.toFixed(2)}`
      : `Bs. ${grandTotalConv.bs.toFixed(2)}`;
  }

  const igtfEl = document.getElementById("igtf");
  if (igtfEl) {
    igtfEl.innerText = isUSD
      ? `$${igtfConv.usd.toFixed(2)}`
      : `Bs. ${igtfConv.bs.toFixed(2)}`;
  }

  const totalVesEl = document.getElementById("totalVES") || document.getElementById("totalBs");
  if (totalVesEl) {
    totalVesEl.innerText = isUSD
      ? `Bs. ${grandTotalConv.bs.toFixed(2)}`
      : `$${grandTotalConv.usd.toFixed(2)}`;
  }

  const igtfVesEl = document.getElementById("igtfVES");
  if (igtfVesEl) {
    igtfVesEl.innerText = isUSD
      ? `Bs. ${igtfConv.bs.toFixed(2)}`
      : `$${igtfConv.usd.toFixed(2)}`;
  }

  renderPayments();
  renderFinalRequest();
}

// ===============================
// RENDER PAYMENTS
// ===============================
function renderPayments() {
  const container = document.getElementById("paymentsList");
  if (!container) return;

  container.innerHTML = "";

  const rate = getExchangeRate();

  (SaleDraft.payments || []).forEach((p, index) => {
    const div = document.createElement("div");
    div.className = "payment-item";

    const igtfLine =
      round2(p.igtfAmount || 0) > 0
        ? `<br><small>IGTF: $${formatUSD(p.igtfAmount)}</small>`
        : "";

    let mainLine = "";
    let subLine = "";

    if (p.currency === "USD") {
      mainLine = `USD $${formatUSD(p.amountPaid)}`;
      subLine = `Bs. ${formatVES(round2(p.amountPaid * rate))}`;
    } else if (p.currency === "VES") {
      mainLine = `Bs. ${formatVES(p.amountPaid)}`;
      subLine = `USD $${formatUSD(round2(p.amountPaid / rate))}`;
    } else {
      mainLine = `${p.currency} ${formatUSD(p.amountPaid)}`;
      subLine = `Bs. ${formatVES(round2(p.amountPaid * rate))}`;
    }

    div.innerHTML = `
      <div>
        <strong>${p.paymentMethod}</strong><br>
        ${mainLine}<br>
        <small>${subLine}</small>
        ${igtfLine}
      </div>
      <button class="remove-payment">✕</button>
    `;

    const removeBtn = div.querySelector(".remove-payment");
    if (removeBtn) {
      removeBtn.addEventListener("click", () => removePayment(index));
    }

    container.appendChild(div);
  });
}

// ===============================
// REMOVE PAYMENT
// ===============================
function removePayment(index) {
  SaleDraft.payments.splice(index, 1);
  SaleDraft.paymentsComputed = [];

  renderPayments();
  simulatePayments();
  renderFinalRequest();

  resetPaymentForm();
}

window.removePayment = removePayment;

// ===============================
// BUILD FINAL REQUEST
// ===============================
function buildSaleFullRequest() {
  const sim = SaleDraft.lastPaymentSimulation;

  const sourcePayments =
    SaleDraft.paymentsComputed?.length &&
      SaleDraft.paymentsComputed.length === SaleDraft.payments?.length
      ? SaleDraft.paymentsComputed
      : SaleDraft.payments;

  const rate = getExchangeRate();

  return {
    customerId: safeNumber(document.getElementById("customer")?.value),
    currency: getSaleCurrency(),

    items: (SaleDraft.lines || []).map((l) => ({
      productId: l.productId,
      variantId: l.variantId,
      quantity: safeNumber(l.qty),
      unitPrice: safeNumber(l.price),
      discount: safeNumber(l.discount),
    })),

    transactions: (sourcePayments || []).map((p, i) => {
      const simTx = sim?.transactions?.[i];

      return {
        transactionType: "PAYMENT",
        paymentMethod: p.paymentMethod,
        currency: p.currency,

        amountUsd:
          p.amountUsd ??
          simTx?.amountUsd ??
          (p.currency === "USD"
            ? round2(p.amountPaid)
            : round2(p.amountPaid / rate)),

        amountVes:
          p.amountVes ??
          simTx?.amountVes ??
          (p.currency === "VES"
            ? round2(p.amountPaid)
            : round2(p.amountPaid * rate)),

        igtfAmount: p.igtfAmount ?? 0,
        igtfAmountVes: p.igtfAmountVes ?? 0,

        totalPaidUsd: p.totalPaidUsd ?? null,
        totalPaidVes: p.totalPaidVes ?? null,

        isForeignCurrencyCash: p.paymentMethod === "CASH" && p.currency === "USD",
        reference: p.reference || null,
      };
    }),
  };
}

// ===============================
// RENDER FINAL REQUEST
// ===============================
function renderFinalRequest() {
  const container = document.getElementById("finalRequestPreview");
  if (!container) return;

  const request = buildSaleFullRequest();
  container.innerText = JSON.stringify(request, null, 2);
}

// ===============================
// SUMMARY
// ===============================
function updateSummaryTotals(data, forcedIGTF = null, forcedGrandTotal = null) {
  const summary = calculateLocalPaymentSummary();

  const totalUSD = forcedGrandTotal !== null && getSaleCurrency() === "USD" ? round2(forcedGrandTotal) : summary.grandTotalUSD;
  const totalVES = forcedGrandTotal !== null && getSaleCurrency() === "VES" ? round2(forcedGrandTotal) : summary.grandTotalVES;

  const paidUSD = summary.paidUSD;
  const paidVES = summary.paidVES;

  const remainingUSD = Math.max(0, round2(totalUSD - paidUSD));
  const remainingVES = Math.max(0, round2(totalVES - paidVES));

  SaleDraft.summary = {
    total: getSaleCurrency() === "VES" ? totalVES : totalUSD,
    paid: getSaleCurrency() === "VES" ? paidVES : paidUSD,
    remaining: getSaleCurrency() === "VES" ? remainingVES : remainingUSD,
    status: summary.status,
  };

  setHTML("summaryTotal", renderMoneyPairExplicit(totalUSD, totalVES));
  setHTML("summaryPaid", renderMoneyPairExplicit(paidUSD, paidVES));
  setHTML("summaryRemaining", renderMoneyPairExplicit(remainingUSD, remainingVES));
  setText("summaryStatus", SaleDraft.summary.status);
}

function syncPaymentCurrencyByMethod() {
  const methodEl = document.getElementById("paymentMethod");
  const currencyEl = document.getElementById("paymentCurrency");

  if (!methodEl || !currencyEl) return;

  if (methodEl.value !== "CASH") {
    currencyEl.value = "VES";
    currencyEl.disabled = true;
  } else {
    currencyEl.disabled = false;
    if (!["USD", "VES"].includes(currencyEl.value)) {
      currencyEl.value = "USD";
    }
  }

  updatePaymentPrecalculation();
}

function resetPaymentForm() {
  const methodEl = document.getElementById("paymentMethod");
  const currencyEl = document.getElementById("paymentCurrency");
  const amountEl = document.getElementById("paymentAmount");
  const addBtn = document.getElementById("addPayment");

  if (methodEl) methodEl.value = "CASH";
  if (currencyEl) {
    currencyEl.disabled = false;
    currencyEl.value = "USD";
  }
  if (amountEl) amountEl.value = "";
  if (addBtn) addBtn.disabled = true;

  const box = document.getElementById("paymentPrecalc");
  if (box) box.classList.add("hidden");
}

async function searchProducts(query) {
  try {
    const res = await fetch(
      `http://localhost:8080/api/products/search?filter=${encodeURIComponent(query)}`,
    );

    if (!res.ok) {
      throw new Error("Error buscando productos");
    }

    const data = await res.json();
    if (typeof renderProductResults === "function") {
      renderProductResults(data);
    }
  } catch (err) {
    console.error("SEARCH ERROR:", err);
  }
}

function formatDisplayName(product, variant) {
  const productName = product.name || "";
  const attrs = formatAttributes(variant);
  const sku = variant.sku ? `SKU: ${variant.sku}` : "";

  return `${productName}\n${attrs}\n${sku}`;
}

function formatAttributes(variant) {
  const attrs = variant.attributes || [];

  const color =
    attrs.find((a) => a.attributeName.toLowerCase() === "color")?.value || "";

  const size =
    attrs.find((a) => a.attributeName.toLowerCase() === "talla")?.value || "";

  const result = [];

  if (color) result.push(`Color: ${color}`);
  if (size) result.push(`Talla: ${size}`);

  return result.join(" | ");
}

// ===============================
// GLOBALS / EVENTS
// ===============================
window.removePayment = removePayment;
window.addPayment = addPayment;
window.simulatePayments = simulatePayments;

const paymentMethodEl = document.getElementById("paymentMethod");
const paymentCurrencyEl = document.getElementById("paymentCurrency");
const paymentAmountEl = document.getElementById("paymentAmount");

if (paymentMethodEl) {
  paymentMethodEl.addEventListener("change", syncPaymentCurrencyByMethod);
}

if (paymentCurrencyEl) {
  paymentCurrencyEl.addEventListener("change", updatePaymentPrecalculation);
}

if (paymentAmountEl) {
  paymentAmountEl.addEventListener("input", updatePaymentPrecalculation);
}

syncPaymentCurrencyByMethod();