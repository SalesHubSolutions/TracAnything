import { LightningElement, api } from 'lwc';
import { ShowToastEvent } from 'lightning/platformShowToastEvent';
import { NavigationMixin } from 'lightning/navigation';
import createProject from '@salesforce/apex/NewProgramModalController.createProject';
import getPriorityPicklistValues from '@salesforce/apex/NewProgramModalController.getPriorityPicklistValues';
import getStatusPicklistValues from '@salesforce/apex/NewProgramModalController.getStatusPicklistValues';
import checkProjectNameExists from '@salesforce/apex/NewProgramModalController.checkProjectNameExists';
import searchPMs from '@salesforce/apex/NewProgramModalController.searchPMs';
import searchAccounts from '@salesforce/apex/NewProgramModalController.searchAccounts';
import searchPrograms from '@salesforce/apex/NewProgramModalController.searchPrograms';

export default class NewProgramModal extends NavigationMixin(LightningElement) {
    @api isModalOpen = false;

    
    programName = ''; 
    programOwner = ''; 
    programOwnerId = '';
    portfolio = ''; 
    account = ''; 
    startDate = ''; 
    baselineStartDate = '';
    programBudget = ''; 
    completeActions = ''; 
    programReference = ''; 
    priority = '';
    status = ''; 
    endDate = ''; 
    baselineEndDate = ''; 
    totalProjectBudget = ''; 
    totalActions = ''; 

    // Hours Information Section - Billable fields
    hoursScheduledBillable = ''; // Will map to Total Project Hours
    hoursCompletedBillable = ''; // Will map to Invoiced Time
    hoursRemainingBillable = ''; // Will map to UnInvoiced Time
    projectedHoursRemainingBillable = ''; // NOT MAPPED
    projectedTotalHoursBillable = ''; // NOT MAPPED

    // Hours Information Section - Non Billable fields
    hoursScheduledNonBillable = ''; // Will be combined with billable for Estimated Time
    hoursCompletedNonBillable = ''; // NOT MAPPED
    hoursRemainingNonBillable = ''; // NOT MAPPED
    projectedHoursRemainingNonBillable = ''; // NOT MAPPED
    projectedTotalHoursNonBillable = ''; // NOT MAPPED

    // Financial Information Section - Billable fields
    hoursScheduledValueBillable = ''; // Will map to Billable Revenue
    hoursCompletedValueBillable = ''; // Will map to Total Spent
    hoursRemainingValueBillable = ''; // NOT MAPPED (Budget Remaining is formula)

    // Financial Information Section - Cost fields
    hoursScheduledValueCost = ''; // Will map to Estimated Cost Investment
    hoursCompletedValueCost = ''; // NOT MAPPED (Actual Cost is formula)
    hoursRemainingValueCost = ''; // NOT MAPPED (ETC is formula)

    // Financial Information Section - Rich Text fields
    objectives = ''; // Will map to Objective (text area, HTML stripped)
    programNotes = ''; // Will map to Description

    // System Information Section
    ganttSortOrder = ''; // NOT MAPPED - remove or add custom field

    // Additional fields for Project object
    programLookup = ''; // Optional: Link to Program
    programLookupId = ''; // Program ID

    // Dropdown options - will be populated from Apex
    priorityOptions = [];
    statusOptions = [];

    // Lookup options
    pmOptions = [];
    accountOptions = [];
    programOptions = [];

    // Loading and UI state
    isLoading = false;
    isProjectNameChecking = false;
    projectNameExists = false;
    projectNameError = '';

    // Debounce timers
    projectNameCheckTimeout;
    pmSearchTimeout;
    accountSearchTimeout;
    programSearchTimeout;

    connectedCallback() {
        this.loadPicklistValues();
        this.searchForAccounts();
        this.searchForPrograms();
    }

