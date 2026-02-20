import { LightningElement, track } from 'lwc';
import chartjs from '@salesforce/resourceUrl/BarChart';
import { loadScript } from 'lightning/platformResourceLoader';
// import resizeObserverPolyfill from '@salesforce/resourceUrl/ResizeObserverPolyfill';

import getFinancialData from '@salesforce/apex/FPNA_DashboardController.getFinancialData';
import getExecutiveSummary from '@salesforce/apex/FPNA_DashboardController.getExecutiveSummary';
import getFilterMetadata from '@salesforce/apex/FPNA_DashboardController.getFilterMetadata';
import getBudgetByExpense from '@salesforce/apex/FPNA_DashboardController.getBudgetByExpense';

export default class FpnaDashboard extends LightningElement {

    chartLoaded = false;
    dataLoaded = false;
    isRendering = false;
    barChart;
    pieChart;
    expenseChart;

    @track financialData = [];
    @track executive = {};
    @track expenseBreakdown = [];

    @track fiscalYear = '';
    @track scenario = '';
    @track costCenter = '';
    @track periodType = '';
    @track budgetVersion = '';
    @track glAccount = '';
    @track varianceMin;
    @track varianceMax;

    @track yearOptions = [];
    @track scenarioOptions = [];
    @track costCenterOptions = [];
    @track budgetVersionOptions = [];
    @track glAccountOptions = [];
    @track periodTypeOptions = [];

    // Add loading state
    @track isLoading = false;

    columns = [
    { label: 'GL Account', fieldName: 'gl' },
    { label: 'Cost Center', fieldName: 'costCenter' },
    { label: 'Month', fieldName: 'month' },

    { 
        label: 'Budget', 
        fieldName: 'budget', 
        type: 'currency',
        cellAttributes: { alignment: 'left' }
    },

    { 
        label: 'Actual', 
        fieldName: 'actual', 
        type: 'currency',
        cellAttributes: { alignment: 'left' }
    },

    { 
        label: 'Variance', 
        fieldName: 'variance', 
        type: 'currency',
        cellAttributes: { alignment: 'left' }
    },

    { 
        label: 'Units', 
        fieldName: 'units', 
        type: 'number',
        cellAttributes: { alignment: 'left' }
    }
];

// ===== NET INCOME ARROWS =====
get netIncomeArrow() {
    const v = this.executive?.netIncome || 0;
    if (v === 0) return '';
    return v > 0 ? '▲' : '▼';
}

get netIncomeArrowClass() {
    const v = this.executive?.netIncome || 0;
    if (v === 0) return 'neutral-arrow';
    return v > 0 ? 'arrow-up' : 'arrow-down';
}

// ===== REVENUE ARROWS =====
get revenueArrow() {
    const v = this.executive?.revenue || 0;
    if (v === 0) return '';
    return v > 0 ? '▲' : '▼';
}

get revenueArrowClass() {
    const v = this.executive?.revenue || 0;
    if (v === 0) return 'neutral-arrow';
    return v > 0 ? 'arrow-up' : 'arrow-down';
}

// ===== TOTAL EXPENSE ARROWS =====
get totalExpenseArrow() {
    const v = this.executive?.totalExpense || 0;
    if (v === 0) return '';
    return v > 0 ? '▲' : '▼';
}

get totalExpenseArrowClass() {
    const v = this.executive?.totalExpense || 0;
    if (v === 0) return 'neutral-arrow';
    return v > 0 ? 'arrow-up' : 'arrow-down';
}

get rawNetIncome() {
    return this.executive?.netIncome || 0;
}

get rawRevenue() {
    return this.executive?.revenue || 0;
}

get rawTotalExpense() {
    return this.executive?.totalExpense || 0;
}



