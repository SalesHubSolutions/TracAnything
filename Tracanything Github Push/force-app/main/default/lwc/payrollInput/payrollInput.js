import { LightningElement, track } from 'lwc';
import { NavigationMixin } from 'lightning/navigation';
import getPayrollData from '@salesforce/apex/PayrollInputController.getPayrollData';
import updatePayrollRecords from '@salesforce/apex/PayrollInputController.updatePayrollRecords';
import { ShowToastEvent } from 'lightning/platformShowToastEvent';

export default class PayrollInput extends NavigationMixin(LightningElement) {

    @track rows = [];
    @track summaryRows = [];
    // Use lower camelCase consistently
    grandTotal = 0;

    @track totals = {
        rowCount: 0,
        totalFte: 0,
        totalHousing: 0,
        totalTravel: 0,
        totalSalaryExSuper: 0,
        totalSuper: 0,
        totalAnnualLeave: 0
    };

    draftValues = {};
    payrollYear = '2026';

    connectedCallback() {
        // Use unified loader to keep data shape consistent
        this.loadData();
    }

    loadData() {
        getPayrollData({ payrollYear: this.payrollYear })
            .then(result => {
                // Controller currently returns only summary and grandTotal
                // Keep rows as empty array to satisfy template iteration safely
                this.rows = Array.isArray(result.rows) ? result.rows.map(r => ({ ...r })) : [];
                this.summaryRows = result.summary || [];
                this.grandTotal = result.grandTotal || 0;

                this.draftValues = {};
                this.recalculateTotals();
            })
            .catch(() => {
                this.showToast('Error', 'Failed to load payroll data', 'error');
            });
    }

    handleInputChange(event) {
        const recordId = event.target.dataset.id;
        const field = event.target.dataset.field;
        const value = parseFloat(event.target.value) || 0;

        if (!this.draftValues[recordId]) {
            this.draftValues[recordId] = { Id: recordId };
        }
        this.draftValues[recordId][field] = value;

        const row = this.rows.find(r => r.recordId === recordId);
        if (!row) return;

        if (field === 'SalesHub__FTE__c') row.fte = value;
        if (field === 'SalesHub__Ordinary_Rate_of_Pay__c') row.rate = value;
        if (field === 'SalesHub__Housing__c') row.housing = value;
        if (field === 'SalesHub__Travel_Phone_EA_Allow__c') row.travel = value;

        this.recalculateRow(row);
        this.recalculateTotals();
    }

    recalculateRow(row) {
        const hours = row.fte * 38;
        const salary = hours * row.rate * 52;

        row.salaryExSuper = salary + (row.housing || 0) + (row.travel || 0);

        row.superAmount =
            row.location === 'Ministry Perm (Clg)'
                ? 10000 * row.fte
                : row.salaryExSuper * 0.12;

        row.annualLeave = row.salaryExSuper * 4 / 52 * row.fte;
    }

    // recalculateTotals() {
    //     let totalFte = 0;
    //     let totalHousing = 0;
    //     let totalTravel = 0;
    //     let totalSalary = 0;
    //     let totalSuper = 0;
    //     let totalLeave = 0;

    //     this.rows.forEach(r => {
    //         //totalFte += r.fte || 0;
    //         totalFte = Number(totalFte.toFixed(2));
    //         totalHousing += r.housing || 0;
    //         totalTravel += r.travel || 0;
    //         totalSalary += r.salaryExSuper || 0;
    //         totalSuper += r.superAmount || 0;
    //         totalLeave += r.annualLeave || 0;
    //     });

    //     this.totals = {
    //         rowCount: this.rows.length,
    //         totalFte,
    //         totalHousing,
    //         totalTravel,
    //         totalSalaryExSuper: totalSalary,
    //         totalSuper,
    //         totalAnnualLeave: totalLeave
    //     };
    // }
        recalculateTotals() {
    let totalFte = 0;
    let totalHousing = 0;
    let totalTravel = 0;
    let totalSalary = 0;
    let totalSuper = 0;
    let totalLeave = 0;

    this.rows.forEach(r => {
        totalFte += r.fte || 0;
        totalHousing += r.housing || 0;
        totalTravel += r.travel || 0;
        totalSalary += r.salaryExSuper || 0;
        totalSuper += r.superAmount || 0;
        totalLeave += r.annualLeave || 0;
    });

    this.totals = {
        rowCount: this.rows ? this.rows.length : 0,
        totalFte: Number(totalFte.toFixed(2)),
        totalHousing,
        totalTravel,
        totalSalaryExSuper: totalSalary,
        totalSuper,
        totalAnnualLeave: totalLeave
    };
}


    handleSave() {
        const updates = Object.values(this.draftValues);
        if (!updates.length) {
            this.showToast('No Changes', 'Nothing to save', 'info');
            return;
        }

        updatePayrollRecords({ updates })
            .then(() => {
                this.showToast('Success', 'Payroll updated successfully', 'success');
                // Clear edits before reload to avoid flicker/invalid draft state
                this.draftValues = {};
                this.loadData();
            })
            .catch(() => {
                this.showToast('Error', 'Save failed', 'error');
            });
    }

    handleCancel() {
        this.loadData();
    }

    navigateToRecord(event) {
        this[NavigationMixin.Navigate]({
            type: 'standard__recordPage',
            attributes: {
                recordId: event.currentTarget.dataset.id,
                objectApiName: event.currentTarget.dataset.object,
                actionName: 'view'
            }
        });
    }

    showToast(title, message, variant) {
        this.dispatchEvent(new ShowToastEvent({ title, message, variant }));
    }
}