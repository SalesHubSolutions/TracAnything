import { LightningElement, track } from 'lwc';
import { ShowToastEvent } from 'lightning/platformShowToastEvent';
import { NavigationMixin } from 'lightning/navigation';
import createTeam from '@salesforce/apex/TeamController.createTeam';

export default class NewTeamModal extends NavigationMixin(LightningElement) {
    @track teamName = '';
    @track notes = '';
    @track isActive = true;
    @track ownerName = 'Evaluation User';
    @track showTeamNameError = false;
    @track isSaving = false;

    // Computed property for Team Name input class
    get teamNameInputClass() {
        return this.showTeamNameError 
            ? 'slds-input slds-has-error' 
            : 'slds-input';
    }

    // Reset form to initial state
    resetForm() {
        this.teamName = '';
        this.notes = '';
        this.isActive = true;
        this.showTeamNameError = false;
    }

    // Validate form
    validateForm() {
        let isValid = true;
        
        if (!this.teamName || this.teamName.trim() === '') {
            this.showTeamNameError = true;
            isValid = false;
        } else {
            this.showTeamNameError = false;
        }
        
        return isValid;
    }

    // Handle Team Name change
    handleTeamNameChange(event) {
        this.teamName = event.target.value;
        if (this.teamName && this.teamName.trim() !== '') {
            this.showTeamNameError = false;
        }
    }

    // Handle Team Name blur
    handleTeamNameBlur() {
        if (!this.teamName || this.teamName.trim() === '') {
            this.showTeamNameError = true;
        }
    }

    // Handle Notes change
    handleNotesChange(event) {
        this.notes = event.target.value;
    }

    // Handle Active checkbox change
    handleActiveChange(event) {
        this.isActive = event.target.checked;
    }

    // Handle Cancel button
    handleCancel() {
        console.log('Cancel clicked');
        this.dispatchEvent(new CustomEvent('cancel'));
    }

    // Handle Save button with navigation
    async handleSave() {
        console.log('Save clicked');
        if (this.validateForm()) {
            this.isSaving = true;
            
            try {
                // Call Apex method to save Team
                const teamId = await createTeam({
                    teamName: this.teamName,
                    notes: this.notes,
                    isActive: this.isActive
                });
                
                console.log('Team created with ID:', teamId);
                
                // Show success message
                this.showToast('Success', 'Team created successfully!', 'success');
                
                // Dispatch save event with team data
                const teamData = {
                    id: teamId,
                    teamName: this.teamName,
                    notes: this.notes,
                    isActive: this.isActive,
                    owner: this.ownerName
                };
                
                this.dispatchEvent(new CustomEvent('save', { 
                    detail: teamData 
                }));
                
                // Navigate to the created Team record
                this[NavigationMixin.Navigate]({
                    type: 'standard__recordPage',
                    attributes: {
                        recordId: teamId,
                        objectApiName: 'Team__c',
                        actionName: 'view'
                    }
                });
                
            } catch (error) {
                console.error('Error saving team:', error);
                this.showToast('Error', error.body?.message || 'Error creating team', 'error');
            } finally {
                this.isSaving = false;
            }
        }
    }

    // Handle Save & New button (no navigation, keep modal open)
    async handleSaveAndNew() {
        console.log('Save & New clicked');
        if (this.validateForm()) {
            this.isSaving = true;
            
            try {
                // Call Apex method to save Team
                const teamId = await createTeam({
                    teamName: this.teamName,
                    notes: this.notes,
                    isActive: this.isActive
                });
                
                console.log('Team created with ID:', teamId);
                
                // Show success message
                this.showToast('Success', 'Team created successfully!', 'success');
                
                // Dispatch saveandnew event with team data
                const teamData = {
                    id: teamId,
                    teamName: this.teamName,
                    notes: this.notes,
                    isActive: this.isActive,
                    owner: this.ownerName
                };
                
                this.dispatchEvent(new CustomEvent('saveandnew', { 
                    detail: teamData 
                }));
                
                // Reset form for new entry (don't navigate)
                this.resetForm();
                
            } catch (error) {
                console.error('Error saving team:', error);
                this.showToast('Error', error.body?.message || 'Error creating team', 'error');
            } finally {
                this.isSaving = false;
            }
        }
    }

    // Show toast notification
    showToast(title, message, variant) {
        const event = new ShowToastEvent({
            title: title,
            message: message,
            variant: variant
        });
        this.dispatchEvent(event);
    }

    // Add connectedCallback for debugging
    connectedCallback() {
        console.log('newTeamModal component connected');
    }
}