   async connectedCallback() {
    console.log('🔷 connectedCallback started');
    this.loadExecutiveSummary(),
            this.loadData()
    await this.loadFilterMetadata();
    if (this.fiscalYear) {
        await this.refreshDashboard(); 
    }
}

// renderedCallback() {
//     if (this.chartLoaded) return;
//     this.chartLoaded = true;

//     Promise.all([
//         loadScript(this, resizeObserverPolyfill),
//         loadScript(this, chartjs)
//     ])
//     .then(() => {
//         console.log('✅ Polyfill + ChartJS Loaded');

//         if (!window.ResizeObserver) {
//             window.ResizeObserver = window.ResizeObserverPolyfill;
//         }

//         // Small delay ensures canvases exist in DOM
//         setTimeout(() => {
//             if (this.dataLoaded && window.Chart) {
//                 this.renderCharts();
//             }
//         }, 300);
//     })
//     .catch(error => {
//         console.error('❌ Script loading failed', error);
//     });
// }

renderedCallback() {
    if (this.chartLoaded) return;
    this.chartLoaded = true;

    loadScript(this, chartjs)
    .then(() => {
        console.log('✅ ChartJS Loaded');
        setTimeout(() => {
            if (this.dataLoaded && window.Chart) {
                this.renderCharts();
            }
        }, 300);
    })
    .catch(error => {
        console.error('❌ Script loading failed', error);
    });
}


    async loadFilterMetadata(){
        console.log('🔷 Loading filter metadata...');
        try {
            const data = await getFilterMetadata();
            console.log('✅ Raw filter metadata received:', JSON.stringify(data));

            // Period Types - hardcoded
            this.periodTypeOptions = [
                {label: 'Yearly', value: 'Yearly'},
                {label: 'Monthly', value: 'Monthly'},
                {label: 'Quarterly', value: 'Quarterly'},
                {label: 'YTD', value: 'YTD'}
            ];
            console.log('Period Type Options:', this.periodTypeOptions);

            // Fiscal Years
            if (data.fiscalYears && data.fiscalYears.length > 0) {
                this.yearOptions = data.fiscalYears.map(y => ({ label: y, value: y }));
                this.fiscalYear = this.yearOptions[0].value;
                console.log('✅ Fiscal Years:', this.yearOptions);
            } else {
                console.warn('⚠️ No fiscal years found');
                this.yearOptions = [];
            }

            // Scenarios
            if (data.scenarios && data.scenarios.length > 0) {
                this.scenarioOptions = data.scenarios.map(s => ({ label: s, value: s }));
                this.scenario = this.scenarioOptions[0].value;
                console.log('✅ Scenarios:', this.scenarioOptions);
            } else {
                console.warn('⚠️ No scenarios found');
                this.scenarioOptions = [];
            }

            // Cost Centers
            if (data.costCenters && data.costCenters.length > 0) {
                this.costCenterOptions = data.costCenters.map(c => ({ label: c, value: c }));
                console.log('✅ Cost Centers:', this.costCenterOptions);
            } else {
                console.warn('⚠️ No cost centers found');
                this.costCenterOptions = [];
            }

            // Budget Versions
            if (data.budgetVersions && data.budgetVersions.length > 0) {
                this.budgetVersionOptions = data.budgetVersions.map(b => ({ label: b, value: b }));
                this.budgetVersion = this.budgetVersionOptions[0].value;
                console.log('✅ Budget Versions:', this.budgetVersionOptions);
            } else {
                console.warn('⚠️ No budget versions found');
                this.budgetVersionOptions = [];
            }

            // GL Accounts
            if (data.glAccounts && data.glAccounts.length > 0) {
                this.glAccountOptions = data.glAccounts.map(g => ({ label: g, value: g }));
                console.log('✅ GL Accounts:', this.glAccountOptions);
            } else {
                console.warn('⚠️ No GL accounts found');
                this.glAccountOptions = [];
            }

            // Set default period type
            this.periodType = 'Yearly';
            
            console.log('✅ Default filters set:');
            console.log('  - Period Type:', this.periodType);
            console.log('  - Fiscal Year:', this.fiscalYear);
            console.log('  - Scenario:', this.scenario);
            console.log('  - Budget Version:', this.budgetVersion);

        } catch(error) {
            console.error('❌ Filter metadata error:', error);
            console.error('Error details:', JSON.stringify(error));
            
            // Set empty arrays to prevent UI errors
            this.yearOptions = [];
            this.scenarioOptions = [];
            this.costCenterOptions = [];
            this.budgetVersionOptions = [];
            this.glAccountOptions = [];
            this.periodTypeOptions = [
                {label: 'Yearly', value: 'Yearly'},
                {label: 'Monthly', value: 'Monthly'},
                {label: 'Quarterly', value: 'Quarterly'},
                {label: 'YTD', value: 'YTD'}
            ];
        }
    }

