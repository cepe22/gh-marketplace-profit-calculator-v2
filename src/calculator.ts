import { CalculationResult, FeeLine, FeeRule, Marketplace, PlatformInput, ProductInput, RoundingMode } from './types';

export const formatCurrency = (value: number) => {
  const safeValue = Number.isFinite(value) ? value : 0;
  return new Intl.NumberFormat('id-ID', {
    style: 'currency',
    currency: 'IDR',
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  }).format(Math.round(safeValue));
};

export const formatNumber = (value: number) => {
  const safeValue = Number.isFinite(value) ? value : 0;
  return new Intl.NumberFormat('id-ID', { maximumFractionDigits: 0 }).format(Math.round(safeValue));
};

export const formatPercent = (value: number) => `${(Number.isFinite(value) ? value : 0).toLocaleString('id-ID', { maximumFractionDigits: 2 })}%`;

export const amountFromMode = (base: number, mode: 'percent' | 'fixed', value: number) => {
  if (!Number.isFinite(value) || value <= 0) return 0;
  return mode === 'percent' ? base * (value / 100) : value;
};

const roundByMode = (price: number, rounding: RoundingMode) => {
  if (rounding === 'nearest_500') return Math.ceil(price / 500) * 500;
  if (rounding === 'nearest_1000') return Math.ceil(price / 1000) * 1000;
  return Math.ceil(price);
};

const getFeeBasis = (rule: FeeRule, grossRevenue: number, sellerDiscount: number, voucherCost: number) => {
  if (rule.basis === 'gross') return grossRevenue;
  if (rule.basis === 'net_after_seller_discount') return Math.max(0, grossRevenue - sellerDiscount);
  return Math.max(0, grossRevenue - sellerDiscount - voucherCost);
};

const isRuleApplicable = (rule: FeeRule, product: ProductInput, input: PlatformInput) => {
  if (!rule.isActive) return false;
  if (rule.marketplace !== input.marketplace) return false;
  if (rule.category !== 'all' && rule.category !== product.category) return false;
  if (rule.sellerType && rule.sellerType !== 'all' && rule.sellerType !== input.sellerType) return false;
  if (rule.program && !input.activePrograms.includes(rule.program)) return false;
  return true;
};

const calculateRuleValue = (rule: FeeRule, basis: number, quantity: number, platformInput: PlatformInput) => {
  let value = 0;

  if (rule.calculationType === 'percent' || rule.calculationType === 'hybrid') {
    value += basis * ((rule.percent ?? 0) / 100);
  }

  if (rule.calculationType === 'fixed' || rule.calculationType === 'hybrid') {
    const fixed = rule.fixedAmount ?? 0;
    value += rule.appliesTo === 'per_quantity' ? fixed * quantity : fixed;
  }

  if (rule.id.startsWith('tiktok_dynamic_') && platformInput.commissionDiscountPercent > 0) {
    const discount = Math.min(value, basis * (platformInput.commissionDiscountPercent / 100));
    value -= discount;
  }

  if (typeof rule.maxCap === 'number' && rule.maxCap > 0) {
    const cap = rule.appliesTo === 'per_quantity' ? rule.maxCap * quantity : rule.maxCap;
    value = Math.min(value, cap);
  }

  if (typeof rule.minCap === 'number' && rule.minCap > 0) {
    value = Math.max(value, rule.minCap);
  }

  return Math.max(0, value);
};

