import { LightningElement, track } from 'lwc';

export default class MissionControlConsole extends LightningElement {
    @track showMissionControl = true;
    @track activeTab = 'launchpad';
    @track searchText = '';
    @track newProjectModal = false;
    @track showNewRolePage = false;
    @track showNewTeamModal = false;
    @track showNewSkillModal = false;

    // Tab state getters
    get isLaunchPadActive() {
        return this.activeTab === 'launchpad';
    }
    get isProgressPadActive() {
        return this.activeTab === 'progresspad';
    }
    get isManagementPadActive() {
        return this.activeTab === 'managementpad';
    }
    get isControlPadActive() {
        return this.activeTab === 'controlpad';
    }

    // Tab CSS classes
    get launchPadClass() {
        return this.activeTab === 'launchpad' ? 'active-tab' : '';
    }
    get progressPadClass() {
        return this.activeTab === 'progresspad' ? 'active-tab' : '';
    }
    get managementPadClass() {
        return this.activeTab === 'managementpad' ? 'active-tab' : '';
    }
    get controlPadClass() {
        return this.activeTab === 'controlpad' ? 'active-tab' : '';
    }

    // Tab click handlers
    handleLaunchPadClick() {
        this.activeTab = 'launchpad';
    }
    handleProgressPadClick() {
        this.activeTab = 'progresspad';
    }
    handleManagementPadClick() {
        this.activeTab = 'managementpad';
    }
    handleControlPadClick() {
        this.activeTab = 'controlpad';
    }

    // Action handlers for NEW PROJECT MODAL
    handleNewProject() {
        this.newProjectModal = true;
        console.log('New Project clicked - Opening Project Modal');
    }

    handleCloneProject() {
        console.log('Clone Project clicked');
        console.log('Search text:', this.searchText);
    }

    // Action handler for NEW PROGRAM MODAL
    handleNewProgram() {
        console.log('New Program clicked - Opening Program Modal');
        const modal = this.template.querySelector('c-new-program-modal');
        if (modal) {
            modal.openModal();
        } else {
            console.error('New Program Modal component not found');
        }
    }

    // Action handler for NEW ROLE PAGE
    handleNewRole() {
        console.log('New Role clicked - Opening Role Page');
        this.showMissionControl = false;
        this.showNewRolePage = true;
    }

    // Action handler for NEW TEAM
    handleNewTeam() {
        console.log('New Team clicked - Opening Team Modal');
        this.showNewTeamModal = true;
    }

    // Action handler for NEW SKILL
    handleNewSkill() {
        console.log('New Skill clicked - Opening Skill Modal');
        this.showNewSkillModal = true;
    }

    // NEW: Action handler for NEW HOLIDAY ALLOWANCE
    handleNewHolidayAllowance() {
        console.log('New Holiday Allowance clicked');
        // TODO: Implement Holiday Allowance modal/page
        // this.showNewHolidayAllowanceModal = true;
    }

    // NEW: Action handler for NEW HOLIDAY
    handleNewHoliday() {
        console.log('New Holiday clicked');
        // TODO: Implement Holiday modal/page
        // this.showNewHolidayModal = true;
    }

    // NEW: Action handler for NEW RISK
    handleNewRisk() {
        console.log('New Risk clicked');
        // TODO: Implement Risk modal/page
        // this.showNewRiskModal = true;
    }

    // NEW: Action handler for NEW TAX RATE
    handleNewTaxRate() {
        console.log('New Tax Rate clicked');
        // TODO: Implement Tax Rate modal/page
        // this.showNewTaxRateModal = true;
    }

    // NEW: Action handler for NEW BILLING EVENT
    handleNewBillingEvent() {
        console.log('New Billing Event clicked');
        // TODO: Implement Billing Event modal/page
        // this.showNewBillingEventModal = true;
    }

    // NEW: Action handler for NEW MEETING MANAGER
    handleNewMeetingManager() {
        console.log('New Meeting Manager clicked');
        // TODO: Implement Meeting Manager modal/page
        // this.showNewMeetingManagerModal = true;
    }

    // NEW: Action handler for NEW RETROSPECTIVE
    handleNewRetrospective() {
        console.log('New Retrospective clicked');
        // TODO: Implement Retrospective modal/page
        // this.showNewRetrospectiveModal = true;
    }

    // NEW: Action handler for NEW PURCHASE ORDER
    handleNewPurchaseOrder() {
        console.log('New Purchase Order clicked');
        // TODO: Implement Purchase Order modal/page
        // this.showNewPurchaseOrderModal = true;
    }

    // NEW: Action handler for NEW RATE CARD
    handleNewRateCard() {
        console.log('New Rate Card clicked');
        // TODO: Implement Rate Card modal/page
        // this.showNewRateCardModal = true;
    }

    // Search handler
    handleSearchChange(event) {
        this.searchText = event.target.value;
        console.log('Search text changed:', this.searchText);
    }

    // Modal close handler for NEW PROJECT MODAL
    handleCustomEvent(event) {
        console.log('Custom event received:', event.detail);
        this.newProjectModal = false;
    }

    // Event handlers for NEW PROGRAM MODAL
    handleProgramSave(event) {
        const programData = event.detail;
        console.log('Save program:', programData);
        // Add your save logic here
    }

    handleProgramSaveAndNew(event) {
        const programData = event.detail;
        console.log('Save and New program:', programData);
        // Add your save logic here
    }

    // Event handlers for NEW ROLE PAGE
    handleRoleSave(event) {
        const roleData = event.detail;
        console.log('Save role:', roleData);
        // Add your save logic here (e.g., call Apex method)

        // Navigate back to Mission Control
        this.showNewRolePage = false;
        this.showMissionControl = true;
    }

    handleRoleSaveAndNew(event) {
        const roleData = event.detail;
        console.log('Save and New role:', roleData);
        // Add your save logic here
        // The role page will reset automatically and stay open
    }

    handleRoleCancel() {
        console.log('Role creation cancelled');
        // Navigate back to Mission Control
        this.showNewRolePage = false;
        this.showMissionControl = true;
    }

    // Event handlers for NEW TEAM
    handleTeamSave(event) {
        const teamData = event.detail;
        console.log('Save team:', teamData);
        console.log('Team created with ID:', teamData.id);
        this.showNewTeamModal = false;
    }

    handleTeamSaveAndNew(event) {
        const teamData = event.detail;
        console.log('Save and New team:', teamData);
        console.log('Team created with ID:', teamData.id);
    }

    handleTeamCancel() {
        console.log('Team creation cancelled');
        this.showNewTeamModal = false;
    }

    // Event handlers for NEW SKILL
    handleSkillSave(event) {
        const skillData = event.detail;
        console.log('Save skill:', skillData);
        console.log('Skill created with ID:', skillData.id);
        this.showNewSkillModal = false;
    }

    handleSkillSaveAndNew(event) {
        const skillData = event.detail;
        console.log('Save and New skill:', skillData);
    }

    handleSkillCancel() {
        console.log('Skill creation cancelled');
        this.showNewSkillModal = false;
    }
}