    handleFilterChange(event){
        const field = event.target.dataset.field;
        const value = event.detail.value;
        this[field] = value;
        console.log('🔄 Filter changed:', field, '=', value);
        
        // Auto-refresh on primary filter changes
        if (['fiscalYear', 'scenario', 'budgetVersion', 'periodType'].includes(field)) {
            this.refreshDashboard();
        }
    }

    handleInputChange(event){
        const field = event.target.dataset.field;
        this[field] = event.target.value;
        console.log('🔄 Input changed:', field, '=', this[field]);
    }

    handleVarianceChange(event){
        const field = event.target.dataset.field;
        const value = event.target.value;
        this[field] = value ? parseFloat(value) : null;
        console.log('🔄 Variance changed:', field, '=', this[field]);
    }

    handleApplyFilters(){
        console.log('🔄 Apply filters clicked');
        this.refreshDashboard();
    }

    handleClearFilters(){
        console.log('🔄 Clear filters clicked');
        this.costCenter = '';
        this.glAccount = '';
        this.varianceMin = null;
        this.varianceMax = null;
        this.refreshDashboard();
    }

    async refreshDashboard(){
    console.log('🔄 Refreshing dashboard with filters:');
    console.log('  - Fiscal Year:', this.fiscalYear);
    console.log('  - Scenario:', this.scenario);
    console.log('  - Budget Version:', this.budgetVersion);
    console.log('  - Period Type:', this.periodType);
    console.log('  - Cost Center:', this.costCenter);
    console.log('  - GL Account:', this.glAccount);
    
    this.isLoading = true;
    this.dataLoaded = true;
     console.log('✅ All data loaded successfully');
    setTimeout(() => {
    if (window.Chart) {
        this.renderCharts();
    }
}, 300);

    
    try {
        // Destroy charts BEFORE loading new data
        this.destroyAllCharts();
        
        // Wait for all data to load before rendering
        await Promise.all([
            this.loadExecutiveSummary(),
            this.loadData(),
            this.loadExpenseBreakdown()
        ]);
        
        this.dataLoaded = true;
        console.log('✅ All data loaded successfully');
        
        // Now render charts if ChartJS is loaded
        if (this.chartLoaded && window.Chart && !this.isRendering) {
            console.log('📊 Rendering charts after data refresh');
            this.renderCharts();
        } else {
            console.log('⏳ ChartJS not loaded yet');
        }
        
    } catch (error) {
        console.error('❌ Error refreshing dashboard:', error);
    } finally {
        this.isLoading = false;
    }
}

    async loadExecutiveSummary() {
        console.log('🔷 Loading executive summary...');
        try {
            const result = await getExecutiveSummary({
                fiscalYear: this.fiscalYear,
                scenario: this.scenario,
                costCenter: this.costCenter,
                periodType: this.periodType,
                budgetVersion: this.budgetVersion,
                glAccount: this.glAccount,
                varianceMin: this.varianceMin,
                varianceMax: this.varianceMax
            });
            
            this.executive = result || {};
            console.log('✅ Executive summary loaded:', result);
        } catch (error) {
            console.error('❌ Executive Summary Error:', error);
            this.executive = {};
        }
    }

