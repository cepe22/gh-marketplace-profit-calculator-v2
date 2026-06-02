import React, { useEffect, useMemo, useState } from 'react';
import {
  BarChart3,
  Calculator,
  CheckCircle2,
  Clipboard,
  Database,
  Download,
  FileSpreadsheet,
  Info,
  Layers,
  RefreshCcw,
  Save,
  Settings,
  ShieldCheck,
  SlidersHorizontal,
  Store,
  Trash2,
  WalletCards,
} from 'lucide-react';
import {
  buildDefaultFeeRules,
  CATEGORY_PRESETS,
  DEFAULT_PRODUCT,
  DEFAULT_SHOPEE,
  DEFAULT_TIKTOK,
  FEE_DATA_NOTE,
  FEE_DATA_VERSION,
  SHOPEE_PROGRAMS,
  TIKTOK_PROGRAMS,
} from './feeRules';
import {
  buildWhatsappSummary,
  calculateMarketplaceProfit,
  formatCurrency,
  formatNumber,
  formatPercent,
  resultToCsv,
} from './calculator';
import {
  AuditInput,
  CalculatorMode,
  CalculationResult,
  FeeLine,
  FeeRule,
  Marketplace,
  Page,
  PlatformInput,
  ProductInput,
  SavedSimulation,
  ViewMode,
} from './types';
import './styles.css';

const STORAGE_KEYS = {
  product: 'gh_calc_v2_product',
  shopee: 'gh_calc_v2_shopee',
  tiktok: 'gh_calc_v2_tiktok',
  rules: 'gh_calc_v2_fee_rules',
  saved: 'gh_calc_v2_saved',
};

const safeJsonParse = <T,>(value: string | null, fallback: T): T => {
  if (!value) return fallback;
  try {
    return { ...fallback, ...JSON.parse(value) } as T;
  } catch {
    return fallback;
  }
};

const safeJsonParseArray = <T,>(value: string | null, fallback: T[]): T[] => {
  if (!value) return fallback;
  try {
    const parsed = JSON.parse(value);
    return Array.isArray(parsed) ? parsed : fallback;
  } catch {
    return fallback;
  }
};

const marketplaceName = (marketplace: Marketplace) => (marketplace === 'shopee' ? 'Shopee' : 'TikTok Shop');

