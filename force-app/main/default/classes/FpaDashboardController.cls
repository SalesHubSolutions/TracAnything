public with sharing class FpaDashboardController {

    @AuraEnabled(cacheable=true)
    public static List<CostCenterOption> getCostCenters() {
        List<CostCenterOption> options = new List<CostCenterOption>();
        options.add(new CostCenterOption('All Cost Centres', 'all'));

        List<SalesHub__Cost_Center__c> costCenters = [ SELECT Id, SalesHub__Cost_Center_Name__c
            FROM SalesHub__Cost_Center__c ORDER BY SalesHub__Cost_Center_Name__c ];

        for (SalesHub__Cost_Center__c cc : costCenters) {
            options.add(
                new CostCenterOption(
                    cc.SalesHub__Cost_Center_Name__c,
                    cc.Id
                )
            );
        }

        return options;
    }

    // Wrapper class
    public class CostCenterOption {
        @AuraEnabled public String label;
        @AuraEnabled public String value;

        public CostCenterOption(String label, String value) {
            this.label = label;
            this.value = value;
        }
    }

    @AuraEnabled(cacheable=true)
    public static List<BudgetOption> getBudgets() {
        List<BudgetOption> options = new List<BudgetOption>();
        options.add(new BudgetOption('Select Budget', ''));

        List<SalesHub__Budget__c> budgets = [ SELECT Id, SalesHub__Budget_Name__c FROM SalesHub__Budget__c ORDER BY SalesHub__Budget_Name__c ];

        for (SalesHub__Budget__c b : budgets) {
            options.add(
                new BudgetOption(
                    b.SalesHub__Budget_Name__c,
                    b.Id
                )
            );
        }
        return options;
    }

    public class BudgetOption {
        @AuraEnabled public String label;
        @AuraEnabled public String value;

        public BudgetOption(String label, String value) {
            this.label = label;
            this.value = value;
        }
    }

    // @AuraEnabled(cacheable=true)
    // public static List<SalesHub__Driver__c> getActiveDrivers() {
    //     List<SalesHub__Driver__c> driverRecords = [  SELECT Id, Name, SalesHub__Value__c, SalesHub__Budget_Version__r.Name
    //         FROM SalesHub__Driver__c WHERE IsActive__c = true
    //         ORDER BY Name 
    //     ];
    //     return driverRecords;
    // }

    @AuraEnabled(cacheable=true)
    public static List<SalesHub__Driver__c> getActiveDrivers(Id budgetId) {

        return [
            SELECT Id,
                Name,
                SalesHub__Value__c,
                SalesHub__Apply_To_Cost_Center__c,
                SalesHub__Apply_To_Cost_Center__r.Name,
                SalesHub__Budget_Version__r.Name
            FROM SalesHub__Driver__c
            WHERE IsActive__c = true
            AND SalesHub__Apply_To_Cost_Center__c IN (
                SELECT SalesHub__Cost_Center__c
                FROM SalesHub__Budget_Line_Item__c
                WHERE SalesHub__Budget_Version__r.SalesHub__Budget__c = :budgetId
                AND SalesHub__Cost_Center__c != null
            )
            ORDER BY Name
        ];
    }




    @AuraEnabled(cacheable=true)
    public static BudgetMetricsWrapper getBudgetMetrics(Id budgetId) {
        BudgetMetricsWrapper result = new BudgetMetricsWrapper();

        if (budgetId == null) {
            return result;
        }

        List<SalesHub__Budget__c> budgets = [ SELECT SalesHub__Total_Amount__c, SalesHub__Project__c,
            SalesHub__Project__r.SalesHub__Billable_Revenue__c, SalesHub__Project__r.SalesHub__ROI__c
            FROM SalesHub__Budget__c WHERE Id = :budgetId LIMIT 1
        ];

        if (budgets.isEmpty()) {
            return result;
        }

        SalesHub__Budget__c budget = budgets[0];

        result.totalExpense = budget.SalesHub__Total_Amount__c;

        if (budget.SalesHub__Project__c != null) {
            result.billableRevenue = budget.SalesHub__Project__r.SalesHub__Billable_Revenue__c;
            result.roi = budget.SalesHub__Project__r.SalesHub__ROI__c;
        }

        return result;
    }

    public class BudgetMetricsWrapper {
        @AuraEnabled public Decimal billableRevenue;
        @AuraEnabled public Decimal roi;
        @AuraEnabled public Decimal totalExpense;
    }

    @AuraEnabled(cacheable=true)
    public static List<SalesHub__Scenario__c> getSalesHubScenario(Id budgetId) {
        List<SalesHub__Scenario__c> salesHubScenario = [
            Select Id, SalesHub__Budget__r.Name, SalesHub__Fiscal_Year__c, SalesHub__Net_Income__c, Name,
            SalesHub__Outcome_Amount__c, SalesHub__Sensitivity_Factor__c, SalesHub__Scenario_Probability__c 
            FROM SalesHub__Scenario__c WHERE SalesHub__Budget__c =:budgetId 
        ];
        return salesHubScenario;
    }

    @AuraEnabled(cacheable=true)
    public static List<SalesHub__Budget_Line_Item__c> getBudgetLineItemsVarience(Id budgetId) {
        return [SELECT  Id, Name, SalesHub__Base_Amount__c,SalesHub__Amount__c, SalesHub__Budget_Version__c, SalesHub__GL_Account__c, SalesHub__GL_Account__r.Name,
            SalesHub__Line_Item_Variance__c, SalesHub__Budget_Version__r.Id, SalesHub__Budget_Version__r.Name FROM SalesHub__Budget_Line_Item__c
            WHERE SalesHub__Budget_Version__r.SalesHub__Budget__c = :budgetId
        ];
    }


    @AuraEnabled(cacheable=true)
    public static List<SalesHub__Budget_Line_Item__c> getCostCenterData(Id budgetId) {
        return [SELECT  Id, Name, SalesHub__Base_Amount__c,SalesHub__Amount__c, SalesHub__Budget_Version__c,SalesHub__Cost_Center__c, SalesHub__Cost_Center__r.Name, SalesHub__Cost_Center__r.OwnerId,
            SalesHub__Cost_Center__r.SalesHub__Cost_Center_Expense_percent__c, SalesHub__Cost_Center__r.SalesHub__SubType_2__c, SalesHub__Cost_Center__r.SalesHub__SubType_1__c, 
            SalesHub__Line_Item_Variance__c, SalesHub__Budget_Version__r.Id, SalesHub__Budget_Version__r.Name FROM SalesHub__Budget_Line_Item__c
            WHERE SalesHub__Budget_Version__r.SalesHub__Budget__c = :budgetId
        ];
    }

}