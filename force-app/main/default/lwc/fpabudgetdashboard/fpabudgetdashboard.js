import { LightningElement, track } from 'lwc';
import saveBudget from '@salesforce/apex/Fpabudgetcontroller.saveBudget';

export default class FpaBudgetDashboard extends LightningElement {

    FISCAL_YEAR    = 2027;
    VERSION_NUMBER = 1;
    VERSION_TYPE   = 'Working';
    DEPARTMENT     = 'Ministry';

    get budgetId() {
        return `BUD-${this.selectedCostCenterCode}-${this.selectedPeriod.toUpperCase()}-${this.FISCAL_YEAR}`;
    }

    get budgetName() {
        return `${this.selectedCostCenterName} \u2013 ${this.selectedPeriod} Budget FY${this.FISCAL_YEAR}`;
    }

    // ─── Period Combobox ──────────────────────────────────────────────────────
    @track selectedPeriod = 'Monthly';

    get periodOptions() {
        return [
            { label: 'Monthly',   value: 'Monthly'   },
            { label: 'Quarterly', value: 'Quarterly' },
            { label: 'Annual',    value: 'Annual'    },
        ];
    }

    get periodColumns() {
        switch (this.selectedPeriod) {
            case 'Quarterly': return ['Q1', 'Q2', 'Q3', 'Q4'];
            case 'Annual':    return [`FY ${this.FISCAL_YEAR}`];
            default:          return ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
        }
    }

    handlePeriodChange(event) {
        this.selectedPeriod = event.detail.value;
        this.budgetRows = this.budgetRows.map(row => {
            const newMV = this.periodColumns.map(col => {
                const existing = row.monthlyValues.find(mv => mv.month === col);
                return { month: col, value: existing ? existing.value : '' };
            });
            return { ...row, monthlyValues: newMV, total: this.calcRowTotal(newMV) };
        });
        this.showToastMessage(`Period changed to ${this.selectedPeriod}`, 'info');
    }

    // ─── Cost Center Master Data ──────────────────────────────────────────────
    costCenterData = [
        { code: 'CC001', label: 'Youth Ministry',     type: 'Ministry',  subType1: 'Community Programs', subType2: 'Youth'     },
        { code: 'CC002', label: 'Adult Ministry',     type: 'Ministry',  subType1: 'Community Programs', subType2: 'Adult'     },
        { code: 'CC003', label: 'Finance & Admin',    type: 'Corporate', subType1: 'Administration',     subType2: 'Finance'   },
        { code: 'CC004', label: 'Marketing & Comms',  type: 'Corporate', subType1: 'Communications',     subType2: 'Digital'   },
        { code: 'CC005', label: 'Community Outreach', type: 'Ministry',  subType1: 'Outreach Programs',  subType2: 'Community' },
        { code: 'CC006', label: 'Senior Ministry',    type: 'Ministry',  subType1: 'Pastoral Care',      subType2: 'Seniors'   },
    ];

    @track selectedCostCenter     = 'CC001';
    @track selectedCostCenterCode = 'CC001';
    @track selectedCostCenterName = 'Youth Ministry';
    @track selectedMinistryType   = 'Ministry';
    @track selectedSubType1       = 'Community Programs';
    @track selectedSubType2       = 'Youth';

    get costCenterOptions() {
        return this.costCenterData.map(cc => ({
            label: `${cc.code}  ${cc.label}  ${cc.type}`,
            value: cc.code,
        }));
    }

    handleCostCenterChange(event) {
        const code     = event.detail.value;
        const selected = this.costCenterData.find(cc => cc.code === code);
        if (!selected) return;
        this.selectedCostCenter     = selected.code;
        this.selectedCostCenterCode = selected.code;
        this.selectedCostCenterName = selected.label;
        this.selectedMinistryType   = selected.type;
        this.selectedSubType1       = selected.subType1;
        this.selectedSubType2       = selected.subType2;
        this.showToastMessage(`${selected.code} - ${selected.label} (${selected.type})`, 'info');
    }

