import { LightningElement, track } from 'lwc';

// ─────────────────────────────────────────────────────────────────────────────
//  COMBOBOX OPTION DATASETS — edit these arrays to add/remove options
// ─────────────────────────────────────────────────────────────────────────────

const BUDGET_OPTIONS = [
    { label: 'FY 2024 Annual Budget',   value: 'fy2024_annual'   },
    { label: 'FY 2025 Annual Budget',   value: 'fy2025_annual'   },
    { label: 'FY 2025 Q1 Revised',      value: 'fy2025_q1rev'    },
    { label: 'FY 2025 Q2 Revised',      value: 'fy2025_q2rev'    },
    { label: 'FY 2026 Draft Budget',    value: 'fy2026_draft'    },
    { label: 'FY 2026 Approved Budget', value: 'fy2026_approved' },
];

const DRIVER_OPTIONS = [
    { label: 'Inflation Rate',   value: 'inflation',  rate: 0.035 },
    { label: 'Growth Rate',      value: 'growth',     rate: 0.08  },
    { label: 'Salary Increase',  value: 'salary',     rate: 0.05  },
    { label: 'Headcount Change', value: 'headcount',  rate: 0.12  },
];

const SCENARIO_OPTIONS = [
    { label: 'Base Case',      value: 'base',      multiplier: 1.00 },
    { label: 'Best Case',      value: 'best',      multiplier: 1.15 },
    { label: 'Worst Case',     value: 'worst',     multiplier: 0.85 },
    { label: 'Conservative',   value: 'conservative', multiplier: 0.92 },
    { label: 'Aggressive',     value: 'aggressive',   multiplier: 1.22 },
    { label: 'Management Plan',value: 'mgmt_plan', multiplier: 1.05 },
];

// ─────────────────────────────────────────────────────────────────────────────
//  VERSION SEED DATA  (base monthly values for each version)
// ─────────────────────────────────────────────────────────────────────────────

const VERSION_SEEDS = [
    { id: 'v1', label: 'Version 1', baseValue: 100000, style: 'version-v1' },
    { id: 'v2', label: 'Version 2', baseValue: 115000, style: 'version-v2' },
];

// ─────────────────────────────────────────────────────────────────────────────
//  HELPER UTILITIES
// ─────────────────────────────────────────────────────────────────────────────

const SHORT_MONTHS = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];

/** Returns an array of 18 month labels starting from today */
function buildMonthHeaders() {
    const now   = new Date();
    const year  = now.getFullYear();
    const month = now.getMonth();       // 0-based

    return Array.from({ length: 18 }, (_, i) => {
        const d   = new Date(year, month + i, 1);
        const lbl = `${SHORT_MONTHS[d.getMonth()]} '${String(d.getFullYear()).slice(-2)}`;
        return { key: `m${i}`, label: lbl, index: i };
    });
}

/** Format number as USD currency string */
function formatCurrency(value) {
    return new Intl.NumberFormat('en-US', {
        style:               'currency',
        currency:            'USD',
        minimumFractionDigits: 0,
        maximumFractionDigits: 0,
    }).format(value);
}

/** Compound-growth monthly value using an annual driver rate + scenario multiplier */
function calcMonthlyValue(baseValue, annualRate, multiplier, monthIndex) {
    const monthlyRate = Math.pow(1 + annualRate, 1 / 12) - 1;
    return baseValue * multiplier * Math.pow(1 + monthlyRate, monthIndex);
}

/** Determine positive/negative CSS class for a cell value */
function cellClass(value, prevValue) {
    if (prevValue === null) return 'slds-cell-wrap';
    if (value > prevValue)  return 'slds-cell-wrap cell-positive';
    if (value < prevValue)  return 'slds-cell-wrap cell-negative';
    return 'slds-cell-wrap';
}

// ─────────────────────────────────────────────────────────────────────────────
//  COMPONENT CLASS
// ─────────────────────────────────────────────────────────────────────────────

export default class FpaForecast extends LightningElement {

    // ── Reactive state ────────────────────────────────────────────────────────
    @track selectedBudget   = '';
    @track selectedDriver   = '';
    @track selectedScenario = '';
    @track showTable        = false;
    @track isLoading        = false;
    @track forecastRows     = [];
    @track monthHeaders     = [];

    // Timestamp & metadata displayed in the footer
    generatedDate  = '';
    forecastPeriod = '';

    // ── Static combobox options (exposed to template) ─────────────────────────
    get budgetOptions()   { return BUDGET_OPTIONS;   }
    get driverOptions()   { return DRIVER_OPTIONS.map(({ label, value }) => ({ label, value })); }
    get scenarioOptions() { return SCENARIO_OPTIONS.map(({ label, value }) => ({ label, value })); }