export default function App() {
  const [page, setPage] = useState<Page>('calculator');
  const [mode, setMode] = useState<CalculatorMode>('check_profit');
  const [viewMode, setViewMode] = useState<ViewMode>('simple');
  const [product, setProduct] = useState<ProductInput>(() => safeJsonParse(localStorage.getItem(STORAGE_KEYS.product), DEFAULT_PRODUCT));
  const [shopee, setShopee] = useState<PlatformInput>(() => safeJsonParse(localStorage.getItem(STORAGE_KEYS.shopee), DEFAULT_SHOPEE));
  const [tiktok, setTiktok] = useState<PlatformInput>(() => safeJsonParse(localStorage.getItem(STORAGE_KEYS.tiktok), DEFAULT_TIKTOK));
  const [feeRules, setFeeRules] = useState<FeeRule[]>(() => safeJsonParseArray(localStorage.getItem(STORAGE_KEYS.rules), buildDefaultFeeRules()));
  const [saved, setSaved] = useState<SavedSimulation[]>(() => safeJsonParseArray(localStorage.getItem(STORAGE_KEYS.saved), []));
  const [audit, setAudit] = useState<AuditInput>({
    marketplace: 'shopee',
    actualSettlement: 0,
    actualPlatformFee: 0,
    actualPromoFee: 0,
    actualLogisticsFee: 0,
    notes: '',
  });

  useEffect(() => localStorage.setItem(STORAGE_KEYS.product, JSON.stringify(product)), [product]);
  useEffect(() => localStorage.setItem(STORAGE_KEYS.shopee, JSON.stringify(shopee)), [shopee]);
  useEffect(() => localStorage.setItem(STORAGE_KEYS.tiktok, JSON.stringify(tiktok)), [tiktok]);
  useEffect(() => localStorage.setItem(STORAGE_KEYS.rules, JSON.stringify(feeRules)), [feeRules]);
  useEffect(() => localStorage.setItem(STORAGE_KEYS.saved, JSON.stringify(saved)), [saved]);

  const shopeeBase = useMemo(() => calculateMarketplaceProfit('shopee', product, shopee, feeRules), [product, shopee, feeRules]);
  const tiktokBase = useMemo(() => calculateMarketplaceProfit('tiktok', product, tiktok, feeRules), [product, tiktok, feeRules]);

  const shopeeResult = useMemo(() => {
    if (mode === 'target_price') return calculateMarketplaceProfit('shopee', product, shopee, feeRules, shopeeBase.targetPrice);
    return shopeeBase;
  }, [mode, product, shopee, feeRules, shopeeBase]);

  const tiktokResult = useMemo(() => {
    if (mode === 'target_price') return calculateMarketplaceProfit('tiktok', product, tiktok, feeRules, tiktokBase.targetPrice);
    return tiktokBase;
  }, [mode, product, tiktok, feeRules, tiktokBase]);

  const updateProduct = <K extends keyof ProductInput>(key: K, value: ProductInput[K]) => {
    setProduct((prev) => ({ ...prev, [key]: value }));
  };

  const updatePlatform = <K extends keyof PlatformInput>(marketplace: Marketplace, key: K, value: PlatformInput[K]) => {
    const setter = marketplace === 'shopee' ? setShopee : setTiktok;
    setter((prev) => ({ ...prev, [key]: value }));
  };

  const toggleProgram = (marketplace: Marketplace, id: string) => {
    const input = marketplace === 'shopee' ? shopee : tiktok;
    const activePrograms = input.activePrograms.includes(id)
      ? input.activePrograms.filter((program) => program !== id)
      : [...input.activePrograms, id];
    updatePlatform(marketplace, 'activePrograms', activePrograms);
  };

  const downloadCsv = () => {
    const csv = resultToCsv(product, shopeeResult, tiktokResult);
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `${product.productName || 'gh-calculator-v2'}-comparison.csv`;
    link.click();
    URL.revokeObjectURL(url);
  };

  const copyWhatsapp = async () => {
    await navigator.clipboard.writeText(buildWhatsappSummary(product, shopeeResult, tiktokResult));
    window.alert('Summary WhatsApp berhasil disalin.');
  };

  const saveSimulation = () => {
    const item: SavedSimulation = {
      id: crypto.randomUUID(),
      savedAt: new Date().toISOString(),
      product,
      shopee,
      tiktok,
      summary: {
        shopeeProfit: shopeeResult.netProfit,
        shopeeMargin: shopeeResult.netMargin,
        tiktokProfit: tiktokResult.netProfit,
        tiktokMargin: tiktokResult.netMargin,
      },
    };
    setSaved((prev) => [item, ...prev].slice(0, 30));
  };

  const loadSimulation = (item: SavedSimulation) => {
    setProduct(item.product);
    setShopee(item.shopee);
    setTiktok(item.tiktok);
    setPage('calculator');
  };

  const resetAll = () => {
    if (!window.confirm('Reset semua input dan fee rules ke default V2?')) return;
    setProduct(DEFAULT_PRODUCT);
    setShopee(DEFAULT_SHOPEE);
    setTiktok(DEFAULT_TIKTOK);
    setFeeRules(buildDefaultFeeRules());
  };

  return (
    <div className="app-shell">
      <header className="hero">
        <div className="hero-topline">
          <div className="brand-mark">GH</div>
          <div>
            <p className="eyebrow">Growth Hive Internal Tool</p>
            <h1>Marketplace Profit Calculator 2.0</h1>
            <p className="hero-copy">Simulasikan 1 produk untuk Shopee & TikTok Shop, lengkap dengan program, promo, ads, logistik, dan audit settlement.</p>
          </div>
        </div>
        <div className="hero-actions">
          <Pill icon={<Database size={16} />} label={FEE_DATA_VERSION} />
          <button className="ghost-button" onClick={resetAll}><RefreshCcw size={16} /> Reset V2</button>
        </div>
      </header>

      <nav className="page-tabs">
        <TabButton active={page === 'calculator'} onClick={() => setPage('calculator')} icon={<Calculator size={17} />} label="Calculator" />
        <TabButton active={page === 'fee_rules'} onClick={() => setPage('fee_rules')} icon={<Settings size={17} />} label="Fee Rules" />
        <TabButton active={page === 'saved'} onClick={() => setPage('saved')} icon={<Save size={17} />} label="Saved Products" />
        <TabButton active={page === 'audit'} onClick={() => setPage('audit')} icon={<ShieldCheck size={17} />} label="Audit Mode" />
      </nav>

      {page === 'calculator' && (
        <main className="calculator-grid">
          <section className="left-stack">
            <Card title="Mode Perhitungan" icon={<SlidersHorizontal size={18} />}>
              <div className="segmented">
                <button className={mode === 'check_profit' ? 'active' : ''} onClick={() => setMode('check_profit')}>Cek Profit</button>
                <button className={mode === 'target_price' ? 'active' : ''} onClick={() => setMode('target_price')}>Cari Harga Target</button>
              </div>
              <div className="segmented muted-gap">
                <button className={viewMode === 'simple' ? 'active blue' : ''} onClick={() => setViewMode('simple')}>Simple Mode</button>
                <button className={viewMode === 'advanced' ? 'active blue' : ''} onClick={() => setViewMode('advanced')}>Advanced Mode</button>
              </div>
            </Card>

            <ProductInputCard product={product} updateProduct={updateProduct} mode={mode} viewMode={viewMode} />

            <PlatformCard
              title="Shopee Settings"
              marketplace="shopee"
              input={shopee}
              updatePlatform={updatePlatform}
              toggleProgram={toggleProgram}
              viewMode={viewMode}
            />
            <PlatformCard
              title="TikTok Shop Settings"
              marketplace="tiktok"
              input={tiktok}
              updatePlatform={updatePlatform}
              toggleProgram={toggleProgram}
              viewMode={viewMode}
            />
          </section>

          <section className="right-stack">
            <ComparisonHeader shopee={shopeeResult} tiktok={tiktokResult} />
            <div className="results-grid">
              <ResultPanel result={shopeeResult} />
              <ResultPanel result={tiktokResult} />
            </div>
            <ScenarioPanel shopee={shopee} tiktok={tiktok} updatePlatform={updatePlatform} />
            <Card title="Export & Share" icon={<FileSpreadsheet size={18} />}>
              <div className="action-row">
                <button className="primary-button" onClick={copyWhatsapp}><Clipboard size={16} /> Copy WA Summary</button>
                <button className="secondary-button" onClick={downloadCsv}><Download size={16} /> Download CSV</button>
                <button className="secondary-button" onClick={saveSimulation}><Save size={16} /> Save Product</button>
              </div>
              <p className="helper-text"><Info size={14} /> Semua data disimpan di browser/localStorage. Tidak ada data user yang dikirim ke server.</p>
            </Card>
          </section>
        </main>
      )}

      {page === 'fee_rules' && <FeeRulesPage feeRules={feeRules} setFeeRules={setFeeRules} />}
      {page === 'saved' && <SavedPage saved={saved} setSaved={setSaved} loadSimulation={loadSimulation} />}
      {page === 'audit' && (
        <AuditPage audit={audit} setAudit={setAudit} shopee={shopeeResult} tiktok={tiktokResult} />
      )}

      <footer className="footer-note">
        <Info size={14} /> {FEE_DATA_NOTE}
      </footer>
    </div>
  );
}