    // ─── KPI Cards ────────────────────────────────────────────────────────────
    kpiCards = [
        { id: 'budget', label: 'Total Budget FY27',  value: '$1.2M',  change: '4.5%',  icon: 'utility:moneybag'    },
        { id: 'profit', label: 'Projected Profit',   value: '$2.56M', change: '8.3%',  icon: 'utility:trending_up' },
        { id: 'opex',   label: 'Operating Expenses', value: '$3.64M', change: '12.2%', icon: 'utility:receipt'     },
        { id: 'margin', label: 'Profit Margin',      value: '4.0',    change: '16.7%', icon: 'utility:clock'       },
    ];

    // ─── Budget Rows ──────────────────────────────────────────────────────────
    @track budgetRows = [];
    @track isSaving   = false;

    connectedCallback() {
        this.initBudgetRows();
    }

    initBudgetRows() {
        const raw = [
            { glCode: '4000', accountName: 'Program Revenue',     category: 'Community Programs', lineType: 'Revenue', fy24: '$450,000', fy25: '$495,000' },
            { glCode: '4100', accountName: 'Donation Revenue',    category: 'Fundraising',        lineType: 'Revenue', fy24: '$320,000', fy25: '$352,000' },
            { glCode: '5000', accountName: 'Salaries & Wages',    category: 'Personnel',          lineType: 'Expense', fy24: '$280,000', fy25: '$294,000' },
            { glCode: '5100', accountName: 'Benefits & On-costs', category: 'Personnel',          lineType: 'Expense', fy24: '$70,000',  fy25: '$73,500'  },
            { glCode: '6000', accountName: 'Program Supplies',    category: 'Operations',         lineType: 'Expense', fy24: '$85,000',  fy25: '$89,250'  },
            { glCode: '6100', accountName: 'Facilities & Rent',   category: 'Operations',         lineType: 'Expense', fy24: '$120,000', fy25: '$126,000' },
            { glCode: '6500', accountName: 'Marketing & Events',  category: 'Marketing',          lineType: 'Expense', fy24: '$45,000',  fy25: '$49,500'  },
            { glCode: '7100', accountName: 'IT & Software',       category: 'Technology',         lineType: 'Expense', fy24: '$35,000',  fy25: '$38,500'  },
            { glCode: '7200', accountName: 'Training & Dev',      category: 'Personnel',          lineType: 'Expense', fy24: '$18,000',  fy25: '$19,800'  },
            { glCode: '8000', accountName: 'Depreciation',        category: 'Non-Cash',           lineType: 'Expense', fy24: '$22,000',  fy25: '$22,000'  },
        ];
        this.budgetRows = raw.map(r => {
            const monthlyValues = this.periodColumns.map(m => ({ month: m, value: '' }));
            return { ...r, fy24Actual: r.fy24, fy25Actual: r.fy25, monthlyValues, total: '-' };
        });
    }

    calcRowTotal(monthlyValues) {
        const sum = monthlyValues.reduce((acc, mv) => {
            const num = parseFloat((mv.value || '').toString().replace(/[$,]/g, '').trim());
            return acc + (isNaN(num) ? 0 : num);
        }, 0);
        return sum > 0 ? '$' + sum.toLocaleString() : '-';
    }

    handleCellChange(event) {
        const glCode = event.target.dataset.glcode;
        const month  = event.target.dataset.month;
        const value  = event.target.value;
        this.budgetRows = this.budgetRows.map(row => {
            if (row.glCode !== glCode) return row;
            const updatedMV = row.monthlyValues.map(mv =>
                mv.month === month ? { ...mv, value } : mv
            );
            return { ...row, monthlyValues: updatedMV, total: this.calcRowTotal(updatedMV) };
        });
    }

    applyTrend(event) {
        const glCode  = event.currentTarget.dataset.id;
        const numCols = this.periodColumns.length;
        this.budgetRows = this.budgetRows.map(row => {
            if (row.glCode !== glCode) return row;
            const fy25Num   = parseFloat(row.fy25Actual.replace(/[$,]/g, '')) || 0;
            const perPeriod = Math.round(fy25Num / numCols);
            const formatted = perPeriod > 0 ? '$' + perPeriod.toLocaleString() : '';
            const updatedMV = row.monthlyValues.map(mv => ({ ...mv, value: formatted }));
            return { ...row, monthlyValues: updatedMV, total: this.calcRowTotal(updatedMV) };
        });
        this.showToastMessage('Trend applied - values filled for all periods', 'success');
    }

