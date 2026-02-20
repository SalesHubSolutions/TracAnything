import { LightningElement, track, wire } from 'lwc';
import { NavigationMixin } from 'lightning/navigation';
import getPayrollData from '@salesforce/apex/PayrollInputController.getPayrollData';
import updatePayrollRecords from '@salesforce/apex/PayrollInputController.updatePayrollRecords';
import { ShowToastEvent } from 'lightning/platformShowToastEvent';
import getSessionalPayrollRecords from '@salesforce/apex/PayrollInputController.getSessionalPayrollRecords';


export default class PayrollInput extends NavigationMixin(LightningElement) {

    @track rows = [];
    @track summaryRows = [];
    @track payrollData = [];

    sLGrandTotal = 0;
    grandTotalInclSuper = 0;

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

    @wire(getSessionalPayrollRecords)
    wiredData({ data, error }) {
        if (data) {

            // Prepare data for UI calculations
            this.payrollData = data.map(rec => ({
                Id: rec.Id,
                glCode: rec.GL_Account__r?.GL_Code__c,
                location: rec.Primary_Location__c,
                lecturer: rec.Resources__r?.Name,
                rate: rec.Ordinary_Rate_of_Pay__c || 0,
                hours: rec.Hours__c || 0,
                total: (rec.Ordinary_Rate_of_Pay__c || 0) *
                    (rec.Hours__c || 0),
                totalInclSuper:
                    ((rec.Ordinary_Rate_of_Pay__c || 0) *
                        (rec.Hours__c || 0)) * 1.12
            }));

            this.calculateGrandTotals();

        } else if (error) {
            console.error(error);
            this.showToast('Error', 'Failed to load payroll records', 'error');
        }
    }

    connectedCallback() {
        // Use unified loader to keep data shape consistent
        this.loadData();
    }

    loadData() {
        getPayrollData({ payrollYear: this.payrollYear })
            .then(result => {
                this.rows = Array.isArray(result.rows) ? result.rows.map(r => ({ ...r })) : [];
                this.summaryRows = result.summary || [];
                console.log('this.summaryRows =====>>', JSON.stringify(this.summaryRows));
                
                this.total = result.grandTotal || 0;

                this.draftValues = {};
                this.recalculateTotals();
            })
            .catch(() => {
                this.showToast('Error', 'Failed to load payroll data', 'error');
            });
    }

    handleSessionalChange(event) {
        const recordId = event.target.dataset.id;
        const field = event.target.dataset.field;
        const value = parseFloat(event.target.value) || 0;

        let row = this.payrollData.find(r => r.Id === recordId);
        if (!row) return;

        if (field === 'rate') row.rate = value;
        if (field === 'hours') row.hours = value;

        // Recalculate per row with 2 decimal places
        row.total = parseFloat((row.rate * row.hours).toFixed(2));
        row.totalInclSuper = parseFloat((row.total * 1.12).toFixed(2));

        this.calculateGrandTotals();

    }

    calculateGrandTotals() {
        let total = 0;
        let totalSuper = 0;

        this.payrollData.forEach(r => {
            total += r.total || 0;
            totalSuper += r.totalInclSuper || 0;
        });

        this.sLGrandTotal = total.toFixed(2);
        this.grandTotalInclSuper = totalSuper.toFixed(2);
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

        if (field === 'FTE__c') row.fte = value;
        if (field === 'Ordinary_Rate_of_Pay__c') row.rate = value;
        if (field === 'Housing__c') row.housing = value;
        if (field === 'Travel_Phone_EA_Allow__c') row.travel = value;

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