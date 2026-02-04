import { LightningElement, wire, track, api } from 'lwc';
import getCostCenters from '@salesforce/apex/FpaDashboardController.getCostCenters';
import getBudgets from '@salesforce/apex/FpaDashboardController.getBudgets';
import getActiveDrivers from '@salesforce/apex/FpaDashboardController.getActiveDrivers';
import getBudgetMetrics from '@salesforce/apex/FpaDashboardController.getBudgetMetrics';
import getSalesHubScenario from '@salesforce/apex/FpaDashboardController.getSalesHubScenario';
import getBudgetLineItemsVarience from '@salesforce/apex/FpaDashboardController.getBudgetLineItemsVarience';
import getCostCenterData from '@salesforce/apex/FpaDashboardController.getCostCenterData';

export default class BudgetDashboard extends LightningElement {
    
    @api recordId;

    /* =======================
       STATE VARIABLES
    ======================== */
    @track selectedTimeframe = 'year-to-date';
    @track selectedCostCentre = 'all';
    @track selectedYearMonth = 'summary';
    @track selectedGrouping = 'quarter';
    @track selectedBudgetId = '';

    @track costCentreOptions = [];
    @track budgetOptions = [];
    @track activeDrivers = [];

    revenue = 0;
    expenses = 0;
    roi = 0;

    showBudgetItems = false;
    showVarianceData = false;
    showScenarios = false;
    showDriverRecord = false;

    /* =======================
       LIFECYCLE
    ======================== */
    connectedCallback() {
        console.log('Record Id =>', this.recordId);
        this.fetchBudgets();
    }

    /* =======================
       APEX CALLS
    ======================== */
    fetchBudgets() {
        getBudgets()
            .then(data => {
                if (data && data.length > 0) {
                    this.budgetOptions = data;
                    this.selectedBudgetId = data[1].value;
                    this.fetchBudgetMetrics();
                }
            })
            .catch(error => {
                console.error('Error fetching budgets', error);
            });
    }

    fetchBudgetMetrics() {
        console.log('Calling getBudgetMetrics with budgetId =>', this.selectedBudgetId);

        getBudgetMetrics({ budgetId: this.selectedBudgetId })
            .then(result => {
                console.log('Budget Metrics =>', JSON.stringify(result));

                if (!result) return;

                this.revenue = result.billableRevenue || 0;
                this.expenses = result.totalExpense || 0;
                this.roi = result.roi || 0;

                this.updateKpiValue('1', `$${this.formatNumber(this.revenue)}`);
                this.updateKpiValue('2', `$${this.formatNumber(this.expenses)}`);
                this.updateKpiValue('5', this.roi);
                this.getSalesHubScenarioRecord();
                this.calculateNetIncome();
                this.getLineItemData();
                this.getCostCenterRecord();
                this.getActiveDriversRecord();
            })
            .catch(error => {
                console.error('Error fetching budget metrics', error);
            });
    }

    /* =======================
       KPI HELPERS
    ======================== */
    calculateNetIncome() {
        const netIncome = this.revenue - this.expenses;
        this.updateKpiValue('3', `$${this.formatNumber(netIncome)}`);
    }

    updateKpiValue(cardId, newValue) {
        this.kpiCards = this.kpiCards.map(card =>
            card.id === cardId ? { ...card, value: newValue } : card
        );
    }

    formatNumber(value) {
        if (value === null || value === undefined) return '0';
        const isNegative = value < 0;
        const absValue = Math.abs(value);

        let formatted;
        if (absValue >= 1000000) {
            formatted = (absValue / 1000000).toFixed(1) + 'M';
        } else if (absValue >= 1000) {
            formatted = (absValue / 1000).toFixed(1) + 'k';
        } else {
            formatted = absValue.toString();
        }

        return isNegative ? `-${formatted}` : formatted;
    }

    
    handleBudgetChange(event) {
        this.selectedBudgetId = event.detail.value;
        this.fetchBudgetMetrics();
    }

    handleTimeframeChange(event) {
        this.selectedTimeframe = event.detail.value;
    }

    handleCostCentreChange(event) {
        this.selectedCostCentre = event.detail.value;
    }

    handleYearMonthChange(event) {
        this.selectedYearMonth = event.detail.value;
    }

    handleGroupingChange(event) {
        this.selectedGrouping = event.detail.value;
    }

