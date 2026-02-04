public with sharing class BudgetCalculationController {

    @AuraEnabled
    public static void applyDriversToBudget(Id budgetVersionId) {

        if (budgetVersionId == null) {
            throw new AuraHandledException('Budget Version is required');
        }

        // 🔹 STEP 1: Get Budget Line Items
        List<SalesHub__Budget_Line_Item__c> items = [
            SELECT Id,
                   SalesHub__Base_Amount__c,
                   SalesHub__Calculated_Amount__c
            FROM SalesHub__Budget_Line_Item__c
            WHERE SalesHub__Budget_Version__c = :budgetVersionId
        ];

        if (items.isEmpty()) {
            return;
        }

        // 🔹 STEP 2: Apply SINGLE DEMO DRIVER (Inflation = 6%)
        Decimal inflationPercent = 6;

        for (SalesHub__Budget_Line_Item__c item : items) {

            Decimal baseAmount = item.SalesHub__Base_Amount__c;
            if (baseAmount == null) {
                baseAmount = 0;
            }

            Decimal calculated =
                baseAmount * (1 + (inflationPercent / 100));

            item.SalesHub__Calculated_Amount__c =
                calculated.setScale(2);
        }

        // 🔹 STEP 3: Save
        update items;
    }
}