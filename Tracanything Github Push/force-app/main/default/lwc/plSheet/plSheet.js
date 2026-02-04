import { LightningElement, track, api } from 'lwc';
import { ShowToastEvent } from 'lightning/platformShowToastEvent';

export default class PlSheet extends LightningElement {

    @api height = 600;
    // Track data
    @track summaryData = {};
    @track driverData = [];
    @track plDetailData = [];
    @track scenarios = [];
    @track selectedScenarioId = 'scenario1';
    @track isLoading = false;
    @track error;
    @track editMode = false;
    @track expandedCategories = new Set();
    @track expandedSubcategories = new Set();

    // Period columns - matching Excel
    periodColumns = [
        { label: '2023 Actual', year: 2023, type: 'Actual', fieldPrefix: 'actual2023' },
        { label: '2024 Actual', year: 2024, type: 'Actual', fieldPrefix: 'actual2024' },
        { label: '2025 Budget', year: 2025, type: 'Budget', fieldPrefix: 'budget2025' }
    ];

    connectedCallback() {
        this.loadMockData();
    }

    // Load all mock data
    loadMockData() {
        this.isLoading = true;
        
        // Mock scenarios
        this.scenarios = [
            { label: 'Base Scenario', value: 'scenario1' },
            { label: 'Optimistic Scenario', value: 'scenario2' },
            { label: 'Conservative Scenario', value: 'scenario3' }
        ];
        
        // Mock summary data
        this.summaryData = {
            organizationName: '123-ABC Education',
            totalUnits: {
                actual2023: 193,
                actual2024: 197,
                actual2025: 327
            },
            totalRevenue: {
                actual2023: 2750000,
                actual2024: 2950000,
                actual2025: 4500000
            },
            totalCOS: {
                actual2023: 1100000,
                actual2024: 1180000,
                actual2025: 1800000
            },
            grossProfit: {
                actual2023: 1650000,
                actual2024: 1770000,
                actual2025: 2700000
            },
            totalExpense: {
                actual2023: 1200000,
                actual2024: 1300000,
                actual2025: 1950000
            },
            netProfit: {
                actual2023: 450000,
                actual2024: 470000,
                actual2025: 750000
            },
            depreciation: {
                actual2023: 85000,
                actual2024: 90000,
                actual2025: 120000
            },
            employmentExpense: {
                actual2023: 850000,
                actual2024: 920000,
                actual2025: 1350000
            }
        };
        
        // Mock driver data
        this.driverData = [
            {
                id: 'driver1',
                driverName: 'Student Enrollment',
                driverType: 'Revenue',
                ratePerUnit: 14250,
                quantity: 193,
                totalAmount: 2750250,
                glAccount: '4000 - Tuition Revenue',
                glav3: 'REV-001',
                isEditable: true
            },
            {
                id: 'driver2',
                driverName: 'Textbook Sales',
                driverType: 'Revenue',
                ratePerUnit: 450,
                quantity: 193,
                totalAmount: 86850,
                glAccount: '4100 - Materials Revenue',
                glav3: 'REV-002',
                isEditable: true
            },
            {
                id: 'driver3',
                driverName: 'Faculty Salaries',
                driverType: 'Expense',
                ratePerUnit: 75000,
                quantity: 12,
                totalAmount: 900000,
                glAccount: '9700 - Salaries',
                glav3: 'EXP-001',
                isEditable: true
            },
            {
                id: 'driver4',
                driverName: 'Facility Costs',
                driverType: 'Expense',
                ratePerUnit: 5000,
                quantity: 12,
                totalAmount: 60000,
                glAccount: '8200 - Rent',
                glav3: 'EXP-002',
                isEditable: true
            },
            {
                id: 'driver5',
                driverName: 'Course Materials',
                driverType: 'COS',
                ratePerUnit: 350,
                quantity: 193,
                totalAmount: 67550,
                glAccount: '5000 - Direct Materials',
                glav3: 'COS-001',
                isEditable: true
            }
        ];
        
        // Mock detailed P&L data
        const mockPLLines = [
            // Revenue
            { category: 'Revenue', subcategory: 'Tuition', glAccount: '4000 - Tuition Revenue', glav3: 'REV-001', actual2023: 2750000, actual2024: 2950000, budget2025: 4500000 },
            { category: 'Revenue', subcategory: 'Other Income', glAccount: '4100 - Materials Revenue', glav3: 'REV-002', actual2023: 50000, actual2024: 55000, budget2025: 85000 },
            
            // Cost of Sale
            { category: 'Cost of Sale', subcategory: 'Direct Materials', glAccount: '5000 - Direct Materials', glav3: 'COS-001', actual2023: 650000, actual2024: 680000, budget2025: 1050000 },
            { category: 'Cost of Sale', subcategory: 'Direct Labor', glAccount: '5100 - Direct Labor', glav3: 'COS-002', actual2023: 450000, actual2024: 500000, budget2025: 750000 },
            
            // Operating Expenses
            { category: 'Expense', subcategory: 'Personnel', glAccount: '9700 - Salaries', glav3: 'EXP-001', actual2023: 850000, actual2024: 920000, budget2025: 1350000 },
            { category: 'Expense', subcategory: 'Personnel', glAccount: '9710 - Benefits', glav3: 'EXP-002', actual2023: 170000, actual2024: 184000, budget2025: 270000 },
            { category: 'Expense', subcategory: 'Facilities', glAccount: '8200 - Rent', glav3: 'EXP-003', actual2023: 60000, actual2024: 65000, budget2025: 90000 },
            { category: 'Expense', subcategory: 'Facilities', glAccount: '8210 - Utilities', glav3: 'EXP-004', actual2023: 24000, actual2024: 26000, budget2025: 36000 },
            { category: 'Expense', subcategory: 'Admin', glAccount: '8500 - Office Supplies', glav3: 'EXP-005', actual2023: 15000, actual2024: 18000, budget2025: 25000 },
            { category: 'Expense', subcategory: 'Admin', glAccount: '8600 - Technology', glav3: 'EXP-006', actual2023: 45000, actual2024: 50000, budget2025: 75000 },
            { category: 'Expense', subcategory: 'Depreciation', glAccount: '9900 - Depreciation', glav3: 'EXP-007', actual2023: 85000, actual2024: 90000, budget2025: 120000 }
        ];
        
        this.plDetailData = this.processDetailData(mockPLLines);
        
        this.isLoading = false;
    }