    /* =======================
       WIRED DATA
    ======================== */
    @wire(getCostCenters)
    wiredCostCenters({ data, error }) {
        if (data) {
            this.costCentreOptions = data;
        } else if (error) {
            console.error('Error fetching cost centers', error);
        }
    }

    // @wire(getActiveDrivers)
    // wiredDrivers({ data, error }) {
    //     if (data) {
    //         this.activeDrivers = data.map(record => ({
    //             id: record.Id,
    //             name: record.Name,
    //             value: record.SalesHub__Value__c,
    //             subtitle: record.SalesHub__Budget_Version__r
    //                 ? record.SalesHub__Budget_Version__r.Name
    //                 : '',
    //             badge: 'Active',
    //             impact: ''
    //         }));
    //     } else if (error) {
    //         console.error('Error fetching drivers', error);
    //     }
    // }

    /* =======================
       STATIC UI DATA (FULL)
    ======================== */
    // timeframeOptions = [
    //     { label: 'Year-to-Date', value: 'year-to-date' },
    //     { label: 'Quarter', value: 'quarter' },
    //     { label: 'Month', value: 'month' }
    // ];

    // yearMonthOptions = [
    //     { label: 'Summary', value: 'summary' },
    //     { label: '2024-01', value: '2024-01' },
    //     { label: '2024-02', value: '2024-02' }
    // ];

    // groupingOptions = [
    //     { label: 'Quarter', value: 'quarter' },
    //     { label: 'Month', value: 'month' },
    //     { label: 'Week', value: 'week' }
    // ];

    kpiCards = [
        {
            id: '1',
            label: 'Revenue',
            value: '$0',
            change: '+15% vs last',
            icon: 'standard:customer',
            cardClass: 'kpi-card kpi-card-green'
        },
        {
            id: '2',
            label: 'Expenses',
            value: '$0',
            change: '+14% inflation',
            icon: 'standard:currency',
            cardClass: 'kpi-card kpi-card-orange'
        },
        {
            id: '3',
            label: 'Net Income',
            value: '$0',
            change: '+6% margin',
            icon: 'standard:account',
            cardClass: 'kpi-card kpi-card-blue'
        },
        {
            id: '4',
            label: 'Cash Flow',
            value: '0',
            change: '+6% under',
            icon: 'standard:price_books',
            cardClass: 'kpi-card kpi-card-purple'
        },
        {
            id: '5',
            label: 'ROI',
            value: '0',
            change: '68% margin',
            icon: 'standard:sales_path',
            cardClass: 'kpi-card kpi-card-cyan'
        }
    ];

    budgetItems = [];

    varianceColumns = [
        { label: 'GL Account', fieldName: 'account', type: 'text' },
        { label: 'Budget', fieldName: 'budget', type: 'currency' },
        { label: 'Actual', fieldName: 'actual', type: 'currency' },
        { label: 'Variance', fieldName: 'variance', type: 'currency' }
    ];

    varianceData = [];

    scenarios = [];

    getSalesHubScenarioRecord(){
        getSalesHubScenario({ budgetId: this.selectedBudgetId })
            .then(result => {
                this.showScenarios = result.length > 0;
                this.scenarios = result.map((item, index) => {
                    const probability = item.SalesHub__Scenario_Probability__c || 0;
                    const outcomeAmount = item.SalesHub__Outcome_Amount__c || 0;
                    const isPositive = probability >= 50;
                    return {
                        id: item.Id,
                        name: item.SalesHub__Budget__r?.Name || `Scenario ${index + 1}`,
                        badge: index === 0 ? 'ACTIVE' : '',
                        percentage: `${item.Name || ''}`,
                        subtitle: 'YoY Growth',
                        growth: `${item.SalesHub__Sensitivity_Factor__c}%`,
                        amount: outcomeAmount ? `$${(outcomeAmount / 1000).toFixed(1)}k` : '',
                        changePercent: `${probability}%`,
                        amountClass: isPositive ? 'scenario-amount positive' : 'scenario-amount',
                        percentageClass: isPositive ? 'scenario-percentage positive' : 'scenario-percentage'
                    };
                });
            })
            .catch(error => {
                console.error('Error fetching budget metrics', error);
            }); 
    }

