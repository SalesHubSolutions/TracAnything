import { LightningElement, track } from 'lwc';

export default class ManagementPad extends LightningElement {
    @track projectSearchTerm = '';
    @track programSearchTerm = '';
    @track storySearchTerm = '';
    @track builderSearchTerm = '';
    @track ganttSearchTerm = '';

    // Search handlers
    handleProjectSearch(event) {
        this.projectSearchTerm = event.target.value;
        console.log('Project Search:', this.projectSearchTerm);
        // Add your search logic here
    }

    handleProgramSearch(event) {
        this.programSearchTerm = event.target.value;
        console.log('Program Search:', this.programSearchTerm);
        // Add your search logic here
    }

    handleStorySearch(event) {
        this.storySearchTerm = event.target.value;
        console.log('Story Search:', this.storySearchTerm);
        // Add your search logic here
    }

    handleBuilderSearch(event) {
        this.builderSearchTerm = event.target.value;
        console.log('Builder Search:', this.builderSearchTerm);
        // Add your search logic here
    }

    handleGanttSearch(event) {
        this.ganttSearchTerm = event.target.value;
        console.log('Gantt Search:', this.ganttSearchTerm);
        // Add your search logic here
    }

    // Button click handlers
    handleViewProject() {
        console.log('View Project clicked');
        // Add navigation or action logic
    }

    handleViewPlanner() {
        console.log('View Planner clicked');
        // Add navigation or action logic
    }

    handleViewStoryBoard() {
        console.log('View Story Board clicked');
        // Add navigation or action logic
    }

    handleViewBuilder() {
        console.log('View Builder clicked');
        // Add navigation or action logic
    }

    handleViewGanttChart() {
        console.log('View Gantt Chart clicked');
        // Add navigation or action logic
    }

    handleViewResourcePlanner() {
        console.log('View Resource Planner clicked');
        // Add navigation or action logic
    }
}