import { LightningElement, api, track } from 'lwc';
import { loadScript } from 'lightning/platformResourceLoader';
import chartJs from '@salesforce/resourceUrl/BarChart';

const CHART_COLORS = ['#2563eb', '#f59e0b', '#10b981', '#ef4444', '#8b5cf6', '#06b6d4'];

export default class FpaConsolidation extends LightningElement {

    @api costCenterCode = '';
    @api costCenterName = '';
    @api fiscalYear     = 2027;

    // ── View state ────────────────────────────────────────────────────────────
    @track activeView    = 'table';   // 'table' | 'chart'
    @track groupByField  = 'department';

    get isTableView() { return this.activeView === 'table'; }
    get isChartView()  { return this.activeView === 'chart';  }
    get groupByLabel() { return this.groupByField; }

    get tableViewClass() {
        return this.activeView === 'table' ? 'con-pill con-pill_active' : 'con-pill';
    }
    get chartViewClass() {
        return this.activeView === 'chart' ? 'con-pill con-pill_active' : 'con-pill';
    }

    // ── Chart state ───────────────────────────────────────────────────────────
    _chart         = null;
    _chartJsLoaded = false;

    // ── Groups data ───────────────────────────────────────────────────────────
    @track _groups = [];
    _nextId = 1;

    connectedCallback() {
        this._seedGroups();
    }

    renderedCallback() {
        if (this.activeView === 'chart' && !this._chartJsLoaded) {
            loadScript(this, chartJs)
                .then(() => {
                    this._chartJsLoaded = true;
                    this._buildChart();
                })
                .catch(err => this._fireToast('Chart.js load error: ' + err.message, 'error'));
        } else if (this.activeView === 'chart' && this._chartJsLoaded && !this._chart) {
            // eslint-disable-next-line @lwc/lwc/no-async-operation
            setTimeout(() => this._buildChart(), 80);
        }
    }

    // ── Seed data ─────────────────────────────────────────────────────────────
    _seedGroups() {
        const raw = [
            {
                name    : 'Ministry Operations',
                badges  : ['Ministry', 'Community Programs'],
                revenue : 1250000,
                expenses: 875000,
                children: [
                    { name: 'Youth Ministry',     badges: ['CC001'], revenue: 450000,  expenses: 315000 },
                    { name: 'Adult Ministry',     badges: ['CC002'], revenue: 380000,  expenses: 266000 },
                    { name: 'Senior Ministry',    badges: ['CC006'], revenue: 220000,  expenses: 154000 },
                    { name: 'Community Outreach', badges: ['CC005'], revenue: 200000,  expenses: 140000 },
                ],
            },
            {
                name    : 'Corporate Services',
                badges  : ['Corporate', 'Support Services'],
                revenue : 0,
                expenses: 425000,
                children: [
                    { name: 'Finance & Admin',   badges: ['CC003'], revenue: 0, expenses: 245000 },
                    { name: 'Marketing & Comms', badges: ['CC004'], revenue: 0, expenses: 180000 },
                ],
            },
        ];
        this._groups = raw.map(g => this._buildGroup(g));
    }

    _buildGroup(raw) {
        const id       = String(this._nextId++);
        const profit   = raw.revenue - raw.expenses;
        const margin   = raw.revenue > 0 ? (profit / raw.revenue) * 100 : -Infinity;
        const children = (raw.children || []).map(c => this._buildChild(c));
        return {
            id,
            name        : raw.name,
            badges      : raw.badges || [],
            revenue     : raw.revenue,
            expenses    : raw.expenses,
            profit,
            margin,
            expanded    : false,
            children,
            // display
            revenueLabel : this._fmtCurrency(raw.revenue),
            expensesLabel: this._fmtCurrency(raw.expenses),
            profitLabel  : this._fmtProfit(profit),
            profitClass  : profit >= 0 ? 'con-profit_pos' : 'con-profit_neg',
            marginLabel  : this._fmtMargin(margin),
            chevronIcon  : 'utility:chevronright',
        };
    }

    _buildChild(raw) {
        const id     = String(this._nextId++);
        const profit = raw.revenue - raw.expenses;
        const margin = raw.revenue > 0 ? (profit / raw.revenue) * 100 : -Infinity;
        return {
            id,
            name        : raw.name,
            badges      : raw.badges || [],
            revenue     : raw.revenue,
            expenses    : raw.expenses,
            profit,
            margin,
            revenueLabel : this._fmtCurrency(raw.revenue),
            expensesLabel: this._fmtCurrency(raw.expenses),
            profitLabel  : this._fmtProfit(profit),
            profitClass  : profit >= 0 ? 'con-profit_pos' : 'con-profit_neg',
            marginLabel  : this._fmtMargin(margin),
        };
    }

    // ── Computed groups for template ──────────────────────────────────────────
    get groups() {
        return this._groups;
    }

    // ── Totals row ────────────────────────────────────────────────────────────
    get totals() {
        const rev  = this._groups.reduce((s, g) => s + g.revenue,  0);
        const exp  = this._groups.reduce((s, g) => s + g.expenses, 0);
        const pft  = rev - exp;
        const mgn  = rev > 0 ? (pft / rev) * 100 : -Infinity;
        return {
            revenueLabel : this._fmtCurrency(rev),
            expensesLabel: this._fmtCurrency(exp),
            profitLabel  : this._fmtProfit(pft),
            profitClass  : pft >= 0 ? 'con-profit_pos con-total-profit' : 'con-profit_neg con-total-profit',
            marginLabel  : this._fmtMargin(mgn),
        };
    }