    openCalculator() {
        this.showToastMessage('Calculator - coming soon', 'info');
    }

    handleImportExcel(event) {
        const file = event.target.files[0];
        if (!file) return;
        if (!/\.(xlsx|xls|csv)$/i.test(file.name)) {
            this.showToastMessage('Please upload a valid .xlsx, .xls or .csv file.', 'error');
            event.target.value = '';
            return;
        }
        const reader = new FileReader();
        if (/\.csv$/i.test(file.name)) {
            reader.onload = (e) => {
                try   { this.parseCSV(e.target.result, file.name); }
                catch (err) { this.showToastMessage('CSV read error: ' + err.message, 'error'); }
            };
            reader.readAsText(file);
        } else {
            this.showToastMessage(`"${file.name}" received. Add SheetJS static resource for full XLSX parsing.`, 'info');
        }
        event.target.value = '';
    }

    parseCSV(text, filename) {
        const lines = text.trim().split('\n');
        if (lines.length < 2) { this.showToastMessage('CSV is empty or invalid.', 'error'); return; }
        const updatedRows = this.budgetRows.map(r => ({ ...r, monthlyValues: [...r.monthlyValues] }));
        for (let i = 1; i < lines.length; i++) {
            const cols   = lines[i].split(',').map(c => c.trim().replace(/^"|"$/g, ''));
            const glCode = cols[0];
            const idx    = updatedRows.findIndex(r => r.glCode === glCode);
            if (idx === -1) continue;
            if (cols[3]) updatedRows[idx] = { ...updatedRows[idx], fy24Actual: cols[3] };
            if (cols[4]) updatedRows[idx] = { ...updatedRows[idx], fy25Actual: cols[4] };
            const newMV = updatedRows[idx].monthlyValues.map((mv, mIdx) => {
                const v = cols[5 + mIdx];
                return v !== undefined && v !== '' ? { ...mv, value: v } : mv;
            });
            updatedRows[idx] = { ...updatedRows[idx], monthlyValues: newMV, total: this.calcRowTotal(newMV) };
        }
        this.budgetRows = updatedRows;
        this.showToastMessage(`"${filename}" imported - ${lines.length - 1} rows processed.`, 'success');
    }

    exportData() {
        this._downloadCSV(
            `FPA_Budget_${this.selectedCostCenterName.replace(/\s+/g, '_')}_${this.selectedPeriod}_${this._todayStamp()}.csv`
        );
    }

    _todayStamp() {
        const d = new Date();
        return `${d.getFullYear()}${String(d.getMonth() + 1).padStart(2, '0')}${String(d.getDate()).padStart(2, '0')}`;
    }

    _downloadCSV(filename) {
        try {
            const header   = ['GL Code', 'Account Name', 'Category', 'FY24 Actual', 'FY25 Actual', ...this.periodColumns, 'Total'];
            const dataRows = this.budgetRows.map(row => [
                row.glCode, `"${row.accountName}"`, `"${row.category}"`,
                row.fy24Actual, row.fy25Actual,
                ...row.monthlyValues.map(mv => mv.value || ''),
                row.total,
            ]);
            const csv  = [header.join(','), ...dataRows.map(r => r.join(','))].join('\n');
            const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
            const url  = URL.createObjectURL(blob);
            const a    = document.createElement('a');
            a.href = url; a.download = filename; a.style.display = 'none';
            document.body.appendChild(a); a.click(); document.body.removeChild(a);
            URL.revokeObjectURL(url);
            this.showToastMessage(`Exported as "${filename}"`, 'success');
        } catch (err) {
            this.showToastMessage('Export failed: ' + err.message, 'error');
        }
    }