    getLineItemData() {
        getBudgetLineItemsVarience({ budgetId: this.selectedBudgetId })
            .then(result => {
                this.showVarianceData = result.length > 0;
                this.varianceData = result.map(item => {
                    return {
                        id: item.Id,
                        account: item.SalesHub__GL_Account__r?.Name || '', 
                        budget: item.SalesHub__Base_Amount__c || 0,
                        actual: item.SalesHub__Amount__c || 0,
                        variance: item.SalesHub__Line_Item_Variance__c || 0,
                        versionName: item.SalesHub__Budget_Version__r?.Name || ''
                    };
                });
            }).catch(error => {
                console.error('ERROR in Line Item Record', error);
            });
    }


    // getCostCenterRecord() {
    //     getCostCenterData({ budgetId: this.selectedBudgetId })
    //         .then(result => {
    //             console.log('result==>'+JSON.stringify(result));    
    //         }).catch(error => {
    //             console.error('ERROR in Line Item Record', error);
    //         });
    // } 
    
    getCostCenterRecord() {
        getCostCenterData({ budgetId: this.selectedBudgetId })
            .then(result => {
                console.log('Raw Result =>', JSON.stringify(result));
                if(result.length < 1){
                    this.showBudgetItems = false;
                }else {
                    this.showBudgetItems = true;
                }
                const costCenterMap = {};
                let percentage;
                // 🔹 Group records by Cost Center
                result.forEach(item => {
                    const ccId = item.SalesHub__Cost_Center__c;

                    if (!costCenterMap[ccId]) {
                        costCenterMap[ccId] = {
                            id: ccId,
                            name: item.SalesHub__Cost_Center__r?.Name || 'Unknown',
                            manager: item.SalesHub__Cost_Center__r?.SalesHub__SubType_1__c || '',
                            percentage: item.SalesHub__Cost_Center__r?.SalesHub__Cost_Center_Expense_percent__c,
                            totalBase: 0,
                            totalAmount: 0,
                            totalVariance: 0
                        };
                    }

                    costCenterMap[ccId].totalBase += item.SalesHub__Base_Amount__c || 0;
                    costCenterMap[ccId].totalAmount += item.SalesHub__Amount__c || 0;
                    costCenterMap[ccId].totalVariance += item.SalesHub__Line_Item_Variance__c || 0;
                    
                });

                // 🔹 Build UI-friendly structure
                this.budgetItems = Object.values(costCenterMap).map(cc => {
                    // const percentage = cc.totalBase
                    //     ? Math.round((cc.totalAmount / cc.totalBase) * 100)
                    //     : 0;

                     

                    const isNegative = cc.totalVariance < 0;

                    return {
                        id: cc.id,
                        name: cc.name,
                        subtitle: cc.manager ? `${cc.manager}` : '',
                        percentage: `${cc.percentage}%`,
                        amount: `$${this.formatNumber(cc.totalAmount)} dollars`,
                        variance: `Variance: ${this.formatNumber(cc.totalVariance)}`,
                        barClass: this.getProgressBarClass(cc.percentage),
                        barStyle: `width: ${Math.min(cc.percentage, 100)}%`,
                        varianceClass: isNegative
                            ? 'variance-text negative'
                            : 'variance-text positive'
                    };
                });

                console.log('Final Budget Items =>', JSON.stringify(this.budgetItems));
            })
            .catch(error => {
                console.error('ERROR in Line Item Record', error);
            });
    }

    getProgressBarClass(percentage) {
        if (percentage >= 60) return 'progress-bar progress-bar-green';
        if (percentage >= 20) return 'progress-bar progress-bar-orange';
        return 'progress-bar progress-bar-orange';
    }


    getActiveDriversRecord() {
        getActiveDrivers({ budgetId: this.selectedBudgetId })
            .then(result => { 
                this.activeDrivers = [];
                this.showDriverRecord  = result.length > 0;
                this.activeDrivers = result.map(record => ({
                    id: record.Id,
                    name: record.Name,
                    value: record.SalesHub__Value__c,
                    subtitle: record.SalesHub__Budget_Version__r
                        ? record.SalesHub__Budget_Version__r.Name
                        : '',
                    badge: 'Active',
                    impact: ''
                }));
                console.log('Active Drivers =>', JSON.stringify(this.activeDrivers));
                
            })
            .catch(error => {
                console.error('ERROR in Drivers Record', error);
            });
    }
}