public class BudgetCalculationEngine {
    
    /**
     * Apply drivers to all budget line items for a given budget
     * Reads drivers from Driver__c object
     */
    // public static void applyDriversToBudget(Id budgetMasterId) {
        
    //     // Get all budget line items for this budget
    //     List<Budget_Line_Item__c> lineItems = [
    //         SELECT Id, Base_Amount__c, Budget_Master__c,
    //                GL_Account__c, Cost_Centre__c,
    //                SubType_2__c,
    //                January_Amount__c, February_Amount__c, March_Amount__c,
    //                April_Amount__c, May_Amount__c, June_Amount__c,
    //                July_Amount__c, August_Amount__c, September_Amount__c,
    //                October_Amount__c, November_Amount__c, December_Amount__c
    //         FROM Budget_Line_Item__c
    //         WHERE Budget_Master__c = :budgetMasterId
    //     ];
        
    //     if (lineItems.isEmpty()) {
    //         System.debug('No budget line items found for this budget');
    //         return;
    //     }
        
    //     // Get all active drivers
    //     List<Driver__c> drivers = [
    //         SELECT Id, Name, Driver_Type__c, Value__c, 
    //                Applies_To__c, IsActive__c
    //         FROM Driver__c
    //         WHERE IsActive__c = true
    //     ];
        
    //     if (drivers.isEmpty()) {
    //         System.debug('No active drivers found');
    //         return;
    //     }
        
    //     // Build a map of GL Account → applicable drivers
    //     Map<String, List<Driver__c>> glAccountDriverMap = new Map<String, List<Driver__c>>();
        
    //     for (Driver__c driver : drivers) {
    //         String appliesToGLs = driver.Applies_To__c;
            
    //         if (appliesToGLs == null) continue;
            
    //         // Handle "All Expenses" or specific GL codes
    //         if (appliesToGLs.toLowerCase().contains('all')) {
    //             // Apply to all GL accounts
    //             for (Budget_Line_Item__c item : lineItems) {
    //                 if (!glAccountDriverMap.containsKey(item.GL_Account__c)) {
    //                     glAccountDriverMap.put(item.GL_Account__c, new List<Driver__c>());
    //                 }
    //                 glAccountDriverMap.get(item.GL_Account__c).add(driver);
    //             }
    //         } else {
    //             // Parse comma-separated GL codes
    //             List<String> glCodes = appliesToGLs.split(',');
    //             for (String glCode : glCodes) {
    //                 String cleanCode = glCode.trim();
    //                 if (!glAccountDriverMap.containsKey(cleanCode)) {
    //                     glAccountDriverMap.put(cleanCode, new List<Driver__c>());
    //                 }
    //                 glAccountDriverMap.get(cleanCode).add(driver);
    //             }
    //         }
    //     }
        
    //     // Apply drivers to each line item
    //     for (Budget_Line_Item__c lineItem : lineItems) {
    //         applyDriversToLineItem(lineItem, glAccountDriverMap.get(lineItem.GL_Account__c));
    //     }
        
    //     // Update all line items
    //     update lineItems;
        
    //     System.debug('Successfully applied drivers to ' + lineItems.size() + ' line items');
    // }
    
    /**
     * Apply drivers to a single budget line item
     */
    // private static void applyDriversToLineItem(Budget_Line_Item__c lineItem, 
    //                                             List<Driver__c> applicableDrivers) {
        
    //     // If no base amount, skip
    //     if (lineItem.Base_Amount__c == null) {
    //         return;
    //     }
        
    //     Decimal baseAmount = lineItem.Base_Amount__c;
    //     Decimal monthlyAmount = baseAmount / 12;
        
    //     // Calculate total multiplier from all applicable drivers
    //     Decimal totalMultiplier = 1.0;
        
    //     if (applicableDrivers != null && !applicableDrivers.isEmpty()) {
    //         for (Driver__c driver : applicableDrivers) {
    //             if (driver.Value__c != null) {
    //                 // Convert percentage to multiplier (e.g., 3.5% → 1.035)
    //                 Decimal driverMultiplier = 1 + (driver.Value__c / 100);
    //                 totalMultiplier = totalMultiplier * driverMultiplier;
    //             }
    //         }
    //     }
        
    //     // Apply multiplier to monthly amounts
    //     Decimal adjustedMonthly = monthlyAmount * totalMultiplier;
        
    //     // Update all monthly fields
    //     lineItem.January_Amount__c = adjustedMonthly;
    //     lineItem.February_Amount__c = adjustedMonthly;
    //     lineItem.March_Amount__c = adjustedMonthly;
    //     lineItem.April_Amount__c = adjustedMonthly;
    //     lineItem.May_Amount__c = adjustedMonthly;
    //     lineItem.June_Amount__c = adjustedMonthly;
    //     lineItem.July_Amount__c = adjustedMonthly;
    //     lineItem.August_Amount__c = adjustedMonthly;
    //     lineItem.September_Amount__c = adjustedMonthly;
    //     lineItem.October_Amount__c = adjustedMonthly;
    //     lineItem.November_Amount__c = adjustedMonthly;
    //     lineItem.December_Amount__c = adjustedMonthly;
    // }
    
    /**
     * Recalculate totals for a budget master
     */
    // public static void recalculateBudgetTotals(Id budgetMasterId) {
        
    //     // Get all line items
    //     List<Budget_Line_Item__c> lineItems = [
    //         SELECT Id, 
    //                January_Amount__c, February_Amount__c, March_Amount__c,
    //                April_Amount__c, May_Amount__c, June_Amount__c,
    //                July_Amount__c, August_Amount__c, September_Amount__c,
    //                October_Amount__c, November_Amount__c, December_Amount__c
    //         FROM Budget_Line_Item__c
    //         WHERE Budget_Master__c = :budgetMasterId
    //     ];
        
    //     Decimal totalAmount = 0;
        
    //     for (Budget_Line_Item__c item : lineItems) {
    //         if (item.January_Amount__c != null) totalAmount += item.January_Amount__c;
    //         if (item.February_Amount__c != null) totalAmount += item.February_Amount__c;
    //         if (item.March_Amount__c != null) totalAmount += item.March_Amount__c;
    //         if (item.April_Amount__c != null) totalAmount += item.April_Amount__c;
    //         if (item.May_Amount__c != null) totalAmount += item.May_Amount__c;
    //         if (item.June_Amount__c != null) totalAmount += item.June_Amount__c;
    //         if (item.July_Amount__c != null) totalAmount += item.July_Amount__c;
    //         if (item.August_Amount__c != null) totalAmount += item.August_Amount__c;
    //         if (item.September_Amount__c != null) totalAmount += item.September_Amount__c;
    //         if (item.October_Amount__c != null) totalAmount += item.October_Amount__c;
    //         if (item.November_Amount__c != null) totalAmount += item.November_Amount__c;
    //         if (item.December_Amount__c != null) totalAmount += item.December_Amount__c;
    //     }
        
    //     System.debug('Total Budget Amount: ' + totalAmount);
    // }
}