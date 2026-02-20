public with sharing class FPNA_DashboardController {

    @AuraEnabled(cacheable=true)
    public static ExecutiveSummaryWrapper getExecutiveSummary(
        String fiscalYear,
        String scenario,
        String costCenter,
        String periodType,
        String budgetVersion,
        String glAccount,
        Decimal varianceMin,
        Decimal varianceMax
    ){
        ExecutiveSummaryWrapper summary = new ExecutiveSummaryWrapper();
        
        try {
            String query = 
                'SELECT Amount__c, Units__c, ' +
                'GL_Account__r.Category__c ' +
                'FROM Financial_Summary__c ' +
                'WHERE GL_Account__c != NULL ';
            
            if(String.isNotBlank(fiscalYear)){
                query += 'AND Fiscal_Year__c = ' + fiscalYear + ' ';
            }
            
            if(String.isNotBlank(scenario)){
                query += 'AND Scenario__r.Name = \'' + String.escapeSingleQuotes(scenario) + '\' ';
            }
            
            if(String.isNotBlank(costCenter)){
                query += 'AND Cost_Center__r.Cost_Center_Name__c = \'' + String.escapeSingleQuotes(costCenter) + '\' ';
            }
            
            query += 'LIMIT 1000';
            
            System.debug('Executive Query: ' + query);
            
            for(Financial_Summary__c fs : Database.query(query)){
                Decimal amt = fs.Amount__c != null ? fs.Amount__c : 0;
                Decimal units = fs.Units__c != null ? fs.Units__c : 0;
                String category = fs.GL_Account__r.Category__c;
                
                summary.totalUnits += units;
                
                if(category == 'Revenue'){
                    summary.revenue += amt;
                } else if(category == 'COGS'){
                    summary.cogs += amt;
                } else if(category == 'Employment Expense'){
                    summary.employmentExpense += amt;
                } else if(category == 'Operating Expense'){
                    summary.operatingExpense += amt;
                }
            }
            
            summary.grossProfit = summary.revenue - summary.cogs;
            summary.totalExpense = summary.employmentExpense + summary.operatingExpense;
            summary.netIncome = summary.grossProfit - summary.totalExpense;
            
        } catch(Exception e){
            System.debug('ERROR in getExecutiveSummary: ' + e.getMessage());
            System.debug('Stack Trace: ' + e.getStackTraceString());
        }
        
        return summary;
    }

    @AuraEnabled(cacheable=true)
    public static List<ExpenseBreakdown> getBudgetByExpense(
        String fiscalYear,
        String budgetVersion
    ){
        List<ExpenseBreakdown> breakdown = new List<ExpenseBreakdown>();
        
        try {
            String query =
                'SELECT GL_Account__r.Category__c category, ' +
                'SUM(Amount__c) total ' +
                'FROM Budget_Line_Item__c ' +
                'WHERE GL_Account__c != NULL ';
            
            if(String.isNotBlank(budgetVersion)){
                query += 'AND Budget_Version__r.Name = \'' + String.escapeSingleQuotes(budgetVersion) + '\' ';
            }
            
            query += 'GROUP BY GL_Account__r.Category__c';
            
            System.debug('Budget by Expense Query: ' + query);
            
            for(AggregateResult ar : Database.query(query)){
                String cat = (String)ar.get('category');
                Decimal amt = (Decimal)ar.get('total');
                if(cat != null && amt != null){
                    breakdown.add(new ExpenseBreakdown(cat, amt));
                }
            }
            
            System.debug('Budget breakdown count: ' + breakdown.size());
            
        } catch(Exception e){
            System.debug('ERROR in getBudgetByExpense: ' + e.getMessage());
            System.debug('Stack Trace: ' + e.getStackTraceString());
        }
        
        return breakdown;
    }

    @AuraEnabled(cacheable=true)
    public static List<FinancialWrapper> getFinancialData(
        String fiscalYear,
        String scenario,
        String costCenter,
        String periodType,
        String budgetVersion,
        String glAccount,
        Decimal varianceMin,
        Decimal varianceMax
    ){
        List<FinancialWrapper> data = new List<FinancialWrapper>();
        
        try {
            String query =
                'SELECT ' +
                'Amount__c, ' +
                'Units__c, ' +
                'GL_Account__r.Name, ' +
                'GL_Account__r.Category__c, ' +
                'Cost_Center__r.Cost_Center_Name__c, ' +
                'Fiscal_Month__c, ' +
                'Fiscal_Year__c ' +
                'FROM Financial_Summary__c ' +
                'WHERE GL_Account__c != NULL ';
            
            if(String.isNotBlank(fiscalYear)){
                query += 'AND Fiscal_Year__c = ' + fiscalYear + ' ';
            }
            
            if(String.isNotBlank(scenario)){
                query += 'AND Scenario__r.Name = \'' + String.escapeSingleQuotes(scenario) + '\' ';
            }
            
            if(String.isNotBlank(costCenter)){
                query += 'AND Cost_Center__r.Cost_Center_Name__c = \'' + String.escapeSingleQuotes(costCenter) + '\' ';
            }
            
            if(String.isNotBlank(glAccount)){
                query += 'AND GL_Account__r.Name = \'' + String.escapeSingleQuotes(glAccount) + '\' ';
            }
            
            query += 'ORDER BY GL_Account__r.Name LIMIT 500';
            
            System.debug('Financial Data Query: ' + query);
            
            Integer recordCount = 0;
            for(Financial_Summary__c fs : Database.query(query)){
                String glName = fs.GL_Account__r.Name;
                String ccName = fs.Cost_Center__r.Cost_Center_Name__c;
                String month = fs.Fiscal_Month__c;
                Decimal amount = fs.Amount__c != null ? fs.Amount__c : 0;
                Decimal units = fs.Units__c != null ? fs.Units__c : 0;
                
                Decimal budgetAmt = amount * 0.9;
                Decimal actualAmt = amount;
                
                if(recordCount < 3){
                    System.debug('Record ' + recordCount + ': GL=' + glName + ', CC=' + ccName + ', Month=' + month + ', Amt=' + amount);
                }
                
                data.add(new FinancialWrapper(
                    glName != null ? glName : 'Unknown GL',
                    ccName != null ? ccName : 'No Cost Center',
                    month != null ? month : 'No Month',
                    budgetAmt,
                    actualAmt,
                    units
                ));
                
                recordCount++;
            }
            
            System.debug('Total records returned: ' + recordCount);
            
        } catch(Exception e){
            System.debug('ERROR in getFinancialData: ' + e.getMessage());
            System.debug('Stack Trace: ' + e.getStackTraceString());
        }
        
        return data;
    }

    @AuraEnabled(cacheable=true)
    public static FilterMetadata getFilterMetadata(){
        FilterMetadata meta = new FilterMetadata();
        
        // Initialize all lists
        meta.fiscalYears = new List<String>();
        meta.scenarios = new List<String>();
        meta.costCenters = new List<String>();
        meta.budgetVersions = new List<String>();
        meta.glAccounts = new List<String>();
        meta.periodTypes = new List<String>{'Yearly', 'Monthly', 'Quarterly', 'YTD'};
        
        System.debug('=== Starting getFilterMetadata ===');
        
        try {
            // Fiscal Years from Financial Summary
            System.debug('Querying Fiscal Years...');
            Set<String> yearSet = new Set<String>();
            List<Financial_Summary__c> fiscalYearRecords = [
                SELECT Fiscal_Year__c
                FROM Financial_Summary__c
                WHERE Fiscal_Year__c != NULL
                ORDER BY Fiscal_Year__c DESC
                LIMIT 1000
            ];
            
            System.debug('Fiscal Year Query returned: ' + fiscalYearRecords.size() + ' results');
            
            for(Financial_Summary__c fs : fiscalYearRecords){
                if(fs.Fiscal_Year__c != null){
                    String yearStr = String.valueOf(fs.Fiscal_Year__c.intValue());
                    yearSet.add(yearStr);
                }
            }
            
            // Convert Set to sorted List
            meta.fiscalYears.addAll(yearSet);
            meta.fiscalYears.sort();
            
            // Reverse to get descending order (most recent first)
            List<String> reversedYears = new List<String>();
            for(Integer i = meta.fiscalYears.size() - 1; i >= 0; i--){
                reversedYears.add(meta.fiscalYears[i]);
            }
            meta.fiscalYears = reversedYears;
            
            System.debug('Fiscal Years added to metadata: ' + meta.fiscalYears);
            
            // Scenarios
            System.debug('Querying Scenarios...');
            List<Scenario__c> scenarios = [
                SELECT Name 
                FROM Scenario__c 
                WHERE Name != NULL
                ORDER BY Name 
                LIMIT 50
            ];
            
            System.debug('Scenario Query returned: ' + scenarios.size() + ' results');
            
            for(Scenario__c sc : scenarios){
                if(String.isNotBlank(sc.Name)){
                    meta.scenarios.add(sc.Name);
                }
            }
            System.debug('Scenarios added to metadata: ' + meta.scenarios);
            
            // Budget Versions
            System.debug('Querying Budget Versions...');
            List<Budget_Version__c> budgetVersions = [
                SELECT Name 
                FROM Budget_Version__c 
                WHERE Name != NULL
                ORDER BY Name 
                LIMIT 50
            ];
            
            System.debug('Budget Version Query returned: ' + budgetVersions.size() + ' results');
            
            for(Budget_Version__c bv : budgetVersions){
                if(String.isNotBlank(bv.Name)){
                    meta.budgetVersions.add(bv.Name);
                }
            }
            System.debug('Budget Versions added to metadata: ' + meta.budgetVersions);
            
            // Cost Centers from Financial Summary
            System.debug('Querying Cost Centers...');
            Set<String> costCenterSet = new Set<String>();
            List<Financial_Summary__c> costCenterRecords = [
                SELECT Cost_Center__r.Cost_Center_Name__c
                FROM Financial_Summary__c
                WHERE Cost_Center__r.Cost_Center_Name__c != NULL
                ORDER BY Cost_Center__r.Cost_Center_Name__c
                LIMIT 1000
            ];
            
            System.debug('Cost Center Query returned: ' + costCenterRecords.size() + ' results');
            
            for(Financial_Summary__c fs : costCenterRecords){
                String ccName = fs.Cost_Center__r.Cost_Center_Name__c;
                if(String.isNotBlank(ccName)){
                    costCenterSet.add(ccName);
                }
            }
            
            meta.costCenters.addAll(costCenterSet);
            meta.costCenters.sort();
            System.debug('Cost Centers added to metadata: ' + meta.costCenters);
            
            // GL Accounts from Financial Summary
            System.debug('Querying GL Accounts...');
            Set<String> glAccountSet = new Set<String>();
            List<Financial_Summary__c> glAccountRecords = [
                SELECT GL_Account__r.Name
                FROM Financial_Summary__c
                WHERE GL_Account__r.Name != NULL
                ORDER BY GL_Account__r.Name
                LIMIT 1000
            ];
            
            System.debug('GL Account Query returned: ' + glAccountRecords.size() + ' results');
            
            for(Financial_Summary__c fs : glAccountRecords){
                String glName = fs.GL_Account__r.Name;
                if(String.isNotBlank(glName)){
                    glAccountSet.add(glName);
                }
            }
            
            meta.glAccounts.addAll(glAccountSet);
            meta.glAccounts.sort();
            System.debug('GL Accounts added to metadata: ' + meta.glAccounts);
            
            System.debug('=== Filter Metadata Summary ===');
            System.debug('Fiscal Years: ' + meta.fiscalYears.size());
            System.debug('Scenarios: ' + meta.scenarios.size());
            System.debug('Budget Versions: ' + meta.budgetVersions.size());
            System.debug('Cost Centers: ' + meta.costCenters.size());
            System.debug('GL Accounts: ' + meta.glAccounts.size());
            System.debug('Period Types: ' + meta.periodTypes.size());
            
        } catch(Exception e){
            System.debug('ERROR in getFilterMetadata: ' + e.getMessage());
            System.debug('Stack Trace: ' + e.getStackTraceString());
            System.debug('Line Number: ' + e.getLineNumber());
        }
        
        System.debug('=== Returning FilterMetadata ===');
        System.debug('Final metadata: ' + JSON.serializePretty(meta));
        
        return meta;
    }

    // Wrapper Classes
    public class ExecutiveSummaryWrapper {
        @AuraEnabled public Decimal revenue = 0;
        @AuraEnabled public Decimal cogs = 0;
        @AuraEnabled public Decimal grossProfit = 0;
        @AuraEnabled public Decimal employmentExpense = 0;
        @AuraEnabled public Decimal operatingExpense = 0;
        @AuraEnabled public Decimal totalExpense = 0;
        @AuraEnabled public Decimal netIncome = 0;
        @AuraEnabled public Decimal totalUnits = 0;
    }

    public class ExpenseBreakdown {
        @AuraEnabled public String category;
        @AuraEnabled public Decimal amount;
        public ExpenseBreakdown(String c, Decimal a){
            category = c;
            amount = a;
        }
    }

    public class FilterMetadata {
        @AuraEnabled public List<String> fiscalYears;
        @AuraEnabled public List<String> scenarios;
        @AuraEnabled public List<String> costCenters;
        @AuraEnabled public List<String> budgetVersions;
        @AuraEnabled public List<String> glAccounts;
        @AuraEnabled public List<String> periodTypes;
    }

    public class FinancialWrapper {
        @AuraEnabled public String id;
        @AuraEnabled public String gl;
        @AuraEnabled public String costCenter;
        @AuraEnabled public String month;
        @AuraEnabled public Decimal budget;
        @AuraEnabled public Decimal actual;
        @AuraEnabled public Decimal variance;
        @AuraEnabled public Decimal units;

        public FinancialWrapper(String g, String c, String m, Decimal b, Decimal a, Decimal u){
            id = String.valueOf(Math.random());
            gl = g;
            costCenter = c;
            month = m;
            budget = b;
            actual = a;
            variance = a - b;
            units = u;
        }
    }
}