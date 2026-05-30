// ===============================
// DOM READY
// ===============================
document.addEventListener("DOMContentLoaded", () => {
  renderGrid();



  // ===============================
  // SAVE DRAFT
  // ===============================
  document.getElementById("btnSave").addEventListener("click", async () => {
    try {
      const result = await saveDraft();
      alert(`Guardado: ${result.id ?? "OK"}`);
    } catch (e) {
      alert(e.message);
    }
  });

  // ===============================
  // SEND FINAL
  // ===============================
  document.getElementById("btnSend").addEventListener("click", () => {
    alert("Pendiente flujo final");
  });

  // ===============================
  // PAYMENT BUTTON
  // ===============================
  document.getElementById("addPayment").addEventListener("click", addPayment);

  // ===============================
  // PRODUCT SEARCH (DEBOUNCE)
  // ===============================
  let searchTimeout;

  const input = document.getElementById("productSearch");
  let activeIndex = -1;

  if (input) {
    input.addEventListener("input", (e) => {
      activeIndex = -1;
      clearTimeout(searchTimeout);

      const query = e.target.value.trim();

      if (query.length < 2) {
        document.getElementById("productResults").innerHTML = "";
        return;
      }

      searchTimeout = setTimeout(() => {
        searchProducts(query);
      }, 300);
    });

    input.addEventListener("keydown", (e) => {
      const resultsContainer = document.getElementById("productResults");
      if (!resultsContainer || resultsContainer.innerHTML === "") {
        activeIndex = -1;
        return;
      }

      const items = resultsContainer.querySelectorAll(".product-result-item");
      if (items.length === 0) {
        activeIndex = -1;
        return;
      }

      if (e.key === "ArrowDown") {
        e.preventDefault();
        activeIndex++;
        if (activeIndex >= items.length) {
          activeIndex = 0;
        }
        updateActiveItem(items);
      } else if (e.key === "ArrowUp") {
        e.preventDefault();
        activeIndex--;
        if (activeIndex < 0) {
          activeIndex = items.length - 1;
        }
        updateActiveItem(items);
      } else if (e.key === "Enter") {
        if (activeIndex >= 0 && activeIndex < items.length) {
          e.preventDefault();
          items[activeIndex].click();
          activeIndex = -1;
        }
      } else if (e.key === "Escape") {
        e.preventDefault();
        closeProductSearch();
        activeIndex = -1;
      }
    });

    function updateActiveItem(items) {
      items.forEach((item, index) => {
        if (index === activeIndex) {
          item.classList.add("active");
          item.scrollIntoView({ block: "nearest" });
        } else {
          item.classList.remove("active");
        }
      });
    }
  }

  document.getElementById("currency").addEventListener("change", (e) => {
    SaleDraft.currency = e.target.value;

    applyBackendPreview(SaleDraft.previewData);
    renderGrid();
    sendPreviewToBackend();
  });
});

