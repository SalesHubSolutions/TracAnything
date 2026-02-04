import { LightningElement, track } from 'lwc';
import { ShowToastEvent } from 'lightning/platformShowToastEvent';
import uploadBudgetCSV from '@salesforce/apex/BudgetUploadController.uploadBudgetCSV';
import uploadBudgetLineItemCSV from '@salesforce/apex/BudgetUploadController.uploadBudgetLineItemCSV';
import downloadTemplate from '@salesforce/apex/BudgetUploadController.downloadTemplate';
import getRecentBudgets from '@salesforce/apex/BudgetUploadController.getRecentBudgets';
import getRecentLineItems from '@salesforce/apex/BudgetUploadController.getRecentLineItems';

export default class BudgetCsvUploader extends LightningElement {
    @track uploadType = 'budget';
    @track files = [];
    @track isUploading = false;
    @track uploadResults = [];
    @track showResults = false;
    @track uploadedData = [];
    @track showDataTable = false;

    budgetColumns = [
        { label: 'Budget ID', fieldName: 'budgetIdUrl', type: 'url', typeAttributes: { label: { fieldName: 'SalesHub__Budget_ID__c' }, target: '_blank' } },
        { label: 'Budget Name', fieldName: 'SalesHub__Budget_Name__c', type: 'text' },
        { label: 'Fiscal Year', fieldName: 'SalesHub__Fiscal_Year__c', type: 'number' },
        { label: 'Status', fieldName: 'SalesHub__Status__c', type: 'text' },
        { label: 'Department', fieldName: 'SalesHub__Department__c', type: 'text' },
        { label: 'Approved Amount', fieldName: 'SalesHub__Approved_Amount__c', type: 'currency' },
        { label: 'Start Date', fieldName: 'SalesHub__Start_Date__c', type: 'date' },
        { label: 'End Date', fieldName: 'SalesHub__End_Date__c', type: 'date' }
    ];

    lineItemColumns = [
        { label: 'Line Item ID', fieldName: 'lineItemIdUrl', type: 'url', typeAttributes: { label: { fieldName: 'SalesHub__Line_Item_ID__c' }, target: '_blank' } },
        { label: 'Budget ID', fieldName: 'SalesHub__Budget_ID__c', type: 'text' },
        { label: 'Item Name', fieldName: 'SalesHub__Item_Name__c', type: 'text' },
        { label: 'Category', fieldName: 'SalesHub__Category__c', type: 'text' },
        { label: 'Line Type', fieldName: 'SalesHub__Line_Type__c', type: 'text' },
        { label: 'Amount', fieldName: 'SalesHub__Amount__c', type: 'currency' },
        { label: 'Period Start', fieldName: 'SalesHub__Period_Start_Date__c', type: 'date' },
        { label: 'Period End', fieldName: 'SalesHub__Period_End_Date__c', type: 'date' }
    ];

    get tableColumns() {
        return this.uploadType === 'budget' ? this.budgetColumns : this.lineItemColumns;
    }

    uploadTypeOptions = [
        { label: 'Budget', value: 'budget' },
        { label: 'Budget Line Items', value: 'lineItem' }
    ];

    get acceptedFormats() {
        return '.csv';
    }

    get isDisabled() {
        return this.isUploading || this.files.length === 0;
    }

    handleUploadTypeChange(event) {
        this.uploadType = event.detail.value;
        this.files = [];
        this.uploadResults = [];
        this.showResults = false;
        this.uploadedData = [];
        this.showDataTable = false;
    }

    handleFileChange(event) {
        const uploadedFiles = event.target.files;
        this.files = [];
        
        if (!uploadedFiles || uploadedFiles.length === 0) {
            this.showToast('Warning', 'No files selected', 'warning');
            return;
        }
        
        for (let i = 0; i < uploadedFiles.length; i++) {
            const file = uploadedFiles[i];
            if (file.type === 'text/csv' || file.name.endsWith('.csv')) {
                this.files.push({
                    name: file.name,
                    size: this.formatFileSize(file.size),
                    file: file,
                    id: `file-${i}-${Date.now()}` // Add unique ID for tracking
                });
            } else {
                this.showToast('Warning', `Skipped non-CSV file: ${file.name}`, 'warning');
            }
        }

        if (this.files.length === 0) {
            this.showToast('Error', 'Please select valid CSV files', 'error');
        } else {
            this.showToast('Success', `${this.files.length} file(s) selected for upload`, 'success');
        }
    }

    handleRemoveFile(event) {
        const fileName = event.target.dataset.filename;
        this.files = this.files.filter(f => f.name !== fileName);
    }

