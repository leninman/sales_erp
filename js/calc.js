function calculateLine(line) {
  const qty = Number(line.qty) || 0;
  const price = Number(line.price) || 0;
  const discountPercent = Number(line.discount) || 0;

  const base = qty * price;
  const discount = base * (discountPercent / 100);
  const subtotal = base - discount;

  return subtotal;
}

function calculatePreview() {
  let subtotal = 0;
  let discountTotal = 0;

  SaleDraft.lines.forEach((line) => {
    const qty = Number(line.qty) || 0;
    const price = Number(line.price) || 0;
    const discountPercent = Number(line.discount) || 0;

    const base = qty * price;
    const discount = base * (discountPercent / 100);

    subtotal += base;
    discountTotal += discount;
  });

  const net = subtotal - discountTotal;
  const tax = net * 0.16;
  const igtf = net * 0.03;
  const total = net + tax + igtf;

  return {
    subtotal,
    discountTotal,
    net,
    tax,
    igtf,
    total
  };

  function calculateLine(line) {
  const qty = Number(line.qty) || 0;
  const price = Number(line.price) || 0;
  const discount = Number(line.discount) || 0;

  const base = qty * price;
  const discountAmount = base * (discount / 100);

  return base - discountAmount;
}
}