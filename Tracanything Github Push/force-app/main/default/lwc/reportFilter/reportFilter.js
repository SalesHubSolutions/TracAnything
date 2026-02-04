import { LightningElement, track } from 'lwc';
import { ShowToastEvent } from 'lightning/platformShowToastEvent';
import getBudgets from '@salesforce/apex/BudgetController.getBudgets';
import getBudgetLines from '@salesforce/apex/BudgetController.getBudgetLines';
import getCostCenters from '@salesforce/apex/BudgetController.getCostCenters';
import getGLAccounts from '@salesforce/apex/BudgetController.getGLAccounts';
import finalizeBudgetVersion from '@salesforce/apex/BudgetController.finalizeBudgetVersion';
import getDepartmentOptions from '@salesforce/apex/BudgetController.getDepartmentOptions';
import getGLVariables from '@salesforce/apex/BudgetController.getGLVariables';

export default class DynamicReportFilter extends LightningElement {
    // Filter values
    @track selectedBudgetId = '';
    @track numberOfMonths = '';
    @track startingDate = '';
    @track endingDate = '';
    @track selectedCostCenter = '';
    @track subType1 = '';
    @track subType2 = '';
    @track selectedGLAccount = '';
    @track driverType = '';
    @track driverValue = '';
    @track viewMode = 'Monthly';
    @track showTable = false;
    @track isLoading = false;

    // Store each report as a separate table
    @track reportTables = [];

    // Report counter
    reportCounter = 0;

    @track DepartmentOptions = [];
    selectedDepartment = '';

    // Gl Account Variable
    @track viewVariable1Options = [{ label: 'All', value: '' }];
    @track viewVariable2Options = [{ label: 'All', value: '' }];

    glVariable1 = '';
    glVariable2 = '';

    // Options for dropdowns
    @track budgetOptions = [];
    @track costCenterOptions = [];
    @track subType1Options = [];
    @track subType2Options = [];
    @track glAccountOptions = [];
    @track viewModeOptions = [
        { label: 'Monthly', value: 'Monthly' },
        { label: 'Quarterly', value: 'Quarterly' },
        { label: 'Annually', value: 'Annually' }
    ];
    @track driverTypeOptions = [
        { label: 'Headcount', value: 'Headcount' },
        { label: 'Volume', value: 'Volume' },
        { label: 'Growth Rate', value: 'Growth Rate' },
        { label: 'Inflation Rate', value: 'Inflation Rate' },
        { label: 'Currency Rate', value: 'Currency Rate' },
        { label: 'Custom', value: 'Custom' }
    ];

    // Budget data
    @track budgetLineItems = [];
    @track allCostCenters = [];
    @track allGLAccounts = [];

    draftValues = [];
    

    connectedCallback() {
        this.loadInitialData();
        this.loadDepartments();
    }

    async loadInitialData() {
        try {
            this.isLoading = true;

            // Load budgets
            await this.loadBudgets();

            // Load cost centers
            const costCenters = await getCostCenters();
            this.allCostCenters = costCenters;
            this.costCenterOptions = [
                { label: 'All Cost Centers', value: '' },
                ...costCenters.map(cc => ({
                    label: cc.SalesHub__Cost_Center_Name__c || cc.Name,
                    value: cc.Id
                }))
            ];

            // Initialize SubType options with all values
            this.updateSubTypeOptions();

            // Load GL accounts
            const glAccounts = await getGLAccounts();
            this.allGLAccounts = glAccounts;
            this.glAccountOptions = [
                { label: 'All GL Accounts', value: '' },
                ...glAccounts.map(gl => ({
                    label: gl.SalesHub__GL_Name__c ? `${gl.Name} - ${gl.SalesHub__GL_Name__c}` : gl.Name,
                    value: gl.Id
                }))
            ];

        } catch (error) {
            console.error('Error loading initial data:', error);
            this.showToast('Error', 'Failed to load initial data: ' + (error.body?.message || error.message), 'error');
        } finally {
            this.isLoading = false;
        }
    }

    async loadBudgets() {
        try {
            const budgets = await getBudgets();
            this.budgetOptions = budgets.map(b => ({
                label: b.SalesHub__Budget_Name__c,
                value: b.Id
            }));
        } catch (error) {
            console.error('Error loading budgets:', error);
            this.showToast('Error', 'Failed to load budgets: ' + (error.body?.message || error.message), 'error');
        }
    }

