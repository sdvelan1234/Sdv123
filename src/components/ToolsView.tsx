import React, { useEffect, useState } from 'react';
import {
  ArrowLeftRight,
  Calculator,
  Calendar,
  Coins,
  Copy,
  Download,
  FileText,
  Globe,
  Landmark,
  Link2,
  Loader2,
  Ruler,
  Upload,
  Volume2,
  Wrench,
} from 'lucide-react';
import { fetchCurrencyRates, safeEvalMath, translateLongText } from '../lib/searchApi';
import { Lang } from '../types';

type ToolTab = 'calc' | 'unit' | 'translate' | 'currency' | 'emi' | 'age' | 'notes';

interface ToolsViewProps {
  lang: Lang;
  initialTab?: ToolTab;
  notes: string;
  onChangeNotes: (val: string) => void;
  onSpeak: (text: string, lang: Lang) => void;
  onExportBackup: () => void;
  onImportBackup: (file: File) => void;
  onOpenSyncModal: () => void;
  onToast: (msg: string) => void;
}

const UNIT_GROUPS: Record<string, { labelTa: string; labelEn: string; factors: Record<string, number> }> = {
  length: {
    labelTa: 'நீளம்',
    labelEn: 'Length',
    factors: { m: 1, km: 1000, cm: 0.01, mm: 0.001, mi: 1609.344, ft: 0.3048, in: 0.0254 },
  },
  weight: {
    labelTa: 'எடை',
    labelEn: 'Weight',
    factors: { kg: 1, g: 0.001, mg: 0.000001, lb: 0.45359237, oz: 0.0283495, ton: 1000 },
  },
  area: {
    labelTa: 'பரப்பளவு',
    labelEn: 'Area',
    factors: { sqm: 1, sqft: 0.092903, acre: 4046.856, cent: 40.46856, hectare: 10000 },
  },
  speed: {
    labelTa: 'வேகம்',
    labelEn: 'Speed',
    factors: { 'km/h': 1, 'm/s': 3.6, mph: 1.609344, knot: 1.852 },
  },
  data: {
    labelTa: 'தரவு (Data)',
    labelEn: 'Data',
    factors: { B: 1, KB: 1024, MB: 1048576, GB: 1073741824, TB: 1099511627776 },
  },
};

const POPULAR_CURRENCIES = ['INR', 'USD', 'EUR', 'GBP', 'AED', 'SGD', 'MYR', 'SAR', 'AUD', 'CAD', 'JPY', 'LKR'];

