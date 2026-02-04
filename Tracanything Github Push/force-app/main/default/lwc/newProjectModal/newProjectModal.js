import { LightningElement, track } from 'lwc';
import { NavigationMixin } from 'lightning/navigation';
import getOpportunityName from '@salesforce/apex/NewProjectModalController.getOpportunityName';
import SaveProjectRecord from '@salesforce/apex/NewProjectModalController.SaveProjectRecord';
import { ShowToastEvent } from 'lightning/platformShowToastEvent';
 
export default class NewProjectModal extends NavigationMixin(LightningElement) {
 
    // Modal state
    @track showNewProjectModal = true;

    // Project form fields - FIXED: Initialize with empty strings instead of undefined
    @track projectName = '';
    @track projectBudget = '';
    @track opportunitySearch = '';
    @track opportunityOptions = [];

    // Milestones - FIXED: Initialize properties with empty strings
    @track milestones = [
        {
            id: 1,
            milestoneName: '',
            milestoneDeadline: '',
            milestoneBudget: '',
            nameId: 'milestone-name-1',
            deadlineId: 'milestone-deadline-1',
            budgetId: 'milestone-budget-1'
        }
    ];

    milestoneCounter = 1;
 
    // Show modal when component is loaded
    connectedCallback() {
        this.showNewProjectModal = true;
        this.handleGetOpportunity();
    }
 
    handleGetOpportunity() {
        getOpportunityName()
            .then(result => {
                this.opportunityOptions = result.map(opp => {
                    return {
                        label: opp.Name,
                        value: opp.Id
                    };
                });
                console.log('Opportunity Options:', this.opportunityOptions);
            })
            .catch(error => {
                console.error('Error fetching opportunity name:', error);
            });
    }
 
    // Calculate total milestone budget
    get totalMilestoneBudget() {
        return this.milestones.reduce((total, milestone) => {
            const budget = parseFloat(milestone.milestoneBudget);
            if (!isNaN(budget) && budget > 0) {
                return total + budget;
            }
            return total;
        }, 0).toFixed(2);
    }
 
    // Close modal and notify parent
    closeModal() {
        this.showNewProjectModal = false;
        const closeEvent = new CustomEvent('mycustomevent', {
            detail: 'close'
        });
        this.dispatchEvent(closeEvent);
    }
 
    // Handle close button click
    handleChange(event) {
        console.log('Close button clicked');
        event.preventDefault();
        this.closeModal();
    }
 
    // Form field handlers
    handleProjectNameChange(event) {
        this.projectName = event.target.value;
        console.log('this.projectName===>>>', this.projectName);
    }
 
    handleProjectBudgetChange(event) {
        this.projectBudget = event.target.value;
        console.log('this.projectBudget===>>>', this.projectBudget);
    }
 
    handleOpportunitySearchChange(event) {
        this.opportunitySearch = event.detail.value;
        console.log('this.opportunitySearch===>>>', this.opportunitySearch);
    }
 
    // FIXED: Milestone handlers now properly update the milestone object in the array
    handleMilestoneNameChange(event) {
        const index = parseInt(event.target.dataset.index, 10);
        // Create a new array to ensure reactivity
        const updatedMilestones = [...this.milestones];
        updatedMilestones[index] = {
            ...updatedMilestones[index],
            milestoneName: event.target.value
        };
        this.milestones = updatedMilestones;
        console.log('Milestone name updated:', this.milestones[index].milestoneName);
    }
 
    handleMilestoneDeadlineChange(event) {
        const index = parseInt(event.target.dataset.index, 10);
        const updatedMilestones = [...this.milestones];
        updatedMilestones[index] = {
            ...updatedMilestones[index],
            milestoneDeadline: event.target.value
        };
        this.milestones = updatedMilestones;
        console.log('Milestone deadline updated:', this.milestones[index].milestoneDeadline);
    }
 
    handleMilestoneBudgetChange(event) {
        const index = parseInt(event.target.dataset.index, 10);
        let value = parseFloat(event.target.value);
        
        // Prevent negative values
        if (isNaN(value) || value < 0) {
            value = '';
        }
        
        const updatedMilestones = [...this.milestones];
        updatedMilestones[index] = {
            ...updatedMilestones[index],
            milestoneBudget: value
        };
        this.milestones = updatedMilestones;
        console.log('Milestone budget updated:', this.milestones[index].milestoneBudget);
    }
 
    addMilestone() {
        this.milestoneCounter++;
        const newMilestone = {
            id: this.milestoneCounter,
            milestoneName: '',
            milestoneDeadline: '',
            milestoneBudget: '',
            nameId: `milestone-name-${this.milestoneCounter}`,
            deadlineId: `milestone-deadline-${this.milestoneCounter}`,
            budgetId: `milestone-budget-${this.milestoneCounter}`
        };
        this.milestones = [...this.milestones, newMilestone];
        console.log('Milestone added. Total:', this.milestones.length);
    }
 
    deleteMilestone(event) {
        const index = parseInt(event.currentTarget.dataset.index, 10);
        if (this.milestones.length > 1) {
            this.milestones = this.milestones.filter((_, i) => i !== index);
            console.log('Milestone deleted. Remaining:', this.milestones.length);
        } else {
            this.showToast('Warning', 'At least one milestone is required', 'warning');
        }
    }
 
    launchProject() {
        // Validation
        if (!this.projectName || this.projectName.trim() === '') {
            this.showToast('Error', 'Please enter a project name', 'error');
            return;
        }
 
        // Validate milestones
        const validMilestones = this.milestones.filter(m => 
            m.milestoneName && m.milestoneName.trim() !== ''
        );
 
        if (validMilestones.length === 0) {
            this.showToast('Error', 'Please add at least one milestone with a name', 'error');
            return;
        }
 
        console.log('Project Name:', this.projectName);
        console.log('Project Budget:', this.projectBudget);
        console.log('Opportunity Search:', this.opportunitySearch);
        console.log('Milestones:', JSON.stringify(validMilestones));
 
        // FIXED: Prepare milestones data - convert budget to integer and ensure proper date format
        const milestonesData = validMilestones.map(m => ({
            milestoneName: m.milestoneName,
            milestoneDeadline: m.milestoneDeadline || null,
            milestoneBudget: m.milestoneBudget ? parseInt(m.milestoneBudget) : 0
        }));

        // Call Apex method with milestones array
        SaveProjectRecord({
            projectName: this.projectName,
            projectBudget: this.projectBudget ? parseInt(this.projectBudget) : 0,
            opportunitySearch: this.opportunitySearch || null,
            milestones: milestonesData
        })
        .then(result => {
            console.log('Project created:', result);
            this.showToast('Success', 'Project and milestones created successfully', 'success');
            
            // FIXED: Navigate to the created project record page
            this[NavigationMixin.Navigate]({
                type: 'standard__recordPage',
                attributes: {
                    recordId: result.Id,
                    objectApiName: 'SalesHub__Project__c',
                    actionName: 'view'
                }
            });
            
            // Close the modal after a brief delay to allow navigation
            setTimeout(() => {
                this.closeModal();
            }, 100);
        })
        .catch(error => {
            console.error('Error creating project:', error);
            const errorMessage = error.body?.message || 'An error occurred while creating the project';
            this.showToast('Error', errorMessage, 'error');
        });
    }
 
    // Helper method to show toast notifications
    showToast(title, message, variant) {
        const event = new ShowToastEvent({
            title: title,
            message: message,
            variant: variant
        });
        this.dispatchEvent(event);
    }
}