    updateSubTypeOptions(selectedCostCenterId = null) {
        let filteredCostCenters = [...this.allCostCenters];

        if (selectedCostCenterId) {
            const selectedCC = this.allCostCenters.find(cc => cc.Id === selectedCostCenterId);

            if (selectedCC) {
                const subType1Set = new Set();
                const subType2Set = new Set();

                if (selectedCC.SalesHub__SubType_1__c) {
                    subType1Set.add(selectedCC.SalesHub__SubType_1__c);
                }
                if (selectedCC.SalesHub__SubType_2__c) {
                    subType2Set.add(selectedCC.SalesHub__SubType_2__c);
                }

                this.subType1Options = [
                    { label: 'All', value: '' },
                    ...Array.from(subType1Set).map(st => ({ label: st, value: st }))
                ];

                this.subType2Options = [
                    { label: 'All', value: '' },
                    ...Array.from(subType2Set).map(st => ({ label: st, value: st }))
                ];

                if (this.subType1 && !subType1Set.has(this.subType1)) {
                    this.subType1 = '';
                }
                if (this.subType2 && !subType2Set.has(this.subType2)) {
                    this.subType2 = '';
                }
            }
        } else {
            const subType1Set = new Set();
            const subType2Set = new Set();

            filteredCostCenters.forEach(cc => {
                if (cc.SalesHub__SubType_1__c) {
                    subType1Set.add(cc.SalesHub__SubType_1__c);
                }
                if (cc.SalesHub__SubType_2__c) {
                    subType2Set.add(cc.SalesHub__SubType_2__c);
                }
            });

            this.subType1Options = [
                { label: 'All', value: '' },
                ...Array.from(subType1Set).map(st => ({ label: st, value: st }))
            ];

            this.subType2Options = [
                { label: 'All', value: '' },
                ...Array.from(subType2Set).map(st => ({ label: st, value: st }))
            ];
        }
    }

    // Event handlers
    handleBudgetChange(event) {
        this.selectedBudgetId = event.detail.value;
        this.budgetLineItems = [];

        if (this.selectedBudgetId) {
            this.loadBudgetLinesForBudget();
        }
    }

    async loadBudgetLinesForBudget() {
        try {
            this.isLoading = true;
            const lines = await getBudgetLines({
                budgetId: this.selectedBudgetId,
                groupBy: ''
            });

            console.log('Loaded budget lines:', JSON.stringify(lines));
            console.log('Total lines loaded:', lines.length);

            this.budgetLineItems = lines;

            if (lines.length === 0) {
                this.showToast('Warning', 'No budget line items found for this budget', 'warning');
            }
        } catch (error) {
            console.error('Error loading budget lines:', error);
            this.showToast('Error', 'Failed to load budget lines: ' + (error.body?.message || error.message), 'error');
        } finally {
            this.isLoading = false;
        }
    }

    loadDepartments() {
        getDepartmentOptions()
            .then(result => {
                this.DepartmentOptions = [
                    { label: 'All Departments', value: '' },
                    ...result
                ];
            })
            .catch(error => {
                console.error('Error fetching departments', error);
            });
    }

    handleDepartmentChange(event) {
        this.selectedDepartment = event.detail.value;
        console.log('Selected Department:', this.selectedDepartment);
    }

     // Gl Account 
    handleGLAccountChange(event) {
        this.selectedGLAccount = event.detail.value;
        console.log('select gl account', this.selectedGLAccount);
        this.loadGLVariables();
    }
    handleVariableChange(event) {
        this.glVariable1 = event.detail.value;
        console.log('Selected GL Variable 1:', this.glVariable1);
    }
    handleVariableSecondChange(event) {
        this.glVariable2 = event.detail.value;
        console.log('Selected GL Variable 2:', this.glVariable2);
    }


    handleNumberOfMonthsChange(event) {
        this.numberOfMonths = event.target.value;
        this.calculateEndingDate();
    }

    handleStartDateChange(event) {
        this.startingDate = event.target.value;
        this.calculateEndingDate();
    }

    calculateEndingDate() {
        if (this.startingDate && this.numberOfMonths) {
            const startDate = new Date(this.startingDate);
            const endDate = new Date(startDate);
            endDate.setMonth(endDate.getMonth() + parseInt(this.numberOfMonths));
            endDate.setDate(endDate.getDate() - 1);

            this.endingDate = endDate.toISOString().split('T')[0];
        }
    }

    handleCostCenterChange(event) {
        this.selectedCostCenter = event.detail.value;

        if (this.selectedCostCenter) {
            this.updateSubTypeOptions(this.selectedCostCenter);
        } else {
            this.updateSubTypeOptions();
        }
    }

    handleSubType1Change(event) {
        this.subType1 = event.detail.value;
    }

    handleSubType2Change(event) {
        this.subType2 = event.detail.value;
    }



    handleDriverTypeChange(event) {
        this.driverType = event.detail.value;
    }

    handleDriverValueChange(event) {
        this.driverValue = event.target.value;
    }

    handleViewModeChange(event) {
        this.viewMode = event.detail.value;
    }