// ===============================
// RENDER PRODUCT RESULTS
// ===============================
function renderProductResults(products) {
  const container = document.getElementById("productResults");

  if (!container) return;

  container.innerHTML = "";

  products.forEach((product) => {
    // ===========================
    // PRODUCT HEADER
    // ===========================
    const productDiv = document.createElement("div");
    productDiv.className = "product-result-item";

    productDiv.innerHTML = `
      <div style="display:flex; gap:10px; align-items:center;">
        <img
          src="/img/placeholder-shirt.png"
          style="width:45px;height:45px;border-radius:8px;object-fit:cover;"
        />
        <div>
          <strong>${product.name}</strong><br>
          <small>${product.code}</small>
        </div>
      </div>
    `;

    productDiv.onclick = () => closeProductSearch();

    container.appendChild(productDiv);

    // ===========================
    // VARIANTS
    // ===========================
    (product.variants || []).forEach((variant) => {
      const variantDiv = document.createElement("div");
      variantDiv.className = "product-result-item variant";

      /*const attrs = (variant.attributes || [])
        .map((a) => `${a.attributeName}: ${a.value}`)
        .join(" - ");*/

      const attrs = formatVariant(variant);

      const attrsText = (attrs || "").toLowerCase();

      // ===========================
      // VARIANT IMAGE (SAFE)
      // ===========================
      let image = "/img/shirt-default.png";

      if (attrsText.includes("red") || attrsText.includes("rojo")) {
        image = "/img/shirt-red.png";
      } else if (attrsText.includes("blue") || attrsText.includes("azul")) {
        image = "/img/shirt-blue.png";
      } else if (attrsText.includes("black") || attrsText.includes("negro")) {
        image = "/img/shirt-black.png";
      } else if (attrsText.includes("green") || attrsText.includes("verde")) {
        image = "/img/shirt-green.png";
      } else if (
        attrsText.includes("yellow") ||
        attrsText.includes("amarillo")
      ) {
        image = "/img/shirt-yellow.png";
      } else if (attrsText.includes("purple") || attrsText.includes("lila")) {
        image = "/img/shirt-purple.png";
      }

      variantDiv.innerHTML = `
        <div style="display:flex; gap:10px; align-items:center;">

          <img
            src="${image}"
            style="width:40px;height:40px;border-radius:8px;object-fit:cover;border:1px solid #ddd;"
          />

          <div>
            <strong>${product.name}</strong><br>
            <small>↳ ${attrs || "Variante"}</small><br>
            <small>SKU: ${variant.sku}</small>
          </div>

        </div>
      `;

      variantDiv.onclick = () => {
        addProductToSale(product, variant);
        closeProductSearch();
      };

      container.appendChild(variantDiv);
    });
  });
}

// ===============================
// CLOSE SEARCH
// ===============================
function closeProductSearch() {
  const box = document.getElementById("productResults");
  const input = document.getElementById("productSearch");

  if (box) box.innerHTML = "";
  if (input) input.value = "";
}

// ===============================
// CLICK OUTSIDE TO CLOSE
// ===============================
document.addEventListener("click", (e) => {
  const box = document.getElementById("productResults");
  const searchBlock = document.querySelector(".search-block");

  if (!box || !searchBlock) return;

  if (!searchBlock.contains(e.target)) {
    box.innerHTML = "";
  }
});

// ===============================
// HELPERS (UTILIDADES)
// ===============================

function getVariantImage(variant) {
  const attrsText = (variant.attributes || [])
    .map((a) => `${a.attributeName} ${a.value}`)
    .join(" ")
    .toLowerCase();

  if (attrsText.includes("red") || attrsText.includes("rojo"))
    return "/img/shirt-red.png";
  if (attrsText.includes("blue") || attrsText.includes("azul"))
    return "/img/shirt-blue.png";
  if (attrsText.includes("black") || attrsText.includes("negro"))
    return "/img/shirt-black.png";
  if (attrsText.includes("green") || attrsText.includes("verde"))
    return "/img/shirt-green.png";
  if (attrsText.includes("yellow") || attrsText.includes("amarillo"))
    return "/img/shirt-yellow.png";
  if (attrsText.includes("purple") || attrsText.includes("lila"))
    return "/img/shirt-purple.png";

  return "/img/shirt-default.png";
}

function formatVariant(variant) {
  const attrs = variant.attributes || [];

  return attrs
    .map((a) => {
      const name = (a.attributeName || "").trim();
      const value = (a.value || "").trim();

      return `${capitalize(name)}: ${value}`;
    })
    .join(" | ");
}

function capitalize(str) {
  if (!str) return "";
  return str.charAt(0).toUpperCase() + str.slice(1).toLowerCase();
}

function formatLineName(product, variant) {
  const attrs = (variant.attributes || [])
    .map((a) => `${capitalize(a.attributeName)}: ${a.value}`)
    .join(" | ");

  return {
    label: attrs,
    sku: variant.sku,
  };
}
