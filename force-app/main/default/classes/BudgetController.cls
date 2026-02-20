public with sharing class BudgetController {
    
    /**
     * Get all budgets with correct field names
     */
    @AuraEnabled(cacheable=true)
    public static List<SalesHub__Budget__c> getBudgets() {
        return [
            SELECT Id, Name, SalesHub__Budget_Name__c, SalesHub__Fiscal_Year__c, 
                   SalesHub__Status__c, SalesHub__Approved_Amount__c, 
                   SalesHub__Budget_Period__c, SalesHub__Start_Date__c, SalesHub__End_Date__c,
                   SalesHub__Description__c, SalesHub__Department__c
            FROM SalesHub__Budget__c
            ORDER BY SalesHub__Fiscal_Year__c DESC, Name
        ];
    }
    
    /**
     * Get budget versions for a specific budget (optional budgetId parameter)
     */
    @AuraEnabled(cacheable=true)
    public static List<SalesHub__Budget_Version__c> getBudgetVersions(Id budgetId) {
        String query = 'SELECT Id, Name, SalesHub__Version_Number__c, SalesHub__Version_Type__c, ' +
            'SalesHub__Status__c, SalesHub__Budget__c, SalesHub__Budget__r.SalesHub__Budget_Name__c, ' +
            'SalesHub__Is_Active__c, SalesHub__Locked_Date__c, SalesHub__Total_Budget_Amount__c, ' +
            'SalesHub__Created_From_Version__c, CreatedDate, CreatedBy.Name ' +
            'FROM SalesHub__Budget_Version__c ';
        
        if (budgetId != null) {
            query += 'WHERE SalesHub__Budget__c = :budgetId ';
        }
        
        query += 'ORDER BY CreatedDate DESC';
        
        return Database.query(query);
    }
    
    /**
     * Get budget lines for a budget (through Budget Version relationship)
     */
    @AuraEnabled(cacheable=true)
    public static List<BudgetLineWrapper> getBudgetLines(Id budgetId) {
        // First, get all Budget Version IDs for this Budget
        List<SalesHub__Budget_Version__c> versions = [
            SELECT Id 
            FROM SalesHub__Budget_Version__c 
            WHERE SalesHub__Budget__c = :budgetId
        ];
        
        Set<Id> versionIds = new Set<Id>();
        for (SalesHub__Budget_Version__c v : versions) {
            versionIds.add(v.Id);
        }
        
        // Now get all budget lines for these versions
        List<SalesHub__Budget_Line_Item__c> lines = [
            SELECT Id, SalesHub__Cost_Center__c, SalesHub__Cost_Center__r.Name, 
                   SalesHub__Cost_Center__r.SalesHub__Cost_Center_Name__c,
                   SalesHub__GL_Account__c, SalesHub__GL_Account__r.Name, 
                   SalesHub__GL_Account__r.SalesHub__GL_Name__c,
                   SalesHub__GL_Account__r.SalesHub__Account_Type__c,
                   SalesHub__Period_Start_Date__c, SalesHub__Period_End_Date__c,
                   SalesHub__Amount__c, SalesHub__Calculated_Amount__c, SalesHub__Is_Calculated__c,
                   SalesHub__Driver__c, SalesHub__Driver__r.Name, SalesHub__Notes__c
            FROM SalesHub__Budget_Line_Item__c
            ORDER BY SalesHub__Cost_Center__r.Name, SalesHub__GL_Account__r.Name, 
                     SalesHub__Period_Start_Date__c
        ];
        
        List<BudgetLineWrapper> wrappedLines = new List<BudgetLineWrapper>();
        for (SalesHub__Budget_Line_Item__c line : lines) {
            wrappedLines.add(new BudgetLineWrapper(line));
        }
        
        return wrappedLines;
    }
    
    /**
     * Get filtered budget lines with all related data
     */
    @AuraEnabled(cacheable=false)
    public static List<BudgetLineWrapper> getFilteredBudgetLines(
        Id budgetVersionId,
    Date startDate,
    Date endDate,
    Id costCenterId,
    String subType1,
    String subType2,
    Id glAccountId
    ) {
        String query = 'SELECT Id, SalesHub__Cost_Center__c, SalesHub__Cost_Center__r.Name, ' +
            'SalesHub__Cost_Center__r.SalesHub__Cost_Center_Name__c, ' +
            'SalesHub__Cost_Center__r.SalesHub__SubType_1__c, SalesHub__Cost_Center__r.SalesHub__SubType_2__c, ' +
            'SalesHub__GL_Account__c, SalesHub__GL_Account__r.Name, SalesHub__GL_Account__r.SalesHub__GL_Name__c, ' +
            'SalesHub__GL_Account__r.SalesHub__Account_Type__c, SalesHub__Period_Start_Date__c, ' +
            'SalesHub__Period_End_Date__c, SalesHub__Amount__c, ' +
            'SalesHub__Calculated_Amount__c, SalesHub__Is_Calculated__c, ' +
            'SalesHub__Driver__c, SalesHub__Driver__r.Name, SalesHub__Notes__c ' +
            'FROM SalesHub__Budget_Line_Item__c ' +
            'WHERE SalesHub__Budget_Version__c = :budgetVersionId';
        
        // Add date filters
        if (startDate != null) {
            query += ' AND SalesHub__Period_Start_Date__c >= :startDate';
        }
        if (endDate != null) {
            query += ' AND SalesHub__Period_End_Date__c <= :endDate';
        }
        
        // Add cost center filter
        if (costCenterId != null) {
            query += ' AND SalesHub__Cost_Center__c = :costCenterId';
        }
        
        // Add GL Account filter
        if (glAccountId != null) {
            query += ' AND SalesHub__GL_Account__c = :glAccountId';
        }
        
        query += ' ORDER BY SalesHub__Cost_Center__r.Name, SalesHub__GL_Account__r.Name, ' +
            'SalesHub__Period_Start_Date__c';
        
        List<SalesHub__Budget_Line_Item__c> lines = Database.query(query);
        
        // Filter by SubTypes (can't do in SOQL efficiently)
        List<SalesHub__Budget_Line_Item__c> filteredLines = new List<SalesHub__Budget_Line_Item__c>();
        for (SalesHub__Budget_Line_Item__c line : lines) {
            Boolean includeRecord = true;
            
            if (String.isNotBlank(subType1) &&
            line.SalesHub__Cost_Center__r.SalesHub__SubType_1__c != subType1) {
                includeRecord = false;
            }
            
            if (String.isNotBlank(subType2) &&
            line.SalesHub__Cost_Center__r.SalesHub__SubType_2__c != subType2) {
                includeRecord = false;
            }
            
            if (includeRecord) {
                filteredLines.add(line);
            }
        }
        
        // Wrap results
        List<BudgetLineWrapper> wrappedLines = new List<BudgetLineWrapper>();
        for (SalesHub__Budget_Line_Item__c line : filteredLines) {
            wrappedLines.add(new BudgetLineWrapper(line));
        }
        
        return wrappedLines;
    }
    
    /**
     * Get cost centers with correct field names
     */
    @AuraEnabled(cacheable=true)
    public static List<SalesHub__Cost_Center__c> getCostCenters() {
        return [
            SELECT Id, Name, SalesHub__Cost_Center_Name__c, SalesHub__SubType_1__c, 
                   SalesHub__SubType_2__c, SalesHub__Parent_Cost_Center__c, 
                   SalesHub__Parent_Cost_Center__r.Name
            FROM SalesHub__Cost_Center__c
            WHERE SalesHub__Is_Active__c = true
            ORDER BY SalesHub__Cost_Center_Name__c, Name
        ];
    }
    
    /**
     * Get GL accounts with correct field names
     */
    @AuraEnabled(cacheable=true)
    public static List<SalesHub__GL_Account__c> getGLAccounts() {
        return [
            SELECT Id, Name, SalesHub__GL_Name__c, SalesHub__Account_Type__c,
                   SalesHub__Parent_Account__c, SalesHub__Parent_Account__r.Name, 
                   SalesHub__Is_Budgetable__c
            FROM SalesHub__GL_Account__c
            WHERE SalesHub__Is_Active__c = true AND SalesHub__Is_Budgetable__c = true
            ORDER BY SalesHub__Account_Type__c, Name
        ];
    }

        @AuraEnabled(cacheable=true)
    public static Map<String, List<String>> getGLVariables(Id glAccountId) {

        Set<String> variable1Set = new Set<String>();
        Set<String> variable2Set = new Set<String>();

        for (SalesHub__GL_Account__c gl : [
           SELECT Id,
                    SalesHub__GL_Variable_1__c,
                    SalesHub__GL_Variable_2__c
                FROM SalesHub__GL_Account__c
                WHERE Id = :glAccountId
                AND (
                        SalesHub__GL_Variable_1__c != null
                    OR SalesHub__GL_Variable_2__c != null
                    )

        ]) {
            if (gl.SalesHub__GL_Variable_1__c != null) {
                variable1Set.add(gl.SalesHub__GL_Variable_1__c);
            }
            if (gl.SalesHub__GL_Variable_2__c != null) {
                variable2Set.add(gl.SalesHub__GL_Variable_2__c);
            }
        }

        return new Map<String, List<String>>{
            'variable1' => new List<String>(variable1Set),
            'variable2' => new List<String>(variable2Set)
        };
    }
    
    /**
     * Get unique SubType values from Cost Centers
     */
    @AuraEnabled(cacheable=true)
    public static SubTypeOptions getSubTypeOptions() {
        List<SalesHub__Cost_Center__c> costCenters = [
            SELECT SalesHub__SubType_1__c, SalesHub__SubType_2__c
            FROM SalesHub__Cost_Center__c
            WHERE SalesHub__Is_Active__c = true
        ];
        
        Set<String> subType1Set = new Set<String>();
        Set<String> subType2Set = new Set<String>();
        
        for (SalesHub__Cost_Center__c cc : costCenters) {
            if (String.isNotBlank(cc.SalesHub__SubType_1__c)) {
                subType1Set.add(cc.SalesHub__SubType_1__c);
            }
            if (String.isNotBlank(cc.SalesHub__SubType_2__c)) {
                subType2Set.add(cc.SalesHub__SubType_2__c);
            }
        }
        
        return new SubTypeOptions(
            new List<String>(subType1Set),
        new List<String>(subType2Set)
            );
    }
    
    /**
     * Get drivers for a version
     */
    @AuraEnabled(cacheable=true)
    public static List<SalesHub__Driver__c> getDrivers(Id budgetVersionId) {
        return [
            SELECT Id, Name, SalesHub__Driver_Type__c, SalesHub__Value__c, 
                   SalesHub__Value_Type__c,
                   SalesHub__Apply_To_Cost_Center__c, SalesHub__Apply_To_Cost_Center__r.Name,
                   SalesHub__Apply_To_GL_Account__c, SalesHub__Apply_To_GL_Account__r.Name,
                   SalesHub__Formula__c, SalesHub__Description__c
            FROM SalesHub__Driver__c
            WHERE SalesHub__Budget_Version__c = :budgetVersionId
            ORDER BY SalesHub__Driver_Type__c, Name
        ];
    }

  @AuraEnabled(cacheable=true)
    public static List<Map<String, String>> getDepartmentOptions() {
        List<Map<String, String>> options = new List<Map<String, String>>();

        Schema.DescribeFieldResult fieldDesc =
            SalesHub__Budget__c.SalesHub__Department__c.getDescribe();

        for (Schema.PicklistEntry ple : fieldDesc.getPicklistValues()) {
            if (ple.isActive()) {
                Map<String, String> option = new Map<String, String>();
                option.put('label', ple.getLabel());
                option.put('value', ple.getValue());
                options.add(option);
            }
        }
        return options;
    }
    
    /**
     * Finalize a budget version - save to Budget_Version__c
     */
    @AuraEnabled
    public static FinalizationResult finalizeBudgetVersion(String versionDataJson) {
        try {
            // Parse the version data
            Map<String, Object> versionData = (Map<String, Object>) JSON.deserializeUntyped(versionDataJson);
            
            // Get the next version number for this budget
            Id budgetId = (Id) versionData.get('budgetId');
            Integer nextVersionNumber = getNextVersionNumber(budgetId);
            
            // Get Budget Name
            SalesHub__Budget__c budget = [
                SELECT Id, SalesHub__Budget_Name__c 
                FROM SalesHub__Budget__c 
                WHERE Id = :budgetId 
                LIMIT 1
            ];
            
            // Parse filter criteria to get driver info
            String filterCriteriaJson = (String) versionData.get('filterCriteria');
            Map<String, Object> filterCriteria = (Map<String, Object>) JSON.deserializeUntyped(filterCriteriaJson);
            
            String driverType = (String) filterCriteria.get('driverType');
            String driverValue = String.valueOf(filterCriteria.get('driverValue'));
            
            // Create descriptive name: "FY2025 - Version 2 - Growth Rate 10%"
            String versionName = budget.SalesHub__Budget_Name__c + ' - Version ' + nextVersionNumber +
                ' - ' + driverType + ' ' + driverValue + '%';
            
            // Create Budget Version record
            SalesHub__Budget_Version__c newVersion = new SalesHub__Budget_Version__c();
            newVersion.SalesHub__Budget__c = budgetId;
            newVersion.Name = versionName;
            newVersion.SalesHub__Version_Number__c = nextVersionNumber;
            newVersion.SalesHub__Status__c = 'In Progress'; // Valid picklist value
            newVersion.SalesHub__Total_Budget_Amount__c = (Decimal) versionData.get('totalBudgetAmount');
            newVersion.SalesHub__Is_Active__c = true;
            newVersion.SalesHub__Notes__c = (String) versionData.get('notes');
            
            // Only set Version Type if it's provided and not null
            String versionType = (String) versionData.get('versionType');
            if (String.isNotBlank(versionType)) {
                newVersion.SalesHub__Version_Type__c = versionType;
            }
            
            insert newVersion;
            
            System.debug('Budget Version created successfully: ' + newVersion.Id);
            System.debug('Version Name: ' + versionName);
            
            // Return success without creating budget line items
            return new FinalizationResult(
                newVersion.Id,
            newVersion.Name,
            0, // No line items created
            'Success'
                );
            
        } catch (Exception e) {
            System.debug('Exception in finalizeBudgetVersion: ' + e.getMessage());
            System.debug('Stack trace: ' + e.getStackTraceString());
            throw new AuraHandledException('Error finalizing budget version: ' + e.getMessage() + ' | ' + e.getStackTraceString());
        }
    }
    
    /**
     * Get the next version number for a budget
     */
    private static Integer getNextVersionNumber(Id budgetId) {
        List<AggregateResult> results = [
            SELECT MAX(SalesHub__Version_Number__c) maxVersion
            FROM SalesHub__Budget_Version__c
            WHERE SalesHub__Budget__c = :budgetId
        ];
        
        Decimal maxVersion = (Decimal) results[0].get('maxVersion');
        return maxVersion != null ? Integer.valueOf(maxVersion) + 1 : 1;
    }
    
    /**
     * Compare two budget versions
     */
    @AuraEnabled
    public static ComparisonResult compareVersions(Id sourceVersionId, Id targetVersionId) {
        try {
            // Get version details
            SalesHub__Budget_Version__c sourceVersion = [
                SELECT Id, Name, SalesHub__Total_Budget_Amount__c
                FROM SalesHub__Budget_Version__c
                WHERE Id = :sourceVersionId
                LIMIT 1
            ];
            
            SalesHub__Budget_Version__c targetVersion = [
                SELECT Id, Name, SalesHub__Total_Budget_Amount__c
                FROM SalesHub__Budget_Version__c
                WHERE Id = :targetVersionId
                LIMIT 1
            ];
            
            // Calculate total variance
            Decimal totalVariance = targetVersion.SalesHub__Total_Budget_Amount__c -
                sourceVersion.SalesHub__Total_Budget_Amount__c;
            Decimal variancePercentage = 0;
            
            if (sourceVersion.SalesHub__Total_Budget_Amount__c != 0) {
                variancePercentage = (totalVariance / sourceVersion.SalesHub__Total_Budget_Amount__c) * 100;
            }
            
            // Get line-level variances
            List<LineVariance> lineVariances = getLineVariances(sourceVersionId, targetVersionId);
            
            return new ComparisonResult(totalVariance, variancePercentage, lineVariances);
            
        } catch (Exception e) {
            throw new AuraHandledException('Error comparing versions: ' + e.getMessage());
        }
    }
    
    /**
     * Clone a budget version
     */
    @AuraEnabled
    public static Id cloneVersion(Id sourceVersionId, String newVersionName) {
        try {
            // Get source version
            SalesHub__Budget_Version__c sourceVersion = [
                SELECT Id, SalesHub__Budget__c, SalesHub__Version_Type__c, SalesHub__Status__c,
                       SalesHub__Total_Budget_Amount__c, SalesHub__Notes__c
                FROM SalesHub__Budget_Version__c
                WHERE Id = :sourceVersionId
                LIMIT 1
            ];
            
            // Get next version number
            Integer nextVersionNumber = getNextVersionNumber(sourceVersion.SalesHub__Budget__c);
            
            // Create new version
            SalesHub__Budget_Version__c newVersion = new SalesHub__Budget_Version__c();
            newVersion.SalesHub__Budget__c = sourceVersion.SalesHub__Budget__c;
            newVersion.Name = String.isNotBlank(newVersionName) ? newVersionName : 'Version ' + nextVersionNumber;
            newVersion.SalesHub__Version_Number__c = nextVersionNumber;
            newVersion.SalesHub__Version_Type__c = sourceVersion.SalesHub__Version_Type__c;
            newVersion.SalesHub__Status__c = 'In Progress';
            newVersion.SalesHub__Total_Budget_Amount__c = sourceVersion.SalesHub__Total_Budget_Amount__c;
            newVersion.SalesHub__Is_Active__c = true;
            newVersion.SalesHub__Notes__c = 'Cloned from: ' + sourceVersion.Id;
            newVersion.SalesHub__Created_From_Version__c = sourceVersionId;
            
            insert newVersion;
            
            // Clone budget line items
            List<SalesHub__Budget_Line_Item__c> sourceLines = [
                SELECT SalesHub__Cost_Center__c, SalesHub__GL_Account__c, 
                       SalesHub__Period_Start_Date__c, SalesHub__Period_End_Date__c,
                       SalesHub__Amount__c, SalesHub__Calculated_Amount__c, 
                       SalesHub__Is_Calculated__c, SalesHub__Driver__c, SalesHub__Notes__c
                FROM SalesHub__Budget_Line_Item__c
                WHERE SalesHub__Budget_Version__c = :sourceVersionId
            ];
            
            List<SalesHub__Budget_Line_Item__c> newLines = new List<SalesHub__Budget_Line_Item__c>();
            for (SalesHub__Budget_Line_Item__c sourceLine : sourceLines) {
                SalesHub__Budget_Line_Item__c newLine = sourceLine.clone(false, true, false, false);
                newLine.SalesHub__Budget_Version__c = newVersion.Id;
                newLines.add(newLine);
            }
            
            if (!newLines.isEmpty()) {
                insert newLines;
            }
            
            return newVersion.Id;
            
        } catch (Exception e) {
            throw new AuraHandledException('Error cloning version: ' + e.getMessage());
        }
    }
    
    /**
     * Lock a budget version
     */
    @AuraEnabled
    public static void lockBudgetVersion(Id versionId) {
        try {
            SalesHub__Budget_Version__c version = [
                SELECT Id, SalesHub__Status__c, SalesHub__Locked_Date__c
                FROM SalesHub__Budget_Version__c
                WHERE Id = :versionId
                LIMIT 1
            ];
            
            version.SalesHub__Status__c = 'Locked';
            version.SalesHub__Locked_Date__c = System.now();
            
            update version;
            
        } catch (Exception e) {
            throw new AuraHandledException('Error locking version: ' + e.getMessage());
        }
    }
    
    /**
     * Helper method to get line-level variances
     */
    private static List<LineVariance> getLineVariances(Id sourceVersionId, Id targetVersionId) {
        Map<String, SalesHub__Budget_Line_Item__c> sourceMap = new Map<String, SalesHub__Budget_Line_Item__c>();
        
        for (SalesHub__Budget_Line_Item__c line : [
            SELECT SalesHub__Cost_Center__c, SalesHub__GL_Account__c, SalesHub__Period_Start_Date__c,
                   SalesHub__Amount__c, SalesHub__Calculated_Amount__c,
                   SalesHub__Cost_Center__r.Name, SalesHub__Cost_Center__r.SalesHub__Cost_Center_Name__c,
                   SalesHub__GL_Account__r.Name, SalesHub__GL_Account__r.SalesHub__GL_Name__c
            FROM SalesHub__Budget_Line_Item__c
            WHERE SalesHub__Budget_Version__c = :sourceVersionId
        ]) {
            String key = line.SalesHub__Cost_Center__c + '_' + line.SalesHub__GL_Account__c + '_' +
                String.valueOf(line.SalesHub__Period_Start_Date__c);
            sourceMap.put(key, line);
        }
        
        List<LineVariance> variances = new List<LineVariance>();
        
        for (SalesHub__Budget_Line_Item__c targetLine : [
            SELECT SalesHub__Cost_Center__c, SalesHub__GL_Account__c, SalesHub__Period_Start_Date__c,
                   SalesHub__Amount__c, SalesHub__Calculated_Amount__c,
                   SalesHub__Cost_Center__r.Name, SalesHub__Cost_Center__r.SalesHub__Cost_Center_Name__c,
                   SalesHub__GL_Account__r.Name, SalesHub__GL_Account__r.SalesHub__GL_Name__c
            FROM SalesHub__Budget_Line_Item__c
            WHERE SalesHub__Budget_Version__c = :targetVersionId
        ]) {
            String key = targetLine.SalesHub__Cost_Center__c + '_' + targetLine.SalesHub__GL_Account__c + '_' +
                String.valueOf(targetLine.SalesHub__Period_Start_Date__c);
            
            Decimal targetAmount = targetLine.SalesHub__Calculated_Amount__c != null ?
                targetLine.SalesHub__Calculated_Amount__c : targetLine.SalesHub__Amount__c;
            Decimal sourceAmount = 0;
            
            if (sourceMap.containsKey(key)) {
                SalesHub__Budget_Line_Item__c sourceLine = sourceMap.get(key);
                sourceAmount = sourceLine.SalesHub__Calculated_Amount__c != null ?
                    sourceLine.SalesHub__Calculated_Amount__c : sourceLine.SalesHub__Amount__c;
            }
            
            Decimal variance = targetAmount - sourceAmount;
            Decimal variancePct = sourceAmount != 0 ? (variance / sourceAmount) * 100 : 0;
            
            if (variance != 0) {
                String ccName = targetLine.SalesHub__Cost_Center__r.SalesHub__Cost_Center_Name__c != null ?
                    targetLine.SalesHub__Cost_Center__r.SalesHub__Cost_Center_Name__c :
                    targetLine.SalesHub__Cost_Center__r.Name;
                String glName = targetLine.SalesHub__GL_Account__r.SalesHub__GL_Name__c != null ?
                    targetLine.SalesHub__GL_Account__r.SalesHub__GL_Name__c :
                    targetLine.SalesHub__GL_Account__r.Name;
                
                variances.add(new LineVariance(
                    ccName,
                glName,
                String.valueOf(targetLine.SalesHub__Period_Start_Date__c),
                sourceAmount,
                targetAmount,
                variance,
                variancePct
                    ));
            }
        }
        
        return variances;
    }
    
    // ========== WRAPPER CLASSES ==========
    
    public class BudgetLineWrapper {
        @AuraEnabled public Id id;
        @AuraEnabled public Id costCenterId;
        @AuraEnabled public String costCenterName;
        @AuraEnabled public Id glAccountId;
        @AuraEnabled public String glAccountName;
        @AuraEnabled public String accountType;
        @AuraEnabled public String periodName;
        @AuraEnabled public Date periodStartDate;
        @AuraEnabled public Date periodEndDate;
        @AuraEnabled public Decimal amount;
        @AuraEnabled public Decimal calculatedAmount;
        @AuraEnabled public Boolean isCalculated;
        @AuraEnabled public String driverName;
        
        public BudgetLineWrapper(SalesHub__Budget_Line_Item__c line) {
            this.id = line.Id;
            this.costCenterId = line.SalesHub__Cost_Center__c;
            this.costCenterName = line.SalesHub__Cost_Center__r.SalesHub__Cost_Center_Name__c != null ?
                line.SalesHub__Cost_Center__r.SalesHub__Cost_Center_Name__c :
                line.SalesHub__Cost_Center__r.Name;
            this.glAccountId = line.SalesHub__GL_Account__c;
            this.glAccountName = line.SalesHub__GL_Account__r.SalesHub__GL_Name__c != null ?
                line.SalesHub__GL_Account__r.SalesHub__GL_Name__c :
                line.SalesHub__GL_Account__r.Name;
            this.accountType = line.SalesHub__GL_Account__r.SalesHub__Account_Type__c;
            this.periodName = '';
            this.periodStartDate = line.SalesHub__Period_Start_Date__c;
            this.periodEndDate = line.SalesHub__Period_End_Date__c;
            this.amount = line.SalesHub__Amount__c != null ? line.SalesHub__Amount__c : 0;
            this.calculatedAmount = line.SalesHub__Calculated_Amount__c != null ?
                line.SalesHub__Calculated_Amount__c : 0;
            this.isCalculated = line.SalesHub__Is_Calculated__c;
            this.driverName = line.SalesHub__Driver__c != null ? line.SalesHub__Driver__r.Name : '';
        }
    }
    
    public class SubTypeOptions {
        @AuraEnabled public List<String> subType1Values;
        @AuraEnabled public List<String> subType2Values;
        
        public SubTypeOptions(List<String> st1, List<String> st2) {
            this.subType1Values = st1;
            this.subType2Values = st2;
        }
    }
    
    public class FinalizationResult {
        @AuraEnabled public Id versionId;
        @AuraEnabled public String versionName;
        @AuraEnabled public Integer lineItemCount;
        @AuraEnabled public String status;
        
        public FinalizationResult(Id vId, String vName, Integer count, String stat) {
            this.versionId = vId;
            this.versionName = vName;
            this.lineItemCount = count;
            this.status = stat;
        }
    }
    
    public class ComparisonResult {
        @AuraEnabled public Decimal totalVariance;
        @AuraEnabled public Decimal variancePercentage;
        @AuraEnabled public List<LineVariance> lineVariances;
        
        public ComparisonResult(Decimal variance, Decimal varPct, List<LineVariance> variances) {
            this.totalVariance = variance;
            this.variancePercentage = varPct;
            this.lineVariances = variances;
        }
    }
    
    public class LineVariance {
        @AuraEnabled public String costCenter;
        @AuraEnabled public String glAccount;
        @AuraEnabled public String period;
        @AuraEnabled public Decimal sourceAmount;
        @AuraEnabled public Decimal targetAmount;
        @AuraEnabled public Decimal variance;
        @AuraEnabled public Decimal variancePercentage;
        
        public LineVariance(String cc, String gl, String per, Decimal src, Decimal tgt, Decimal var, Decimal varPct) {
            this.costCenter = cc;
            this.glAccount = gl;
            this.period = per;
            this.sourceAmount = src;
            this.targetAmount = tgt;
            this.variance = var;
            this.variancePercentage = varPct;
        }
    }
}