    handleRun() {
        // Validate required fields
        if (!this.selectedBudgetId) {
            this.showToast('Error', 'Please select a Budget', 'error');
            return;
        }

        if (!this.numberOfMonths || !this.startingDate || !this.driverType || !this.driverValue) {
            this.showToast('Error', 'Please fill in all required fields', 'error');
            return;
        }

        // Debug: Log all data before generating report
        console.log('=== DEBUG INFO ===');
        console.log('Total budget lines loaded:', this.budgetLineItems.length);
        console.log('Start Date:', this.startingDate);
        console.log('End Date:', this.endingDate);
        console.log('Selected Cost Center:', this.selectedCostCenter);
        console.log('Selected GL Account:', this.selectedGLAccount);
        console.log('SubType1:', this.subType1);
        console.log('SubType2:', this.subType2);

        // Generate report based on view mode
        this.generateReport();
    }

    loadGLVariables() {
        getGLVariables({ glAccountId: this.selectedGLAccount })
            .then(result => {
                console.log('result ==>>', JSON.stringify(result));
                this.viewVariable1Options = [
                    { label: 'All', value: '' },
                    ...result.variable1.map(val => ({
                        label: val,
                        value: val
                    }))
                ];

                this.viewVariable2Options = [
                    { label: 'All', value: '' },
                    ...result.variable2.map(val => ({
                        label: val,
                        value: val
                    }))
                ];
            })
            .catch(error => {
                console.error('Error loading GL Variables', error);
            });
    }

    generateReport() {
        // Filter budget lines based on criteria
        let filteredLines = this.filterBudgetLines();

        console.log('Filtered lines count:', filteredLines.length);
        console.log('Filtered lines:', JSON.stringify(filteredLines));

        if (filteredLines.length === 0) {
            this.showToast('Warning', 'No budget lines found matching the criteria', 'warning');
            return;
        }

        // Group data by GL Account and Cost Center
        const groupedData = this.groupBudgetLines(filteredLines);

        console.log('Grouped data:', JSON.stringify(groupedData));

        // Generate columns based on view mode
        const columns = this.generateColumns();

        // Generate table data
        const tableData = this.generateTableData(groupedData);

        console.log('Table data:', JSON.stringify(tableData));

        // Create report table
        this.createReportTable(tableData, columns);
    }



//     groupBudgetLines(lines) {
//     const grouped = {};

//     lines.forEach(line => {
//         const glAccount = this.allGLAccounts.find(gl => gl.Id === line.glAccountId);
//         const costCenter = this.allCostCenters.find(cc => cc.Id === line.costCenterId);

//         const glCode = glAccount ? glAccount.Name : 'Unknown';
//         const glName = glAccount ? (glAccount.SalesHub__GL_Name__c || glAccount.Name) : 'Unknown';
//         const ccName = costCenter ? (costCenter.SalesHub__Cost_Center_Name__c || costCenter.Name) : 'Unknown';

//         const key = `${line.glAccountId}_${line.costCenterId}`;

//         if (!grouped[key]) {
//             grouped[key] = {
//                 glAccountId: line.glAccountId,
//                 glCode: glCode,
//                 glName: glName,
//                 costCenter: ccName,
//                 description: glName,
//                 baseAmount: 0,
//                 monthlyData: {},
//                 lines: []
//             };
//         }

//         grouped[key].lines.push(line);

//         // // 🔵 ADD GL CALCULATION HERE
//         // const amount = line.calculatedAmount || line.amount || 0;
//         // grouped[key].baseAmount += amount;
//     });

//     return grouped;
// }
    
    groupBudgetLines(lines) {
    const grouped = {};

    lines.forEach(line => {
        const glAccount = this.allGLAccounts.find(gl => gl.Id === line.glAccountId);
        const costCenter = this.allCostCenters.find(cc => cc.Id === line.costCenterId);

        const glCode = glAccount ? glAccount.Name : 'Unknown';
        const glName = glAccount ? (glAccount.SalesHub__GL_Name__c || glAccount.Name) : 'Unknown';
        const ccName = costCenter ? (costCenter.SalesHub__Cost_Center_Name__c || costCenter.Name) : 'Unknown';

        const key = `${line.glAccountId}_${line.costCenterId}`;

        if (!grouped[key]) {
            grouped[key] = {
                glAccountId: line.glAccountId,
                glCode: glCode,
                glName: glName,
                costCenter: ccName,
                description: glName,
                baseAmount: 0,
                monthlyData: {},
                lines: []
            };
        }

        grouped[key].lines.push(line);

        // ✅ IMPORTANT: GL Budget Calculation
        const amount = Number(line.calculatedAmount || line.amount || 0);
        grouped[key].baseAmount += amount;
    });

    return grouped;
}