function Pill({ icon, label }: { icon: React.ReactNode; label: string }) {
  return <span className="pill">{icon}{label}</span>;
}

function TabButton({ active, onClick, icon, label }: { active: boolean; onClick: () => void; icon: React.ReactNode; label: string }) {
  return <button className={`tab-button ${active ? 'active' : ''}`} onClick={onClick}>{icon}{label}</button>;
}

function Card({ title, icon, children, subtle = false }: { title: string; icon?: React.ReactNode; children: React.ReactNode; subtle?: boolean }) {
  return (
    <section className={`card ${subtle ? 'card-subtle' : ''}`}>
      <div className="card-title">{icon}{title}</div>
      {children}
    </section>
  );
}

function Field({ label, children, helper }: { label: string; children: React.ReactNode; helper?: string }) {
  return (
    <label className="field">
      <span>{label}</span>
      {children}
      {helper && <small>{helper}</small>}
    </label>
  );
}

function NumberInput({ value, onChange, prefix, suffix, min = 0, step = 1 }: { value: number; onChange: (value: number) => void; prefix?: string; suffix?: string; min?: number; step?: number }) {
  return (
    <div className="number-input">
      {prefix && <span>{prefix}</span>}
      <input
        type="number"
        value={Number.isFinite(value) ? value : 0}
        min={min}
        step={step}
        onChange={(event) => onChange(Number(event.target.value))}
      />
      {suffix && <span>{suffix}</span>}
    </div>
  );
}

