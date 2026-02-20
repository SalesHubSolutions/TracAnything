import { LightningElement, track } from 'lwc';
import { ShowToastEvent } from 'lightning/platformShowToastEvent';
import { NavigationMixin } from 'lightning/navigation';
import createSkill from '@salesforce/apex/SkillController.createSkill';

export default class NewSkillModal extends NavigationMixin(LightningElement) {
    @track skillName = '';
    @track selectedType = '';
    @track skillNotes = '';
    @track isActive = true;
    @track massAssignToRoles = false;
    @track ownerName = 'Evaluation User';
    @track showSkillNameError = false;
    @track isSaving = false;

    // Computed property for Skill Name input class
    get skillNameInputClass() {
        return this.showSkillNameError 
            ? 'slds-input slds-has-error' 
            : 'slds-input';
    }

    // Reset form to initial state
    resetForm() {
        this.skillName = '';
        this.selectedType = '';
        this.skillNotes = '';
        this.isActive = true;
        this.massAssignToRoles = false;
        this.showSkillNameError = false;
    }

    // Validate form
    validateForm() {
        let isValid = true;
        
        if (!this.skillName || this.skillName.trim() === '') {
            this.showSkillNameError = true;
            isValid = false;
        } else {
            this.showSkillNameError = false;
        }
        
        return isValid;
    }

    // Handle Skill Name change
    handleSkillNameChange(event) {
        this.skillName = event.target.value;
        if (this.skillName && this.skillName.trim() !== '') {
            this.showSkillNameError = false;
        }
    }

    // Handle Skill Name blur
    handleSkillNameBlur() {
        if (!this.skillName || this.skillName.trim() === '') {
            this.showSkillNameError = true;
        }
    }

    // Handle Type change
    handleTypeChange(event) {
        this.selectedType = event.target.value;
    }

    // Handle Skill Notes change
    handleSkillNotesChange(event) {
        this.skillNotes = event.detail.value;
    }

    // Handle Active checkbox change
    handleActiveChange(event) {
        this.isActive = event.target.checked;
    }

    // Handle Mass Assign to Roles checkbox change
    handleMassAssignChange(event) {
        this.massAssignToRoles = event.target.checked;
    }

    // Handle Cancel button
    handleCancel() {
        console.log('Cancel clicked');
        this.dispatchEvent(new CustomEvent('cancel'));
    }

    // Handle Save button with navigation
    async handleSave() {
        console.log('Before Save clicked');
        console.log('Save clicked' ,this.skillName);
        console.log('Save clicked', this.selectedType);
        console.log('Save clicked', this.skillNotes);
        console.log('Save clicked',this.isActive);
        console.log('Save clicked', this.massAssignToRoles);
        console.log('After Save clicked');
        if (this.validateForm()) {
            this.isSaving = true;
            
            try {
                // Call Apex method to save Skill
                const skillId = await createSkill({
                    skillName: this.skillName,
                    skillType: this.selectedType,
                    skillNotes: this.skillNotes,
                    isActive: this.isActive,
                    massAssignToRoles: this.massAssignToRoles
                });
                
                console.log('Skill created with ID:', skillId);
                
                // Show success message
                this.showToast('Success', 'Skill created successfully!', 'success');
                
                // Dispatch save event with skill data
                const skillData = {
                    id: skillId,
                    skillName: this.skillName,
                    type: this.selectedType,
                    skillNotes: this.skillNotes,
                    isActive: this.isActive,
                    massAssignToRoles: this.massAssignToRoles,
                    owner: this.ownerName
                };
                
                this.dispatchEvent(new CustomEvent('save', { 
                    detail: skillData 
                }));
                
                // Navigate to the created Skill record
                this[NavigationMixin.Navigate]({
                    type: 'standard__recordPage',
                    attributes: {
                        recordId: skillId,
                        objectApiName: 'Skill__c',
                        actionName: 'view'
                    }
                });
                
            } catch (error) {
                console.error('Error saving skill:', error);
                this.showToast('Error', error.body?.message || 'Error creating skill', 'error');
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
        }
            
            try {
                // Call Apex method to save Skill
                const skillId = await createSkill({
                    skillName: this.skillName,
                    skillType: this.selectedType,
                    skillNotes: this.skillNotes,
                    isActive: this.isActive,
                    massAssignToRoles: this.massAssignToRoles
                });
                
                console.log('Skill created with ID:', skillId);
                
                // Show success message
                this.showToast('Success', 'Skill created successfully!', 'success');
                
                // Dispatch saveandnew event with skill data
                const skillData = {
                    id: skillId,
                    skillName: this.skillName,
                    type: this.selectedType,
                    skillNotes: this.skillNotes,
                    isActive: this.isActive,
                    massAssignToRoles: this.massAssignToRoles,
                    owner: this.ownerName
                };
                
                this.dispatchEvent(new CustomEvent('saveandnew', { 
                    detail: skillData 
                }));
                
                // Reset form for new entry (don't navigate)
                this.resetForm();
                
            } catch (error) {
                console.error('Error saving skill:', error);
                this.showToast('Error', error.body?.message || 'Error creating skill', 'error');
            } finally {
                this.isSaving = false;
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
        console.log('newSkillModal component connected');
    }
}