    generateColumns() {
        const columns = [
            { label: 'GL Code', fieldName: 'glCode', type: 'text', initialWidth: 100 },
            // { label: 'GL Name', fieldName: 'glName', type: 'text', initialWidth: 180 },
            { label: 'Cost Center', fieldName: 'costCenter', type: 'text', initialWidth: 180 },
            { label: 'Description', fieldName: 'description', type: 'text', initialWidth: 200 },
            {
                label: 'Base Amount', fieldName: 'baseAmount', type: 'currency',
                typeAttributes: { currencyCode: 'USD', minimumFractionDigits: 2, maximumFractionDigits: 2 },
                cellAttributes: { class: { fieldName: 'baseAmountClass' } },
                initialWidth: 150
            }
        ];

        const months = this.generateMonthsList();
        const today = new Date();
        today.setHours(0, 0, 0, 0);

        console.log('=== GENERATING COLUMNS ===');
        console.log('Today:', today);

        if (this.viewMode === 'Monthly') {
            months.forEach(month => {
                const monthDate = new Date(month.year, month.monthIndex, 1);
                const endOfMonth = new Date(month.year, month.monthIndex + 1, 0);
                endOfMonth.setHours(23, 59, 59, 999);
                const isPast = endOfMonth < today;
                const label = isPast ? `${month.name} (Actual)` : `${month.name} (Forecast)`;
                const isForecast = !isPast;
                console.log(`Month: ${month.name} ${month.year}`);
                console.log(`End of month: ${endOfMonth}`);
                console.log(`Is past: ${isPast}`);
                console.log(`Label: ${label}`);

                columns.push({
                    label: label,
                    fieldName: `month_${month.year}_${month.monthIndex}`,
                    type: 'currency',
                    typeAttributes: { currencyCode: 'USD', minimumFractionDigits: 2, maximumFractionDigits: 2 },
                    cellAttributes: {
                        class: { fieldName: `month_${month.year}_${month.monthIndex}_class` }
                    },
                    initialWidth: 150,
                    editable : isForecast
                });

                // Store month status for CSS styling
                month.isPast = isPast;
            });
        } else if (this.viewMode === 'Quarterly') {
            const quarters = this.generateQuarters(months);
            quarters.forEach(quarter => {
                // Check if quarter is in the past - use last month of quarter
                const lastMonthOfQuarter = quarter.months[quarter.months.length - 1];
                const endOfQuarter = new Date(lastMonthOfQuarter.year, lastMonthOfQuarter.monthIndex + 1, 0);
                endOfQuarter.setHours(23, 59, 59, 999);
                const isPast = endOfQuarter < today;
                const label = isPast ? `${quarter.name} (Actual)` : `${quarter.name} (Forecast)`;
                const isForecast = !isPast;
                console.log(`Quarter: ${quarter.name}`);
                console.log(`End of quarter: ${endOfQuarter}`);
                console.log(`Is past: ${isPast}`);
                console.log(`Label: ${label}`);

                columns.push({
                    label: label,
                    fieldName: `quarter_${quarter.index}`,
                    type: 'currency',
                    typeAttributes: { currencyCode: 'USD', minimumFractionDigits: 2, maximumFractionDigits: 2 },
                    cellAttributes: {
                        class: { fieldName: `quarter_${quarter.index}_class` }
                    },
                    initialWidth: 150,
                    editable : isForecast
                });

                // Store quarter status
                quarter.isPast = isPast;
            });
        }

        columns.push({
            label: 'Annual Total',
            fieldName: 'annualTotal',
            type: 'currency',
            typeAttributes: { currencyCode: 'USD', minimumFractionDigits: 2, maximumFractionDigits: 2 },
            cellAttributes: { class: { fieldName: 'annualTotalClass' } },
            initialWidth: 150,
            editable : true
        });

        console.log('Generated columns:', JSON.stringify(columns));

        return columns;
    }