function SelectInput({ value, onChange, options }: { value: string; onChange: (value: string) => void; options: { value: string; label: string }[] }) {
  return (
    <select className="select-input" value={value} onChange={(event) => onChange(event.target.value)}>
      {options.map((option) => <option value={option.value} key={option.value}>{option.label}</option>)}
    </select>
  );
}

function ProductInputCard({ product, updateProduct, mode, viewMode }: { product: ProductInput; updateProduct: <K extends keyof ProductInput>(key: K, value: ProductInput[K]) => void; mode: CalculatorMode; viewMode: ViewMode }) {
  return (
    <Card title="Input Produk Global" icon={<Store size={18} />}>
      <div className="form-grid">
        <Field label="Nama Produk">
          <input className="text-input" value={product.productName} onChange={(e) => updateProduct('productName', e.target.value)} placeholder="Contoh: Kebaya Muslim" />
        </Field>
        <Field label="Kategori Marketplace">
          <SelectInput value={product.category} onChange={(value) => updateProduct('category', value)} options={CATEGORY_PRESETS.map((item) => ({ value: item.id, label: item.label }))} />
        </Field>
        <Field label="Harga Jual" helper={mode === 'target_price' ? 'Dipakai sebagai pembanding. Hasil target price tampil di panel kanan.' : undefined}>
          <NumberInput prefix="Rp" value={product.sellingPrice} onChange={(value) => updateProduct('sellingPrice', value)} />
        </Field>
        <Field label="HPP / Modal Produk">
          <NumberInput prefix="Rp" value={product.cogs} onChange={(value) => updateProduct('cogs', value)} />
        </Field>
        <Field label="Packaging">
          <NumberInput prefix="Rp" value={product.packagingCost} onChange={(value) => updateProduct('packagingCost', value)} />
        </Field>
        <Field label="Handling / Operasional per pcs">
          <NumberInput prefix="Rp" value={product.handlingCost} onChange={(value) => updateProduct('handlingCost', value)} />
        </Field>
        <Field label="Qty per Order">
          <NumberInput value={product.quantity} onChange={(value) => updateProduct('quantity', Math.max(1, value))} />
        </Field>
        <Field label="Target Margin">
          <NumberInput suffix="%" value={product.targetMarginPercent} onChange={(value) => updateProduct('targetMarginPercent', value)} />
        </Field>
      </div>
      {viewMode === 'advanced' && (
        <div className="advanced-box">
          <div className="form-grid">
            <Field label="Berat Produk">
              <NumberInput suffix="gram" value={product.weightGram} onChange={(value) => updateProduct('weightGram', value)} />
            </Field>
            <Field label="Retur Reserve">
              <NumberInput suffix="% dari HPP" value={product.returnReservePercent} onChange={(value) => updateProduct('returnReservePercent', value)} />
            </Field>
            <Field label="Pajak Reserve">
              <NumberInput suffix="% omzet" value={product.taxReservePercent} onChange={(value) => updateProduct('taxReservePercent', value)} />
            </Field>
            <Field label="Pembulatan Target Price">
              <SelectInput
                value={product.rounding}
                onChange={(value) => updateProduct('rounding', value as ProductInput['rounding'])}
                options={[
                  { value: 'none', label: 'Tanpa pembulatan' },
                  { value: 'nearest_500', label: 'Ke Rp500 terdekat' },
                  { value: 'nearest_1000', label: 'Ke Rp1.000 terdekat' },
                ]}
              />
            </Field>
          </div>
        </div>
      )}
    </Card>
  );
}