    // Handle scenario change
    handleScenarioChange(event) {
        this.selectedScenarioId = event.detail.value;
        this.showToast('Info', `Switched to ${event.detail.value}`, 'info');
    }

    // Process detail data into hierarchical structure
    processDetailData(data) {
        const categoryMap = new Map();

        data.forEach(line => {
            const category = line.category || 'Uncategorized';
            const subcategory = line.subcategory || 'General';
            const glAccount = line.glAccount || 'Unknown';

            // Initialize category
            if (!categoryMap.has(category)) {
                categoryMap.set(category, {
                    name: category,
                    type: 'category',
                    isExpanded: this.expandedCategories.has(category),
                    subcategories: new Map(),
                    totals: { actual2023: 0, actual2024: 0, budget2025: 0 }
                });
            }

            const cat = categoryMap.get(category);

            // Initialize subcategory
            if (!cat.subcategories.has(subcategory)) {
                cat.subcategories.set(subcategory, {
                    name: subcategory,
                    type: 'subcategory',
                    isExpanded: this.expandedSubcategories.has(`${category}|${subcategory}`),
                    glAccounts: new Map(),
                    totals: { actual2023: 0, actual2024: 0, budget2025: 0 }
                });
            }

            const subcat = cat.subcategories.get(subcategory);

            // Initialize GL Account
            if (!subcat.glAccounts.has(glAccount)) {
                subcat.glAccounts.set(glAccount, {
                    name: glAccount,
                    type: 'glaccount',
                    glav3: line.glav3 || '',
                    amounts: { actual2023: 0, actual2024: 0, budget2025: 0 }
                });
            }

            const gl = subcat.glAccounts.get(glAccount);

            // Add amounts
            gl.amounts.actual2023 += line.actual2023 || 0;
            gl.amounts.actual2024 += line.actual2024 || 0;
            gl.amounts.budget2025 += line.budget2025 || 0;

            subcat.totals.actual2023 += line.actual2023 || 0;
            subcat.totals.actual2024 += line.actual2024 || 0;
            subcat.totals.budget2025 += line.budget2025 || 0;

            cat.totals.actual2023 += line.actual2023 || 0;
            cat.totals.actual2024 += line.actual2024 || 0;
            cat.totals.budget2025 += line.budget2025 || 0;
        });

        // Convert maps to arrays for display
        const result = [];
        categoryMap.forEach(category => {
            const catRow = {
                id: `cat_${category.name}`,
                name: category.name,
                type: 'category',
                level: 0,
                isExpanded: category.isExpanded,
                hasChildren: category.subcategories.size > 0,
                chevronIcon: category.isExpanded ? 'utility:chevrondown' : 'utility:chevronright',
                ...category.totals
            };
            result.push(catRow);

            if (category.isExpanded) {
                category.subcategories.forEach(subcategory => {
                    const subRow = {
                        id: `sub_${category.name}_${subcategory.name}`,
                        name: subcategory.name,
                        type: 'subcategory',
                        level: 1,
                        isExpanded: subcategory.isExpanded,
                        hasChildren: subcategory.glAccounts.size > 0,
                        chevronIcon: subcategory.isExpanded ? 'utility:chevrondown' : 'utility:chevronright',
                        ...subcategory.totals
                    };
                    result.push(subRow);

                    if (subcategory.isExpanded) {
                        subcategory.glAccounts.forEach(gl => {
                            const glRow = {
                                id: `gl_${category.name}_${subcategory.name}_${gl.name}`,
                                name: gl.name,
                                type: 'glaccount',
                                level: 2,
                                isExpanded: false,
                                hasChildren: false,
                                chevronIcon: '',
                                glav3: gl.glav3,
                                ...gl.amounts
                            };
                            result.push(glRow);
                        });
                    }
                });
            }
        });

        return result;
    }