    generateTableData(groupedData) {
        console.log('to check the base amount',groupedData);
        const tableData = [];
        const months = this.generateMonthsList();

        // Track grand totals for the summary row
        let grandTotalBase = 0;
        let grandTotalAnnual = 0;
        const grandMonthlyTotals = {};

        Object.keys(groupedData).forEach(key => {
            const group = groupedData[key];
            const row = {
                id: key,
                glCode: group.glCode,
                costCenter: group.costCenter,
                description: group.description,
                baseAmount: group.baseAmount,
                annualTotal: 0
            };

            
            let totalAnnual = 0;

            // Calculate monthly amounts
            months.forEach(month => {
                const monthLine = group.lines.find(line => {
                    const lineDate = new Date(line.periodStartDate);
                    return lineDate.getFullYear() === month.year &&
                        lineDate.getMonth() === month.monthIndex;
                });

                const baseAmount = monthLine ? (monthLine.calculatedAmount || monthLine.amount || 0) : 0;
                const calculatedAmount = this.applyDriverCalculation(baseAmount);


                totalAnnual += calculatedAmount;

                const fieldName = `month_${month.year}_${month.monthIndex}`;
                row[fieldName] = calculatedAmount;
                row[`${fieldName}_class`] = this.getAmountClass(calculatedAmount);

                // Add to grand monthly totals
                if (!grandMonthlyTotals[fieldName]) {
                    grandMonthlyTotals[fieldName] = 0;
                }
                grandMonthlyTotals[fieldName] += calculatedAmount;
            });

            row.baseAmount = group.baseAmount;
            row.baseAmountClass = this.getAmountClass(group.baseAmount);

            row.annualTotal = totalAnnual;
            row.annualTotalClass = this.getAmountClass(totalAnnual) + ' slds-text-title_bold';

            // grandTotalBase += totalBase;
            // grandTotalAnnual += totalAnnual;
            grandTotalBase += group.baseAmount;
            grandTotalAnnual += totalAnnual;

            // Handle Quarterly view
            if (this.viewMode === 'Quarterly') {
                const quarters = this.generateQuarters(months);
                quarters.forEach(quarter => {
                    let quarterTotal = 0;
                    quarter.months.forEach(m => {
                        const fieldName = `month_${m.year}_${m.monthIndex}`;
                        quarterTotal += (row[fieldName] || 0);
                    });
                    row[`quarter_${quarter.index}`] = quarterTotal;
                    row[`quarter_${quarter.index}_class`] = this.getAmountClass(quarterTotal);
                });
            }

            tableData.push(row);
        });

        // Add Grand Total Row
        const grandTotalRow = {
            id: 'grand-total',
            glCode: '',
            costCenter: '',
            description: 'GRAND TOTAL',
            baseAmount: grandTotalBase,
            baseAmountClass: this.getAmountClass(grandTotalBase) + ' slds-text-title_bold grand-total-cell',
            annualTotal: grandTotalAnnual,
            annualTotalClass: this.getAmountClass(grandTotalAnnual) + ' slds-text-title_bold grand-total-cell'
        };

        // Add monthly totals to grand total row
        months.forEach(month => {
            const fieldName = `month_${month.year}_${month.monthIndex}`;
            grandTotalRow[fieldName] = grandMonthlyTotals[fieldName] || 0;
            grandTotalRow[`${fieldName}_class`] = this.getAmountClass(grandMonthlyTotals[fieldName] || 0) + ' slds-text-title_bold grand-total-cell';
        });

        // Add quarterly totals to grand total row
        if (this.viewMode === 'Quarterly') {
            const quarters = this.generateQuarters(months);
            quarters.forEach(quarter => {
                let quarterGrandTotal = 0;
                quarter.months.forEach(m => {
                    const fieldName = `month_${m.year}_${m.monthIndex}`;
                    quarterGrandTotal += (grandMonthlyTotals[fieldName] || 0);
                });
                grandTotalRow[`quarter_${quarter.index}`] = quarterGrandTotal;
                grandTotalRow[`quarter_${quarter.index}_class`] = this.getAmountClass(quarterGrandTotal) + ' slds-text-title_bold grand-total-cell';
            });
        }

        tableData.push(grandTotalRow);

        return tableData;
    }

    generateMonthsList() {
        const months = [];
        const startDate = new Date(this.startingDate);
        const numberOfMonths = parseInt(this.numberOfMonths);

        for (let i = 0; i < numberOfMonths; i++) {
            const currentDate = new Date(startDate);
            currentDate.setMonth(currentDate.getMonth() + i);

            months.push({
                name: currentDate.toLocaleDateString('en-US', { month: 'short' }),
                monthIndex: currentDate.getMonth(),
                year: currentDate.getFullYear()
            });
        }

        return months;
    }

    generateQuarters(months) {
        const quarters = [];
        const quarterMap = {};

        months.forEach(month => {
            const quarterIndex = Math.floor(month.monthIndex / 3) + 1;
            const quarterKey = `${month.year}_Q${quarterIndex}`;

            if (!quarterMap[quarterKey]) {
                quarterMap[quarterKey] = {
                    name: `Q${quarterIndex} ${month.year}`,
                    index: quarterKey,
                    months: []
                };
                quarters.push(quarterMap[quarterKey]);
            }

            quarterMap[quarterKey].months.push(month);
        });

        return quarters;
    }