function PlatformCard({
  title,
  marketplace,
  input,
  updatePlatform,
  toggleProgram,
  viewMode,
}: {
  title: string;
  marketplace: Marketplace;
  input: PlatformInput;
  updatePlatform: <K extends keyof PlatformInput>(marketplace: Marketplace, key: K, value: PlatformInput[K]) => void;
  toggleProgram: (marketplace: Marketplace, id: string) => void;
  viewMode: ViewMode;
}) {
  const programs = marketplace === 'shopee' ? SHOPEE_PROGRAMS : TIKTOK_PROGRAMS;
  return (
    <Card title={title} icon={<Layers size={18} />}>
      <div className="program-list">
        {programs.map((program) => (
          <button
            key={program.id}
            className={`program-chip ${input.activePrograms.includes(program.id) ? 'active' : ''}`}
            onClick={() => toggleProgram(marketplace, program.id)}
            type="button"
          >
            <CheckCircle2 size={14} /> {program.label}
          </button>
        ))}
      </div>

      <div className="form-grid">
        <Field label="Seller Type">
          <SelectInput
            value={input.sellerType}
            onChange={(value) => updatePlatform(marketplace, 'sellerType', value)}
            options={marketplace === 'shopee'
              ? [
                { value: 'non_star', label: 'Non-Star / Regular' },
                { value: 'star', label: 'Star / Star+' },
                { value: 'mall', label: 'Shopee Mall' },
              ]
              : [
                { value: 'regular', label: 'TikTok Shop Regular' },
                { value: 'official', label: 'Official Store' },
              ]}
          />
        </Field>
        <Field label="Diskon Produk Seller">
          <AmountInput
            mode={input.sellerDiscountMode}
            value={input.sellerDiscountValue}
            onModeChange={(value) => updatePlatform(marketplace, 'sellerDiscountMode', value)}
            onValueChange={(value) => updatePlatform(marketplace, 'sellerDiscountValue', value)}
          />
        </Field>
        <Field label="Voucher Seller">
          <AmountInput
            mode={input.voucherMode}
            value={input.voucherValue}
            onModeChange={(value) => updatePlatform(marketplace, 'voucherMode', value)}
            onValueChange={(value) => updatePlatform(marketplace, 'voucherValue', value)}
          />
        </Field>
        <Field label="Ads / GMV Max Cost">
          <AmountInput
            mode={input.adsMode}
            value={input.adsValue}
            onModeChange={(value) => updatePlatform(marketplace, 'adsMode', value)}
            onValueChange={(value) => updatePlatform(marketplace, 'adsValue', value)}
          />
        </Field>
        <Field label="Affiliate / Creator">
          <NumberInput suffix="%" value={input.affiliatePercent} onChange={(value) => updatePlatform(marketplace, 'affiliatePercent', value)} />
        </Field>
        <Field label="Subsidi Ongkir Seller">
          <NumberInput prefix="Rp" value={input.shippingSubsidy} onChange={(value) => updatePlatform(marketplace, 'shippingSubsidy', value)} />
        </Field>
      </div>

      {marketplace === 'tiktok' && (
        <div className="discount-presets">
          <span>Commission Discount</span>
          {[0, 2.7, 4.8, 6.45, 8.18].map((value) => (
            <button key={value} onClick={() => updatePlatform('tiktok', 'commissionDiscountPercent', value)} className={input.commissionDiscountPercent === value ? 'active' : ''}>{value}%</button>
          ))}
        </div>
      )}

      {viewMode === 'advanced' && (
        <div className="advanced-box">
          <div className="form-grid">
            <Field label="Koin / Cashback Seller">
              <NumberInput suffix="%" value={input.coinsCashbackPercent} onChange={(value) => updatePlatform(marketplace, 'coinsCashbackPercent', value)} />
            </Field>
            <Field label="Logistik Manual Tambahan">
              <NumberInput prefix="Rp" value={input.logisticsFeeManual} onChange={(value) => updatePlatform(marketplace, 'logisticsFeeManual', value)} />
            </Field>
            <Field label="Biaya Tambahan Manual">
              <NumberInput prefix="Rp" value={input.manualAdditionalFee} onChange={(value) => updatePlatform(marketplace, 'manualAdditionalFee', value)} />
            </Field>
            {marketplace === 'tiktok' && (
              <Field label="Commission Discount Manual">
                <NumberInput suffix="%" value={input.commissionDiscountPercent} onChange={(value) => updatePlatform(marketplace, 'commissionDiscountPercent', value)} />
              </Field>
            )}
          </div>
        </div>
      )}
    </Card>
  );
}

function AmountInput({ mode, value, onModeChange, onValueChange }: { mode: 'percent' | 'fixed'; value: number; onModeChange: (mode: 'percent' | 'fixed') => void; onValueChange: (value: number) => void }) {
  return (
    <div className="amount-input">
      <button type="button" className={mode === 'percent' ? 'active' : ''} onClick={() => onModeChange('percent')}>%</button>
      <button type="button" className={mode === 'fixed' ? 'active' : ''} onClick={() => onModeChange('fixed')}>Rp</button>
      <NumberInput value={value} onChange={onValueChange} prefix={mode === 'fixed' ? 'Rp' : undefined} suffix={mode === 'percent' ? '%' : undefined} />
    </div>
  );
}