    /**
     * Load picklist values from Salesforce
     */
    loadPicklistValues() {
        // Load Priority options
        getPriorityPicklistValues()
            .then(result => {
                console.log('Priority picklist values from Salesforce:', JSON.stringify(result));
                this.priorityOptions = [
                    { label: '--None--', value: '' },
                    ...result.map(item => ({
                        label: item.label,
                        value: item.value
                    }))
                ];
                console.log('Priority options loaded:', JSON.stringify(this.priorityOptions));
            })
            .catch(error => {
                console.error('Error loading priority values:', error);
                // Fallback to hardcoded values
                this.priorityOptions = [
                    { label: '--None--', value: '' },
                    { label: 'High', value: 'High' },
                    { label: 'Medium', value: 'Medium' },
                    { label: 'Low', value: 'Low' }
                ];
            });

        // Load Status options
        getStatusPicklistValues()
            .then(result => {
                console.log('Status picklist values from Salesforce:', JSON.stringify(result));
                this.statusOptions = [
                    { label: '--None--', value: '' },
                    ...result.map(item => ({
                        label: item.label,
                        value: item.value
                    }))
                ];
                console.log('Status options loaded:', JSON.stringify(this.statusOptions));
            })
            .catch(error => {
                console.error('Error loading status values:', error);
                // Fallback to hardcoded values - UPDATE THESE to match your org's values
                this.statusOptions = [
                    { label: '--None--', value: '' },
                    { label: 'Planning', value: 'Planning' },
                    { label: 'In Progress', value: 'In Progress' },
                    { label: 'On Hold', value: 'On Hold' },
                    { label: 'Completed', value: 'Completed' },
                    { label: 'Cancelled', value: 'Cancelled' }
                ];
            });
    }

    @api
    openModal() {
        this.isModalOpen = true;
    }

    closeModal() {
        this.isModalOpen = false;
        this.resetForm();
    }

    // Event Handlers for all fields
    handleProgramNameChange(event) {
        this.programName = event.target.value;
        this.projectNameError = '';
        console.log('program is in working process:', this.programName);
       
        
        // Debounce the name check
        if (this.projectNameCheckTimeout) {
            clearTimeout(this.projectNameCheckTimeout);
        }
        
        if (this.programName && this.programName.length > 2) {
            this.projectNameCheckTimeout = setTimeout(() => {
                this.checkProjectName();
            }, 500);
        }
         
    }

    checkProjectName() {
        this.isProjectNameChecking = true;
        
        checkProjectNameExists({ projectName: this.programName })
            .then(exists => {
                this.projectNameExists = exists;
                if (exists) {
                    this.projectNameError = 'A project with this name already exists';
                }
            })
            .catch(error => {
                console.error('Error checking project name:', error);
            })
            .finally(() => {
                this.isProjectNameChecking = false;
            });
    }
    
    handleProgramOwnerChange(event) {
        const searchKey = event.target.value;
        this.programOwner = searchKey;
        console.log('program owner is being clicked', this.programOwner);
        
        // Debounce the search
        if (this.pmSearchTimeout) {
            clearTimeout(this.pmSearchTimeout);
        }
        
        if (searchKey && searchKey.length > 2) {
            this.pmSearchTimeout = setTimeout(() => {
                this.searchForPMs(searchKey);
            }, 300);
        } else {
            this.pmOptions = [];
        }
    }


    searchForPMs(searchKey) {
        searchPMs({ searchKey: searchKey })
            .then(result => {
                this.pmOptions = result.map(item => ({
                    label: item.label,
                    value: item.value
                }));
            })
            .catch(error => {
                console.error('Error searching PMs:', error);
                this.pmOptions = [];
            });
    }


    handlePMSelect(event) {
        this.programOwnerId = event.detail.value;
        // Find the selected PM's name
        const selectedPM = this.pmOptions.find(opt => opt.value === this.programOwnerId);
        if (selectedPM) {
            this.programOwner = selectedPM.label;
        }
    }

    handlePortfolioChange(event) {
        this.portfolio = event.target.value;
        console.log('Portfolio (NOT MAPPED):', this.portfolio);
    }

