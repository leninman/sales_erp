

// ===============================
// GRID RENDER
// ===============================

function renderGrid() {
  const tbody = document.querySelector("#linesTable tbody");
  tbody.innerHTML = "";

  const currency = SaleDraft.currency || "USD";
  const rate = Number(SaleDraft.exchangeRate || 1);

  SaleDraft.lines.forEach((line, i) => {

    // ===============================
    // SAFE PARSING
    // ===============================
    const qty = Number(line.qty ?? 0);
    const discount = Number(line.discount ?? 0);

    let price = Number(line.price ?? 0);

    // ===============================
    // 🔥 CURRENCY CONVERSION PER LINE
    // ===============================
    // asumimos que price siempre viene en USD base
    // si UI está en VES, convertimos para mostrar
    if (currency === "VES") {
      price = price * rate;
    } else {
      price = price;
    }

    const safeQty = isNaN(qty) ? 0 : qty;
    const safePrice = isNaN(price) ? 0 : price;
    const safeDiscount = isNaN(discount) ? 0 : discount;

    // ===============================
    // CALCULATIONS
    // ===============================
    const gross = safeQty * safePrice;
    const discountAmount = gross * (safeDiscount / 100);
    const net = gross - discountAmount;

    const row = document.createElement("tr");

    row.innerHTML = `
      <!-- 🖼 IMAGE -->
      <td>
        <img
          src="${line.image || "/img/shirt-default.png"}"
          style="
            width:42px;
            height:42px;
            border-radius:8px;
            object-fit:cover;
            border:1px solid #ddd;
          "
        />
      </td>

      <!-- 🧾 PRODUCT INFO -->
      <td style="min-width:220px;">
        <textarea
          style="
            width:90%;
            min-height:70px;
            resize:none;
            border-radius:6px;
            padding:6px;
            font-size:12px;
            line-height:1.3;
            white-space:pre-line;
          "
          onchange="updateLineAndRender(${i}, 'displayName', this.value)"
        >${line.displayName || ""}</textarea>
      </td>

      <!-- QTY -->
      <td>
        <input
          type="number"
          value="${safeQty}"
          onchange="updateLineAndRender(${i}, 'qty', this.value)"
        >
      </td>

      <!-- PRICE -->
      <td>
        <input
          type="number"
          value="${safePrice.toFixed(2)}"
          onchange="updateLineAndRender(${i}, 'price', this.value)"
        >
      </td>

      <!-- DISCOUNT -->
      <td>
        <input
          type="number"
          value="${safeDiscount}"
          onchange="updateLineAndRender(${i}, 'discount', this.value)"
        >
      </td>

      <!-- GROSS -->
      <td>${gross.toFixed(2)}</td>

      <!-- NET -->
      <td>${net.toFixed(2)}</td>

      <!-- DELETE -->
      <td>
        <button onclick="removeLineAndRender(${i})">X</button>
      </td>
    `;

    tbody.appendChild(row);
  });
}

// ===============================
// UPDATE
// ===============================

function updateLineAndRender(index, field, value) {
  let finalValue = value;

  if (field === "price") {
    const currency = SaleDraft.currency || "USD";
    const rate = Number(SaleDraft.exchangeRate || 1);
    if (currency === "VES") {
      finalValue = Number(value) / rate;
    }
  }

  updateLine(index, field, finalValue);

  renderGrid();

  sendPreviewToBackend();
}

// ===============================
// REMOVE
// ===============================

function removeLineAndRender(index) {
  removeLine(index);

  renderGrid();

  sendPreviewToBackend();
}