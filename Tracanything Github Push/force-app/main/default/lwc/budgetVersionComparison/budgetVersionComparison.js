// budgetVersionComparison.js
import { LightningElement, api, track, wire } from 'lwc';
import { ShowToastEvent } from 'lightning/platformShowToastEvent';
import getBudgetVersions from '@salesforce/apex/BudgetController.getBudgetVersions';
import compareVersions from '@salesforce/apex/BudgetController.compareVersions';
import cloneVersion from '@salesforce/apex/BudgetController.cloneVersion';
import lockBudgetVersion from '@salesforce/apex/BudgetController.lockBudgetVersion';

export default class BudgetVersionComparison extends LightningElement {
    @api budgetId;
    @track versions = [];
    @track selectedSourceVersion;
    @track selectedTargetVersion;
    @track comparisonResult;
    @track isLoading = false;
    @track showCloneModal = false;
    @track newVersionName = '';
    @track versionToClone;
    
    versionColumns = [
        { label: 'Version', fieldName: 'Name', type: 'text' },
        { label: 'Version #', fieldName: 'SalesHub__Version_Number__c', type: 'number' },
        { label: 'Type', fieldName: 'SalesHub__Version_Type__c', type: 'text' },
        { label: 'Status', fieldName: 'SalesHub__Status__c', type: 'text' },
        { 
            label: 'Total Amount', 
            fieldName: 'SalesHub__Total_Budget_Amount__c', 
            type: 'currency',
            typeAttributes: { currencyCode: 'USD' }
        },
        { label: 'Created By', fieldName: 'createdByName', type: 'text' },
        { label: 'Created Date', fieldName: 'CreatedDate', type: 'date' },
        {
            label: 'Active',
            fieldName: 'SalesHub__Is_Active__c',
            type: 'boolean'
        },
        {
            type: 'action',
            typeAttributes: {
                rowActions: [
                    { label: 'Clone', name: 'clone' },
                    { label: 'Lock', name: 'lock' },
                    { label: 'View Details', name: 'view' }
                ]
            }
        }
    ];
    
    varianceColumns = [
        { label: 'Cost Center', fieldName: 'costCenter', type: 'text' },
        // { label: 'GL Account', fieldName: 'glAccount', type: 'text' },
        { label: 'Period', fieldName: 'period', type: 'text' },
        // { 
        //     label: 'Source Amount', 
        //     fieldName: 'sourceAmount', 
        //     type: 'currency',
        //     typeAttributes: { currencyCode: 'USD' }
        // },
        { 
            label: 'Target Amount', 
            fieldName: 'targetAmount', 
            type: 'currency',
            typeAttributes: { currencyCode: 'USD' },
            cellAttributes: { alignment: 'left' }
        },
        { 
            label: 'Variance', 
            fieldName: 'variance', 
            type: 'currency',
            typeAttributes: { currencyCode: 'USD' },
            cellAttributes: { 
                class: { fieldName: 'varianceClass' },
                
            },
            cellAttributes: { alignment: 'left' }
        },
        { 
            label: 'Variance %', 
            fieldName: 'variancePercentage', 
            type: 'percent',
            typeAttributes: { minimumFractionDigits: 2 },
            cellAttributes: { alignment: 'left' }
        }
    ];
    
    connectedCallback() {
        this.loadVersions();
    }
    
    loadVersions() {
        this.isLoading = true;
        getBudgetVersions()
            .then(result => {
                this.versions = result.map(version => ({
                    ...version,
                    createdByName: version.CreatedBy.Name
                }));
                this.isLoading = false;
            })
            .catch(error => {
                this.showToast('Error', error.body.message, 'error');
                this.isLoading = false;
            });
    }
    
    handleVersionSelection(event) {
        const versionId = event.detail.value;
        const selectionType = event.target.dataset.type;
        
        if (selectionType === 'source') {
            this.selectedSourceVersion = versionId;
        } else {
            this.selectedTargetVersion = versionId;
        }
    }
    
    handleCompare() {
        if (!this.selectedSourceVersion || !this.selectedTargetVersion) {
            this.showToast('Warning', 'Please select both versions to compare', 'warning');
            return;
        }
        
        this.isLoading = true;
        compareVersions({ 
            sourceVersionId: this.selectedSourceVersion,
            targetVersionId: this.selectedTargetVersion
        })
            .then(result => {
                this.comparisonResult = {
                    totalVariance: result.totalVariance,
                    variancePercentage: result.variancePercentage,
                    lineVariances: result.lineVariances.map(v => ({
                        ...v,
                        varianceClass: v.variance > 0 ? 'slds-text-color_success' : 'slds-text-color_error'
                    }))
                };
                this.showToast('Success', 'Comparison completed', 'success');
            })
            .catch(error => {
                this.showToast('Error', error.body.message, 'error');
            })
            .finally(() => {
                this.isLoading = false;
            });
    }
    
    handleRowAction(event) {
        const action = event.detail.action;
        const row = event.detail.row;
        
        switch (action.name) {
            case 'clone':
                this.versionToClone = row.Id;
                this.newVersionName = row.Name + ' (Copy)';
                this.showCloneModal = true;
                break;
            case 'lock':
                this.handleLockVersion(row.Id);
                break;
            case 'view':
                this.handleViewVersion(row.Id);
                break;
        }
    }
    
    handleCloneVersion() {
        if (!this.newVersionName) {
            this.showToast('Warning', 'Please enter a name for the new version', 'warning');
            return;
        }
        
        this.isLoading = true;
        cloneVersion({ 
            sourceVersionId: this.versionToClone,
            newVersionName: this.newVersionName
        })
            .then(newVersionId => {
                this.showToast('Success', 'Version cloned successfully', 'success');
                this.handleCloseCloneModal();
                this.loadVersions();
            })
            .catch(error => {
                this.showToast('Error', error.body.message, 'error');
            })
            .finally(() => {
                this.isLoading = false;
            });
    }
    
    handleLockVersion(versionId) {
        this.isLoading = true;
        lockBudgetVersion({ versionId: versionId })
            .then(() => {
                this.showToast('Success', 'Version locked successfully', 'success');
                this.loadVersions();
            })
            .catch(error => {
                this.showToast('Error', error.body.message, 'error');
            })
            .finally(() => {
                this.isLoading = false;
            });
    }
    
    handleViewVersion(versionId) {
        // Navigate to version detail or emit event
        const selectEvent = new CustomEvent('versionselect', {
            detail: { versionId: versionId }
        });
        this.dispatchEvent(selectEvent);
    }
    
    handleVersionNameChange(event) {
        this.newVersionName = event.target.value;
    }
    
    handleCloseCloneModal() {
        this.showCloneModal = false;
        this.versionToClone = null;
        this.newVersionName = '';
    }
    
    get versionOptions() {
        return this.versions.map(v => ({
            label: `${v.Name} (v${v.SalesHub__Version_Number__c}) - ${v.SalesHub__Version_Type__c}`,
            value: v.Id
        }));
    }
    
    get hasComparison() {
        return this.comparisonResult && this.comparisonResult.lineVariances;
    }
    
    get varianceColor() {
        if (!this.comparisonResult) return '';
        return this.comparisonResult.totalVariance > 0 ? 'success' : 'error';
    }
    
    showToast(title, message, variant) {
        this.dispatchEvent(new ShowToastEvent({
            title: title,
            message: message,
            variant: variant
        }));
    }
}