export const ToolsView: React.FC<ToolsViewProps> = ({
  lang,
  initialTab = 'calc',
  notes,
  onChangeNotes,
  onSpeak,
  onExportBackup,
  onImportBackup,
  onOpenSyncModal,
  onToast,
}) => {
  const [tab, setTab] = useState<ToolTab>(initialTab);

  // Calculator
  const [calcExpr, setCalcExpr] = useState('');
  const [calcResult, setCalcResult] = useState('0');
  const [pythA, setPythA] = useState(3);
  const [pythB, setPythB] = useState(4);

  // Unit Converter
  const [unitCat, setUnitCat] = useState<keyof typeof UNIT_GROUPS>('length');
  const [unitVal, setUnitVal] = useState('1');
  const [unitFrom, setUnitFrom] = useState('km');
  const [unitTo, setUnitTo] = useState('mi');
  const [tempFrom, setTempFrom] = useState<'C' | 'F' | 'K'>('C');
  const [tempTo, setTempTo] = useState<'C' | 'F' | 'K'>('F');
  const [isTempMode, setIsTempMode] = useState(false);

  // Translator
  const [trInput, setTrInput] = useState('');
  const [trOutput, setTrOutput] = useState('');
  const [trDir, setTrDir] = useState<'en-ta' | 'ta-en'>(lang === 'ta' ? 'en-ta' : 'ta-en');
  const [trLoading, setTrLoading] = useState(false);

  // Currency
  const [curAmount, setCurAmount] = useState('100');
  const [curFrom, setCurFrom] = useState('USD');
  const [curTo, setCurTo] = useState('INR');
  const [curRates, setCurRates] = useState<Record<string, number>>({});
  const [curDate, setCurDate] = useState('');
  const [curLoading, setCurLoading] = useState(false);

  // EMI Calculator
  const [loanAmt, setLoanAmt] = useState(1000000);
  const [loanRate, setLoanRate] = useState(8.5);
  const [loanYears, setLoanYears] = useState(10);

  // Age / Date Difference
  const [dob, setDob] = useState('2000-01-01');
  const [targetDate, setTargetDate] = useState(() => new Date().toISOString().slice(0, 10));

  useEffect(() => {
    setTab(initialTab);
  }, [initialTab]);

  useEffect(() => {
    if (tab !== 'currency') return;
    let active = true;
    setCurLoading(true);
    fetchCurrencyRates(curFrom)
      .then((res) => {
        if (!active) return;
        setCurRates(res.rates);
        setCurDate(res.date);
      })
      .catch(() => {})
      .finally(() => {
        if (active) setCurLoading(false);
      });
    return () => {
      active = false;
    };
  }, [tab, curFrom]);

  const handleCalcEval = () => {
    const val = safeEvalMath(calcExpr);
    if (val !== null) setCalcResult(String(val));
    else setCalcResult(lang === 'ta' ? 'தவறான கோவை' : 'Invalid expr');
  };

  const computeUnit = () => {
    const num = Number(unitVal);
    if (!Number.isFinite(num)) return '—';
    if (isTempMode) {
      let c = num;
      if (tempFrom === 'F') c = ((num - 32) * 5) / 9;
      else if (tempFrom === 'K') c = num - 273.15;
      let out = c;
      if (tempTo === 'F') out = (c * 9) / 5 + 32;
      else if (tempTo === 'K') out = c + 273.15;
      return `${out.toFixed(2)} °${tempTo}`;
    }
    const g = UNIT_GROUPS[unitCat];
    const fromF = g.factors[unitFrom] || 1;
    const toF = g.factors[unitTo] || 1;
    return `${((num * fromF) / toF).toLocaleString('en-IN', { maximumFractionDigits: 6 })} ${unitTo}`;
  };

  const handleTranslate = async () => {
    if (!trInput.trim()) return;
    setTrLoading(true);
    const [sl, tl] = trDir === 'en-ta' ? (['en', 'ta'] as const) : (['ta', 'en'] as const);
    const out = await translateLongText(trInput, sl, tl, 2500);
    setTrOutput(out || (lang === 'ta' ? 'மொழிபெயர்ப்பு தோல்வியடைந்தது.' : 'Translation failed.'));
    setTrLoading(false);
  };

  // EMI calculation
  const monthlyRate = loanRate / 12 / 100;
  const months = Math.max(1, loanYears * 12);
  const emi =
    monthlyRate > 0
      ? (loanAmt * monthlyRate * Math.pow(1 + monthlyRate, months)) /
        (Math.pow(1 + monthlyRate, months) - 1)
      : loanAmt / months;
  const totalPay = emi * months;
  const totalInterest = totalPay - loanAmt;

  // Age / Date diff calculation
  const computeAgeDiff = () => {
    const d1 = new Date(`${dob}T00:00:00`);
    const d2 = new Date(`${targetDate}T00:00:00`);
    if (Number.isNaN(d1.getTime()) || Number.isNaN(d2.getTime())) return null;
    const start = d1 <= d2 ? d1 : d2;
    const end = d1 <= d2 ? d2 : d1;
    let years = end.getFullYear() - start.getFullYear();
    let mos = end.getMonth() - start.getMonth();
    let days = end.getDate() - start.getDate();
    if (days < 0) {
      mos -= 1;
      days += new Date(end.getFullYear(), end.getMonth(), 0).getDate();
    }
    if (mos < 0) {
      years -= 1;
      mos += 12;
    }
    const totalDays = Math.floor((end.getTime() - start.getTime()) / 86400_000);
    return { years, mos, days, totalDays };
  };
  const ageInfo = computeAgeDiff();

  const tabs: Array<{ id: ToolTab; labelTa: string; labelEn: string; icon: React.ReactNode }> = [
    { id: 'calc', labelTa: 'கணிப்பான்', labelEn: 'Calculator', icon: <Calculator className="w-4 h-4" /> },
    { id: 'unit', labelTa: 'அலகு மாற்றி', labelEn: 'Units', icon: <Ruler className="w-4 h-4" /> },
    { id: 'translate', labelTa: 'மொழிபெயர்ப்பு', labelEn: 'Translate', icon: <Globe className="w-4 h-4" /> },
    { id: 'currency', labelTa: 'நாணயம்', labelEn: 'Currency', icon: <Coins className="w-4 h-4" /> },
    { id: 'emi', labelTa: 'EMI கணிப்பு', labelEn: 'EMI Loan', icon: <Landmark className="w-4 h-4" /> },
    { id: 'age', labelTa: 'வயது & தேதி', labelEn: 'Age / Dates', icon: <Calendar className="w-4 h-4" /> },
    { id: 'notes', labelTa: 'குறிப்புகள் & Backup', labelEn: 'Notes & Sync', icon: <FileText className="w-4 h-4" /> },
  ];

  const calcKeys = ['7', '8', '9', '/', '4', '5', '6', '*', '1', '2', '3', '-', '0', '.', '(', ')', '^', '+', '%', '='];

  const curRateVal = curRates[curTo.toLowerCase()];
  const curConverted =
    curRateVal && Number.isFinite(Number(curAmount))
      ? (Number(curAmount) * curRateVal).toLocaleString('en-IN', { maximumFractionDigits: 2 })
      : '—';

  const wordCount = notes.trim() ? notes.trim().split(/\s+/).length : 0;

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 py-6 sm:py-8 space-y-6">
      <div className="space-y-1">
        <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight flex items-center gap-2.5">
          <Wrench className="w-6 h-6 text-blue-600 dark:text-blue-400" />
          <span>{lang === 'ta' ? 'தினசரி பயனுள்ள கருவிகள்' : 'Everyday Utilities'}</span>
        </h1>
        <p className="text-sm text-slate-600 dark:text-slate-400">
          {lang === 'ta'
            ? 'கணிப்பான், அலகு/நாணய மாற்றிகள், EMI, வயது கணிப்பு, மொழிபெயர்ப்பு மற்றும் குறிப்புகள்.'
            : 'Calculator, unit & currency converters, EMI planner, date calculator, translator, and notes backup.'}
        </p>
      </div>

      {/* Tool Tabs */}
      <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-1">
        {tabs.map((item) => (
          <button
            key={item.id}
            type="button"
            onClick={() => setTab(item.id)}
            className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs sm:text-sm font-medium whitespace-nowrap shrink-0 border transition ${
              tab === item.id
                ? 'bg-slate-900 text-white border-slate-900 dark:bg-slate-100 dark:text-slate-900 dark:border-slate-100'
                : 'bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800'
            }`}
          >
            {item.icon}
            <span>{lang === 'ta' ? item.labelTa : item.labelEn}</span>
          </button>
        ))}
      </div>

      {/* Panel */}
      <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 sm:p-6">
        {tab === 'calc' && (
          <div className="space-y-5">
            <div className="rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 p-4 space-y-2">
              <input
                type="text"
                value={calcExpr}
                onChange={(e) => setCalcExpr(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') handleCalcEval();
                }}
                placeholder="25 * (48 + 12)"
                className="w-full bg-transparent text-right text-lg font-mono text-slate-600 dark:text-slate-400 focus:outline-none"
              />
              <div className="text-right text-3xl font-bold font-mono tabular-nums text-slate-900 dark:text-white">
                {calcResult}
              </div>
            </div>
            <div className="grid grid-cols-4 sm:grid-cols-5 gap-2">
              {calcKeys.map((k) => (
                <button
                  key={k}
                  type="button"
                  onClick={() => {
                    if (k === '=') handleCalcEval();
                    else setCalcExpr((prev) => prev + k);
                  }}
                  className={`h-11 rounded-xl font-mono text-sm font-semibold transition ${
                    k === '='
                      ? 'bg-blue-600 hover:bg-blue-700 text-white'
                      : 'bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700'
                  }`}
                >
                  {k}
                </button>
              ))}
              <button
                type="button"
                onClick={() => {
                  setCalcExpr('');
                  setCalcResult('0');
                }}
                className="col-span-2 h-11 rounded-xl bg-rose-50 hover:bg-rose-100 dark:bg-rose-950/40 text-rose-600 dark:text-rose-400 text-sm font-semibold"
              >
                AC
              </button>
              <button
                type="button"
                onClick={() => setCalcExpr((p) => p.slice(0, -1))}
                className="col-span-2 h-11 rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 text-sm font-semibold"
              >
                ⌫
              </button>
            </div>
            <div className="pt-4 border-t border-slate-200 dark:border-slate-800 space-y-2">
              <div className="text-xs font-bold text-slate-600 dark:text-slate-300">
                {lang === 'ta' ? 'பித்தாகரஸ் தேற்றம் (a² + b² = c²)' : 'Pythagorean Theorem (a² + b² = c²)'}
              </div>
              <div className="flex flex-wrap items-center gap-3 text-sm">
                <label className="flex items-center gap-1.5">
                  <span className="text-xs text-slate-500">a:</span>
                  <input
                    type="number"
                    value={pythA}
                    onChange={(e) => setPythA(Number(e.target.value) || 0)}
                    className="w-20 h-9 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-2 font-mono"
                  />
                </label>
                <label className="flex items-center gap-1.5">
                  <span className="text-xs text-slate-500">b:</span>
                  <input
                    type="number"
                    value={pythB}
                    onChange={(e) => setPythB(Number(e.target.value) || 0)}
                    className="w-20 h-9 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-2 font-mono"
                  />
                </label>
                <span className="font-mono font-bold text-blue-600 dark:text-blue-400">
                  c = {Math.sqrt(pythA * pythA + pythB * pythB).toFixed(4)}
                </span>
              </div>
            </div>
          </div>
        )}

        {tab === 'unit' && (
          <div className="space-y-4">
            <div className="flex flex-wrap gap-2">
              {(Object.keys(UNIT_GROUPS) as Array<keyof typeof UNIT_GROUPS>).map((key) => (
                <button
                  key={key}
                  type="button"
                  onClick={() => {
                    setIsTempMode(false);
                    setUnitCat(key);
                    const keys = Object.keys(UNIT_GROUPS[key].factors);
                    setUnitFrom(keys[0]);
                    setUnitTo(keys[1] || keys[0]);
                  }}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold ${
                    !isTempMode && unitCat === key
                      ? 'bg-blue-600 text-white'
                      : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
                  }`}
                >
                  {lang === 'ta' ? UNIT_GROUPS[key].labelTa : UNIT_GROUPS[key].labelEn}
                </button>
              ))}
              <button
                type="button"
                onClick={() => setIsTempMode(true)}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold ${
                  isTempMode
                    ? 'bg-blue-600 text-white'
                    : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
                }`}
              >
                {lang === 'ta' ? 'வெப்பநிலை' : 'Temperature'}
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 items-end">
              <label className="space-y-1 text-xs">
                <span className="text-slate-500">{lang === 'ta' ? 'மதிப்பு' : 'Value'}</span>
                <input
                  type="number"
                  value={unitVal}
                  onChange={(e) => setUnitVal(e.target.value)}
                  className="w-full h-11 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 text-base font-mono"
                />
              </label>
              <label className="space-y-1 text-xs">
                <span className="text-slate-500">{lang === 'ta' ? 'இருந்து' : 'From'}</span>
                {isTempMode ? (
                  <select
                    value={tempFrom}
                    onChange={(e) => setTempFrom(e.target.value as 'C' | 'F' | 'K')}
                    className="w-full h-11 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 text-sm"
                  >
                    <option value="C">°C (Celsius)</option>
                    <option value="F">°F (Fahrenheit)</option>
                    <option value="K">K (Kelvin)</option>
                  </select>
                ) : (
                  <select
                    value={unitFrom}
                    onChange={(e) => setUnitFrom(e.target.value)}
                    className="w-full h-11 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 text-sm"
                  >
                    {Object.keys(UNIT_GROUPS[unitCat].factors).map((u) => (
                      <option key={u} value={u}>
                        {u}
                      </option>
                    ))}
                  </select>
                )}
              </label>
              <label className="space-y-1 text-xs">
                <span className="text-slate-500">{lang === 'ta' ? 'க்கு' : 'To'}</span>
                {isTempMode ? (
                  <select
                    value={tempTo}
                    onChange={(e) => setTempTo(e.target.value as 'C' | 'F' | 'K')}
                    className="w-full h-11 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 text-sm"
                  >
                    <option value="C">°C (Celsius)</option>
                    <option value="F">°F (Fahrenheit)</option>
                    <option value="K">K (Kelvin)</option>
                  </select>
                ) : (
                  <select
                    value={unitTo}
                    onChange={(e) => setUnitTo(e.target.value)}
                    className="w-full h-11 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 text-sm"
                  >
                    {Object.keys(UNIT_GROUPS[unitCat].factors).map((u) => (
                      <option key={u} value={u}>
                        {u}
                      </option>
                    ))}
                  </select>
                )}
              </label>
            </div>

            <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-2xl font-bold font-mono tabular-nums text-blue-600 dark:text-blue-400">
              {computeUnit()}
            </div>
          </div>
        )}

        {tab === 'translate' && (
          <div className="space-y-4">
            <div className="flex items-center justify-between gap-2">
              <span className="text-sm font-bold">
                {trDir === 'en-ta' ? 'English → தமிழ்' : 'தமிழ் → English'}
              </span>
              <button
                type="button"
                onClick={() => {
                  setTrDir((d) => (d === 'en-ta' ? 'ta-en' : 'en-ta'));
                  setTrInput(trOutput);
                  setTrOutput(trInput);
                }}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-semibold hover:bg-slate-50 dark:hover:bg-slate-800"
              >
                <ArrowLeftRight className="w-3.5 h-3.5" />
                Swap
              </button>
            </div>
            <textarea
              rows={4}
              value={trInput}
              onChange={(e) => setTrInput(e.target.value)}
              placeholder={trDir === 'en-ta' ? 'Enter English text...' : 'தமிழ் உரையை உள்ளிடவும்...'}
              className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 p-3 text-sm focus:outline-none focus:border-blue-500"
            />
            <div className="flex justify-end">
              <button
                type="button"
                onClick={handleTranslate}
                disabled={trLoading}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-sm font-semibold disabled:opacity-60"
              >
                {trLoading && <Loader2 className="w-4 h-4 animate-spin" />}
                {lang === 'ta' ? 'மொழிபெயர்' : 'Translate'}
              </button>
            </div>
            {trOutput && (
              <div className="p-4 rounded-xl bg-emerald-50/60 dark:bg-emerald-950/25 border border-emerald-200 dark:border-emerald-900 space-y-2">
                <p className="text-sm sm:text-base leading-relaxed whitespace-pre-line">{trOutput}</p>
                <div className="flex items-center gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() => {
                      navigator.clipboard?.writeText(trOutput);
                      onToast(lang === 'ta' ? 'நகலெடுக்கப்பட்டது' : 'Copied');
                    }}
                    className="inline-flex items-center gap-1 text-xs font-medium text-slate-600 dark:text-slate-300 hover:text-blue-600"
                  >
                    <Copy className="w-3.5 h-3.5" />
                    Copy
                  </button>
                  <button
                    type="button"
                    onClick={() => onSpeak(trOutput, trDir === 'en-ta' ? 'ta' : 'en')}
                    className="inline-flex items-center gap-1 text-xs font-medium text-slate-600 dark:text-slate-300 hover:text-blue-600"
                  >
                    <Volume2 className="w-3.5 h-3.5" />
                    Listen
                  </button>
                </div>
              </div>
            )}
          </div>
        )}

        {tab === 'currency' && (
          <div className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 items-end">
              <label className="space-y-1 text-xs">
                <span className="text-slate-500">{lang === 'ta' ? 'தொகை' : 'Amount'}</span>
                <input
                  type="number"
                  value={curAmount}
                  onChange={(e) => setCurAmount(e.target.value)}
                  className="w-full h-11 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 text-base font-mono"
                />
              </label>
              <label className="space-y-1 text-xs">
                <span className="text-slate-500">{lang === 'ta' ? 'இருந்து' : 'From'}</span>
                <select
                  value={curFrom}
                  onChange={(e) => setCurFrom(e.target.value)}
                  className="w-full h-11 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 text-sm font-mono"
                >
                  {POPULAR_CURRENCIES.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
              </label>
              <label className="space-y-1 text-xs">
                <span className="text-slate-500">{lang === 'ta' ? 'க்கு' : 'To'}</span>
                <select
                  value={curTo}
                  onChange={(e) => setCurTo(e.target.value)}
                  className="w-full h-11 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 text-sm font-mono"
                >
                  {POPULAR_CURRENCIES.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
              </label>
            </div>
            <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3">
              <div>
                <div className="text-xs text-slate-500">
                  {curLoading ? 'Updating rates...' : `Rate date: ${curDate || '—'}`}
                </div>
                <div className="text-3xl font-bold font-mono tabular-nums text-blue-600 dark:text-blue-400 mt-1">
                  {curConverted} {curTo}
                </div>
              </div>
              <button
                type="button"
                onClick={() => {
                  setCurFrom(curTo);
                  setCurTo(curFrom);
                }}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-semibold hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <ArrowLeftRight className="w-3.5 h-3.5" />
                Swap
              </button>
            </div>
          </div>
        )}

        {tab === 'emi' && (
          <div className="space-y-5">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 text-xs">
              <label className="space-y-1">
                <span className="text-slate-500">{lang === 'ta' ? 'கடன் தொகை (₹)' : 'Loan Amount (₹)'}</span>
                <input
                  type="number"
                  min={10000}
                  step={10000}
                  value={loanAmt}
                  onChange={(e) => setLoanAmt(Math.max(1000, Number(e.target.value) || 0))}
                  className="w-full h-11 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 text-base font-mono"
                />
              </label>
              <label className="space-y-1">
                <span className="text-slate-500">{lang === 'ta' ? 'வட்டி விகிதம் (% / ஆண்டு)' : 'Interest Rate (% p.a.)'}</span>
                <input
                  type="number"
                  min={1}
                  max={35}
                  step={0.1}
                  value={loanRate}
                  onChange={(e) => setLoanRate(Math.max(0.1, Number(e.target.value) || 0))}
                  className="w-full h-11 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 text-base font-mono"
                />
              </label>
              <label className="space-y-1">
                <span className="text-slate-500">{lang === 'ta' ? 'காலம் (ஆண்டுகள்)' : 'Tenure (Years)'}</span>
                <input
                  type="number"
                  min={1}
                  max={40}
                  value={loanYears}
                  onChange={(e) => setLoanYears(Math.max(1, Number(e.target.value) || 1))}
                  className="w-full h-11 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 text-base font-mono"
                />
              </label>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div className="p-4 rounded-xl bg-blue-50/70 dark:bg-blue-950/30 border border-blue-200 dark:border-blue-900">
                <div className="text-xs text-blue-700 dark:text-blue-300 font-medium">
                  {lang === 'ta' ? 'மாதாந்திர EMI' : 'Monthly EMI'}
                </div>
                <div className="text-2xl font-extrabold font-mono tabular-nums mt-1">
                  ₹{Math.round(emi).toLocaleString('en-IN')}
                </div>
              </div>
              <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800">
                <div className="text-xs text-slate-500 font-medium">
                  {lang === 'ta' ? 'மொத்த வட்டி' : 'Total Interest'}
                </div>
                <div className="text-2xl font-bold font-mono tabular-nums mt-1">
                  ₹{Math.round(totalInterest).toLocaleString('en-IN')}
                </div>
              </div>
              <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800">
                <div className="text-xs text-slate-500 font-medium">
                  {lang === 'ta' ? 'மொத்த செலுத்தல்' : 'Total Payable'}
                </div>
                <div className="text-2xl font-bold font-mono tabular-nums mt-1">
                  ₹{Math.round(totalPay).toLocaleString('en-IN')}
                </div>
              </div>
            </div>
          </div>
        )}

        {tab === 'age' && (
          <div className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
              <label className="space-y-1">
                <span className="text-slate-500">{lang === 'ta' ? 'பிறந்த தேதி / தொடக்கத் தேதி' : 'Start / Birth Date'}</span>
                <input
                  type="date"
                  value={dob}
                  onChange={(e) => setDob(e.target.value)}
                  className="w-full h-11 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 text-sm font-mono"
                />
              </label>
              <label className="space-y-1">
                <span className="text-slate-500">{lang === 'ta' ? 'இலக்குத் தேதி' : 'End / Target Date'}</span>
                <input
                  type="date"
                  value={targetDate}
                  onChange={(e) => setTargetDate(e.target.value)}
                  className="w-full h-11 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 text-sm font-mono"
                />
              </label>
            </div>
            {ageInfo && (
              <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 space-y-1">
                <div className="text-2xl font-bold font-mono tabular-nums text-blue-600 dark:text-blue-400">
                  {ageInfo.years} {lang === 'ta' ? 'ஆண்டு' : 'yrs'} · {ageInfo.mos}{' '}
                  {lang === 'ta' ? 'மாதம்' : 'mos'} · {ageInfo.days} {lang === 'ta' ? 'நாள்' : 'days'}
                </div>
                <div className="text-xs text-slate-500 font-mono">
                  Total: {ageInfo.totalDays.toLocaleString('en-IN')} days
                </div>
              </div>
            )}
          </div>
        )}

        {tab === 'notes' && (
          <div className="space-y-4">
            <div className="flex items-center justify-between text-xs text-slate-500">
              <span>{lang === 'ta' ? 'விரைவு குறிப்புகள் (தானியங்கி சேமிப்பு)' : 'Quick Scratchpad (auto-saved)'}</span>
              <span className="font-mono tabular-nums">
                {wordCount} words · {notes.length} chars
              </span>
            </div>
            <textarea
              rows={8}
              value={notes}
              onChange={(e) => onChangeNotes(e.target.value)}
              placeholder={lang === 'ta' ? 'உங்கள் குறிப்புகளை இங்கே எழுதுங்கள்...' : 'Write your notes here...'}
              className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 p-3.5 text-sm leading-relaxed focus:outline-none focus:border-blue-500"
            />
            <div className="flex flex-wrap gap-2 pt-2 border-t border-slate-200 dark:border-slate-800">
              <button
                type="button"
                onClick={onExportBackup}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-slate-900 hover:bg-slate-800 dark:bg-slate-100 dark:hover:bg-white text-white dark:text-slate-900 text-xs font-semibold"
              >
                <Download className="w-3.5 h-3.5" />
                {lang === 'ta' ? 'JSON Backup' : 'Export JSON'}
              </button>
              <label className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-slate-300 dark:border-slate-700 text-xs font-semibold cursor-pointer hover:bg-slate-50 dark:hover:bg-slate-800">
                <Upload className="w-3.5 h-3.5" />
                {lang === 'ta' ? 'Restore' : 'Import JSON'}
                <input
                  type="file"
                  accept="application/json"
                  className="hidden"
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    if (f) onImportBackup(f);
                  }}
                />
              </label>
              <button
                type="button"
                onClick={onOpenSyncModal}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-blue-200 dark:border-blue-800 bg-blue-50 dark:bg-blue-950/40 text-blue-700 dark:text-blue-300 text-xs font-semibold"
              >
                <Link2 className="w-3.5 h-3.5" />
                Sync Code
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