    saveChanges() {
        if (this.isSaving) return;
        this.isSaving = true;
        const lineItems = this.budgetRows.map(row => ({
            glCode        : row.glCode,
            accountName   : row.accountName,
            category      : row.category,
            lineType      : row.lineType,
            fy24Actual    : row.fy24Actual,
            fy25Actual    : row.fy25Actual,
            costCenterCode: this.selectedCostCenterCode,
            period        : this.selectedPeriod,
            total         : row.total,
            periodValues  : row.monthlyValues.map(mv => ({ period: mv.month, value: mv.value || '' }))
        }));
        const requestPayload = {
            budgetId      : this.budgetId,
            budgetName    : this.budgetName,
            budgetPeriod  : this.selectedPeriod,
            fiscalYear    : this.FISCAL_YEAR,
            department    : this.DEPARTMENT,
            status        : 'Active',
            costCenterCode: this.selectedCostCenterCode,
            versionNumber : this.VERSION_NUMBER,
            versionType   : this.VERSION_TYPE,
            lineItems
        };
        saveBudget({ requestJson: JSON.stringify(requestPayload) })
            .then(savedBudgetId => {
                this.isSaving = false;
                this.showToastMessage(`Budget saved successfully! (${this.budgetName})`, 'success');
                this._savedBudgetSfId = savedBudgetId;
            })
            .catch(error => {
                this.isSaving = false;
                const msg = (error && error.body && error.body.message)
                    ? error.body.message : 'Save failed \u2013 please try again.';
                this.showToastMessage(msg, 'error');
            });
    }

    // ══════════════════════════════════════════════════════════════════════════
    //  CHILD COMPONENT EVENT HANDLERS  (fpaDrivers → fpaBudgetDashboard)
    // ══════════════════════════════════════════════════════════════════════════

    /**
     * onshowtoast – child fires this when it needs to show a toast.
     * The parent owns the single toast UI, so the child delegates up.
     */
    handleChildToast(event) {
        const { message, type } = event.detail;
        this.showToastMessage(message, type);
    }

    /**
     * onapplydrivers – child fires this when user clicks "Apply to Budget".
     * event.detail.drivers = array of all driver records across all sub-tabs.
     *
     * Example usage: recalculate revenue rows using driver input values.
     * Here we log them and show a toast; extend as needed.
     */
    handleApplyDrivers(event) {
        const drivers = event.detail.drivers || [];
        // Example: find revenue drivers and update matching budget rows
        const revenueDrivers = drivers.filter(d => d.tab === 'revenue');
        if (revenueDrivers.length) {
            // Future: map driver inputValues back onto specific GL rows
            // e.g. revenueDrivers.forEach(d => { ... update budgetRows ... });
            console.log('Drivers applied to budget:', JSON.stringify(revenueDrivers));
        }
        this.showToastMessage('Drivers applied to budget calculations', 'success');
    }

    /**
     * ondriverschanged – fires whenever any driver mutates (add/edit/delete).
     * Useful if parent needs to keep a live copy of drivers for save payloads.
     */
    handleDriversChanged(event) {
        // Store latest snapshot for reference (e.g. include in save payload)
        this._latestDrivers = event.detail.drivers || [];
    }

    /**
     * onimportsalesforce – child fires this when user clicks "Import from Salesforce".
     * Parent can open a lookup modal, call Apex, etc.
     */
    handleImportSalesforce(event) {
        const { tab } = event.detail;
        console.log('Import from Salesforce requested for tab:', tab);
        // TODO: Open a record picker / call Apex to pull Salesforce data
        this.showToastMessage(`Import from Salesforce for ${tab} – coming soon`, 'info');
    }

    // ─── Toast ────────────────────────────────────────────────────────────────
    @track showToast    = false;
    @track toastMessage = '';
    @track toastType    = 'success';

    get toastIcon() {
        const map = { success: 'utility:success', error: 'utility:error', info: 'utility:info' };
        return map[this.toastType] || 'utility:success';
    }

    get toastStyle() {
        const bg = { success: '#2e7d32', error: '#c62828', info: '#1565c0' };
        return `background:${bg[this.toastType] || '#2e7d32'};
                position:fixed; bottom:30px; right:30px; z-index:9999;
                min-width:280px; max-width:400px; border-radius:8px;
                padding:14px 18px; box-shadow:0 4px 20px rgba(0,0,0,0.2);`;
    }

    showToastMessage(message, type) {
        this.toastMessage = message;
        this.toastType    = type;
        this.showToast    = true;
        // eslint-disable-next-line @lwc/lwc/no-async-operation
        setTimeout(() => { this.showToast = false; }, 3500);
    }
}