export const calculateMarketplaceProfit = (
  marketplace: Marketplace,
  product: ProductInput,
  input: PlatformInput,
  rules: FeeRule[],
  priceOverride?: number
): CalculationResult => {
  const sellingPrice = Math.max(0, priceOverride ?? product.sellingPrice);
  const quantity = Math.max(1, product.quantity || 1);
  const grossRevenue = sellingPrice * quantity;

  const sellerDiscount = Math.min(grossRevenue, amountFromMode(grossRevenue, input.sellerDiscountMode, input.sellerDiscountValue));
  const afterSellerDiscount = Math.max(0, grossRevenue - sellerDiscount);
  const voucherCost = Math.min(afterSellerDiscount, amountFromMode(afterSellerDiscount, input.voucherMode, input.voucherValue));
  const feeBasis = Math.max(0, afterSellerDiscount - voucherCost);

  const baseProductCost = (product.cogs + product.packagingCost + product.handlingCost) * quantity;
  const productReturnReserve = baseProductCost * (product.returnReservePercent / 100);
  const totalProductCost = baseProductCost + productReturnReserve;

  const applicableRules = rules.filter((rule) => isRuleApplicable(rule, product, input));
  const appliedRules: FeeLine[] = applicableRules.map((rule) => {
    const basis = getFeeBasis(rule, grossRevenue, sellerDiscount, voucherCost);
    const value = calculateRuleValue(rule, basis, quantity, input);
    return {
      id: rule.id,
      label: rule.name,
      value,
      group: rule.program === 'logistics_fee' ? ('logistics' as const) : ('platform' as const),
      isDeduction: true,
    };
  }).filter((line) => line.value > 0.00001);

  const platformFeeLines = appliedRules.filter((line) => line.group === 'platform');
  const logisticsRuleLines = appliedRules.filter((line) => line.group === 'logistics');
  const totalPlatformFees = platformFeeLines.reduce((sum, line) => sum + line.value, 0);

  const coinsCashbackCost = feeBasis * (input.coinsCashbackPercent / 100);
  const totalPromoCost = sellerDiscount + voucherCost + coinsCashbackCost;

  const adsCost = amountFromMode(grossRevenue, input.adsMode, input.adsValue);
  const affiliateCost = feeBasis * (input.affiliatePercent / 100);
  const totalMarketingCost = adsCost + affiliateCost;

  const logisticsCostFromRules = logisticsRuleLines.reduce((sum, line) => sum + line.value, 0);
  const totalLogisticCost = logisticsCostFromRules + input.shippingSubsidy + input.logisticsFeeManual;

  const taxReserve = grossRevenue * (product.taxReservePercent / 100);
  const totalTaxAndReserve = taxReserve;
  const manualAdditionalFee = input.manualAdditionalFee;

  const totalCosts = totalProductCost + totalPlatformFees + totalPromoCost + totalMarketingCost + totalLogisticCost + totalTaxAndReserve + manualAdditionalFee;
  const netProfit = grossRevenue - totalCosts;
  const netMargin = grossRevenue > 0 ? (netProfit / grossRevenue) * 100 : 0;
  const status = netMargin < 0 ? 'Boncos' : netMargin < 10 ? 'Sangat Tipis' : netMargin < 20 ? 'Cukup Aman' : 'Aman';

  const targetPrice = solveTargetPrice(marketplace, product, input, rules);
  const breakEvenPrice = solveTargetPrice(marketplace, { ...product, targetMode: 'margin', targetMarginPercent: 0 }, input, rules);
  const spareMargin = Math.max(0, netMargin - product.targetMarginPercent);
  const maxSafeVoucherPercent = Math.max(0, input.voucherMode === 'percent' ? input.voucherValue + spareMargin : spareMargin);
  const maxSafeAdsPercent = Math.max(0, input.adsMode === 'percent' ? input.adsValue + spareMargin : spareMargin);

  const recommendation = buildRecommendation(marketplace, status, netProfit, netMargin, product.targetMarginPercent, targetPrice, totalPlatformFees, totalLogisticCost);

  const breakdownItems: FeeLine[] = [
    { id: 'gross_revenue', label: 'Omzet kotor', value: grossRevenue, group: 'summary', isDeduction: false },
    { id: 'product_cost', label: 'HPP + packaging + handling + retur reserve', value: totalProductCost, group: 'product', isDeduction: true },
    { id: 'seller_discount', label: 'Diskon produk seller', value: sellerDiscount, group: 'promo', isDeduction: true },
    { id: 'seller_voucher', label: 'Voucher seller', value: voucherCost, group: 'promo', isDeduction: true },
    { id: 'coins_cashback', label: 'Koin / cashback seller', value: coinsCashbackCost, group: 'promo', isDeduction: true },
    ...platformFeeLines,
    { id: 'ads_cost', label: 'Ads / GMV Max cost', value: adsCost, group: 'marketing', isDeduction: true },
    { id: 'affiliate_cost', label: 'Affiliate / creator commission', value: affiliateCost, group: 'marketing', isDeduction: true },
    ...logisticsRuleLines,
    { id: 'shipping_subsidy', label: 'Subsidi ongkir seller', value: input.shippingSubsidy, group: 'logistics', isDeduction: true },
    { id: 'manual_logistics', label: 'Logistik manual tambahan', value: input.logisticsFeeManual, group: 'logistics', isDeduction: true },
    { id: 'tax_reserve', label: 'Cadangan pajak', value: taxReserve, group: 'tax', isDeduction: true },
    { id: 'manual_additional_fee', label: 'Biaya tambahan manual', value: manualAdditionalFee, group: 'manual', isDeduction: true },
    { id: 'net_profit', label: 'Profit bersih estimasi', value: netProfit, group: 'summary', isDeduction: false },
  ];
  const breakdown = breakdownItems.filter((line) => Math.abs(line.value) > 0.00001 || line.id === 'gross_revenue' || line.id === 'net_profit');

  return {
    marketplace,
    sellingPrice,
    grossRevenue,
    feeBasis,
    sellerDiscount,
    voucherCost,
    totalProductCost,
    totalPlatformFees,
    totalPromoCost,
    totalMarketingCost,
    totalLogisticCost,
    totalTaxAndReserve,
    manualAdditionalFee,
    totalCosts,
    netProfit,
    netMargin,
    breakEvenPrice,
    targetPrice,
    maxSafeVoucherPercent,
    maxSafeAdsPercent,
    status,
    recommendation,
    breakdown,
    appliedRules,
  };
};

