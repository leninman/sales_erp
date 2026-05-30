const SaleDraft = {
  id: null,
  customerId: null,
  currency: "VES",
  status: "DRAFT",
  lines: [],
  paymentsComputed: [], // <- nuevo
  payments: [],
  meta: {
    lastUpdated: null,
  },
};

function addLine() {
  SaleDraft.lines.push({
    productId: null,
    name: "",
    qty: 1,
    price: 0,
    discount: 0,
    stockAvailable: 0,
  });
}

function removeLine(index) {
  SaleDraft.lines.splice(index, 1);
}

function updateLine(index, field, value) {
  const line = SaleDraft.lines[index];
  if (!line) return;

  if (["qty", "price", "discount", "stockAvailable"].includes(field)) {
    line[field] = Number(value) || 0;
  } else {
    line[field] = value;
  }

  SaleDraft.meta.lastUpdated = new Date().toISOString();
}


function addProductToSale(product, variant) {
  const existingLine = SaleDraft.lines.find(
    (line) => line.productId === product.id && line.variantId === variant.id
  );

  if (existingLine) {
    existingLine.qty = (existingLine.qty || 0) + 1;
  } else {
    SaleDraft.lines.push({
      productId: product.id,
      variantId: variant.id,

      image: getVariantImage(variant),

      displayName: formatDisplayName(product, variant),

      productName: product.name,
      variantLabel: variant.attributes
        .map(a => `${a.attributeName}: ${a.value}`)
        .join(" | "),

      sku: variant.sku,

      qty: 1,
      price: variant.price ?? product.price,
      discount: 0
    });
  }

  renderGrid();
  sendPreviewToBackend();
}