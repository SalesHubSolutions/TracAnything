public with sharing class BudgetRunService {

    /* =====================================================
       1. BUDGET VERSIONS
       ===================================================== */
    @AuraEnabled(cacheable=true)
    public static List<SalesHub__Budget_Version__c> getBudgetVersions() {
        return [
            SELECT Id, Name
            FROM SalesHub__Budget_Version__c
            ORDER BY CreatedDate DESC
        ];
    }

    /* =====================================================
       2. DRIVERS (NO FILTER – SAFE)
       ===================================================== */
    @AuraEnabled(cacheable=true)
    public static List<SalesHub__Driver__c> getDrivers() {
        return [
            SELECT Id, Name
            FROM SalesHub__Driver__c
            ORDER BY Name
        ];
    }

    /* =====================================================
       3. SUBTYPE 1 (FROM COST CENTER)
       ===================================================== */
    @AuraEnabled(cacheable=true)
    public static List<String> getSubType1Values() {
        Set<String> values = new Set<String>();

        for (SalesHub__Cost_Center__c cc : [
            SELECT SalesHub__SubType_1__c
            FROM SalesHub__Cost_Center__c
            WHERE SalesHub__SubType_1__c != null
        ]) {
            values.add(cc.SalesHub__SubType_1__c);
        }

        return new List<String>(values);
    }

    /* =====================================================
       4. SUBTYPE 2 (FROM COST CENTER)
       ===================================================== */
    @AuraEnabled(cacheable=true)
    public static List<String> getSubType2Values() {
        Set<String> values = new Set<String>();

        for (SalesHub__Cost_Center__c cc : [
            SELECT SalesHub__SubType_2__c
            FROM SalesHub__Cost_Center__c
            WHERE SalesHub__SubType_2__c != null
        ]) {
            values.add(cc.SalesHub__SubType_2__c);
        }

        return new List<String>(values);
    }

    /* =====================================================
       5. RUN REPORT (CALCULATION ONLY)
       ===================================================== */
    @AuraEnabled(cacheable=false)
    public static List<BudgetLineItemWrapper> runBudgetReport(
        Id budgetVersionId,
        Date startDate,
        Date endDate,
        String subType1,
        String subType2,
        Id driverId,
        Decimal driverValue
    ) {

        if (budgetVersionId == null) {
            throw new AuraHandledException('Budget Version is required');
        }

        Decimal multiplier = 1;
        if (driverValue != null) {
            multiplier = 1 + (driverValue / 100);
        }

        List<SalesHub__Budget_Line_Item__c> items = [
            SELECT Id,
                   SalesHub__Item_Name__c,
                   SalesHub__Base_Amount__c,
                   SalesHub__Cost_Center__r.Name,
                   SalesHub__GL_Account__r.Name
            FROM SalesHub__Budget_Line_Item__c
            WHERE SalesHub__Budget_Version__c = :budgetVersionId
        ];

        List<BudgetLineItemWrapper> results = new List<BudgetLineItemWrapper>();

        for (SalesHub__Budget_Line_Item__c item : items) {

            Decimal baseAmt = item.SalesHub__Base_Amount__c != null
                ? item.SalesHub__Base_Amount__c
                : 0;

            results.add(new BudgetLineItemWrapper(
                item.SalesHub__Item_Name__c,
                item.SalesHub__Cost_Center__r != null ? item.SalesHub__Cost_Center__r.Name : '',
                item.SalesHub__GL_Account__r != null ? item.SalesHub__GL_Account__r.Name : '',
                baseAmt,
                (baseAmt * multiplier).setScale(2)
            ));
        }

        return results;
    }

    /* =====================================================
       WRAPPER
       ===================================================== */
    public class BudgetLineItemWrapper {
        @AuraEnabled public String itemName;
        @AuraEnabled public String costCenter;
        @AuraEnabled public String glAccount;
        @AuraEnabled public Decimal baseAmount;
        @AuraEnabled public Decimal effectiveAmount;

        public BudgetLineItemWrapper(
            String itemName,
            String costCenter,
            String glAccount,
            Decimal baseAmount,
            Decimal effectiveAmount
        ) {
            this.itemName = itemName;
            this.costCenter = costCenter;
            this.glAccount = glAccount;
            this.baseAmount = baseAmount;
            this.effectiveAmount = effectiveAmount;
        }
    }
}