    async handleUpload() {
        if (this.files.length === 0) {
            this.showToast('Error', 'Please select at least one file', 'error');
            return;
        }

        this.isUploading = true;
        this.uploadResults = [];
        this.showResults = false;

        for (const fileObj of this.files) {
            try {
                const fileContent = await this.readFileContent(fileObj.file);
                const result = await this.uploadFile(fileObj.name, fileContent);
                
                this.uploadResults.push({
                    fileName: fileObj.name,
                    success: result.success,
                    message: result.message,
                    recordsProcessed: result.recordsProcessed,
                    recordsSuccess: result.recordsSuccess,
                    recordsFailed: result.recordsFailed,
                    errors: result.errors || []
                });
            } catch (error) {
                this.uploadResults.push({
                    fileName: fileObj.name,
                    success: false,
                    message: error.body?.message || error.message || 'Unknown error',
                    recordsProcessed: 0,
                    recordsSuccess: 0,
                    recordsFailed: 0,
                    errors: []
                });
            }
        }

        this.isUploading = false;
        this.showResults = true;
        this.files = [];

        const successCount = this.uploadResults.filter(r => r.success).length;
        const failCount = this.uploadResults.filter(r => !r.success).length;

        if (failCount === 0) {
            this.showToast('Success', `${successCount} file(s) uploaded successfully`, 'success');
        } else if (successCount === 0) {
            this.showToast('Error', `All ${failCount} file(s) failed to upload`, 'error');
        } else {
            this.showToast('Warning', `${successCount} succeeded, ${failCount} failed`, 'warning');
        }

        // Load uploaded data
        this.loadUploadedData();
    }

    async loadUploadedData() {
        try {
            if (this.uploadType === 'budget') {
                const data = await getRecentBudgets();
                this.uploadedData = data.map(record => ({
                    ...record,
                    budgetIdUrl: `/${record.Id}`
                }));
            } else {
                const data = await getRecentLineItems();
                this.uploadedData = data.map(record => ({
                    ...record,
                    lineItemIdUrl: `/${record.Id}`
                }));
            }
            this.showDataTable = this.uploadedData.length > 0;
        } catch (error) {
            console.error('Error loading data:', error);
        }
    }

    async uploadFile(fileName, fileContent) {
        if (this.uploadType === 'budget') {
            return await uploadBudgetCSV({ csvContent: fileContent, fileName: fileName });
        } else {
            return await uploadBudgetLineItemCSV({ csvContent: fileContent, fileName: fileName });
        }
    }

    readFileContent(file) {
        return new Promise((resolve, reject) => {
            const reader = new FileReader();
            reader.onload = () => resolve(reader.result);
            reader.onerror = () => reject(reader.error);
            reader.readAsText(file);
        });
    }

    handleDownloadTemplate() {
        downloadTemplate({ templateType: this.uploadType })
            .then(result => {
                if (!result) {
                    throw new Error('No template data received');
                }
                
                // Create data URI instead of Blob (Salesforce Lightning compatible)
                const csvContent = 'data:text/csv;charset=utf-8,' + encodeURIComponent(result);
                
                // Create download link
                const link = document.createElement('a');
                link.setAttribute('href', csvContent);
                link.setAttribute('download', this.uploadType === 'budget' ? 'Budget_Template.csv' : 'Budget_Line_Item_Template.csv');
                link.style.display = 'none';
                
                // Append to body, click, and remove
                document.body.appendChild(link);
                link.click();
                document.body.removeChild(link);
                
                this.showToast('Success', 'Template downloaded successfully', 'success');
            })
            .catch(error => {
                console.error('Download error:', error);
                this.showToast('Error', 'Failed to download template: ' + (error.body?.message || error.message), 'error');
            });
    }

    formatFileSize(bytes) {
        if (bytes === 0) return '0 Bytes';
        const k = 1024;
        const sizes = ['Bytes', 'KB', 'MB'];
        const i = Math.floor(Math.log(bytes) / Math.log(k));
        return Math.round(bytes / Math.pow(k, i) * 100) / 100 + ' ' + sizes[i];
    }

    showToast(title, message, variant) {
        this.dispatchEvent(new ShowToastEvent({ title, message, variant }));
    }

    downloadErrorReport(event) {
        const fileName = event.target.dataset.filename;
        const result = this.uploadResults.find(r => r.fileName === fileName);
        
        if (result && result.errors && result.errors.length > 0) {
            let csvContent = 'Row,Error\n';
            result.errors.forEach(err => {
                csvContent += `"${err.row}","${err.message}"\n`;
            });
            
            const blob = new Blob([csvContent], { type: 'text/csv' });
            const url = window.URL.createObjectURL(blob);
            const link = document.createElement('a');
            link.href = url;
            link.download = `${fileName}_errors.csv`;
            link.click();
            window.URL.revokeObjectURL(url);
        }
    }

    get uploadButtonLabel() {
        return this.isUploading ? 'Uploading...' : 'Upload Files';
    }

    getResultIcon(result) {
        return result.success ? 'utility:success' : 'utility:error';
    }

    getResultVariant(result) {
        return result.success ? 'success' : 'error';
    }
}