public with sharing class BudgetLineItemController {

    @AuraEnabled(cacheable=true)
    public static List<SalesHub__Budget__c> getBudgetVersions() {

        return [
            SELECT Id, Name
            FROM SalesHub__Budget__c
            ORDER BY CreatedDate DESC
        ];
    }

    @AuraEnabled(cacheable=true)
    public static List<SalesHub__Budget_Line_Item__c> getBudgetLineItems(Id budgetVersionId) {

        if (budgetVersionId == null) {
            return new List<SalesHub__Budget_Line_Item__c>();
        }

        return [
            SELECT Id,
                   SalesHub__Item_Name__c,
                   SalesHub__Base_Amount__c,
                   SalesHub__Effective_Amount__c,
                   SalesHub__Cost_Center__r.Name,
                   SalesHub__GL_Account__r.Name
            FROM SalesHub__Budget_Line_Item__c
            WHERE SalesHub__Budget_Version__c = :budgetVersionId
            ORDER BY CreatedDate
        ];
    }
}