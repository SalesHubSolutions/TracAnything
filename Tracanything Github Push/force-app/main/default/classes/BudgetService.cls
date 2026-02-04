public with sharing class BudgetService {
    
    /**
     * Create a new budget version
     */
    public static Budget_Version__c createBudgetVersion(Id budgetId, String versionType, String versionName) {
        Integer nextVersionNumber = getNextVersionNumber(budgetId);
        
        Budget_Version__c newVersion = new Budget_Version__c(
            Name = versionName,
            Budget__c = budgetId,
            Version_Number__c = nextVersionNumber,
            Version_Type__c = versionType,
            Status__c = 'In Progress',
            Is_Active__c = true
        );
        
        insert newVersion;
        return newVersion;
    }
    
    /**
     * Clone an existing budget version
     */
    public static Budget_Version__c cloneBudgetVersion(Id sourceVersionId, String newVersionName) {
        Budget_Version__c sourceVersion = [
            SELECT Budget__c, Version_Type__c, Notes__c 
            FROM Budget_Version__c 
            WHERE Id = :sourceVersionId
        ];
        
        Budget_Version__c newVersion = createBudgetVersion(
            sourceVersion.Budget__c, 
            'Draft', 
            newVersionName
        );
        
        newVersion.Created_From_Version__c = sourceVersionId;
        update newVersion;
        
        // Clone budget lines
        List<Budget_Line_Item__c> sourceLines = [
            SELECT Cost_Center__c, GL_Account__c, Period_Start_Date__c, 
                   Period_End_Date__c, Amount__c, Driver__c, Notes__c, Is_Calculated__c
            FROM Budget_Line_Item__c 
            WHERE Budget_Version__c = :sourceVersionId
        ];
        
        List<Budget_Line_Item__c> newLines = new List<Budget_Line_Item__c>();
        for (Budget_Line_Item__c line : sourceLines) {
            Budget_Line_Item__c newLine = line.clone(false, true, false, false);
            newLine.Budget_Version__c = newVersion.Id;
            newLines.add(newLine);
        }
        
        if (!newLines.isEmpty()) {
            insert newLines;
        }
        
        // Clone drivers
        List<Driver__c> sourceDrivers = [
            SELECT Name, Driver_Type__c, Value__c, Value_Type__c, 
                   Apply_To_Cost_Center__c, Apply_To_GL_Account__c, 
                   Formula__c, Description__c
            FROM Driver__c 
            WHERE Budget_Version__c = :sourceVersionId
        ];
        
        List<Driver__c> newDrivers = new List<Driver__c>();
        for (Driver__c driver : sourceDrivers) {
            Driver__c newDriver = driver.clone(false, true, false, false);
            newDriver.Budget_Version__c = newVersion.Id;
            newDrivers.add(newDriver);
        }
        
        if (!newDrivers.isEmpty()) {
            insert newDrivers;
        }
        
        return newVersion;
    }
    
    /**
     * Apply drivers to recalculate budget lines
     */
    public static void applyDrivers(Id budgetVersionId) {
        List<Driver__c> drivers = [
            SELECT Id, Driver_Type__c, Value__c, Value_Type__c, 
                   Apply_To_Cost_Center__c, Apply_To_GL_Account__c, Formula__c
            FROM Driver__c 
            WHERE Budget_Version__c = :budgetVersionId
        ];
        
        List<Budget_Line_Item__c> linesToUpdate = [
            SELECT Id, Cost_Center__c, GL_Account__c, Amount__c, 
                   Driver__c, Is_Calculated__c, Calculated_Amount__c
            FROM Budget_Line_Item__c 
            WHERE Budget_Version__c = :budgetVersionId
            AND Is_Calculated__c = true
        ];
        
        Map<String, Driver__c> driverMap = new Map<String, Driver__c>();
        for (Driver__c d : drivers) {
            String key = '';
            if (d.Apply_To_Cost_Center__c != null) {
                key += d.Apply_To_Cost_Center__c;
            }
            if (d.Apply_To_GL_Account__c != null) {
                key += '_' + d.Apply_To_GL_Account__c;
            }
            driverMap.put(key, d);
        }
        
        for (Budget_Line_Item__c line : linesToUpdate) {
            String key = line.Cost_Center__c + '_' + line.GL_Account__c;
            
            if (driverMap.containsKey(key)) {
                Driver__c driver = driverMap.get(key);
                line.Calculated_Amount__c = calculateAmount(line.Amount__c, driver);
                line.Driver__c = driver.Id;
            } else if (driverMap.containsKey(String.valueOf(line.Cost_Center__c))) {
                Driver__c driver = driverMap.get(String.valueOf(line.Cost_Center__c));
                line.Calculated_Amount__c = calculateAmount(line.Amount__c, driver);
                line.Driver__c = driver.Id;
            }
        }
        
        if (!linesToUpdate.isEmpty()) {
            update linesToUpdate;
        }
    }
    
    /**
     * Calculate amount based on driver
     */
    private static Decimal calculateAmount(Decimal baseAmount, Driver__c driver) {
        if (baseAmount == null || driver.Value__c == null) {
            return baseAmount;
        }
        
        if (driver.Value_Type__c == 'Percentage') {
            return baseAmount * (1 + (driver.Value__c / 100));
        } else if (driver.Value_Type__c == 'Amount') {
            return baseAmount + driver.Value__c;
        } else {
            return baseAmount * driver.Value__c;
        }
    }
    
    /**
     * Compare two budget versions
     */
    public static Version_Comparison__c compareVersions(Id sourceVersionId, Id targetVersionId) {
        Map<String, Budget_Line_Item__c> sourceLines = getBudgetLineMap(sourceVersionId);
        Map<String, Budget_Line_Item__c> targetLines = getBudgetLineMap(targetVersionId);
        
        Decimal totalVariance = 0;
        Decimal sourceTotal = 0;
        
        for (String key : targetLines.keySet()) {
            Budget_Line_Item__c targetLine = targetLines.get(key);
            Budget_Line_Item__c sourceLine = sourceLines.get(key);
            
            Decimal targetAmount = targetLine.Calculated_Amount__c != null ? 
                                   targetLine.Calculated_Amount__c : targetLine.Amount__c;
            Decimal sourceAmount = 0;
            
            if (sourceLine != null) {
                sourceAmount = sourceLine.Calculated_Amount__c != null ? 
                              sourceLine.Calculated_Amount__c : sourceLine.Amount__c;
            }
            
            totalVariance += (targetAmount - sourceAmount);
            sourceTotal += sourceAmount;
        }
        
        Decimal variancePercentage = sourceTotal != 0 ? (totalVariance / sourceTotal) * 100 : 0;
        
        Version_Comparison__c comparison = new Version_Comparison__c(
            Name = 'Comparison ' + DateTime.now().format('yyyy-MM-dd HH:mm'),
            Source_Version__c = sourceVersionId,
            Target_Version__c = targetVersionId,
            Total_Variance__c = totalVariance,
            Variance_Percentage__c = variancePercentage
        );
        
        insert comparison;
        return comparison;
    }
    
    /**
     * Lock a budget version
     */
    public static void lockVersion(Id versionId) {
        Budget_Version__c version = [SELECT Id FROM Budget_Version__c WHERE Id = :versionId];
        version.Status__c = 'Locked';
        version.Locked_Date__c = DateTime.now();
        update version;
    }
    
    /**
     * Get budget lines summary by cost center
     */
    public static List<BudgetSummary> getBudgetSummaryByCostCenter(Id budgetVersionId) {
        List<AggregateResult> results = [
            SELECT Cost_Center__c, Cost_Center__r.Name, 
                   SUM(Amount__c) totalAmount,
                   COUNT(Id) lineCount
            FROM Budget_Line_Item__c
            WHERE Budget_Version__c = :budgetVersionId
            GROUP BY Cost_Center__c, Cost_Center__r.Name
            ORDER BY Cost_Center__r.Name
        ];
        
        List<BudgetSummary> summaries = new List<BudgetSummary>();
        for (AggregateResult ar : results) {
            summaries.add(new BudgetSummary(
                (Id)ar.get('Cost_Center__c'),
                (String)ar.get('Name'),
                (Decimal)ar.get('totalAmount'),
                (Integer)ar.get('lineCount')
            ));
        }
        
        return summaries;
    }
    
    /**
     * Helper method to get next version number
     */
    private static Integer getNextVersionNumber(Id budgetId) {
        List<AggregateResult> results = [
            SELECT MAX(Version_Number__c) maxVersion 
            FROM Budget_Version__c 
            WHERE Budget__c = :budgetId
        ];
        
        Integer maxVersion = (Integer)results[0].get('maxVersion');
        return maxVersion != null ? maxVersion + 1 : 1;
    }
    
    /**
     * Helper method to create budget line map
     */
    private static Map<String, Budget_Line_Item__c> getBudgetLineMap(Id versionId) {
        Map<String, Budget_Line_Item__c> lineMap = new Map<String, Budget_Line_Item__c>();
        
        List<Budget_Line_Item__c> lines = [
            SELECT Id, Cost_Center__c, GL_Account__c, Period_Start_Date__c,
                   Amount__c, Calculated_Amount__c
            FROM Budget_Line_Item__c
            WHERE Budget_Version__c = :versionId
        ];
        
        for (Budget_Line_Item__c line : lines) {
            String key = line.Cost_Center__c + '_' + 
                        line.GL_Account__c + '_' + 
                        line.Period_Start_Date__c.format();
            lineMap.put(key, line);
        }
        
        return lineMap;
    }
    
    /**
     * Inner class for budget summary
     */
    public class BudgetSummary {
        @AuraEnabled public Id costCenterId;
        @AuraEnabled public String costCenterName;
        @AuraEnabled public Decimal totalAmount;
        @AuraEnabled public Integer lineCount;
        
        public BudgetSummary(Id ccId, String ccName, Decimal total, Integer count) {
            this.costCenterId = ccId;
            this.costCenterName = ccName;
            this.totalAmount = total;
            this.lineCount = count;
        }
    }
}