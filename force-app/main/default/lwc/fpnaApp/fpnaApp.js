import { LightningElement, track } from 'lwc';
 
export default class FpnaApp extends LightningElement {
 
    baseRevenue = 100000;
    growthRate = 5;
    expenseRatio = 60;
 
    selectedScenario = 'EvenKeel';
    finalizedVersion = '';
 
    @track forecastData = [];
 
    scenarioMultipliers = {
        WhatIf: 1.05,
        Best: 1.15,
        Worst: 0.85,
        EvenKeel: 1
    };
 
    get scenarioOptions() {
        return [
            { label: 'What If', value: 'WhatIf' },
            { label: 'Best Case', value: 'Best' },
            { label: 'Worst Case', value: 'Worst' },
            { label: 'Even Keel', value: 'EvenKeel' }
        ];
    }
 
    handleRevenueChange(event) {
        this.baseRevenue = Number(event.target.value);
    }
 
    handleGrowthChange(event) {
        this.growthRate = Number(event.target.value);
    }
 
    handleExpenseChange(event) {
        this.expenseRatio = Number(event.target.value);
    }
 
    handleScenarioChange(event) {
        this.selectedScenario = event.detail.value;
        this.generateForecast();
    }
 
    generateForecast() {
        this.forecastData = [];
 
        let revenue = this.baseRevenue;
        let multiplier = this.scenarioMultipliers[this.selectedScenario];
 
        for (let i = 1; i <= 18; i++) {
 
            if (i > 6) {
                revenue = revenue * (1 + (this.growthRate / 100));
            }
 
            let scenarioRevenue = revenue * multiplier;
            let expense = scenarioRevenue * (this.expenseRatio / 100);
            let profit = scenarioRevenue - expense;
 
            this.forecastData.push({
                month: `Month ${i}`,
                revenue: scenarioRevenue.toFixed(0),
                expense: expense.toFixed(0),
                profit: profit.toFixed(0),
                type: i <= 6 ? 'Actual' : 'Forecast'
            });
        }
    }
 
    finalizeBudget() {
        this.finalizedVersion = this.selectedScenario;
    }
}