    handleAccountChange(event) {
        const searchKey = event.target.value;
        this.account = searchKey;
        console.log('Account is being clicked', this.account);
        
        // Debounce the search
        if (this.accountSearchTimeout) {
            clearTimeout(this.accountSearchTimeout);
        }
        
        if (searchKey && searchKey.length > 2) {
            this.accountSearchTimeout = setTimeout(() => {
                // this.searchForAccounts(searchKey);
            }, 300);
        } else {
            this.accountOptions = [];
        }
    }

    searchForPrograms() {
        searchPrograms({  })
            .then(result => {
                console.log('result of program', JSON.stringify(result));
                this.programOptions = result.map(item => ({
                    label: item.Name,
                    value: item.Id
                }));
            })
            .catch(error => {
                console.error('Error searching programs:', error);
                this.programOptions = [];
            });
    }

    /**
     * Search for accounts
     */
    searchForAccounts() {
        searchAccounts()
            .then(result => {
                console.log('result:', JSON.stringify(result));
                this.accountOptions = result.map(item => ({
                    label: item.Name,
                    value: item.Id
                }));
                console.log('this.accountOptions', JSON.stringify(this.accountOptions));
            })
            .catch(error => {
                console.error('Error searching accounts:', error);
                this.accountOptions = [];
            });
    }

 
    handleAccountSelect(event) {
        this.account = event.detail.value;
    }

    handleProgramLookupChange(event) {
        const searchKey = event.target.value;
        this.programLookup = searchKey;
        
        // Debounce the search
        if (this.programSearchTimeout) {
            clearTimeout(this.programSearchTimeout);
        }
        
        if (searchKey && searchKey.length > 2) {
            this.programSearchTimeout = setTimeout(() => {
                // this.searchForPrograms(searchKey);
            }, 300);
        } else {
            this.programOptions = [];
        }
    }

   

    handleProgramSelect(event) {
        this.programLookupId = event.detail.value;
        const selectedProgram = this.programOptions.find(opt => opt.value === this.programLookupId);
        if (selectedProgram) {
            this.programLookup = selectedProgram.label;
        }
    }

    handleStartDateChange(event) {
        this.startDate = event.target.value;
        console.log('startdate is working', this.startDate);
    }

    handleBaselineStartDateChange(event) {
        this.baselineStartDate = event.target.value;
        console.log('Baseline Start Date (NOT MAPPED):', this.baselineStartDate);
    }

    handleProgramBudgetChange(event) {
        this.programBudget = event.target.value;
        console.log('programbudget is working', this.programBudget);

        
    }

    handleCompleteActionChange(event) {
        this.completeActions = event.target.value;
        console.log('Complete Actions (NOT MAPPED):', this.completeActions);
    }

    handleProgramReferenceChange(event) {
        this.programReference = event.target.value;
        console.log('programReference is working', this.programReference);
    }

    handlePriorityChange(event) {
        this.priority = event.target.value;
        console.log('priority is working', this.priority);
    }

    handleStatusChange(event) {
        this.status = event.target.value;
        console.log('status is working', this.status);
        console.log('status value:', this.status);
    }

    handleEndDateChange(event) {
        this.endDate = event.target.value;
        console.log('endDate is working', this.endDate);
    }

    handleBaselineEndDateChange(event) {
        this.baselineEndDate = event.target.value;
        console.log('Baseline End Date (NOT MAPPED):', this.baselineEndDate);
    }

    handleTotalProjectBudgetChange(event) {
        this.totalProjectBudget = event.target.value;
        console.log('Total Project Budget (NOT MAPPED):', this.totalProjectBudget);
    }

    handleTotalActionChange(event) {
        this.totalActions = event.target.value;
        console.log('Total Actions (NOT MAPPED):', this.totalActions);
    }

    // Hours Information Section - Billable fields
    handleHoursScheduledBillableChange(event) {
        this.hoursScheduledBillable = event.target.value;
        console.log('Hours Scheduled Billable:', this.hoursScheduledBillable);
        
    }