    // ── Derived label getters ─────────────────────────────────────────────────
    get selectedBudgetLabel() {
        const opt = BUDGET_OPTIONS.find(o => o.value === this.selectedBudget);
        return opt ? opt.label : '';
    }

    get selectedDriverLabel() {
        const opt = DRIVER_OPTIONS.find(o => o.value === this.selectedDriver);
        return opt ? opt.label : '';
    }

    get selectedScenarioLabel() {
        const opt = SCENARIO_OPTIONS.find(o => o.value === this.selectedScenario);
        return opt ? opt.label : '';
    }

    get forecastLabel() {
        return `${this.selectedScenarioLabel || 'Forecast'} · ${this.selectedDriverLabel || ''}`;
    }

    get hasSelections() {
        return this.selectedBudget || this.selectedDriver || this.selectedScenario;
    }

    // ── Combobox change handlers ──────────────────────────────────────────────
    handleBudgetChange(event) {
        this.selectedBudget = event.detail.value;
        this._resetTable();
    }

    handleDriverChange(event) {
        this.selectedDriver = event.detail.value;
        this._resetTable();
    }

    handleScenarioChange(event) {
        this.selectedScenario = event.detail.value;
        this._resetTable();
    }

    // ── Generate button handler ───────────────────────────────────────────────
    handleGenerate() {
        // Validate all three selections exist
        if (!this.selectedBudget || !this.selectedDriver || !this.selectedScenario) {
            this._showToast('Missing Selection', 'Please select a Budget, Driver, and Scenario before generating.', 'warning');
            return;
        }

        this.showTable  = true;
        this.isLoading  = true;
        this.forecastRows = [];

        // Simulate async data load (replace with @wire / Apex callout)
        // eslint-disable-next-line @lwc/lwc/no-async-operation
        setTimeout(() => {
            this._buildForecast();
            this.isLoading = false;
        }, 600);
    }

    // ── Core forecast-building logic ──────────────────────────────────────────
    _buildForecast() {
        const driverCfg   = DRIVER_OPTIONS.find(o => o.value === this.selectedDriver);
        const scenarioCfg = SCENARIO_OPTIONS.find(o => o.value === this.selectedScenario);
        const budgetLabel = this.selectedBudgetLabel;

        const annualRate  = driverCfg   ? driverCfg.rate        : 0;
        const multiplier  = scenarioCfg ? scenarioCfg.multiplier : 1;

        // Build month header row
        this.monthHeaders = buildMonthHeaders();

        // Build one data row per version
        this.forecastRows = VERSION_SEEDS.map((vSeed, vIdx) => {
            let prevValue = null;

            const months = this.monthHeaders.map((mh, mIdx) => {
                const rawValue = calcMonthlyValue(vSeed.baseValue, annualRate, multiplier, mIdx);
                const formatted = formatCurrency(rawValue);
                const cls = cellClass(rawValue, prevValue);
                prevValue = rawValue;
                return { key: `${vSeed.id}_${mIdx}`, formatted, cellClass: cls };
            });

            return {
                id:           vSeed.id,
                version:      vSeed.label,
                versionClass: `slds-badge version-badge version-badge--${vIdx + 1}`,
                budget:       budgetLabel,
                driver:       driverCfg   ? driverCfg.label   : '',
                scenario:     scenarioCfg ? scenarioCfg.label : '',
                months,
            };
        });

        // Footer metadata
        const now = new Date();
        this.generatedDate  = now.toLocaleString('en-US', { dateStyle: 'medium', timeStyle: 'short' });
        this.forecastPeriod = `${this.monthHeaders[0].label} – ${this.monthHeaders[17].label}`;
    }

    // ── Internal helpers ──────────────────────────────────────────────────────
    _resetTable() {
        this.showTable    = false;
        this.forecastRows = [];
    }

    _showToast(title, message, variant) {
        const toastEvent = new CustomEvent('lightning__showtoast', {
            bubbles:    true,
            composed:   true,
            cancelable: true,
            detail: { title, message, variant },
        });
        this.dispatchEvent(toastEvent);
    }

    // ── Public API: update combobox options programmatically ──────────────────
    /**
     * Call from a parent component to dynamically inject new budget options.
     * e.g. this.template.querySelector('c-fpa-forecast').updateBudgetOptions([...])
     */
    updateBudgetOptions(newOptions) {
        // Merge into the module-level array so the getter picks them up
        BUDGET_OPTIONS.length = 0;
        newOptions.forEach(o => BUDGET_OPTIONS.push(o));
        this._resetTable();
    }

    updateDriverOptions(newOptions) {
        DRIVER_OPTIONS.length = 0;
        newOptions.forEach(o => DRIVER_OPTIONS.push(o));
        this._resetTable();
    }

    updateScenarioOptions(newOptions) {
        SCENARIO_OPTIONS.length = 0;
        newOptions.forEach(o => SCENARIO_OPTIONS.push(o));
        this._resetTable();
    }
}