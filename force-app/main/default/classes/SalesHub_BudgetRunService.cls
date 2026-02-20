public with sharing class SalesHub_BudgetRunService {

    /* ===============================
       Budget Versions
    =============================== */
    @AuraEnabled(cacheable=true)
    public static List<SalesHub__Budget_Version__c> getBudgetVersions() {
        return [
            SELECT Id, Name
            FROM SalesHub__Budget_Version__c
            ORDER BY CreatedDate DESC
        ];
    }

    /* ===============================
       SubType 1 (Cost Center)
    =============================== */
    @AuraEnabled(cacheable=true)
    public static List<SalesHub__Cost_Center__c> getSubType1Values() {
        return [
            SELECT Id, Name
            FROM SalesHub__Cost_Center__c
            ORDER BY Name
        ];
    }

    /* ===============================
       SubType 2 (Cost Center)
    =============================== */
    @AuraEnabled(cacheable=true)
    public static List<SalesHub__Cost_Center__c> getSubType2Values() {
        return [
            SELECT Id, Name
            FROM SalesHub__Cost_Center__c
            ORDER BY Name
        ];
    }

    /* ===============================
       Run Report
    =============================== */
    @AuraEnabled
    public static List<SalesHub__Budget_Line_Item__c> runBudgetReport(
        Id budgetVersionId,
        Date startDate,
        Date endDate,
        Id subType1Id,
        Id subType2Id,
        Decimal driverPercent
    ) {

        System.debug('=== INPUTS ===');
        System.debug(budgetVersionId);
        System.debug(startDate);
        System.debug(endDate);
        System.debug(subType1Id);
        System.debug(subType2Id);
        System.debug(driverPercent);

        return [
            SELECT Id,
                   Name,
                   SalesHub__Base_Amount__c,
                   SalesHub__Cost_Center__r.Name,
                   SalesHub__GL_Account__r.Name
            FROM SalesHub__Budget_Line_Item__c
            WHERE SalesHub__Budget_Version__c = :budgetVersionId
        ];
    }
}