import { LightningElement, api, track } from 'lwc';
import { loadScript } from 'lightning/platformResourceLoader';
import chartJs from '@salesforce/resourceUrl/BarChart';

// ── Scenario colour palette (matches screenshot) ────────────────────────────
const COLORS = ['#607d8b', '#f59e0b', '#10b981', '#3b82f6'];

export default class FpaScenarios extends LightningElement {

    @api costCenterCode = '';
    @api costCenterName = '';
    @api fiscalYear     = 2027;

    // ── Chart state ──────────────────────────────────────────────────────────
    _chart          = null;
    _chartReady     = false;
    _chartJsLoaded  = false;

    // ── Scenarios data ───────────────────────────────────────────────────────
    @track _scenarios = [];
    _nextId = 1;

    // ── Form state ───────────────────────────────────────────────────────────
    @track showNewForm  = false;
    @track newScenario  = this._emptyForm();

    // ────────────────────────────────────────────────────────────────────────
    connectedCallback() {
        this._seedScenarios();
    }

    renderedCallback() {
        if (this._chartJsLoaded) return;
        loadScript(this, chartJs)
            .then(() => {
                this._chartJsLoaded = true;
                this._buildChart();
            })
            .catch(err => this._fireToast('Chart.js load error: ' + err.message, 'error'));
    }

    // ── Seed data ────────────────────────────────────────────────────────────
    _seedScenarios() {
        const raw = [
            { name: 'Conservative Growth', revGrowth:  8, costGrowth:  5, baseRevenue: 4490000, baseCost: 3240000, isActive: false },
            { name: 'Aggressive Expansion', revGrowth: 25, costGrowth: 18, baseRevenue: 4490000, baseCost: 3240000, isActive: false },
            { name: 'Cost Optimization',    revGrowth: 12, costGrowth:  3, baseRevenue: 4490000, baseCost: 3240000, isActive: false },
            { name: 'Current Plan',         revGrowth: 12, costGrowth:  5, baseRevenue: 4490000, baseCost: 3240000, isActive: true  },
        ];
        this._scenarios = raw.map(r => this._buildRecord(r));
    }

    // ── Computed scenarios for template ──────────────────────────────────────
    get scenarios() {
        return this._scenarios.map((sc, idx) => ({
            ...sc,
            rowClass       : sc.isActive ? 'sc-row sc-row_active' : 'sc-row',
            revGrowthClass : sc.revGrowth  >= 20 ? 'sc-highlight_green' : 'sc-value',
            costGrowthClass: sc.costGrowth <=  4 ? 'sc-highlight_green' : 'sc-value',
            marginClass    : sc.marginDelta > 3  ? 'sc-highlight_green' : 'sc-value',
            color          : COLORS[idx % COLORS.length],
        }));
    }

    // ── Chart legend items ────────────────────────────────────────────────────
    get chartLegendItems() {
        return this._scenarios.map((sc, idx) => ({
            id      : sc.id,
            label   : sc.name.split(' ')[0],   // "Conservative", "Aggressive", etc.
            dotStyle: `background:${COLORS[idx % COLORS.length]}; width:12px; height:12px; border-radius:3px; display:inline-block;`,
        }));
    }

    // ── Build a scenario record with all computed display fields ─────────────
    _buildRecord(raw) {
        const id          = String(this._nextId++);
        const projRevenue = Math.round(raw.baseRevenue * (1 + raw.revGrowth / 100));
        const projCost    = Math.round(raw.baseCost    * (1 + raw.costGrowth / 100));
        const projProfit  = projRevenue - projCost;
        const baseProfitMargin = ((raw.baseRevenue - raw.baseCost) / raw.baseRevenue) * 100;
        const projProfitMargin = (projProfit / projRevenue) * 100;
        const marginDelta = projProfitMargin - baseProfitMargin;

        return {
            id,
            name           : raw.name,
            revGrowth      : raw.revGrowth,
            costGrowth     : raw.costGrowth,
            baseRevenue    : raw.baseRevenue,
            baseCost       : raw.baseCost,
            isActive       : raw.isActive,
            projRevenue,
            projCost,
            projProfit,
            marginDelta,
            projProfitMargin,
            // Display labels
            revGrowthLabel : `${raw.revGrowth}%`,
            costGrowthLabel: `${raw.costGrowth}%`,
            marginLabel    : `${marginDelta >= 0 ? '+' : ''}${marginDelta.toFixed(0)}%`,
            projRevenueLabel: `$${(projRevenue / 1e6).toFixed(2)}M`,
            projProfitLabel : `$${(projProfit  / 1e6).toFixed(2)}M`,
        };
    }

    _emptyForm() {
        return { name: '', revGrowth: '', costGrowth: '', baseRevenue: '4490000', baseCost: '3240000' };
    }

    // ── Form handlers ─────────────────────────────────────────────────────────
    handleNewScenario() {
        this.showNewForm = true;
        this.newScenario = this._emptyForm();
    }

    handleCancelForm() {
        this.showNewForm = false;
    }

    handleFormFieldChange(event) {
        const field = event.target.dataset.field;
        this.newScenario = { ...this.newScenario, [field]: event.target.value };
    }