    async loadExpenseBreakdown() {
        console.log('🔷 Loading expense breakdown...');
        try {
            this.expenseBreakdown = await getBudgetByExpense({
                fiscalYear: this.fiscalYear,
                budgetVersion: this.budgetVersion
            });
            
            console.log('✅ Expense breakdown loaded:', this.expenseBreakdown?.length || 0, 'categories');
            
        } catch (error) {
            console.error('❌ Expense Breakdown Error:', error);
            this.expenseBreakdown = [];
        }
    }

    async loadData() {
        console.log('🔷 Loading financial data...');
        try {
            const result = await getFinancialData({
                fiscalYear: this.fiscalYear,
                scenario: this.scenario,
                costCenter: this.costCenter,
                periodType: this.periodType,
                budgetVersion: this.budgetVersion,
                glAccount: this.glAccount,
                varianceMin: this.varianceMin,
                varianceMax: this.varianceMax
            });

            this.financialData = result || [];
            // this.dataLoaded = true;
            
            console.log('✅ Financial data loaded:', this.financialData.length, 'records');
            if (this.financialData.length > 0) {
                console.log('Sample record:', JSON.stringify(this.financialData[0]));
            }

        } catch (error) {
            console.error('❌ Financial Data Error:', error);
            console.error('Error details:', JSON.stringify(error));
            this.financialData = [];
        }
    }

renderCharts() {
    console.log('🔥 renderCharts START');

    if (!window.Chart) {
        console.log('❌ ChartJS not ready');
        return;
    }

    setTimeout(() => {   // <-- ADD THIS WRAPPER
        const barCanvas = this.template.querySelector('[data-id="bar"]');
        const pieCanvas = this.template.querySelector('[data-id="pieChart"]');
        const expenseCanvas = this.template.querySelector('[data-id="expenseChart"]');

        if (!barCanvas || !pieCanvas || !expenseCanvas) {
            console.log('⏳ Canvas not ready — retrying...');
            this.renderCharts();
            return;
        }

        this.destroyAllCharts();

        try {
            if (this.financialData?.length) {
                const barData = this.aggregateByGLAccountForBar();
                const pieData = this.aggregateByGLAccount();
                this.createBarChart(barData);
                this.createPieChart(pieData);
            }

            if (this.expenseBreakdown?.length) {
                this.createExpenseChart();
            }

            console.log('✅ Charts rendered successfully');
        } catch (err) {
            console.error('🔥 Chart render crash:', err);
        }
    }, 200);   // small delay to let layout settle
}



// NEW METHOD: Centralized chart destruction
destroyAllCharts() {
    console.log('🗑️ Destroying all existing charts...');
    
    // Destroy bar chart
    if (this.barChart) {
        try {
            this.barChart.destroy();
            console.log('✅ Bar chart destroyed');
        } catch (e) {
            console.warn('⚠️ Error destroying bar chart:', e);
        }
        this.barChart = null;
    }
    
    // Destroy pie chart
    if (this.pieChart) {
        try {
            this.pieChart.destroy();
            console.log('✅ Pie chart destroyed');
        } catch (e) {
            console.warn('⚠️ Error destroying pie chart:', e);
        }
        this.pieChart = null;
    }
    
    // Destroy expense chart
    if (this.expenseChart) {
        try {
            this.expenseChart.destroy();
            console.log('✅ Expense chart destroyed');
        } catch (e) {
            console.warn('⚠️ Error destroying expense chart:', e);
        }
        this.expenseChart = null;
    }
    
    // NUCLEAR OPTION: Find any orphaned charts on the canvases
    // Get canvases and destroy orphaned charts
try {
    const barCanvas = this.template.querySelector('[data-id="bar"]');
    const pieCanvas = this.template.querySelector('[data-id="pieChart"]');
    const expenseCanvas = this.template.querySelector('[data-id="expenseChart"]');
    
    if (barCanvas?.chart) {
        barCanvas.chart.destroy();
        console.log('✅ Destroyed orphaned bar chart');
    }
    if (pieCanvas?.chart) {
        pieCanvas.chart.destroy();
        console.log('✅ Destroyed orphaned pie chart');
    }
    if (expenseCanvas?.chart) {
        expenseCanvas.chart.destroy();
        console.log('✅ Destroyed orphaned expense chart');
    }
} catch (e) {
    console.warn('⚠️ Error checking for orphaned charts:', e);
}
}