    filterBudgetLines() {
        console.log('=== FILTERING BUDGET LINES ===');
        console.log('Total lines before filter:', this.budgetLineItems.length);

        const filtered = this.budgetLineItems.filter(line => {
            console.log('Checking line:', JSON.stringify(line));

            // Date filter
            if (line.periodStartDate) {
                const lineStartDate = new Date(line.periodStartDate);
                const filterStart = new Date(this.startingDate);
                const filterEnd = new Date(this.endingDate);

                console.log('Line date:', lineStartDate, 'Filter range:', filterStart, '-', filterEnd);

                if (lineStartDate < filterStart || lineStartDate > filterEnd) {
                    console.log('Filtered out by date');
                    return false;
                }
            } else {
                console.log('No period start date');
                return false;
            }

            // Cost Center filter
            if (this.selectedCostCenter && line.costCenterId !== this.selectedCostCenter) {
                console.log('Filtered out by cost center');
                return false;
            }

            // SubType filters
            if (this.subType1) {
                const costCenter = this.allCostCenters.find(cc => cc.Id === line.costCenterId);
                if (!costCenter || costCenter.SalesHub__SubType_1__c !== this.subType1) {
                    console.log('Filtered out by subtype1');
                    return false;
                }
            }

            if (this.subType2) {
                const costCenter = this.allCostCenters.find(cc => cc.Id === line.costCenterId);
                if (!costCenter || costCenter.SalesHub__SubType_2__c !== this.subType2) {
                    console.log('Filtered out by subtype2');
                    return false;
                }
            }

            // GL Account filter
            if (this.selectedGLAccount && line.glAccountId !== this.selectedGLAccount) {
                console.log('Filtered out by GL account');
                return false;
            }

            console.log('Line passed all filters');
            return true;
        });

        console.log('Total lines after filter:', filtered.length);
        return filtered;
    }

    applyDriverCalculation(baseAmount) {
        const driverValueDecimal = parseFloat(this.driverValue) / 100;
        let calculatedAmount = baseAmount;

        switch (this.driverType) {
            case 'Growth Rate':
            case 'Inflation Rate':
            case 'Headcount':
            case 'Volume':
                calculatedAmount = baseAmount * (1 + driverValueDecimal);
                break;
            case 'Currency Rate':
                calculatedAmount = baseAmount * driverValueDecimal;
                break;
            case 'Custom':
                calculatedAmount = baseAmount + (baseAmount * driverValueDecimal);
                break;
            default:
                calculatedAmount = baseAmount;
        }

        return calculatedAmount;
    }

    getAmountClass(amount) {
        if (amount < 0) {
            return 'amount-negative';
        } else if (amount > 0) {
            return 'amount-positive';
        }
        return '';
    }

    createReportTable(data, columns) {
        this.reportCounter++;

        const newTable = {
            id: `table-${Date.now()}`,
            tableNumber: this.reportCounter,
            title: `Version ${this.reportCounter}: ${this.driverType} - ${this.driverValue}% | ${this.viewMode} View | ${this.formatDate(this.startingDate)} to ${this.formatDate(this.endingDate)}`,
            data: data,
            columns: columns,
            isFinalized: false,
            // Store filter criteria for finalization
            filterCriteria: {
                budgetId: this.selectedBudgetId,
                driverType: this.driverType,
                driverValue: this.driverValue,
                startDate: this.startingDate,
                endDate: this.endingDate,
                numberOfMonths: this.numberOfMonths,
                costCenterId: this.selectedCostCenter,
                glAccountId: this.selectedGLAccount,
                subType1: this.subType1,
                subType2: this.subType2,
                viewMode: this.viewMode,
                glVariable1: this.glVariable1,
                glVariable2: this.glVariable2,
                glVariable3: this.selectedDepartment || '', // Lowest tagging level (Team/Project)
                ledger: 'Forecast',
                year: new Date(this.startingDate).getFullYear()
            }
        };

        this.reportTables = [newTable, ...this.reportTables];
        this.showTable = true;

        console.log('Report table created, will apply header colors...');

        // Apply header colors after table renders - try multiple times to ensure it work

        setTimeout(() => {
            this.applyHeaderColors();
        }, 1000);

        this.showToast('Success',
            `Version ${this.reportCounter} generated successfully with ${data.length} line items`,
            'success');
    }

    async handleFinalize(event) {
        const tableId = event.target.dataset.tableId;
        const table = this.reportTables.find(t => t.id === tableId);

        if (!table) {
            this.showToast('Error', 'Table not found', 'error');
            return;
        }

        try {
            this.isLoading = true;

            // Calculate total budget amount (excluding grand total row)
            const dataWithoutGrandTotal = table.data.filter(row => row.id !== 'grand-total');
            const totalBudgetAmount = dataWithoutGrandTotal.reduce((sum, row) => sum + (row.annualTotal || 0), 0);

            // Prepare budget version data
            const versionData = {
                budgetId: table.filterCriteria.budgetId,
                versionName: `${table.title}`,
                versionNumber: this.reportCounter,
                versionType: 'Forecast', // You can make this dynamic
                status: 'Draft',
                totalBudgetAmount: totalBudgetAmount,
                isActive: true,
                notes: `Driver: ${table.filterCriteria.driverType} (${table.filterCriteria.driverValue}%) | ` +
                    `Period: ${table.filterCriteria.startDate} to ${table.filterCriteria.endDate} | ` +
                    `View: ${table.filterCriteria.viewMode}`,
                // Store the table data as JSON for budget line items
                tableData: JSON.stringify(dataWithoutGrandTotal),
                filterCriteria: JSON.stringify(table.filterCriteria)
            };

            console.log('Finalizing version:', versionData);

            // Call Apex to save the budget version
            const result = await finalizeBudgetVersion({ versionDataJson: JSON.stringify(versionData) });

            console.log('Finalization result:', result);

            // Mark table as finalized
            table.isFinalized = true;
            table.budgetVersionId = result.versionId;

            // Force re-render
            this.reportTables = [...this.reportTables];

            this.showToast('Success',
                `Budget Version "${versionData.versionName}" has been finalized and saved successfully!`,
                'success');

        } catch (error) {
            console.error('Error finalizing version:', error);
            this.showToast('Error',
                'Failed to finalize version: ' + (error.body?.message || error.message),
                'error');
        } finally {
            this.isLoading = false;
        }
    }