    handleHoursCompletedBillableChange(event) {
        this.hoursCompletedBillable = event.target.value;
        console.log('Hours Completed Billable:', this.hoursCompletedBillable);
    }

    handleHoursRemainingBillableChange(event) {
        this.hoursRemainingBillable = event.target.value;
        console.log('Hours Remaining Billable:', this.hoursRemainingBillable);
    }

    handleProjectedHoursRemainingBillableChange(event) {
        this.projectedHoursRemainingBillable = event.target.value;
        console.log('Projected Hours Remaining Billable:', this.projectedHoursRemainingBillable);
    }

    handleProjectedTotalHoursBillableChange(event) {
        this.projectedTotalHoursBillable = event.target.value;
        console.log('Projected Total Hours Billable:', this.projectedTotalHoursBillable);
    }

    handleHoursScheduledNonBillableChange(event) {
        this.hoursScheduledNonBillable = event.target.value;
        console.log('Hours Scheduled Non Billable:', this.hoursScheduledNonBillable);
    }

    handleHoursCompletedNonBillableChange(event) {
        this.hoursCompletedNonBillable = event.target.value;
        console.log('Hours Completed Non Billable:', this.hoursCompletedNonBillable);
    }

    handleHoursRemainingNonBillableChange(event) {
        this.hoursRemainingNonBillable = event.target.value;
        console.log('Hours Remaining Non Billable:', this.hoursRemainingNonBillable);
    }

    handleProjectedHoursRemainingNonBillableChange(event) {
        this.projectedHoursRemainingNonBillable = event.target.value;
        console.log('Projected Hours Remaining Non Billable:', this.projectedHoursRemainingNonBillable);
    }

    handleProjectedTotalHoursNonBillableChange(event) {
        this.projectedTotalHoursNonBillable = event.target.value;
        console.log('Projected Total Hours Non Billable:', this.projectedTotalHoursNonBillable);
    }

    // Financial information section
    handleHoursScheduledvalueBillableChange(event) {
        this.hoursScheduledValueBillable = event.target.value;
        console.log('Hours Scheduled Value Billable:', this.hoursScheduledValueBillable);
    }

    handleHoursCompletedValueBillableChange(event) {
        this.hoursCompletedValueBillable = event.target.value;
        console.log('Hours Completed Value Billable:', this.hoursCompletedValueBillable);
    }

    handleHoursRemainingValueBillableChange(event) {
        this.hoursRemainingValueBillable = event.target.value;
        console.log('Hours Remaining Value Billable:', this.hoursRemainingValueBillable);
    }

    handleHoursScheduledValueCostChange(event) {
        this.hoursScheduledValueCost = event.target.value;
        console.log('hrs scheduled value cost change is working', this.hoursScheduledValueCost);
    }

    handleHoursCompletedValueCostChange(event) {
        this.hoursCompletedValueCost = event.target.value;
        console.log('Hours Completed Value Cost:', this.hoursCompletedValueCost);
    }

    handleHoursRemainingValueCostChange(event) {
        this.hoursRemainingValueCost = event.target.value;
        console.log('Hours Remaining Value Cost:', this.hoursRemainingValueCost);
    }

    handleObjectivesChange(event) {
        this.objectives = event.target.value;
        console.log('Objectives:', this.objectives);
    }

    handleProgramNotesChange(event) {
        this.programNotes = event.target.value;
        console.log('program note is working', this.programNotes);
    }

    handleGanttSortOrderChange(event) {
        this.ganttSortOrder = event.target.value;
        console.log('Gantt Sort Order (NOT MAPPED):', this.ganttSortOrder);
    }

    /**
     * Validate form before submission
     */
    validateForm() {
        // Check required fields
        if (!this.programName) {
            this.showToast('Error', 'Please fill in the Project Name', 'error');
            return false;
        }

        // Check if project name already exists
        if (this.projectNameExists) {
            this.showToast('Error', 'A project with this name already exists', 'error');
            return false;
        }

        return true;
    }