    createBarChart(aggregatedData) {
    try {
        const canvas = this.template.querySelector('[data-id="bar"]');
        console.log('Bar chart canvas element:', canvas);
        
        if (!canvas) {
            console.error('❌ Bar chart canvas not found in DOM!');
            return;
        }

        // Log canvas dimensions
        console.log('Canvas width:', canvas.width, 'height:', canvas.height);
        console.log('Canvas offsetWidth:', canvas.offsetWidth, 'offsetHeight:', canvas.offsetHeight);

        const ctx = canvas.getContext('2d');
        if (!ctx) {
            console.error('❌ Could not get 2D context from canvas!');
            return;
        }

        console.log('Creating bar chart with context:', ctx);

        this.barChart = new window.Chart(ctx, {
            type: 'bar',
            data: {
                labels: aggregatedData.labels,
                datasets: [
                    {
                        label: 'Budget',
                        data: aggregatedData.budgets,
                        backgroundColor: '#4472C4',
                        borderRadius: 6
                    },
                    {
                        label: 'Actual',
                        data: aggregatedData.actuals,
                        backgroundColor: '#ED7D31',
                        borderRadius: 6
                    }
                ]
            },
            options: {
                responsive: true,
                maintainAspectRatio: false,
                plugins: {
                    legend: {
                        position: 'top',
                        labels: {
                            boxWidth: 12,
                            font: {
                                size: 12
                            }
                        }
                    }
                },
                scales: {
                    y: {
                        beginAtZero: true,
                        ticks: {
                            callback: function(value) {
                                return '$' + value.toLocaleString();
                            }
                        }
                    },
                    x: {
                        ticks: {
                            font: {
                                size: 10
                            }
                        }
                    }
                }
            }
        });
        
        console.log('✅ Bar chart instance created:', this.barChart);
        console.log('Bar chart canvas after creation:', canvas);
        
    } catch (error) {
        console.error('❌ Bar chart creation failed:', error);
        console.error('Error stack:', error.stack);
    }
}

createPieChart(aggregatedData) {
    try {
        const canvas = this.template.querySelector('[data-id="pieChart"]');
        console.log('Pie chart canvas element:', canvas);
        
        if (!canvas) {
            console.error('❌ Pie chart canvas not found in DOM!');
            return;
        }

        // Log canvas dimensions
        console.log('Canvas width:', canvas.width, 'height:', canvas.height);
        console.log('Canvas offsetWidth:', canvas.offsetWidth, 'offsetHeight:', canvas.offsetHeight);

        const ctx = canvas.getContext('2d');
        if (!ctx) {
            console.error('❌ Could not get 2D context from canvas!');
            return;
        }

        this.pieChart = new window.Chart(ctx, {
            type: 'pie',
            data: {
                labels: aggregatedData.labels,
                datasets: [{
                    data: aggregatedData.totals,
                    backgroundColor: [
                        '#4472C4', '#5B9BD5', '#70AD47', '#ED7D31', '#A5A5A5',
                        '#FFC000', '#C65911', '#7030A0'
                    ],
                    borderColor: '#ffffff',
                    borderWidth: 2
                }]
            },
            options: {
                responsive: true,
                maintainAspectRatio: false,
                plugins: {
                    legend: {
                        position: 'right',
                        labels: {
                            boxWidth: 12,
                            font: {
                                size: 11
                            }
                        }
                    }
                }
            }
        });
        
        console.log('✅ Pie chart instance created:', this.pieChart);
        
    } catch (error) {
        console.error('❌ Pie chart creation failed:', error);
        console.error('Error stack:', error.stack);
    }
}

createExpenseChart() {
    try {
        const canvas = this.template.querySelector('[data-id="expenseChart"]');
        console.log('Expense chart canvas element:', canvas);
        
        if (!canvas) {
            console.error('❌ Expense chart canvas not found in DOM!');
            return;
        }

        // Handle case where there's no expense data
        if (!this.expenseBreakdown || this.expenseBreakdown.length === 0) {
            console.warn('⚠️ No expense breakdown data, skipping chart');
            return;
        }

        const labels = this.expenseBreakdown.map(e => e.category);
        const amounts = this.expenseBreakdown.map(e => e.amount);

        console.log('Expense labels:', labels);
        console.log('Expense amounts:', amounts);

        const ctx = canvas.getContext('2d');
        if (!ctx) {
            console.error('❌ Could not get 2D context from canvas!');
            return;
        }

        this.expenseChart = new window.Chart(ctx, {
            type: 'doughnut',
            data: {
                labels: labels,
                datasets: [{
                    data: amounts,
                    backgroundColor: ['#E74C3C', '#3498DB', '#2ECC71', '#F39C12', '#9B59B6'],
                    borderWidth: 2,
                    borderColor: '#ffffff'
                }]
            },
            options: {
                responsive: true,
                maintainAspectRatio: false,
                plugins: {
                    legend: { 
                        position: 'right',
                        labels: {
                            boxWidth: 12,
                            font: {
                                size: 11
                            }
                        }
                    }
                }
            }
        });
        
        console.log('✅ Expense chart instance created:', this.expenseChart);
        
    } catch (error) {
        console.error('❌ Expense chart creation failed:', error);
        console.error('Error stack:', error.stack);
    }
}

