// budgetScenarioModeling.js
import { LightningElement, api, track, wire } from 'lwc';
import { ShowToastEvent } from 'lightning/platformShowToastEvent';
import getDrivers from '@salesforce/apex/BudgetController.getDrivers';
import saveDrivers from '@salesforce/apex/BudgetController.saveDrivers';
import applyDriversToVersion from '@salesforce/apex/BudgetController.applyDriversToVersion';
import getBudgetLines from '@salesforce/apex/BudgetController.getBudgetLines';

export default class BudgetScenarioModeling extends LightningElement {
    @api budgetVersionId;
    @track drivers = [];
    @track budgetLines = [];
    @track isLoading = false;
    @track showDriverForm = false;
    @track selectedDriver = {};
    
    driverTypeOptions = [
        { label: 'Headcount', value: 'Headcount' },
        { label: 'Volume', value: 'Volume' },
        { label: 'Growth Rate', value: 'Growth Rate' },
        { label: 'Inflation Rate', value: 'Inflation Rate' },
        { label: 'Currency Rate', value: 'Currency Rate' },
        { label: 'Custom', value: 'Custom' }
    ];
    
    valueTypeOptions = [
        { label: 'Percentage', value: 'Percentage' },
        { label: 'Amount', value: 'Amount' },
        { label: 'Count', value: 'Count' }
    ];
    
    columns = [
        { label: 'Driver Name', fieldName: 'Name', type: 'text' },
        { label: 'Type', fieldName: 'Driver_Type__c', type: 'text' },
        { label: 'Value', fieldName: 'Value__c', type: 'number', editable: true },
        { label: 'Value Type', fieldName: 'Value_Type__c', type: 'text' },
        { label: 'Cost Center', fieldName: 'costCenterName', type: 'text' },
        { label: 'GL Account', fieldName: 'glAccountName', type: 'text' },
        {
            type: 'action',
            typeAttributes: {
                rowActions: [
                    { label: 'Edit', name: 'edit' },
                    { label: 'Delete', name: 'delete' }
                ]
            }
        }
    ];
    
    connectedCallback() {
        this.loadDrivers();
        this.loadBudgetLines();
    }
    
    loadDrivers() {
        this.isLoading = true;
        getDrivers({ budgetVersionId: this.budgetVersionId })
            .then(result => {
                this.drivers = result.map(driver => ({
                    ...driver,
                    costCenterName: driver.Apply_To_Cost_Center__r ? driver.Apply_To_Cost_Center__r.Name : '',
                    glAccountName: driver.Apply_To_GL_Account__r ? driver.Apply_To_GL_Account__r.Name : ''
                }));
                this.isLoading = false;
            })
            .catch(error => {
                this.showToast('Error', error.body.message, 'error');
                this.isLoading = false;
            });
    }
    
    loadBudgetLines() {
        getBudgetLines({ budgetVersionId: this.budgetVersionId, groupBy: 'costCenter' })
            .then(result => {
                this.budgetLines = result;
            })
            .catch(error => {
                this.showToast('Error', error.body.message, 'error');
            });
    }
    
    handleRowAction(event) {
        const action = event.detail.action;
        const row = event.detail.row;
        
        switch (action.name) {
            case 'edit':
                this.selectedDriver = { ...row };
                this.showDriverForm = true;
                break;
            case 'delete':
                this.deleteDriver(row.Id);
                break;
        }
    }
    
    handleSaveDrivers(event) {
        const draftValues = event.detail.draftValues;
        this.isLoading = true;
        
        const updatedDrivers = this.drivers.map(driver => {
            const draftValue = draftValues.find(draft => draft.Id === driver.Id);
            return draftValue ? { ...driver, ...draftValue } : driver;
        });
        
        saveDrivers({ driversJson: JSON.stringify(updatedDrivers) })
            .then(() => {
                this.showToast('Success', 'Drivers saved successfully', 'success');
                this.loadDrivers();
                this.template.querySelector('lightning-datatable').draftValues = [];
            })
            .catch(error => {
                this.showToast('Error', error.body.message, 'error');
            })
            .finally(() => {
                this.isLoading = false;
            });
    }
    
    handleApplyDrivers() {
        this.isLoading = true;
        applyDriversToVersion({ budgetVersionId: this.budgetVersionId })
            .then(() => {
                this.showToast('Success', 'Drivers applied successfully', 'success');
                this.loadBudgetLines();
            })
            .catch(error => {
                this.showToast('Error', error.body.message, 'error');
            })
            .finally(() => {
                this.isLoading = false;
            });
    }
    
    handleNewDriver() {
        this.selectedDriver = {
            Budget_Version__c: this.budgetVersionId,
            Value_Type__c: 'Percentage'
        };
        this.showDriverForm = true;
    }
    
    handleCloseDriverForm() {
        this.showDriverForm = false;
        this.selectedDriver = {};
    }
    
    handleDriverFormSubmit(event) {
        event.preventDefault();
        const fields = event.detail.fields;
        this.template.querySelector('lightning-record-edit-form').submit(fields);
    }
    
    handleDriverFormSuccess() {
        this.showToast('Success', 'Driver saved successfully', 'success');
        this.handleCloseDriverForm();
        this.loadDrivers();
    }
    
    deleteDriver(driverId) {
        // Implementation for delete
        this.showToast('Info', 'Delete functionality to be implemented', 'info');
    }
    
    get totalBudget() {
        return this.budgetLines.reduce((sum, line) => {
            return sum + (line.calculatedAmount || line.amount || 0);
        }, 0);
    }
    
    get hasDrivers() {
        return this.drivers && this.drivers.length > 0;
    }
    
    showToast(title, message, variant) {
        this.dispatchEvent(new ShowToastEvent({
            title: title,
            message: message,
            variant: variant
        }));
    }
}