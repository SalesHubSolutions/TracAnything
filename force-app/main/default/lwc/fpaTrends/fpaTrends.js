import { LightningElement, api, track } from 'lwc';
import { loadScript } from 'lightning/platformResourceLoader';
import chartJs from '@salesforce/resourceUrl/BarChart';

export default class Fpatrends extends LightningElement {

    @api costCenterCode = '';
    @api costCenterName = '';
    @api fiscalYear     = 2027;

    // ── Period state ──────────────────────────────────────────────────────────
    @track activePeriod = 'monthly';

    get monthlyClass()   { return this._pillClass('monthly');   }
    get quarterlyClass() { return this._pillClass('quarterly'); }
    get annualClass()    { return this._pillClass('annual');    }

    _pillClass(period) {
        return this.activePeriod === period ? 'tr-pill tr-pill_active' : 'tr-pill';
    }

    // ── Chart state ───────────────────────────────────────────────────────────
    _chart         = null;
    _chartJsLoaded = false;

    // ── Lifecycle ─────────────────────────────────────────────────────────────
    renderedCallback() {
        if (this._chartJsLoaded) return;
        loadScript(this, chartJs)
            .then(() => {
                this._chartJsLoaded = true;
                this._buildChart();
            })
            .catch(err => this._fireToast('Chart.js load error: ' + err.message, 'error'));
    }

    disconnectedCallback() {
        if (this._chart) { this._chart.destroy(); this._chart = null; }
    }

    // ── Period change ─────────────────────────────────────────────────────────
    handlePeriodChange(event) {
        this.activePeriod = event.currentTarget.dataset.period;
        this._rebuildChart();
    }

    // ── Chart data by period ──────────────────────────────────────────────────
    _getChartData() {
        switch (this.activePeriod) {
            case 'quarterly': return this._quarterlyData();
            case 'annual':    return this._annualData();
            default:          return this._monthlyData();
        }
    }

    _monthlyData() {
        return {
            labels: [
                'Jan 24','Feb 24','Mar 24','Apr 24','May 24','Jun 24',
                'Jul 24','Aug 24','Sep 24','Oct 24','Nov 24','Dec 24'
            ],
            fy2024: [148000,152000,168000,176000,182000,192000,198000,207000,214000,220000,230000,242000],
            fy2025: [162000,170000,185000,196000,205000,218000,226000,234000,242000,250000,262000,278000],
            // FY26 partial - only 6 months of actuals (Jan-Jun)
            fy2026: [185000,195000,210000,218000,228000,242000, null, null, null, null, null, null],
        };
    }

    _quarterlyData() {
        return {
            labels: ['Q1 FY24', 'Q2 FY24', 'Q3 FY24', 'Q4 FY24'],
            fy2024: [152000, 183000, 206000, 237000],
            fy2025: [172000, 206000, 234000, 270000],
            fy2026: [203000, 229000, null, null],
        };
    }

    _annualData() {
        return {
            labels: ['FY 2022', 'FY 2023', 'FY 2024', 'FY 2025', 'FY 2026'],
            fy2024: [118000, 135000, 242000, null, null],
            fy2025: [null, null, null, 278000, null],
            fy2026: [null, null, null, null, 242000],
        };
    }

    // ── Build chart ───────────────────────────────────────────────────────────
    _buildChart() {
        const canvas = this.refs.chartCanvas;
        if (!canvas) return;

        const { labels, fy2024, fy2025, fy2026 } = this._getChartData();

        // eslint-disable-next-line no-undef
        this._chart = new Chart(canvas.getContext('2d'), {
            type: 'line',
            data: {
                labels,
                datasets: [
                    {
                        label               : 'FY 2024',
                        data                : fy2024,
                        borderColor         : '#9ca3af',
                        backgroundColor     : 'transparent',
                        borderWidth         : 2,
                        pointRadius         : 4,
                        pointBackgroundColor: '#9ca3af',
                        pointBorderColor    : '#9ca3af',
                        tension             : 0.35,
                        spanGaps            : false,
                    },
                    {
                        label               : 'FY 2025',
                        data                : fy2025,
                        borderColor         : '#2563eb',
                        backgroundColor     : 'transparent',
                        borderWidth         : 2,
                        pointRadius         : 4,
                        pointBackgroundColor: '#2563eb',
                        pointBorderColor    : '#2563eb',
                        tension             : 0.35,
                        spanGaps            : false,
                    },
                    {
                        label               : 'FY 2026 (Actual)',
                        data                : fy2026,
                        borderColor         : '#10b981',
                        backgroundColor     : 'transparent',
                        borderWidth         : 2,
                        pointRadius         : 4,
                        pointBackgroundColor: '#10b981',
                        pointBorderColor    : '#10b981',
                        tension             : 0.35,
                        spanGaps            : false,
                    },
                ],
            },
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
                        titleFont      : { weight: '700', size: 12 },
                        bodyColor      : '#374151',
                        padding        : 12,
                        callbacks: {
                            label: ctx => {
                                if (ctx.parsed.y === null) return null;
                                return ` ${ctx.dataset.label}: $${ctx.parsed.y.toLocaleString()}`;
                            },
                            labelColor: ctx => ({
                                borderColor    : ctx.dataset.borderColor,
                                backgroundColor: ctx.dataset.borderColor,
                                borderRadius   : 2,
                            }),
                        },
                        filter: item => item.parsed.y !== null,
                    },
                },
                scales: {
                    x: {
                        grid : { color: 'rgba(0,0,0,0.06)', drawTicks: false },
                        ticks: { color: '#6b7280', font: { size: 11 }, maxRotation: 0 },
                        border: { color: 'rgba(0,0,0,0.12)' },
                    },
                    y: {
                        grid : { color: 'rgba(0,0,0,0.06)', drawTicks: false },
                        ticks: {
                            color   : '#6b7280',
                            font    : { size: 11 },
                            callback: val => {
                                if (val >= 1000) return (val / 1000).toFixed(0) + '000';
                                return val;
                            },
                            stepSize: 70000,
                        },
                        min        : 0,
                        border     : { color: 'rgba(0,0,0,0.12)' },
                        beginAtZero: true,
                    },
                },
            },
        });
    }

    _rebuildChart() {
        if (this._chart) { this._chart.destroy(); this._chart = null; }
        if (this._chartJsLoaded) {
            // eslint-disable-next-line @lwc/lwc/no-async-operation
            setTimeout(() => this._buildChart(), 50);
        }
    }

    // ── Helpers ───────────────────────────────────────────────────────────────
    _fireToast(message, type) {
        this.dispatchEvent(new CustomEvent('showtoast', {
            bubbles: true, composed: true,
            detail : { message, type }
        }));
    }
}