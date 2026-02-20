public with sharing class BudgetUploadController {
    
    private static final Integer MAX_RECORDS_PER_BATCH = 200;
    
    @AuraEnabled
    public static UploadResult uploadBudgetCSV(String csvContent, String fileName) {
        UploadResult result = new UploadResult();
        result.fileName = fileName;
        
        try {
            List<SalesHub__Budget__c> budgetsToUpsert = new List<SalesHub__Budget__c>();
            List<ErrorDetail> errors = new List<ErrorDetail>();
            
            // Parse CSV
            List<String> lines = csvContent.split('\n');
            
            if (lines.isEmpty()) {
                throw new AuraHandledException('CSV file is empty');
            }
            
            // Get header row and validate
            String headerRow = lines[0].trim();
            List<String> headers = parseCSVLine(headerRow);
            Map<String, Integer> headerMap = buildHeaderMap(headers);
            
            // Validate required headers
            List<String> requiredHeaders = new List<String>{
                'Budget_ID', 'Budget_Name', 'Fiscal_Year', 'Status'
            };
            
            for (String required : requiredHeaders) {
                if (!headerMap.containsKey(required.toLowerCase())) {
                    throw new AuraHandledException('Missing required column: ' + required);
                }
            }
            
            // Process data rows
            for (Integer i = 1; i < lines.size(); i++) {
                String line = lines[i].trim();
                
                if (String.isBlank(line)) {
                    continue;
                }
                
                try {
                    List<String> values = parseCSVLine(line);
                    SalesHub__Budget__c budget = parseBudgetRow(values, headerMap, i + 1);
                    budgetsToUpsert.add(budget);
                    result.recordsProcessed++;
                } catch (Exception e) {
                    errors.add(new ErrorDetail(i + 1, e.getMessage()));
                    result.recordsFailed++;
                }
            }
            
            // Insert/Update records using Budget_ID for matching
            if (!budgetsToUpsert.isEmpty()) {
                // First, query existing budgets by Budget_ID
                Set<String> budgetIds = new Set<String>();
                for (SalesHub__Budget__c b : budgetsToUpsert) {
                    if (String.isNotBlank(b.SalesHub__Budget_ID__c)) {
                        budgetIds.add(b.SalesHub__Budget_ID__c);
                    }
                }
                
                Map<String, Id> existingBudgets = new Map<String, Id>();
                if (!budgetIds.isEmpty()) {
                    for (SalesHub__Budget__c existing : [
                        SELECT Id, SalesHub__Budget_ID__c 
                        FROM SalesHub__Budget__c 
                        WHERE SalesHub__Budget_ID__c IN :budgetIds
                    ]) {
                        existingBudgets.put(existing.SalesHub__Budget_ID__c, existing.Id);
                    }
                }
                
                // Set Salesforce IDs for existing records
                for (SalesHub__Budget__c b : budgetsToUpsert) {
                    if (existingBudgets.containsKey(b.SalesHub__Budget_ID__c)) {
                        b.Id = existingBudgets.get(b.SalesHub__Budget_ID__c);
                    }
                }
                
                // Upsert records
                Database.UpsertResult[] upsertResults = Database.upsert(budgetsToUpsert, false);
                
                // Process results
                for (Integer i = 0; i < upsertResults.size(); i++) {
                    Database.UpsertResult ur = upsertResults[i];
                    if (ur.isSuccess()) {
                        result.recordsSuccess++;
                    } else {
                        result.recordsFailed++;
                        String errorMsg = '';
                        for (Database.Error err : ur.getErrors()) {
                            errorMsg += err.getMessage() + '; ';
                        }
                        errors.add(new ErrorDetail(i + 2, errorMsg)); // +2 for header and 0-index
                    }
                }
            }
            
            result.success = result.recordsFailed == 0;
            result.message = result.success ?
                'Upload completed successfully' :
                'Upload completed with errors';
            result.errors = errors;
            
        } catch (Exception e) {
            result.success = false;
            result.message = 'Error: ' + e.getMessage();
            result.errors = new List<ErrorDetail>{ new ErrorDetail(0, e.getMessage()) };
        }
        
        return result;
    }
    
    @AuraEnabled
    public static UploadResult uploadBudgetLineItemCSV(String csvContent, String fileName) {
        UploadResult result = new UploadResult();
        result.fileName = fileName;
        
        try {
            List<SalesHub__Budget_Line_Item__c> lineItemsToUpsert = new List<SalesHub__Budget_Line_Item__c>();
            List<ErrorDetail> errors = new List<ErrorDetail>();
            
            // Parse CSV
            List<String> lines = csvContent.split('\n');
            
            if (lines.isEmpty()) {
                throw new AuraHandledException('CSV file is empty');
            }
            
            // Get header row and validate
            String headerRow = lines[0].trim();
            List<String> headers = parseCSVLine(headerRow);
            Map<String, Integer> headerMap = buildHeaderMap(headers);
            
            // Validate required headers
            List<String> requiredHeaders = new List<String>{
                'Line_Item_ID', 'Budget_ID', 'Item_Name'
            };
            
            for (String required : requiredHeaders) {
                if (!headerMap.containsKey(required.toLowerCase())) {
                    throw new AuraHandledException('Missing required column: ' + required);
                }
            }
            
            // Process data rows
            for (Integer i = 1; i < lines.size(); i++) {
                String line = lines[i].trim();
                
                if (String.isBlank(line)) {
                    continue;
                }
                
                try {
                    List<String> values = parseCSVLine(line);
                    SalesHub__Budget_Line_Item__c lineItem = parseLineItemRow(values, headerMap, i + 1);
                    lineItemsToUpsert.add(lineItem);
                    result.recordsProcessed++;
                } catch (Exception e) {
                    errors.add(new ErrorDetail(i + 1, e.getMessage()));
                    result.recordsFailed++;
                }
            }
            
            // Insert/Update records using Line_Item_ID for matching
            if (!lineItemsToUpsert.isEmpty()) {
                // First, query existing line items by Line_Item_ID
                Set<String> lineItemIds = new Set<String>();
                for (SalesHub__Budget_Line_Item__c li : lineItemsToUpsert) {
                    if (String.isNotBlank(li.SalesHub__Line_Item_ID__c)) {
                        lineItemIds.add(li.SalesHub__Line_Item_ID__c);
                    }
                }
                
                Map<String, Id> existingLineItems = new Map<String, Id>();
                if (!lineItemIds.isEmpty()) {
                    for (SalesHub__Budget_Line_Item__c existing : [
                        SELECT Id, SalesHub__Line_Item_ID__c 
                        FROM SalesHub__Budget_Line_Item__c 
                        WHERE SalesHub__Line_Item_ID__c IN :lineItemIds
                    ]) {
                        existingLineItems.put(existing.SalesHub__Line_Item_ID__c, existing.Id);
                    }
                }
                
                // Set Salesforce IDs for existing records
                for (SalesHub__Budget_Line_Item__c li : lineItemsToUpsert) {
                    if (existingLineItems.containsKey(li.SalesHub__Line_Item_ID__c)) {
                        li.Id = existingLineItems.get(li.SalesHub__Line_Item_ID__c);
                    }
                }
                
                // Upsert records
                Database.UpsertResult[] upsertResults = Database.upsert(lineItemsToUpsert, false);
                
                // Process results
                for (Integer i = 0; i < upsertResults.size(); i++) {
                    Database.UpsertResult ur = upsertResults[i];
                    if (ur.isSuccess()) {
                        result.recordsSuccess++;
                    } else {
                        result.recordsFailed++;
                        String errorMsg = '';
                        for (Database.Error err : ur.getErrors()) {
                            errorMsg += err.getMessage() + '; ';
                        }
                        errors.add(new ErrorDetail(i + 2, errorMsg));
                    }
                }
            }
            
            result.success = result.recordsFailed == 0;
            result.message = result.success ?
                'Upload completed successfully' :
                'Upload completed with errors';
            result.errors = errors;
            
        } catch (Exception e) {
            result.success = false;
            result.message = 'Error: ' + e.getMessage();
            result.errors = new List<ErrorDetail>{ new ErrorDetail(0, e.getMessage()) };
        }
        
        return result;
    }
    
    @AuraEnabled
    public static String downloadTemplate(String templateType) {
        if (templateType == 'budget') {
            return 'Budget_ID,Budget_Name,Fiscal_Year,Budget_Period,Department,Status,Currency_Type,Start_Date,End_Date,Approved_Amount,Description,Revision_Number\n' +
                'BUD-2025-001,Marketing Budget 2025,2025,Annual,Marketing,Draft,USD,2025-01-01,2025-12-31,100000,Annual marketing budget,1';
        } else {
            return 'Line_Item_ID,Budget_ID,Item_Name,Category,Line_Type,Amount,Base_Amount,Period_Start_Date,Period_End_Date,Is_Calculated,Notes\n' +
                'LI-001,BUD-2025-001,Digital Advertising,Marketing,Expense,25000,25000,2025-01-01,2025-03-31,false,Q1 digital advertising spend';
        }
    }
    
    @AuraEnabled(cacheable=false)
    public static List<SalesHub__Budget__c> getRecentBudgets() {
        return [
            SELECT Id, SalesHub__Budget_ID__c, SalesHub__Budget_Name__c, 
                   SalesHub__Fiscal_Year__c, SalesHub__Status__c, SalesHub__Department__c,
                   SalesHub__Approved_Amount__c, SalesHub__Start_Date__c, SalesHub__End_Date__c,
                   CreatedDate
            FROM SalesHub__Budget__c
            ORDER BY CreatedDate DESC
            LIMIT 100
        ];
    }
    
    @AuraEnabled(cacheable=false)
    public static List<SalesHub__Budget_Line_Item__c> getRecentLineItems() {
        return [
            SELECT Id, SalesHub__Line_Item_ID__c, SalesHub__Budget_ID__c, 
                   SalesHub__Item_Name__c, SalesHub__Category__c, SalesHub__Line_Type__c,
                   SalesHub__Amount__c, SalesHub__Period_Start_Date__c, SalesHub__Period_End_Date__c,
                   CreatedDate
            FROM SalesHub__Budget_Line_Item__c
            ORDER BY CreatedDate DESC
            LIMIT 100
        ];
    }
    
    // Helper Methods
    
    private static SalesHub__Budget__c parseBudgetRow(List<String> values, Map<String, Integer> headerMap, Integer rowNum) {
        SalesHub__Budget__c budget = new SalesHub__Budget__c();
        
        budget.SalesHub__Budget_ID__c = getStringValue(values, headerMap, 'budget_id');
        budget.SalesHub__Budget_Name__c = getStringValue(values, headerMap, 'budget_name');
        budget.SalesHub__Fiscal_Year__c = getDecimalValue(values, headerMap, 'fiscal_year');
        budget.SalesHub__Budget_Period__c = getStringValue(values, headerMap, 'budget_period');
        budget.SalesHub__Department__c = getStringValue(values, headerMap, 'department');
        budget.SalesHub__Status__c = getStringValue(values, headerMap, 'status');
        budget.SalesHub__Currency_Type__c = getStringValue(values, headerMap, 'currency_type');
        budget.SalesHub__Start_Date__c = getDateValue(values, headerMap, 'start_date');
        budget.SalesHub__End_Date__c = getDateValue(values, headerMap, 'end_date');
        budget.SalesHub__Approved_Amount__c = getDecimalValue(values, headerMap, 'approved_amount');
        budget.SalesHub__Description__c = getStringValue(values, headerMap, 'description');
        budget.SalesHub__Revision_Number__c = getDecimalValue(values, headerMap, 'revision_number');
        budget.SalesHub__Approval_Date__c = getDateValue(values, headerMap, 'approval_date');
        
        return budget;
    }
    
    private static SalesHub__Budget_Line_Item__c parseLineItemRow(List<String> values, Map<String, Integer> headerMap, Integer rowNum) {
        SalesHub__Budget_Line_Item__c lineItem = new SalesHub__Budget_Line_Item__c();
        
        lineItem.SalesHub__Line_Item_ID__c = getStringValue(values, headerMap, 'line_item_id');
        lineItem.SalesHub__Budget_ID__c = getStringValue(values, headerMap, 'budget_id');
        lineItem.SalesHub__Item_Name__c = getStringValue(values, headerMap, 'item_name');
        lineItem.SalesHub__Category__c = getStringValue(values, headerMap, 'category');
        lineItem.SalesHub__Line_Type__c = getStringValue(values, headerMap, 'line_type');
        lineItem.SalesHub__Amount__c = getDecimalValue(values, headerMap, 'amount');
        lineItem.SalesHub__Base_Amount__c = getDecimalValue(values, headerMap, 'base_amount');
        lineItem.SalesHub__Calculated_Amount__c = getDecimalValue(values, headerMap, 'calculated_amount');
        lineItem.SalesHub__Period_Start_Date__c = getDateValue(values, headerMap, 'period_start_date');
        lineItem.SalesHub__Period_End_Date__c = getDateValue(values, headerMap, 'period_end_date');
        lineItem.SalesHub__Is_Calculated__c = getBooleanValue(values, headerMap, 'is_calculated');
        lineItem.SalesHub__Notes__c = getStringValue(values, headerMap, 'notes');
        
        return lineItem;
    }
    
    private static List<String> parseCSVLine(String line) {
        List<String> values = new List<String>();
        Boolean inQuotes = false;
        String currentValue = '';
        
        for (Integer i = 0; i < line.length(); i++) {
            String ch = line.substring(i, i + 1);
            
            if (ch == '"') {
                inQuotes = !inQuotes;
            } else if (ch == ',' && !inQuotes) {
                values.add(currentValue.trim());
                currentValue = '';
            } else {
                currentValue += ch;
            }
        }
        values.add(currentValue.trim());
        
        return values;
    }
    
    private static Map<String, Integer> buildHeaderMap(List<String> headers) {
        Map<String, Integer> headerMap = new Map<String, Integer>();
        for (Integer i = 0; i < headers.size(); i++) {
            String cleanHeader = headers[i].replaceAll('"', '').trim().toLowerCase();
            headerMap.put(cleanHeader, i);
        }
        return headerMap;
    }
    
    private static String getStringValue(List<String> values, Map<String, Integer> headerMap, String fieldName) {
        Integer index = headerMap.get(fieldName);
        if (index != null && index < values.size()) {
            String val = values[index].replaceAll('"', '').trim();
            return String.isBlank(val) ? null : val;
        }
        return null;
    }
    
    private static Decimal getDecimalValue(List<String> values, Map<String, Integer> headerMap, String fieldName) {
        String val = getStringValue(values, headerMap, fieldName);
        if (String.isNotBlank(val)) {
            try {
                return Decimal.valueOf(val);
            } catch (Exception e) {
                return null;
            }
        }
        return null;
    }
    
    private static Date getDateValue(List<String> values, Map<String, Integer> headerMap, String fieldName) {
        String val = getStringValue(values, headerMap, fieldName);
        if (String.isNotBlank(val)) {
            try {
                return Date.valueOf(val);
            } catch (Exception e) {
                return null;
            }
        }
        return null;
    }
    
    private static Boolean getBooleanValue(List<String> values, Map<String, Integer> headerMap, String fieldName) {
        String val = getStringValue(values, headerMap, fieldName);
        if (String.isNotBlank(val)) {
            return val.toLowerCase() == 'true' || val == '1';
        }
        return false;
    }
    
    // Wrapper Classes
    
    public class UploadResult {
        @AuraEnabled public String fileName { get; set; }
        @AuraEnabled public Boolean success { get; set; }
        @AuraEnabled public String message { get; set; }
        @AuraEnabled public Integer recordsProcessed { get; set; }
        @AuraEnabled public Integer recordsSuccess { get; set; }
        @AuraEnabled public Integer recordsFailed { get; set; }
        @AuraEnabled public List<ErrorDetail> errors { get; set; }
        
        public UploadResult() {
            this.recordsProcessed = 0;
            this.recordsSuccess = 0;
            this.recordsFailed = 0;
            this.errors = new List<ErrorDetail>();
        }
    }
    
    public class ErrorDetail {
        @AuraEnabled public Integer row { get; set; }
        @AuraEnabled public String message { get; set; }
        @AuraEnabled public Boolean showInUI { get; set; }
        
        public ErrorDetail(Integer row, String message) {
            this.row = row;
            this.message = message;
            this.showInUI = row <= 10; // Only show first 10 errors in UI
        }
    }
}