export const solveTargetPrice = (
  marketplace: Marketplace,
  product: ProductInput,
  input: PlatformInput,
  rules: FeeRule[]
) => {
  const targetMargin = product.targetMode === 'margin' ? product.targetMarginPercent : undefined;
  const targetProfit = product.targetMode === 'profit' ? product.targetProfit : undefined;
  let low = 1;
  let high = Math.max(product.sellingPrice * 4, (product.cogs + product.packagingCost + product.handlingCost) * 10, 1000000);

  const isEnough = (price: number) => {
    const result = calculateMarketplaceProfitWithoutTarget(marketplace, product, input, rules, price);
    if (typeof targetProfit === 'number') return result.netProfit >= targetProfit;
    return result.netMargin >= (targetMargin ?? 0);
  };

  for (let expand = 0; expand < 12 && !isEnough(high); expand += 1) {
    high *= 2;
  }

  for (let i = 0; i < 60; i += 1) {
    const mid = (low + high) / 2;
    if (isEnough(mid)) high = mid;
    else low = mid;
  }

  return roundByMode(high, product.rounding);
};

const calculateMarketplaceProfitWithoutTarget = (
  marketplace: Marketplace,
  product: ProductInput,
  input: PlatformInput,
  rules: FeeRule[],
  priceOverride: number
) => {
  const sellingPrice = Math.max(0, priceOverride);
  const quantity = Math.max(1, product.quantity || 1);
  const grossRevenue = sellingPrice * quantity;
  const sellerDiscount = Math.min(grossRevenue, amountFromMode(grossRevenue, input.sellerDiscountMode, input.sellerDiscountValue));
  const afterSellerDiscount = Math.max(0, grossRevenue - sellerDiscount);
  const voucherCost = Math.min(afterSellerDiscount, amountFromMode(afterSellerDiscount, input.voucherMode, input.voucherValue));
  const feeBasis = Math.max(0, afterSellerDiscount - voucherCost);
  const totalProductCost = ((product.cogs + product.packagingCost + product.handlingCost) * quantity) * (1 + product.returnReservePercent / 100);
  const applicableRules = rules.filter((rule) => isRuleApplicable(rule, product, input));
  const ruleFees = applicableRules.reduce((sum, rule) => {
    const basis = getFeeBasis(rule, grossRevenue, sellerDiscount, voucherCost);
    return sum + calculateRuleValue(rule, basis, quantity, input);
  }, 0);
  const coins = feeBasis * (input.coinsCashbackPercent / 100);
  const ads = amountFromMode(grossRevenue, input.adsMode, input.adsValue);
  const affiliate = feeBasis * (input.affiliatePercent / 100);
  const logistics = input.shippingSubsidy + input.logisticsFeeManual;
  const tax = grossRevenue * (product.taxReservePercent / 100);
  const totalCosts = totalProductCost + sellerDiscount + voucherCost + coins + ads + affiliate + logistics + tax + input.manualAdditionalFee + ruleFees;
  const netProfit = grossRevenue - totalCosts;
  const netMargin = grossRevenue > 0 ? (netProfit / grossRevenue) * 100 : 0;
  return { netProfit, netMargin };
};