    handleSaveScenario() {
        if (!this.newScenario.name || !this.newScenario.name.trim()) {
            this._fireToast('Scenario Name is required', 'error');
            return;
        }
        const record = {
            name       : this.newScenario.name.trim(),
            revGrowth  : parseFloat(this.newScenario.revGrowth)   || 0,
            costGrowth : parseFloat(this.newScenario.costGrowth)  || 0,
            baseRevenue: parseFloat(this.newScenario.baseRevenue) || 4490000,
            baseCost   : parseFloat(this.newScenario.baseCost)    || 3240000,
            isActive   : false,
        };
        this._scenarios   = [...this._scenarios, this._buildRecord(record)];
        this.showNewForm  = false;
        this._rebuildChart();
        this._fireToast(`Scenario "${record.name}" added`, 'success');
    }

    // ── Row action handlers ───────────────────────────────────────────────────
    handleSetActive(event) {
        const id = event.currentTarget.dataset.id;
        this._scenarios = this._scenarios.map(sc => ({ ...sc, isActive: sc.id === id }));
        this._rebuildChart();
        this._fireToast('Scenario set as Active', 'success');
    }

    handleClone(event) {
        const id  = event.currentTarget.dataset.id;
        const src = this._scenarios.find(sc => sc.id === id);
        if (!src) return;
        const clone = this._buildRecord({
            name       : src.name + ' (Copy)',
            revGrowth  : src.revGrowth,
            costGrowth : src.costGrowth,
            baseRevenue: src.baseRevenue,
            baseCost   : src.baseCost,
            isActive   : false,
        });
        this._scenarios = [...this._scenarios, clone];
        this._rebuildChart();
        this._fireToast(`"${src.name}" cloned`, 'info');
    }

    handleDelete(event) {
        const id = event.currentTarget.dataset.id;
        if (this._scenarios.length <= 1) {
            this._fireToast('At least one scenario must remain', 'error');
            return;
        }
        const sc = this._scenarios.find(s => s.id === id);
        this._scenarios = this._scenarios.filter(s => s.id !== id);
        // If deleted was active, make first remaining active
        if (sc && sc.isActive && this._scenarios.length > 0) {
            this._scenarios = this._scenarios.map((s, i) => ({ ...s, isActive: i === 0 }));
        }
        this._rebuildChart();
        this._fireToast('Scenario deleted', 'info');
    }

    // ── Chart.js grouped bar chart ────────────────────────────────────────────
    _buildChart() {
        const canvas = this.refs.chartCanvas;
        if (!canvas) return;

        const ctx    = canvas.getContext('2d');
        const labels = ['Year-End Revenue', 'Year-End Profit', 'Profit Margin %'];

        const datasets = this._scenarios.map((sc, idx) => ({
            label          : sc.name.split(' ')[0],
            backgroundColor: COLORS[idx % COLORS.length],
            borderRadius   : 3,
            data: [
                parseFloat((sc.projRevenue / 1e6).toFixed(2)),
                parseFloat((sc.projProfit  / 1e6).toFixed(2)),
                parseFloat(sc.projProfitMargin.toFixed(1)),
            ],
        }));

        // eslint-disable-next-line no-undef
        this._chart = new Chart(ctx, {
            type: 'bar',
            data: { labels, datasets },
            options: {
                responsive         : true,
                maintainAspectRatio: false,
                interaction        : { mode: 'index', intersect: false },
                plugins: {
                    legend: { display: false },
                    tooltip: {
                        backgroundColor: 'rgba(255,255,255,0.97)',
                        borderColor    : '#e5e7eb',
                        borderWidth    : 1,
                        titleColor     : '#111827',
                        titleFont      : { weight: '700', size: 13 },
                        bodyColor      : '#374151',
                        padding        : 14,
                        callbacks: {
                            title: (items) => {
                                const labelMap = {
                                    'Year-End Revenue': 'Year-End Revenue',
                                    'Year-End Profit' : 'Year-End Profit',
                                    'Profit Margin %' : 'Profit Margin %',
                                };
                                return labelMap[items[0].label] || items[0].label;
                            },
                            label: (ctx) => {
                                const sc   = this._scenarios[ctx.datasetIndex];
                                const val  = ctx.parsed.y;
                                const name = sc ? sc.name.split(' ')[0] : ctx.dataset.label;
                                return ` ${name} : ${val}`;
                            },
                            labelColor: (ctx) => ({
                                borderColor    : COLORS[ctx.datasetIndex % COLORS.length],
                                backgroundColor: COLORS[ctx.datasetIndex % COLORS.length],
                                borderRadius   : 2,
                            }),
                        }
                    },
                },
                scales: {
                    x: {
                        grid : { display: false },
                        ticks: { color: '#6b7280', font: { size: 12 } },
                        border: { color: 'rgba(0,0,0,0.1)' },
                    },
                    y: {
                        grid : { color: 'rgba(0,0,0,0.06)', drawTicks: false },
                        ticks: { color: '#6b7280', font: { size: 11 } },
                        border: { color: 'rgba(0,0,0,0.1)', dash: [4, 4] },
                        beginAtZero: true,
                    }
                },
            },
        });
    }

    _rebuildChart() {
        if (this._chart) {
            this._chart.destroy();
            this._chart = null;
        }
        if (this._chartJsLoaded) {
            // eslint-disable-next-line @lwc/lwc/no-async-operation
            setTimeout(() => this._buildChart(), 50);
        }
    }

    // ── Helpers ───────────────────────────────────────────────────────────────
    _fireToast(message, type) {
        this.dispatchEvent(new CustomEvent('showtoast', {
            bubbles : true,
            composed: true,
            detail  : { message, type }
        }));
    }

    disconnectedCallback() {
        if (this._chart) {
            this._chart.destroy();
            this._chart = null;
        }
    }
}