    // Toggle category/subcategory expansion
    handleRowToggle(event) {
        const rowId = event.currentTarget.dataset.rowId;
        const row = this.plDetailData.find(r => r.id === rowId);

        if (!row || !row.hasChildren) return;

        if (row.type === 'category') {
            if (this.expandedCategories.has(row.name)) {
                this.expandedCategories.delete(row.name);
            } else {
                this.expandedCategories.add(row.name);
            }
        } else if (row.type === 'subcategory') {
            const key = `${row.id.split('_')[1]}|${row.name}`;
            if (this.expandedSubcategories.has(key)) {
                this.expandedSubcategories.delete(key);
            } else {
                this.expandedSubcategories.add(key);
            }
        }

        // Reload to apply expansion state
        this.loadMockData();
    }

    // Handle driver edit
    handleDriverEdit(event) {
        const driverId = event.currentTarget.dataset.driverId;
        const field = event.currentTarget.dataset.field;
        const value = parseFloat(event.detail.value) || 0;

        // Update driver data
        this.driverData = this.driverData.map(driver => {
            if (driver.id === driverId) {
                driver[field] = value;
                driver.totalAmount = driver.ratePerUnit * driver.quantity;
            }
            return driver;
        });
    }

    // Save driver changes
    handleDriverSave(event) {
        const driverId = event.currentTarget.dataset.driverId;
        const driver = this.driverData.find(d => d.id === driverId);

        if (!driver) return;

        this.showToast('Success', `Driver "${driver.driverName}" updated successfully`, 'success');
    }

    // Export to Excel (mock)
    handleExport() {
        this.showToast('Info', 'Export functionality - Static UI version', 'info');
    }

    // Refresh all data
    handleRefresh() {
        this.loadMockData();
        this.showToast('Success', 'Data refreshed', 'success');
    }

    // Toggle edit mode
    handleEditMode() {
        this.editMode = !this.editMode;
        this.showToast('Info', this.editMode ? 'Edit mode enabled' : 'View mode enabled', 'info');
    }

    // Show toast
    showToast(title, message, variant) {
        const event = new ShowToastEvent({
            title: title,
            message: message,
            variant: variant
        });
        this.dispatchEvent(event);
    }

    // Computed properties
    get hasData() {
        return this.plDetailData && this.plDetailData.length > 0;
    }

    get scenarioOptions() {
        return this.scenarios;
    }

    get editModeLabel() {
    return this.editMode ? 'View Mode' : 'Edit Mode';
}

}