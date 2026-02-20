import { LightningElement } from 'lwc';


export default class ProgressPad extends LightningElement {

    // Event handlers for each card
    handleViewWhiteboard() {
        console.log('View Whiteboard clicked');
        // Add your navigation or action logic here
        // Example: this[NavigationMixin.Navigate]({ ... });
    }

    handleTimesheet() {
        console.log('Timesheet clicked');
        // Add your navigation or action logic here
    }

    handleLogExpenses() {
        console.log('Log Expenses clicked');
        // Add your navigation or action logic here
    }

    handleViewActionPad() {
        console.log('View Action Pad clicked');
        // Add your navigation or action logic here
    }

    handleViewIssueLog() {
        console.log('View Issue Log clicked');
        // Add your navigation or action logic here
    }

    handleViewRiskLog() {
        console.log('View Risk Log clicked');
        // Add your navigation or action logic here
    }

  

}