    /**
     * Handle Save button click
     */
    handleSave() {
        console.log('=== SAVE BUTTON CLICKED ===');
        console.log('Current status value before save:', this.status);
        console.log('Status options available:', JSON.stringify(this.statusOptions));
        
        // Validate form
        if (!this.validateForm()) {
            return;
        }

        this.isLoading = true;

        // Create project data object
        const projectData = this.buildProjectData();
        console.log('Project data being sent to Apex:', JSON.stringify(projectData));

        // Call Apex method to save
        createProject({ projectData: projectData })
            .then(result => {
                console.log('Record created successfully with ID:', result);
                this.showToast('Success', 'Project created successfully', 'success');
                
                // Dispatch event with created record ID
                this.dispatchEvent(new CustomEvent('save', {
                    detail: {
                        recordId: result,
                        projectData: projectData
                    }
                }));
                
                this.closeModal();
                
                // Navigate to the newly created record
                this[NavigationMixin.Navigate]({
                    type: 'standard__recordPage',
                    attributes: {
                        recordId: result,
                        objectApiName: 'SalesHub__Program__c',
                        actionName: 'view'
                    }
                });
            })
            .catch(error => {
                console.error('Error creating project:', error);
                console.error('Error details:', JSON.stringify(error));
                this.showToast('Error', this.getErrorMessage(error), 'error');
            })
            .finally(() => {
                this.isLoading = false;
            });
    }

    /**
     * Handle Save & New button click
     */
    handleSaveAndNew() {
        console.log('=== SAVE & NEW BUTTON CLICKED ===');
        
        // Validate form
        if (!this.validateForm()) {
            return;
        }

        this.isLoading = true;

        const projectData = this.buildProjectData();
        console.log('Project data being sent to Apex:', JSON.stringify(projectData));

        createProject({ projectData: projectData })
            .then(result => {
                console.log('Record created successfully with ID:', result);
                this.showToast('Success', 'Project created successfully', 'success');
                
                this.dispatchEvent(new CustomEvent('saveandnew', {
                    detail: {
                        recordId: result,
                        projectData: projectData
                    }
                }));
                
                this.resetForm();
            })
            .catch(error => {
                console.error('Error creating project:', error);
                console.error('Error details:', JSON.stringify(error));
                this.showToast('Error', this.getErrorMessage(error), 'error');
            })
            .finally(() => {
                this.isLoading = false;
            });
    }

    /**
     * Build project data object from form fields
     */
    buildProjectData() {
        return {
            // Information fields
            programName: this.programName, // → Project Name
            programOwner: this.programOwnerId || this.programOwner, // → PM
            portfolio: this.portfolio, // NOT MAPPED
            account: this.account, // → Company Name
            startDate: this.startDate, // → Project Start Date
            baselineStartDate: this.baselineStartDate, // NOT MAPPED
            programBudget: this.programBudget, // → Project Budget
            completeActions: this.completeActions, // NOT MAPPED
            programReference: this.programReference, // → Authorization
            priority: this.priority, // → Priority
            status: this.status, // → Status
            endDate: this.endDate, // → ProjectEndDate
            baselineEndDate: this.baselineEndDate, // → Estimated Completion Date
            totalProjectBudget: this.totalProjectBudget, // → Total Budget
            totalActions: this.totalActions, // NOT MAPPED
            
            // Hours Information - Billable
            hoursScheduledBillable: this.hoursScheduledBillable, // → Total Project Hours
            hoursCompletedBillable: this.hoursCompletedBillable, // → Invoiced Time
            hoursRemainingBillable: this.hoursRemainingBillable, // → UnInvoiced Time
            projectedHoursRemainingBillable: this.projectedHoursRemainingBillable, // NOT MAPPED
            projectedTotalHoursBillable: this.projectedTotalHoursBillable, // NOT MAPPED
            
            // Hours Information - Non Billable
            hoursScheduledNonBillable: this.hoursScheduledNonBillable, // Used in calculation
            hoursCompletedNonBillable: this.hoursCompletedNonBillable, // NOT MAPPED
            hoursRemainingNonBillable: this.hoursRemainingNonBillable, // NOT MAPPED
            projectedHoursRemainingNonBillable: this.projectedHoursRemainingNonBillable, // NOT MAPPED
            projectedTotalHoursNonBillable: this.projectedTotalHoursNonBillable, // NOT MAPPED
            
            // Financial Information - Billable
            hoursScheduledValueBillable: this.hoursScheduledValueBillable, // → Billable Revenue
            hoursCompletedValueBillable: this.hoursCompletedValueBillable, // → Total Spent
            hoursRemainingValueBillable: this.hoursRemainingValueBillable, // NOT MAPPED
            
            // Financial Information - Cost
            hoursScheduledValueCost: this.hoursScheduledValueCost, // → Estimated Cost
            hoursCompletedValueCost: this.hoursCompletedValueCost, // NOT MAPPED
            hoursRemainingValueCost: this.hoursRemainingValueCost, // NOT MAPPED
            
            // Financial Information - Rich Text
            objectives: this.objectives, // → Objective (stripped HTML)
            programNotes: this.programNotes, // → Description
            
            // System Information
            ganttSortOrder: this.ganttSortOrder, // NOT MAPPED
            
            // Additional Project-specific fields
            programLookup: this.programLookupId // → Program (optional)
        };
    }