    // ── Toggle expand/collapse ────────────────────────────────────────────────
    handleToggleGroup(event) {
        const id = event.currentTarget.dataset.id;
        this._groups = this._groups.map(g => {
            if (g.id !== id) return g;
            const expanded = !g.expanded;
            return {
                ...g,
                expanded,
                chevronIcon: expanded ? 'utility:chevrondown' : 'utility:chevronright',
            };
        });
    }

    // ── View switchers ────────────────────────────────────────────────────────
    handleTableView() {
        if (this._chart) { this._chart.destroy(); this._chart = null; }
        this.activeView = 'table';
    }

    handleChartView() {
        this.activeView = 'chart';
    }

    // ── Export ────────────────────────────────────────────────────────────────
    handleExport() {
        try {
            const header = ['Group', 'Revenue', 'Expenses', 'Profit', 'Margin %'];
            const rows   = this._groups.map(g => [
                `"${g.name}"`, g.revenue, g.expenses, g.profit,
                g.margin === -Infinity ? '-Infinity%' : g.margin.toFixed(1) + '%',
            ]);
            // Add children
            const allRows = [];
            this._groups.forEach(g => {
                allRows.push([`"${g.name}"`, g.revenue, g.expenses, g.profit,
                    g.margin === -Infinity ? '-Infinity%' : g.margin.toFixed(1) + '%']);
                g.children.forEach(c => {
                    allRows.push([`"  ${c.name}"`, c.revenue, c.expenses, c.profit,
                        c.margin === -Infinity ? '-Infinity%' : c.margin.toFixed(1) + '%']);
                });
            });
            const totRev = this._groups.reduce((s, g) => s + g.revenue, 0);
            const totExp = this._groups.reduce((s, g) => s + g.expenses, 0);
            const totPft = totRev - totExp;
            const totMgn = totRev > 0 ? (totPft / totRev * 100).toFixed(1) + '%' : '-Infinity%';
            allRows.push(['"Total"', totRev, totExp, totPft, totMgn]);

            const csv  = [header.join(','), ...allRows.map(r => r.join(','))].join('\n');
            const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
            const url  = URL.createObjectURL(blob);
            const a    = document.createElement('a');
            a.href = url; a.download = `Consolidation_${this._todayStamp()}.csv`;
            a.style.display = 'none';
            document.body.appendChild(a); a.click(); document.body.removeChild(a);
            URL.revokeObjectURL(url);
            this._fireToast('Consolidation exported', 'success');
        } catch (err) {
            this._fireToast('Export failed: ' + err.message, 'error');
        }
    }

    // ── Chart ─────────────────────────────────────────────────────────────────
    get chartLegend() {
        return [
            { id: 'rev', label: 'Revenue',  dotStyle: `background:#2563eb; width:12px; height:12px; border-radius:3px; display:inline-block;` },
            { id: 'exp', label: 'Expenses', dotStyle: `background:#f59e0b; width:12px; height:12px; border-radius:3px; display:inline-block;` },
            { id: 'pft', label: 'Profit',   dotStyle: `background:#10b981; width:12px; height:12px; border-radius:3px; display:inline-block;` },
        ];
    }

    _buildChart() {
        const canvas = this.refs.chartCanvas;
        if (!canvas) return;

        const labels = this._groups.map(g => g.name.split(' ')[0]);

        // eslint-disable-next-line no-undef
        this._chart = new Chart(canvas.getContext('2d'), {
            type: 'bar',
            data: {
                labels,
                datasets: [
                    {
                        label          : 'Revenue',
                        data           : this._groups.map(g => g.revenue / 1000),
                        backgroundColor: '#2563eb',
                        borderRadius   : 4,
                    },
                    {
                        label          : 'Expenses',
                        data           : this._groups.map(g => g.expenses / 1000),
                        backgroundColor: '#f59e0b',
                        borderRadius   : 4,
                    },
                    {
                        label          : 'Profit',
                        data           : this._groups.map(g => Math.max(0, g.profit) / 1000),
                        backgroundColor: '#10b981',
                        borderRadius   : 4,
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
                        bodyColor      : '#374151',
                        padding        : 12,
                        callbacks: {
                            label: ctx => ` ${ctx.dataset.label}: $${ctx.parsed.y.toLocaleString()}K`,
                        }
                    },
                },
                scales: {
                    x: { grid: { display: false }, ticks: { color: '#6b7280', font: { size: 12 } } },
                    y: {
                        grid : { color: 'rgba(0,0,0,0.06)' },
                        ticks: {
                            color   : '#6b7280',
                            font    : { size: 11 },
                            callback: v => `$${v}K`,
                        },
                        beginAtZero: true,
                    }
                },
            },
        });
    }

    // ── Formatters ────────────────────────────────────────────────────────────
    _fmtCurrency(val) {
        if (val === 0) return '$0';
        return '$' + val.toLocaleString();
    }

    _fmtProfit(val) {
        if (val >= 0) return '$' + val.toLocaleString();
        return '-$' + Math.abs(val).toLocaleString();
    }

    _fmtMargin(val) {
        if (!isFinite(val)) return '-Infinity%';
        return val.toFixed(1) + '%';
    }

    _todayStamp() {
        const d = new Date();
        return `${d.getFullYear()}${String(d.getMonth()+1).padStart(2,'0')}${String(d.getDate()).padStart(2,'0')}`;
    }

    _fireToast(message, type) {
        this.dispatchEvent(new CustomEvent('showtoast', {
            bubbles: true, composed: true,
            detail : { message, type }
        }));
    }

    disconnectedCallback() {
        if (this._chart) { this._chart.destroy(); this._chart = null; }
    }
}