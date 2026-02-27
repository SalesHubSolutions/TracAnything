import { LightningElement, api, track } from 'lwc';

export default class Fpadrivers extends LightningElement {

    // ─── @api Props received from parent ─────────────────────────────────────
    // costCenterCode is passed down from fpaBudgetDashboard so drivers are
    // always scoped to the currently selected cost centre.
    @api costCenterCode = '';
    @api costCenterName = '';
    @api fiscalYear     = 2027;

    // ─── Sub-tab state ────────────────────────────────────────────────────────
    @track activeDriverTab = 'revenue';

    get driverSubTabs() {
        return [
            { value: 'revenue', label: 'Revenue Drivers' },
            { value: 'cost',    label: 'Cost Drivers'    },
            { value: 'volume',  label: 'Volume Drivers'  },
            { value: 'hr',      label: 'HR Drivers'      },
        ].map(t => ({
            ...t,
            cssClass: t.value === this.activeDriverTab
                ? 'driver-subtab driver-subtab_active'
                : 'driver-subtab',
        }));
    }

    get activeDriverTabLabel() {
        const map = { revenue: 'Revenue', cost: 'Cost', volume: 'Volume', hr: 'HR' };
        return map[this.activeDriverTab] || '';
    }

    handleDriverSubTabChange(event) {
        this.activeDriverTab   = event.currentTarget.dataset.tab;
        this.showAddDriverForm = false;
    }

    // ─── Driver data ──────────────────────────────────────────────────────────
    @track allDrivers = [];
    _nextDriverId     = 1;

    connectedCallback() {
        this._seedDrivers();
    }

    _seedDrivers() {
        const seed = [
            // Revenue
            { tab: 'revenue', name: 'Program Fee per Participant',  source: 'Internal',   dataSource: 'Pricing Strategy',           currentValue: 450,    growthRate: 5,  inputValue: 450    },
            { tab: 'revenue', name: 'Donation per Donor',           source: 'Internal',   dataSource: 'Fundraising Analysis',       currentValue: 285,    growthRate: 3,  inputValue: 285    },
            { tab: 'revenue', name: 'Pipeline Opportunities Value', source: 'Salesforce', dataSource: 'Salesforce - Opportunities', currentValue: 125000, growthRate: 15, inputValue: 125000 },
            // Cost
            { tab: 'cost',    name: 'Avg Salary per FTE',           source: 'Internal',   dataSource: 'HR Compensation Plan',       currentValue: 62000,  growthRate: 4,  inputValue: 62000  },
            { tab: 'cost',    name: 'Program Supply Unit Cost',      source: 'Internal',   dataSource: 'Procurement Records',        currentValue: 42,     growthRate: 2,  inputValue: 42     },
            // Volume
            { tab: 'volume',  name: 'Participant Count',             source: 'Internal',   dataSource: 'Program Enrollment Data',    currentValue: 1200,   growthRate: 8,  inputValue: 1200   },
            { tab: 'volume',  name: 'Donor Count',                   source: 'Salesforce', dataSource: 'Salesforce - Contacts',      currentValue: 850,    growthRate: 6,  inputValue: 850    },
            // HR
            { tab: 'hr',      name: 'FTE Headcount',                 source: 'Internal',   dataSource: 'HR System',                  currentValue: 18,     growthRate: 10, inputValue: 18     },
            { tab: 'hr',      name: 'Volunteer Hours',               source: 'Internal',   dataSource: 'Volunteer Mgmt',             currentValue: 4200,   growthRate: 12, inputValue: 4200   },
        ];
        this.allDrivers = seed.map(d => this._buildRecord(d));
    }

    // Builds a full driver record with computed display fields
    _buildRecord(d) {
        const id = String(this._nextDriverId++);
        const growthNum = parseFloat(d.growthRate) || 0;
        return {
            id,
            tab                  : d.tab,
            name                 : d.name,
            source               : d.source,
            dataSource           : d.dataSource,
            currentValue         : d.currentValue,
            growthRate           : growthNum,
            inputValue           : d.inputValue,
            sourceBadgeClass     : d.source === 'Salesforce'
                                    ? 'driver-badge driver-badge_salesforce'
                                    : 'driver-badge driver-badge_internal',
            formattedCurrentValue: Number(d.currentValue).toLocaleString(),
            formattedGrowthRate  : growthNum >= 0 ? `+${growthNum}%` : `${growthNum}%`,
            growthClass          : growthNum >= 0
                                    ? 'driver-growth driver-growth_positive'
                                    : 'driver-growth driver-growth_negative',
        };
    }

    // ─── Filtered rows for the active sub-tab ────────────────────────────────
    get activeDriverRows() {
        return this.allDrivers.filter(d => d.tab === this.activeDriverTab);
    }