const marketplaceLabel = (marketplace: Marketplace) => (marketplace === 'shopee' ? 'Shopee' : 'TikTok Shop');

const buildRecommendation = (
  marketplace: Marketplace,
  status: CalculationResult['status'],
  netProfit: number,
  netMargin: number,
  targetMargin: number,
  targetPrice: number,
  platformFees: number,
  logisticsFee: number
) => {
  const label = marketplaceLabel(marketplace);
  if (status === 'Boncos') {
    return `${label} masih boncos. Naikkan harga minimal ke sekitar ${formatCurrency(targetPrice)} atau turunkan voucher/ads/affiliate sebelum produk di-scale.`;
  }
  if (status === 'Sangat Tipis') {
    return `${label} sangat tipis. Margin ${formatPercent(netMargin)} belum memberi ruang aman untuk promo, retur, dan ads. Cek ulang biaya terbesar: platform fee ${formatCurrency(platformFees)} dan logistik ${formatCurrency(logisticsFee)}.`;
  }
  if (netMargin < targetMargin) {
    return `${label} profit positif, tetapi belum mencapai target margin ${formatPercent(targetMargin)}. Harga aman target sekitar ${formatCurrency(targetPrice)}.`;
  }
  return `${label} relatif aman. Profit estimasi ${formatCurrency(netProfit)} dengan margin ${formatPercent(netMargin)}. Masih tetap cek settlement real setelah campaign berjalan.`;
};

export const resultToCsv = (product: ProductInput, shopee: CalculationResult, tiktok: CalculationResult) => {
  const rows = [
    ['Produk', product.productName],
    ['Kategori', product.category],
    ['Metric', 'Shopee', 'TikTok Shop'],
    ['Harga Jual', String(shopee.sellingPrice), String(tiktok.sellingPrice)],
    ['Omzet Kotor', String(shopee.grossRevenue), String(tiktok.grossRevenue)],
    ['HPP Total', String(shopee.totalProductCost), String(tiktok.totalProductCost)],
    ['Total Platform Fee', String(shopee.totalPlatformFees), String(tiktok.totalPlatformFees)],
    ['Total Promo Cost', String(shopee.totalPromoCost), String(tiktok.totalPromoCost)],
    ['Total Marketing Cost', String(shopee.totalMarketingCost), String(tiktok.totalMarketingCost)],
    ['Total Logistik', String(shopee.totalLogisticCost), String(tiktok.totalLogisticCost)],
    ['Profit Bersih', String(shopee.netProfit), String(tiktok.netProfit)],
    ['Margin', `${shopee.netMargin.toFixed(2)}%`, `${tiktok.netMargin.toFixed(2)}%`],
    ['Status', shopee.status, tiktok.status],
  ];
  return rows.map((row) => row.map((cell) => `"${String(cell).replace(/"/g, '""')}"`).join(',')).join('\n');
};

export const buildWhatsappSummary = (product: ProductInput, shopee: CalculationResult, tiktok: CalculationResult) => {
  const better = shopee.netProfit >= tiktok.netProfit ? 'Shopee' : 'TikTok Shop';
  const diff = Math.abs(shopee.netProfit - tiktok.netProfit);
  return `*GH Marketplace Profit Calculator 2.0*\n\nProduk: ${product.productName || '-'}\nHarga Jual: ${formatCurrency(product.sellingPrice)}\n\n*Shopee*\nProfit: ${formatCurrency(shopee.netProfit)}\nMargin: ${formatPercent(shopee.netMargin)}\nStatus: ${shopee.status}\n\n*TikTok Shop*\nProfit: ${formatCurrency(tiktok.netProfit)}\nMargin: ${formatPercent(tiktok.netMargin)}\nStatus: ${tiktok.status}\n\nKesimpulan: ${better} lebih tinggi sekitar ${formatCurrency(diff)}.\n\nCatatan: Ini estimasi. Tetap validasi dengan settlement/Seller Center.`;
};