    /**
     * Reset all form fields
     */
    resetForm() {
        // Reset Information fields
        this.programName = '';
        this.programOwner = '';
        this.programOwnerId = '';
        this.portfolio = '';
        this.account = '';
        this.startDate = '';
        this.baselineStartDate = '';
        this.programBudget = '';
        this.completeActions = '';
        this.programReference = '';
        this.priority = '';
        this.status = '';
        this.endDate = '';
        this.baselineEndDate = '';
        this.totalProjectBudget = '';
        this.totalActions = '';
        
        // Reset Hours Information - Billable
        this.hoursScheduledBillable = '';
        this.hoursCompletedBillable = '';
        this.hoursRemainingBillable = '';
        this.projectedHoursRemainingBillable = '';
        this.projectedTotalHoursBillable = '';
        
        // Reset Hours Information - Non Billable
        this.hoursScheduledNonBillable = '';
        this.hoursCompletedNonBillable = '';
        this.hoursRemainingNonBillable = '';
        this.projectedHoursRemainingNonBillable = '';
        this.projectedTotalHoursNonBillable = '';
        
        // Reset Financial Information - Billable
        this.hoursScheduledValueBillable = '';
        this.hoursCompletedValueBillable = '';
        this.hoursRemainingValueBillable = '';
        
        // Reset Financial Information - Cost
        this.hoursScheduledValueCost = '';
        this.hoursCompletedValueCost = '';
        this.hoursRemainingValueCost = '';
        
        // Reset Financial Information - Rich Text
        this.objectives = '';
        this.programNotes = '';
        
        // Reset System Information
        this.ganttSortOrder = '';
        
        // Reset Program lookup
        this.programLookup = '';
        this.programLookupId = '';
        
        // Reset validation states
        this.projectNameExists = false;
        this.projectNameError = '';
        
        // Reset lookup options
        this.pmOptions = [];
        // Don't reset account and program options as they're loaded on init
        // this.accountOptions = [];
        // this.programOptions = [];
    }

    /**
     * Show toast message
     */
    showToast(title, message, variant) {
        const event = new ShowToastEvent({
            title: title,
            message: message,
            variant: variant
        });
        this.dispatchEvent(event);
    }

    /**
     * Extract error message from exception
     */
    getErrorMessage(error) {
        if (error.body && error.body.message) {
            return error.body.message;
        } else if (error.message) {
            return error.message;
        } else if (typeof error === 'string') {
            return error;
        }
        return 'An unknown error occurred';
    }

    /**
     * Getter to check if save button should be disabled
     */
    get isSaveDisabled() {
        return this.isLoading || this.isProjectNameChecking || this.projectNameExists || !this.programName;
    }
}