    formatCurrency(value) {
        if (!value) value = 0;
        return new Intl.NumberFormat('en-US', {
            style: 'currency',
            currency: 'USD'
        }).format(value);
    }

    formatNumber(value) {
        if (!value) value = 0;
        return new Intl.NumberFormat('en-US').format(value);
    }

    get revenue() { return this.formatCurrency(this.executive?.revenue); }
    get grossProfit() { return this.formatCurrency(this.executive?.grossProfit); }
    get netIncome() { return this.formatCurrency(this.executive?.netIncome); }
    get totalExpense() { return this.formatCurrency(this.executive?.totalExpense); }
    get employmentExpense() { return this.formatCurrency(this.executive?.employmentExpense); }
    get operatingExpense() { return this.formatCurrency(this.executive?.operatingExpense); }
    get cogs() { return this.formatCurrency(this.executive?.cogs); }
    get units() { return this.formatNumber(this.executive?.totalUnits); }

    aggregateByGLAccountForBar() {
        const glMap = new Map();
        this.financialData.forEach(item => {
            if (!glMap.has(item.gl)) {
                glMap.set(item.gl, { budget: 0, actual: 0 });
            }
            const row = glMap.get(item.gl);
            row.budget += (item.budget || 0);
            row.actual += (item.actual || 0);
        });

        const labels = Array.from(glMap.keys());
        return {
            labels,
            budgets: labels.map(gl => glMap.get(gl).budget),
            actuals: labels.map(gl => glMap.get(gl).actual)
        };
    }

    aggregateByGLAccount() {
        const glMap = new Map();
        this.financialData.forEach(item => {
            glMap.set(item.gl, (glMap.get(item.gl) || 0) + (item.actual || 0));
        });
        return {
            labels: Array.from(glMap.keys()),
            totals: Array.from(glMap.values())
        };
    }
}