function ComparisonHeader({ shopee, tiktok }: { shopee: CalculationResult; tiktok: CalculationResult }) {
  const winner = shopee.netProfit >= tiktok.netProfit ? 'Shopee' : 'TikTok Shop';
  const diff = Math.abs(shopee.netProfit - tiktok.netProfit);
  return (
    <Card title="Ringkasan Perbandingan" icon={<BarChart3 size={18} />}>
      <div className="comparison-grid">
        <Metric label="Shopee Profit" value={formatCurrency(shopee.netProfit)} status={shopee.status} />
        <Metric label="TikTok Profit" value={formatCurrency(tiktok.netProfit)} status={tiktok.status} />
        <Metric label="Lebih Unggul" value={winner} hint={`Selisih ${formatCurrency(diff)}`} />
      </div>
    </Card>
  );
}

function Metric({ label, value, status, hint }: { label: string; value: string; status?: string; hint?: string }) {
  return (
    <div className="metric-card">
      <span>{label}</span>
      <strong>{value}</strong>
      {(status || hint) && <small className={status ? `status status-${status.toLowerCase().replace(/\s/g, '-')}` : ''}>{status || hint}</small>}
    </div>
  );
}

function ResultPanel({ result }: { result: CalculationResult }) {
  return (
    <Card title={marketplaceName(result.marketplace)} icon={<WalletCards size={18} />}>
      <div className="result-hero">
        <div>
          <span>Profit Bersih</span>
          <strong className={result.netProfit < 0 ? 'negative' : 'positive'}>{formatCurrency(result.netProfit)}</strong>
        </div>
        <div>
          <span>Margin</span>
          <strong>{formatPercent(result.netMargin)}</strong>
        </div>
      </div>

      <div className={`status-banner status-${result.status.toLowerCase().replace(/\s/g, '-')}`}>
        {result.status}
      </div>

      <div className="target-price-box">
        <div><span>Harga BEP</span><strong>{formatCurrency(result.breakEvenPrice)}</strong></div>
        <div><span>Harga Target</span><strong>{formatCurrency(result.targetPrice)}</strong></div>
      </div>

      <p className="recommendation">{result.recommendation}</p>

      <BreakdownTable lines={result.breakdown} />
    </Card>
  );
}

function BreakdownTable({ lines }: { lines: FeeLine[] }) {
  return (
    <div className="breakdown-table">
      {lines.map((line) => (
        <div key={line.id} className={line.id === 'net_profit' ? 'net-row' : ''}>
          <span>{line.label}</span>
          <strong className={line.isDeduction ? 'deduction' : ''}>{line.isDeduction ? '-' : ''}{formatCurrency(line.value)}</strong>
        </div>
      ))}
    </div>
  );
}

function ScenarioPanel({ shopee, tiktok, updatePlatform }: { shopee: PlatformInput; tiktok: PlatformInput; updatePlatform: <K extends keyof PlatformInput>(marketplace: Marketplace, key: K, value: PlatformInput[K]) => void }) {
  return (
    <Card title="Scenario Simulator" icon={<SlidersHorizontal size={18} />}>
      <div className="scenario-grid">
        <ScenarioSlider label="Shopee Voucher" value={shopee.voucherValue} onChange={(value) => { updatePlatform('shopee', 'voucherMode', 'percent'); updatePlatform('shopee', 'voucherValue', value); }} />
        <ScenarioSlider label="Shopee Ads" value={shopee.adsValue} onChange={(value) => { updatePlatform('shopee', 'adsMode', 'percent'); updatePlatform('shopee', 'adsValue', value); }} />
        <ScenarioSlider label="TikTok Voucher" value={tiktok.voucherValue} onChange={(value) => { updatePlatform('tiktok', 'voucherMode', 'percent'); updatePlatform('tiktok', 'voucherValue', value); }} />
        <ScenarioSlider label="TikTok Affiliate" value={tiktok.affiliatePercent} onChange={(value) => updatePlatform('tiktok', 'affiliatePercent', value)} />
      </div>
    </Card>
  );
}

