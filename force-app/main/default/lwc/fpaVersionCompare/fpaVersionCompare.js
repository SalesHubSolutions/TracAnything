import { LightningElement, api} from 'lwc';

export default class FpaVersionCompare extends LightningElement {

    @api costCenterCode = '';
    @api costCenterName = '';
    @api fiscalYear     = 2027;

    // ── Version labels ────────────────────────────────────────────────────────
    versionA = { label: 'v1 - Initial Draft', shortLabel: 'v1' };
    versionB = { label: 'v3 - Final Budget',  shortLabel: 'v3' };

    // ── Raw GL data: { glCode, glName, v1, v2, v3 } ──────────────────────────
    _glData = [
        { id: '1', glCode: '4000', glName: 'Program Revenue',     v1: 520000, v2: 540000, v3: 562500 },
        { id: '2', glCode: '4100', glName: 'Donation Revenue',    v1: 350000, v2: 365000, v3: 380800 },
        { id: '3', glCode: '5000', glName: 'Salaries & Wages',    v1: 310000, v2: 320000, v3: 336000 },
        { id: '4', glCode: '5100', glName: 'Benefits & On-costs', v1:  77500, v2:  80000, v3:  84000 },
        { id: '5', glCode: '6000', glName: 'Program Supplies',    v1:  95000, v2:  98000, v3: 101000 },
    ];

    // ── KPI totals ────────────────────────────────────────────────────────────
    get _v1Total() { return this._glData.reduce((s, r) => s + r.v1, 0); }
    get _v3Total() { return this._glData.reduce((s, r) => s + r.v3, 0); }
    get _totalChange() { return this._v3Total - this._v1Total; }
    get _totalChangePct() {
        return this._v1Total > 0 ? (this._totalChange / this._v1Total) * 100 : 0;
    }

    get versionATotalLabel() { return this._fmtCurrency(this._v1Total); }
    get versionBTotalLabel() { return this._fmtCurrency(this._v3Total); }
    get totalChangeLabel()   {
        const ch = this._totalChange;
        return (ch >= 0 ? '+' : '') + this._fmtCurrency(ch);
    }
    get totalChangePctLabel() {
        return (this._totalChangePct >= 0 ? '+' : '') + this._totalChangePct.toFixed(1) + '%';
    }

    // ── Table rows ─────────────────────────────────────────────────────────────
    get tableRows() {
        return this._glData.map(r => {
            const change    = r.v3 - r.v1;
            const changePct = r.v1 > 0 ? (change / r.v1) * 100 : 0;
            return {
                id         : r.id,
                glLabel    : `${r.glCode} - ${r.glName}`,
                v1Label    : this._fmtCurrency(r.v1),
                v2Label    : this._fmtCurrency(r.v2),
                v3Label    : this._fmtCurrency(r.v3),
                changeLabel: (change >= 0 ? '+' : '') + this._fmtCurrency(change),
                pctLabel   : (changePct >= 0 ? '+' : '') + changePct.toFixed(1) + '%',
            };
        });
    }

    // ── Key Changes Summary bullets ───────────────────────────────────────────
    keySummaryPoints = [
        { id: '1', text: 'Revenue increased by 8.5% based on updated donor projections from Salesforce' },
        { id: '2', text: 'Salary budget adjusted for 2 new FTE positions approved in v2' },
        { id: '3', text: 'Benefits aligned with updated on-cost percentages (25% \u2192 25%)' },
        { id: '4', text: 'Program supplies budget increased to support higher participant volumes' },
    ];

    // ── Formatters ────────────────────────────────────────────────────────────
    _fmtCurrency(val) {
        if (val < 0) return '-$' + Math.abs(val).toLocaleString();
        return '$' + val.toLocaleString();
    }
}