    applyHeaderColors() {
        console.log('Applying header colors...');

        // Get all datatable elements
        const datatables = this.template.querySelectorAll('lightning-datatable');
        console.log('Found datatables:', datatables.length);

        datatables.forEach((table, tableIndex) => {
            console.log(`Processing table ${tableIndex}`);
            

            // Access shadow DOM
            if (table.shadowRoot) {
                const headers = table.shadowRoot.querySelectorAll('th');
                console.log(`Found ${headers.length} headers in table ${tableIndex}`);

                headers.forEach((header, headerIndex) => {
                    const headerText = header.textContent || header.innerText || '';
                    console.log(`Header ${headerIndex}: "${headerText}"`);

                    if (headerText.includes('(Actual)')) {
                        console.log('Applying Actual styling to:', headerText);
                        // Red background for Actual
                        header.style.background = '#fbe8e7 !important';
                        header.style.color = '#c23934 !important';
                        header.style.fontWeight = '700 !important';
                    } else if (headerText.includes('(Forecast)')) {
                        console.log('Applying Forecast styling to:', headerText);
                        // Green background for Forecast
                        header.style.background = '#e8f5e9 !important';
                        header.style.color = '#027e46 !important';
                        header.style.fontWeight = '700 !important';
                    }
                });
            } else {
                console.log('No shadow root found for table', tableIndex);
            }
        });
    }

    formatDate(dateString) {
        const date = new Date(dateString);
        return date.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
    }

    showToast(title, message, variant) {
        const event = new ShowToastEvent({ title, message, variant });
        this.dispatchEvent(event);
    }

    // handleSave(event) {
    //     const draftValues = event.detail.draftValues;
    //     if (!draftValues || draftValues.length === 0) {
    //         return;
    //     }

    //     const updatedTables = JSON.parse(JSON.stringify(this.reportTables));
    //     updatedTables.forEach(table => {
    //         const dataRows = table.data.filter(row => row.id !== 'grand-total');
    //         const grandTotalRow = table.data.find(row => row.id === 'grand-total');
    //         draftValues.forEach(draft => {
    //             const row = dataRows.find(r => r.id === draft.id);
    //             if (!row) return;
    //             Object.keys(draft).forEach(field => {
    //                 if (field === 'id') return;
    //                 const value = parseFloat(draft[field]) || 0;
    //                 row[field] = value;
    //                 row[`${field}_class`] = this.getAmountClass(value);
    //             });

    //             let annualTotal = 0;
    //             Object.keys(row).forEach(key => {
    //                 if (key.startsWith('month_') && !key.endsWith('_class')) {
    //                     annualTotal += parseFloat(row[key]) || 0;
    //                 }
    //             });
    //             row.annualTotal = annualTotal;
    //             row.annualTotalClass =
    //                 this.getAmountClass(annualTotal) + ' slds-text-title_bold';
    //         });

    //         // --- 3️⃣ RECALCULATE GRAND TOTAL ---
    //         if (grandTotalRow) {
    //             let grandAnnual = 0;
    //             const monthTotals = {};

    //             dataRows.forEach(row => {
    //                 Object.keys(row).forEach(key => {
    //                     if (key.startsWith('month_') && !key.endsWith('_class')) {
    //                         monthTotals[key] = (monthTotals[key] || 0) + (parseFloat(row[key]) || 0);
    //                     }
    //                 });
    //                 grandAnnual += parseFloat(row.annualTotal) || 0;
    //             });

    //             Object.keys(monthTotals).forEach(monthKey => {
    //                 grandTotalRow[monthKey] = monthTotals[monthKey];
    //                 grandTotalRow[`${monthKey}_class`] =
    //                     this.getAmountClass(monthTotals[monthKey]) +
    //                     ' slds-text-title_bold grand-total-cell';
    //             });

    //             grandTotalRow.annualTotal = grandAnnual;
    //             grandTotalRow.annualTotalClass =
    //                 this.getAmountClass(grandAnnual) +
    //                 ' slds-text-title_bold grand-total-cell';
    //         }
    //     });

