export type Marketplace = 'shopee' | 'tiktok';
export type AmountMode = 'percent' | 'fixed';
export type CalculatorMode = 'check_profit' | 'target_price';
export type ViewMode = 'simple' | 'advanced';
export type Page = 'calculator' | 'fee_rules' | 'saved' | 'audit';
export type RoundingMode = 'none' | 'nearest_500' | 'nearest_1000';

export interface CategoryPreset {
  id: string;
  label: string;
  shopeeRate: number;
  tiktokRate: number;
}

export interface ProductInput {
  productName: string;
  category: string;
  cogs: number;
  packagingCost: number;
  handlingCost: number;
  weightGram: number;
  quantity: number;
  sellingPrice: number;
  targetMarginPercent: number;
  targetProfit: number;
  targetMode: 'margin' | 'profit';
  taxReservePercent: number;
  returnReservePercent: number;
  rounding: RoundingMode;
}

export interface PlatformInput {
  marketplace: Marketplace;
  sellerType: string;
  activePrograms: string[];
  sellerDiscountMode: AmountMode;
  sellerDiscountValue: number;
  voucherMode: AmountMode;
  voucherValue: number;
  coinsCashbackPercent: number;
  adsMode: AmountMode;
  adsValue: number;
  affiliatePercent: number;
  shippingSubsidy: number;
  logisticsFeeManual: number;
  manualAdditionalFee: number;
  commissionDiscountPercent: number;
}

export interface FeeRule {
  id: string;
  marketplace: Marketplace;
  name: string;
  category: string | 'all';
  sellerType?: string | 'all';
  program?: string;
  calculationType: 'percent' | 'fixed' | 'hybrid';
  percent?: number;
  fixedAmount?: number;
  maxCap?: number;
  minCap?: number;
  appliesTo: 'per_order' | 'per_quantity';
  basis: 'gross' | 'net_after_seller_discount' | 'net_after_seller_discount_and_voucher';
  sourceLabel?: string;
  sourceUrl?: string;
  notes?: string;
  isActive: boolean;
  editable?: boolean;
}

export interface FeeLine {
  id: string;
  label: string;
  value: number;
  group: 'product' | 'platform' | 'promo' | 'marketing' | 'logistics' | 'tax' | 'manual' | 'summary';
  isDeduction: boolean;
}

export interface CalculationResult {
  marketplace: Marketplace;
  sellingPrice: number;
  grossRevenue: number;
  feeBasis: number;
  sellerDiscount: number;
  voucherCost: number;
  totalProductCost: number;
  totalPlatformFees: number;
  totalPromoCost: number;
  totalMarketingCost: number;
  totalLogisticCost: number;
  totalTaxAndReserve: number;
  manualAdditionalFee: number;
  totalCosts: number;
  netProfit: number;
  netMargin: number;
  breakEvenPrice: number;
  targetPrice: number;
  maxSafeVoucherPercent: number;
  maxSafeAdsPercent: number;
  status: 'Boncos' | 'Sangat Tipis' | 'Cukup Aman' | 'Aman';
  recommendation: string;
  breakdown: FeeLine[];
  appliedRules: FeeLine[];
}

export interface SavedSimulation {
  id: string;
  savedAt: string;
  product: ProductInput;
  shopee: PlatformInput;
  tiktok: PlatformInput;
  summary: {
    shopeeProfit: number;
    shopeeMargin: number;
    tiktokProfit: number;
    tiktokMargin: number;
  };
}

export interface AuditInput {
  marketplace: Marketplace;
  actualSettlement: number;
  actualPlatformFee: number;
  actualPromoFee: number;
  actualLogisticsFee: number;
  notes: string;
}
