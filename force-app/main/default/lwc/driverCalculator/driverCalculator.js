import { LightningElement, wire, track } from 'lwc';
import { ShowToastEvent } from 'lightning/platformShowToastEvent';
import { refreshApex } from '@salesforce/apex';
// import getBudgetMasters from '@salesforce/apex/BudgetManagementController.getBudgetMasters';
// import getForecastDrivers from '@salesforce/apex/BudgetManagementController.getForecastDrivers';
// import getBudgetSummary from '@salesforce/apex/BudgetManagementController.getBudgetSummary';
// import applyDriversToBudget from '@salesforce/apex/BudgetManagementController.applyDriversToBudget';

export default class DriverCalculator extends LightningElement {
    @track selectedBudgetId;
    @track budgetOptions = [];
    @track drivers = [];
    @track summary;
    @track isLoading = true;
    @track isApplying = false;
    @track showSuccess = false;

    wiredBudgetsResult;
    wiredDriversResult;
    wiredSummaryResult;

    // Wire budget masters
    // @wire(getBudgetMasters)
    // wiredBudgets(result) {
    //     this.wiredBudgetsResult = result;
    //     const { data, error } = result;
    //     if (data) {
    //         this.budgetOptions = data.map(budget => ({
    //             label: `${budget.Fiscal_Year__c} - ${budget.Version__c} (${budget.Status__c})`,
    //             value: budget.Id
    //         }));
            
    //         // Auto-select first budget
    //         if (this.budgetOptions.length > 0 && !this.selectedBudgetId) {
    //             this.selectedBudgetId = this.budgetOptions[0].value;
    //         }
            
    //         this.isLoading = false;
    //     } else if (error) {
    //         this.showToast('Error', 'Error loading budgets: ' + this.parseError(error), 'error');
    //         this.isLoading = false;
    //     }
    // }

    // Wire forecast drivers
    // @wire(getForecastDrivers)
    // wiredDrivers(result) {
    //     this.wiredDriversResult = result;
    //     const { data, error } = result;
    //     if (data) {
    //         this.drivers = data.map(driver => {
    //             const def = driver?.Default_Value__c;
    //             const safe = typeof def === 'number' ? def : parseFloat(def);
    //             const current = Number.isFinite(safe) ? safe : 0;
    //             return {
    //                 ...driver,
    //                 currentValue: current,
    //                 displayValue: Number.isFinite(current) ? current.toFixed(1) : '0.0'
    //             };
    //         });
    //     } else if (error) {
    //         this.showToast('Error', 'Error loading drivers: ' + this.parseError(error), 'error');
    //     }
    // }

    // Wire budget summary
    // @wire(getBudgetSummary, { budgetMasterId: '$selectedBudgetId' })
    // wiredSummary(result) {
    //     this.wiredSummaryResult = result;
    //     const { data, error } = result;
    //     if (data) {
    //         this.summary = data;
    //     } else if (error) {
    //         this.showToast('Error', 'Error loading summary: ' + this.parseError(error), 'error');
    //     }
    // }

    // Handle budget selection change
    handleBudgetChange(event) {
        this.selectedBudgetId = event.detail.value;
        this.showSuccess = false;
    }

    // Handle driver value change
    handleDriverChange(event) {
        const driverId = event.target.dataset.id;
        const raw = event.detail && event.detail.value;
        const parsed = typeof raw === 'number' ? raw : parseFloat(raw);
        const newValue = Number.isFinite(parsed) ? parsed : 0;

        this.drivers = (this.drivers || []).map(driver => {
            if (driver.Id === driverId) {
                return {
                    ...driver,
                    currentValue: newValue,
                    displayValue: newValue.toFixed(1)
                };
            }
            return driver;
        });
    }

    // Reset drivers to default values
    handleResetDrivers() {
        this.drivers = (this.drivers || []).map(driver => {
            const def = driver?.Default_Value__c;
            const safe = typeof def === 'number' ? def : parseFloat(def);
            const current = Number.isFinite(safe) ? safe : 0;
            return {
                ...driver,
                currentValue: current,
                displayValue: current.toFixed(1)
            };
        });

        this.showToast('Reset', 'All drivers reset to default values', 'info');
    }

    // Apply drivers to budget
    handleApplyDrivers() {
        if (!this.selectedBudgetId) {
            this.showToast('Error', 'Please select a budget first', 'error');
            return;
        }

        this.isApplying = true;
        this.showSuccess = false;

        applyDriversToBudget({ budgetMasterId: this.selectedBudgetId })
            .then(result => {
                this.showToast('Success', result, 'success');
                this.showSuccess = true;
                
                // Refresh the summary
                return refreshApex(this.wiredSummaryResult);
            })
            .catch(error => {
                this.showToast('Error', 'Error applying drivers: ' + this.parseError(error), 'error');
            })
            .finally(() => {
                this.isApplying = false;
            });
    }

    // Formatted values for display
    get formattedExpenses() {
        return this.summary?.totalExpenses 
            ? this.formatCurrency(this.summary.totalExpenses) 
            : '$0';
    }

    get formattedRevenue() {
        return this.summary?.totalRevenue 
            ? this.formatCurrency(this.summary.totalRevenue) 
            : '$0';
    }

    get formattedVariance() {
        return this.summary?.variance 
            ? this.formatCurrency(this.summary.variance) 
            : '$0';
    }

    // Helper: Format currency
    formatCurrency(value) {
        return new Intl.NumberFormat('en-US', {
            style: 'currency',
            currency: 'USD',
            minimumFractionDigits: 0,
            maximumFractionDigits: 0
        }).format(value);
    }

    // Helper: Show toast
    showToast(title, message, variant) {
        const event = new ShowToastEvent({
            title: title,
            message: message,
            variant: variant
        });
        this.dispatchEvent(event);
    }

    // Helper: parse various error shapes safely
    parseError(error) {
        try {
            if (!error) return 'Unknown error';
            if (typeof error === 'string') return error;
            if (error.body) {
                if (typeof error.body.message === 'string') return error.body.message;
                if (Array.isArray(error.body) && error.body.length && error.body[0].message) return error.body[0].message;
            }
            if (error.message) return error.message;
            return JSON.stringify(error);
        } catch (e) {
            return 'Unknown error';
        }
    }
}