function ScenarioSlider({ label, value, onChange }: { label: string; value: number; onChange: (value: number) => void }) {
  return (
    <label className="slider-field">
      <div><span>{label}</span><strong>{formatPercent(value)}</strong></div>
      <input type="range" min="0" max="30" step="0.5" value={value} onChange={(e) => onChange(Number(e.target.value))} />
    </label>
  );
}

function FeeRulesPage({ feeRules, setFeeRules }: { feeRules: FeeRule[]; setFeeRules: React.Dispatch<React.SetStateAction<FeeRule[]>> }) {
  const updateRule = (id: string, patch: Partial<FeeRule>) => {
    setFeeRules((prev) => prev.map((rule) => rule.id === id ? { ...rule, ...patch } : rule));
  };

  const resetRules = () => {
    if (window.confirm('Reset fee rules ke preset default V2?')) setFeeRules(buildDefaultFeeRules());
  };

  return (
    <main className="single-page">
      <Card title="Fee Rules Engine" icon={<Database size={18} />}>
        <div className="page-heading-row">
          <div>
            <p className="helper-text"><Info size={14} /> {FEE_DATA_VERSION}. Edit angka di bawah untuk menyesuaikan settlement/Seller Center terbaru.</p>
          </div>
          <button className="secondary-button" onClick={resetRules}><RefreshCcw size={16} /> Reset Rules</button>
        </div>
        <div className="fee-table-wrap">
          <table className="fee-table">
            <thead>
              <tr>
                <th>Aktif</th>
                <th>Platform</th>
                <th>Rule</th>
                <th>Kategori</th>
                <th>Program</th>
                <th>%</th>
                <th>Fixed</th>
                <th>Cap</th>
                <th>Basis</th>
                <th>Source</th>
              </tr>
            </thead>
            <tbody>
              {feeRules.map((rule) => (
                <tr key={rule.id}>
                  <td><input type="checkbox" checked={rule.isActive} onChange={(e) => updateRule(rule.id, { isActive: e.target.checked })} /></td>
                  <td><span className={`platform-badge ${rule.marketplace}`}>{marketplaceName(rule.marketplace)}</span></td>
                  <td><strong>{rule.name}</strong><small>{rule.notes}</small></td>
                  <td>{rule.category}</td>
                  <td>{rule.program || '-'}</td>
                  <td><input className="tiny-input" type="number" value={rule.percent ?? 0} onChange={(e) => updateRule(rule.id, { percent: Number(e.target.value) })} /></td>
                  <td><input className="tiny-input" type="number" value={rule.fixedAmount ?? 0} onChange={(e) => updateRule(rule.id, { fixedAmount: Number(e.target.value) })} /></td>
                  <td><input className="tiny-input" type="number" value={rule.maxCap ?? 0} onChange={(e) => updateRule(rule.id, { maxCap: Number(e.target.value) })} /></td>
                  <td>{rule.basis.replace(/_/g, ' ')}</td>
                  <td>{rule.sourceUrl ? <a href={rule.sourceUrl} target="_blank" rel="noreferrer">{rule.sourceLabel || 'Source'}</a> : (rule.sourceLabel || '-')}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>
    </main>
  );
}

function SavedPage({ saved, setSaved, loadSimulation }: { saved: SavedSimulation[]; setSaved: React.Dispatch<React.SetStateAction<SavedSimulation[]>>; loadSimulation: (item: SavedSimulation) => void }) {
  return (
    <main className="single-page">
      <Card title="Saved Product Simulations" icon={<Save size={18} />}>
        {saved.length === 0 ? (
          <div className="empty-state">Belum ada simulasi tersimpan. Klik “Save Product” dari halaman Calculator.</div>
        ) : (
          <div className="saved-grid">
            {saved.map((item) => (
              <div className="saved-card" key={item.id}>
                <div>
                  <span>{new Date(item.savedAt).toLocaleString('id-ID')}</span>
                  <h3>{item.product.productName || 'Produk tanpa nama'}</h3>
                  <p>Shopee: {formatCurrency(item.summary.shopeeProfit)} ({formatPercent(item.summary.shopeeMargin)})</p>
                  <p>TikTok: {formatCurrency(item.summary.tiktokProfit)} ({formatPercent(item.summary.tiktokMargin)})</p>
                </div>
                <div className="saved-actions">
                  <button className="secondary-button" onClick={() => loadSimulation(item)}>Load</button>
                  <button className="icon-button danger" onClick={() => setSaved((prev) => prev.filter((savedItem) => savedItem.id !== item.id))}><Trash2 size={16} /></button>
                </div>
              </div>
            ))}
          </div>
        )}
      </Card>
    </main>
  );
}

function AuditPage({ audit, setAudit, shopee, tiktok }: { audit: AuditInput; setAudit: React.Dispatch<React.SetStateAction<AuditInput>>; shopee: CalculationResult; tiktok: CalculationResult }) {
  const result = audit.marketplace === 'shopee' ? shopee : tiktok;
  const estimatedSettlement = result.netProfit + result.totalProductCost;
  const diffSettlement = audit.actualSettlement ? audit.actualSettlement - estimatedSettlement : 0;
  const diffPlatformFee = audit.actualPlatformFee ? audit.actualPlatformFee - result.totalPlatformFees : 0;
  const diffPromoFee = audit.actualPromoFee ? audit.actualPromoFee - result.totalPromoCost : 0;
  const diffLogistics = audit.actualLogisticsFee ? audit.actualLogisticsFee - result.totalLogisticCost : 0;

  const setField = <K extends keyof AuditInput>(key: K, value: AuditInput[K]) => setAudit((prev) => ({ ...prev, [key]: value }));

  return (
    <main className="single-page audit-grid">
      <Card title="Audit / Reconcile Mode" icon={<ShieldCheck size={18} />}>
        <p className="helper-text"><Info size={14} /> Masukkan angka real dari rincian settlement marketplace untuk melihat selisih estimasi vs aktual.</p>
        <div className="form-grid">
          <Field label="Marketplace">
            <SelectInput value={audit.marketplace} onChange={(value) => setField('marketplace', value as Marketplace)} options={[{ value: 'shopee', label: 'Shopee' }, { value: 'tiktok', label: 'TikTok Shop' }]} />
          </Field>
          <Field label="Penghasilan Akhir Real">
            <NumberInput prefix="Rp" value={audit.actualSettlement} onChange={(value) => setField('actualSettlement', value)} />
          </Field>
          <Field label="Fee Platform Real">
            <NumberInput prefix="Rp" value={audit.actualPlatformFee} onChange={(value) => setField('actualPlatformFee', value)} />
          </Field>
          <Field label="Promo/Voucher Real">
            <NumberInput prefix="Rp" value={audit.actualPromoFee} onChange={(value) => setField('actualPromoFee', value)} />
          </Field>
          <Field label="Logistik Real">
            <NumberInput prefix="Rp" value={audit.actualLogisticsFee} onChange={(value) => setField('actualLogisticsFee', value)} />
          </Field>
        </div>
        <label className="field full-width">
          <span>Catatan Temuan</span>
          <textarea className="textarea" value={audit.notes} onChange={(e) => setField('notes', e.target.value)} placeholder="Contoh: Seller ikut promo khusus, ada biaya live, retur, atau logistik berbeda." />
        </label>
      </Card>
      <Card title={`Hasil Audit ${marketplaceName(audit.marketplace)}`} icon={<BarChart3 size={18} />}>
        <div className="audit-summary">
          <AuditRow label="Estimasi penghasilan akhir" value={estimatedSettlement} />
          <AuditRow label="Selisih penghasilan akhir" value={diffSettlement} highlight />
          <AuditRow label="Selisih platform fee" value={diffPlatformFee} />
          <AuditRow label="Selisih promo/voucher" value={diffPromoFee} />
          <AuditRow label="Selisih logistik" value={diffLogistics} />
        </div>
        <div className="recommendation">
          {Math.abs(diffSettlement) > 5000
            ? 'Ada selisih cukup besar. Cek apakah ada program marketplace aktif yang belum dipilih, fee kategori belum sesuai, atau ada biaya settlement yang belum dimasukkan.'
            : 'Selisih masih relatif kecil. Preset kalkulasi cukup mendekati, tetapi tetap validasi untuk order/campaign lain.'}
        </div>
      </Card>
    </main>
  );
}

function AuditRow({ label, value, highlight = false }: { label: string; value: number; highlight?: boolean }) {
  return (
    <div className={highlight ? 'audit-row highlight' : 'audit-row'}>
      <span>{label}</span>
      <strong className={value < 0 ? 'negative' : 'positive'}>{formatCurrency(value)}</strong>
    </div>
  );
}