    //     // --- 4️⃣ COMMIT CHANGES ---
    //     this.reportTables = updatedTables;
    //     this.draftValues = [];
    //     this.showToast('Success', 'Table updated successfully', 'success');
    // }

    handleSave(event) {
        const draftValues = event.detail.draftValues;
        if (!draftValues || !draftValues.length) {
            return;
        }

        const updatedTables = JSON.parse(JSON.stringify(this.reportTables));
        const months = this.generateMonthsList();
        const quarters = this.generateQuarters(months);

        updatedTables.forEach(table => {

            // ===============================
            // 1️⃣ APPLY DRAFT VALUES (SOURCE → MONTHS)
            // ===============================
            draftValues.forEach(draft => {
                const row = table.data.find(r => r.id === draft.id);
                if (!row || row.id === 'grand-total') return;

                Object.keys(draft).forEach(field => {
                    if (field === 'id') return;

                    const value = Number(draft[field]) || 0;

                    // 🔵 MONTHLY EDIT
                    if (field.startsWith('month_')) {
                        row[field] = value;
                        row[`${field}_class`] = this.getAmountClass(value);
                    }

                    // 🟣 QUARTERLY EDIT → SPLIT INTO MONTHS
                    if (field.startsWith('quarter_')) {
                        const quarter = quarters.find(q => `quarter_${q.index}` === field);
                        if (!quarter) return;

                        const perMonth = value / quarter.months.length;

                        quarter.months.forEach(m => {
                            const monthKey = `month_${m.year}_${m.monthIndex}`;
                            row[monthKey] = perMonth;
                            row[`${monthKey}_class`] = this.getAmountClass(perMonth);
                        });
                    }

                    // 🟢 ANNUAL EDIT → SPLIT INTO ALL MONTHS
                    if (field === 'annualTotal') {
                        const perMonth = value / months.length;
                        months.forEach(m => {
                            const monthKey = `month_${m.year}_${m.monthIndex}`;
                            row[monthKey] = perMonth;
                            row[`${monthKey}_class`] = this.getAmountClass(perMonth);
                        });
                    }
                });
            });

            // ===============================
            // 2️⃣ RECALCULATE ROW TOTALS
            // ===============================
            table.data.forEach(row => {
                if (row.id === 'grand-total') return;

                let annualTotal = 0;

                // Monthly → Annual
                months.forEach(m => {
                    annualTotal += Number(row[`month_${m.year}_${m.monthIndex}`] || 0);
                });

                // Monthly → Quarterly
                quarters.forEach(q => {
                    let qTotal = 0;
                    q.months.forEach(m => {
                        qTotal += Number(row[`month_${m.year}_${m.monthIndex}`] || 0);
                    });
                    row[`quarter_${q.index}`] = qTotal;
                    row[`quarter_${q.index}_class`] = this.getAmountClass(qTotal);
                });

                row.annualTotal = annualTotal;
                row.annualTotalClass =
                    this.getAmountClass(annualTotal) + ' slds-text-title_bold';
            });

            // ===============================
            // 3️⃣ RECALCULATE GRAND TOTAL
            // ===============================
            const grandRow = table.data.find(r => r.id === 'grand-total');
            if (!grandRow) return;

            let grandAnnual = 0;
            const monthlyTotals = {};
            const quarterlyTotals = {};

            table.data.forEach(row => {
                if (row.id === 'grand-total') return;

                grandAnnual += Number(row.annualTotal || 0);

                months.forEach(m => {
                    const key = `month_${m.year}_${m.monthIndex}`;
                    monthlyTotals[key] = (monthlyTotals[key] || 0) + Number(row[key] || 0);
                });

                quarters.forEach(q => {
                    quarterlyTotals[q.index] =
                        (quarterlyTotals[q.index] || 0) + Number(row[`quarter_${q.index}`] || 0);
                });
            });

            // Monthly totals
            months.forEach(m => {
                const key = `month_${m.year}_${m.monthIndex}`;
                const value = monthlyTotals[key] || 0;
                grandRow[key] = value;
                grandRow[`${key}_class`] =
                    this.getAmountClass(value) + ' slds-text-title_bold grand-total-cell';
            });

            // Quarterly totals
            quarters.forEach(q => {
                const value = quarterlyTotals[q.index] || 0;
                grandRow[`quarter_${q.index}`] = value;
                grandRow[`quarter_${q.index}_class`] =
                    this.getAmountClass(value) + ' slds-text-title_bold grand-total-cell';
            });

            grandRow.annualTotal = grandAnnual;
            grandRow.annualTotalClass =
                this.getAmountClass(grandAnnual) + ' slds-text-title_bold grand-total-cell';
        });

        // ===============================
        // 4️⃣ COMMIT + CLEAR
        // ===============================
        this.reportTables = updatedTables;
        this.draftValues = [];

        this.showToast('Success', 'Report updated successfully', 'success');
    }


}