    get hasActiveDriverRows() {
        return this.activeDriverRows.length > 0;
    }

    // ─── Input Value change ───────────────────────────────────────────────────
    handleDriverInputChange(event) {
        const id    = event.target.dataset.id;
        const value = parseFloat(event.target.value) || 0;
        this.allDrivers = this.allDrivers.map(d =>
            d.id === id ? { ...d, inputValue: value } : d
        );

        // Notify parent that a driver value changed
        // Parent can react to this for KPI recalculation etc.
        this._fireDriversChanged();
    }

    // ─── Delete driver ────────────────────────────────────────────────────────
    handleDeleteDriver(event) {
        const id = event.currentTarget.dataset.id;
        this.allDrivers = this.allDrivers.filter(d => d.id !== id);
        this._fireToast('Driver removed', 'info');
        this._fireDriversChanged();
    }

    // ─── Add Driver form ──────────────────────────────────────────────────────
    @track showAddDriverForm = false;
    @track newDriver = {
        name: '', source: 'Internal', dataSource: '', currentValue: '', growthRate: ''
    };

    get driverSourceOptions() {
        return [
            { label: 'Internal',   value: 'Internal'   },
            { label: 'Salesforce', value: 'Salesforce' },
            { label: 'External',   value: 'External'   },
        ];
    }

    handleAddDriver() {
        this.showAddDriverForm = true;
        this.newDriver = { name: '', source: 'Internal', dataSource: '', currentValue: '', growthRate: '' };
    }

    handleCancelAddDriver() {
        this.showAddDriverForm = false;
    }

    handleNewDriverFieldChange(event) {
        const field = event.target.dataset.field;
        this.newDriver = { ...this.newDriver, [field]: event.target.value };
    }

    handleNewDriverSourceChange(event) {
        this.newDriver = { ...this.newDriver, source: event.detail.value };
    }

    handleSaveNewDriver() {
        if (!this.newDriver.name || !this.newDriver.name.trim()) {
            this._fireToast('Driver Name is required', 'error');
            return;
        }
        const record = {
            tab         : this.activeDriverTab,
            name        : this.newDriver.name.trim(),
            source      : this.newDriver.source,
            dataSource  : this.newDriver.dataSource || '—',
            currentValue: parseFloat(this.newDriver.currentValue) || 0,
            growthRate  : parseFloat(this.newDriver.growthRate)   || 0,
            inputValue  : parseFloat(this.newDriver.currentValue) || 0,
        };
        this.allDrivers      = [...this.allDrivers, this._buildRecord(record)];
        this.showAddDriverForm = false;
        this._fireToast(`Driver "${record.name}" added`, 'success');
        this._fireDriversChanged();
    }

    // ─── Import from Salesforce ───────────────────────────────────────────────
    handleImportFromSalesforce() {
        // Fire event to parent – parent could open a modal or call Apex
        this.dispatchEvent(new CustomEvent('importsalesforce', {
            bubbles   : true,
            composed  : true,
            detail    : { tab: this.activeDriverTab }
        }));
        this._fireToast('Import from Salesforce – coming soon', 'info');
    }

    // ─── Apply to Budget ──────────────────────────────────────────────────────
    handleApplyTobudget() {
        // Package up all drivers and fire to parent
        // Parent (fpaBudgetDashboard) can use these values to recalculate budget rows
        const payload = this.allDrivers.map(d => ({
            id          : d.id,
            tab         : d.tab,
            name        : d.name,
            source      : d.source,
            dataSource  : d.dataSource,
            currentValue: d.currentValue,
            growthRate  : d.growthRate,
            inputValue  : d.inputValue,
        }));
        this.dispatchEvent(new CustomEvent('applydrivers', {
            bubbles : true,
            composed: true,
            detail  : { drivers: payload }
        }));
        this._fireToast('Drivers applied to budget calculations', 'success');
    }

    // ─── Internal helpers ─────────────────────────────────────────────────────

    // Fires driverschanged event so parent stays in sync whenever data mutates
    _fireDriversChanged() {
        const payload = this.allDrivers.map(d => ({
            id: d.id, tab: d.tab, name: d.name,
            source: d.source, dataSource: d.dataSource,
            currentValue: d.currentValue, growthRate: d.growthRate,
            inputValue: d.inputValue,
        }));
        this.dispatchEvent(new CustomEvent('driverschanged', {
            bubbles : true,
            composed: true,
            detail  : { drivers: payload }
        }));
    }

    // Fires showtoast event so parent's toast renders (child has no toast UI)
    _fireToast(message, type) {
        this.dispatchEvent(new CustomEvent('showtoast', {
            bubbles : true,
            composed: true,
            detail  : { message, type }
        }));
    }
}