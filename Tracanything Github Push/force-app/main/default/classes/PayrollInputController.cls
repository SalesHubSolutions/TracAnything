public with sharing class PayrollInputController {

    /* =====================================================
       ROW WRAPPER (EDITABLE TABLE)
       ===================================================== */
    public class PayrollRow {
        @AuraEnabled public Id recordId;
        @AuraEnabled public Id glAccountId;
        @AuraEnabled public Id resourceId;

        @AuraEnabled public String glCode;
        @AuraEnabled public String employeeName;
        @AuraEnabled public String jobTitle;
        @AuraEnabled public String location;

        @AuraEnabled public Decimal fte;
        @AuraEnabled public Decimal rate;
        @AuraEnabled public Decimal housing;
        @AuraEnabled public Decimal travel;

        @AuraEnabled public Decimal salaryExSuper;
        @AuraEnabled public Decimal superAmount;
        @AuraEnabled public Decimal annualLeave;
        @AuraEnabled public Decimal salarySacrifice;
    }

    /* =====================================================
       SUMMARY CARD ROW (READ ONLY)
       ===================================================== */
    public class PayrollSummaryRow {
        @AuraEnabled public String glCode;
        @AuraEnabled public String label;
        @AuraEnabled public Decimal permStaff = 0;
        @AuraEnabled public Decimal sessional = 0;
        @AuraEnabled public Decimal total = 0;
    }

    /* =====================================================
       GET PAYROLL DATA
       ===================================================== */
    @AuraEnabled(cacheable=true)
    public static Map<String, Object> getPayrollData(
        String payrollYear,
        String location,
        Id glAccountId
    ) {

        // Query all payroll records
        List<Payroll_Record__c> records = [
            SELECT Id,
                   SalesHub__Payroll_Year__c,
                   SalesHub__Primary_Location__c,
                   SalesHub__Job_Title__c,
                   SalesHub__FTE__c,
                   SalesHub__Ordinary_Rate_of_Pay__c,
                   SalesHub__Housing__c,
                   SalesHub__Travel_Phone_EA_Allow__c,
                   SalesHub__Salaries_Ex_Super__c,
                   SalesHub__Super_Guarantee__c,
                   SalesHub__Annual_Leave__c,
                   SalesHub__Salary_Sacrifice_to_MEA__c,
                   SalesHub__GL_Account__c,
                   SalesHub__GL_Account__r.GL_Code__c,
                   SalesHub__GL_Account__r.Name,
                   SalesHub__First_Name__c,
                   SalesHub__Surname__c,
                   SalesHub__Resources__c
            FROM Payroll_Record__c
            WHERE SalesHub__Payroll_Year__c = :payrollYear
            ORDER BY SalesHub__GL_Account__r.GL_Code__c, SalesHub__Primary_Location__c
        ];

        List<PayrollRow> rows = new List<PayrollRow>();
        
        // Maps to store totals by GL Code and Location
        Map<String, Decimal> glTotalsMap = new Map<String, Decimal>();
        Map<String, String> glLabelMap = new Map<String, String>();
        
        // Process records and build rows
        for (Payroll_Record__c pr : records) {

            /* ---------- Editable Row ---------- */
            PayrollRow row = new PayrollRow();
            row.recordId = pr.Id;
            row.glAccountId = pr.SalesHub__GL_Account__c;
            row.resourceId = pr.SalesHub__Resources__c;
            row.glCode = pr.SalesHub__GL_Account__r.GL_Code__c;
            row.employeeName = pr.SalesHub__First_Name__c + ' ' + pr.SalesHub__Surname__c;
            row.jobTitle = pr.SalesHub__Job_Title__c;
            row.location = pr.SalesHub__Primary_Location__c;

            row.fte = pr.SalesHub__FTE__c;
            row.rate = pr.SalesHub__Ordinary_Rate_of_Pay__c;
            row.housing = pr.SalesHub__Housing__c;
            row.travel = pr.SalesHub__Travel_Phone_EA_Allow__c;

            row.salaryExSuper = pr.SalesHub__Salaries_Ex_Super__c;
            row.superAmount = pr.SalesHub__Super_Guarantee__c;
            row.annualLeave = pr.SalesHub__Annual_Leave__c;
            row.salarySacrifice = pr.SalesHub__Salary_Sacrifice_to_MEA__c;

            rows.add(row);

            // Store GL Account name for summary
            if (!glLabelMap.containsKey(row.glCode)) {
                glLabelMap.put(row.glCode, pr.SalesHub__GL_Account__r.Name);
            }
            
            // Calculate total for this row
            Decimal rowTotal = 
                (row.salaryExSuper != null ? row.salaryExSuper : 0) +
                (row.superAmount != null ? row.superAmount : 0) +
                (row.annualLeave != null ? row.annualLeave : 0);
            
            // Store by GL Code + Location for summary calculation
            String key = row.glCode + '_' + row.location;
            if (!glTotalsMap.containsKey(key)) {
                glTotalsMap.put(key, 0);
            }
            glTotalsMap.put(key, glTotalsMap.get(key) + rowTotal);
        }

        /* ---------- Build Summary based on GL Code Logic ---------- */
        List<PayrollSummaryRow> summaryList = buildSummary(glTotalsMap, glLabelMap, records);
        
        // Calculate grand total
        Decimal grandTotal = 0;
        for (PayrollSummaryRow s : summaryList) {
            grandTotal += s.total;
        }

        return new Map<String, Object>{
            'rows' => rows,
            'summary' => summaryList,
            'grandTotal' => grandTotal
        };
    }

    /* =====================================================
       BUILD SUMMARY WITH GL CODE LOGIC
       ===================================================== */
    private static List<PayrollSummaryRow> buildSummary(
        Map<String, Decimal> glTotalsMap,
        Map<String, String> glLabelMap,
        List<Payroll_Record__c> allRecords
    ) {
        
        List<PayrollSummaryRow> summaryList = new List<PayrollSummaryRow>();
        
        // Define the summary rows we want to display
        List<String> summaryGLCodes = new List<String>{
            '9712', // Clerical staff
            '9715', // Ministry staff
            '9775', // Salary sacrifice
            '9770', // Housing
            '9771', // Ministerial Expenses
            '9785', // Super
            '9748'  // AL (Annual Leave)
        };
        
        for (String glCode : summaryGLCodes) {
            PayrollSummaryRow sRow = new PayrollSummaryRow();
            sRow.glCode = glCode;
            sRow.label = glLabelMap.containsKey(glCode) ? glLabelMap.get(glCode) : getDefaultLabel(glCode);
            
            // Calculate based on GL Code logic
            if (glCode == '9712') {
                // Clerical staff - sum of Clerical Perm locations
                sRow.permStaff = getLocationTotal(glTotalsMap, glCode, 'Clerical Perm (Clg)');
                
            } else if (glCode == '9715') {
                // Ministry staff - sum of Ministry Perm locations
                sRow.permStaff = getLocationTotal(glTotalsMap, glCode, 'Ministry Perm (Clg)');
                
            } else if (glCode == '9775') {
                // Salary sacrifice - sum from specific field
                sRow.permStaff = getSalarySacrificeTotal(allRecords, 'Ministry Perm (Clg)');
                
            } else if (glCode == '9770') {
                // Housing - sum of housing allowances
                sRow.permStaff = getHousingTotal(allRecords, 'Ministry Perm (Clg)');
                
            } else if (glCode == '9771') {
                // Ministerial Expenses - sum of travel/phone allowances
                sRow.permStaff = getTravelTotal(allRecords, 'Ministry Perm (Clg)');
                
            } else if (glCode == '9785') {
                // Super - sum of superannuation
                sRow.permStaff = getSuperTotal(allRecords, 'Ministry Perm (Clg)');
                
            } else if (glCode == '9748') {
                // AL - sum of annual leave
                sRow.permStaff = getAnnualLeaveTotal(allRecords, 'Ministry Perm (Clg)');
            }
            
            // For now, sessional is 0 (you mentioned to leave it for now)
            sRow.sessional = 0;
            sRow.total = sRow.permStaff + sRow.sessional;
            
            summaryList.add(sRow);
        }
        
        return summaryList;
    }

    /* =====================================================
       HELPER METHODS FOR SUMMARY CALCULATIONS
       ===================================================== */
    
    private static Decimal getLocationTotal(Map<String, Decimal> totalsMap, String glCode, String location) {
        String key = glCode + '_' + location;
        return totalsMap.containsKey(key) ? totalsMap.get(key) : 0;
    }
    
    private static Decimal getSalarySacrificeTotal(List<Payroll_Record__c> records, String location) {
        Decimal total = 0;
        for (Payroll_Record__c pr : records) {
            if (pr.SalesHub__Primary_Location__c == location && 
                pr.SalesHub__GL_Account__r.GL_Code__c == '9715') {
                total += (pr.SalesHub__Salary_Sacrifice_to_MEA__c != null ? pr.SalesHub__Salary_Sacrifice_to_MEA__c : 0);
            }
        }
        return total;
    }
    
    private static Decimal getHousingTotal(List<Payroll_Record__c> records, String location) {
        Decimal total = 0;
        for (Payroll_Record__c pr : records) {
            if (pr.SalesHub__Primary_Location__c == location && 
                pr.SalesHub__GL_Account__r.GL_Code__c == '9715') {
                total += (pr.SalesHub__Housing__c != null ? pr.SalesHub__Housing__c : 0);
            }
        }
        return total;
    }
    
    private static Decimal getTravelTotal(List<Payroll_Record__c> records, String location) {
        Decimal total = 0;
        for (Payroll_Record__c pr : records) {
            if (pr.SalesHub__Primary_Location__c == location && 
                pr.SalesHub__GL_Account__r.GL_Code__c == '9715') {
                total += (pr.SalesHub__Travel_Phone_EA_Allow__c != null ? pr.SalesHub__Travel_Phone_EA_Allow__c : 0);
            }
        }
        return total;
    }
    
    private static Decimal getSuperTotal(List<Payroll_Record__c> records, String location) {
        Decimal total = 0;
        for (Payroll_Record__c pr : records) {
            if (pr.SalesHub__Primary_Location__c == location && 
                pr.SalesHub__GL_Account__r.GL_Code__c == '9715') {
                total += (pr.SalesHub__Super_Guarantee__c != null ? pr.SalesHub__Super_Guarantee__c : 0);
            }
        }
        return total;
    }
    
    private static Decimal getAnnualLeaveTotal(List<Payroll_Record__c> records, String location) {
        Decimal total = 0;
        for (Payroll_Record__c pr : records) {
            if (pr.SalesHub__Primary_Location__c == location && 
                pr.SalesHub__GL_Account__r.GL_Code__c == '9715') {
                total += (pr.SalesHub__Annual_Leave__c != null ? pr.SalesHub__Annual_Leave__c : 0);
            }
        }
        return total;
    }
    
    private static String getDefaultLabel(String glCode) {
        Map<String, String> defaultLabels = new Map<String, String>{
            '9712' => 'Clerical staff',
            '9715' => 'Ministry staff',
            '9775' => 'Salary sacrifice',
            '9770' => 'Housing',
            '9771' => 'Ministerial Expenses',
            '9785' => 'Super',
            '9748' => 'AL'
        };
        return defaultLabels.containsKey(glCode) ? defaultLabels.get(glCode) : 'Unknown';
    }

    /* =====================================================
       UPDATE RECORDS (EDITABLE TABLE ONLY)
       ===================================================== */
    @AuraEnabled
    public static void updatePayrollRecords(List<Map<String, Object>> updates) {

        List<Payroll_Record__c> toUpdate = new List<Payroll_Record__c>();

        for (Map<String, Object> row : updates) {
            Payroll_Record__c pr = new Payroll_Record__c(Id = (Id)row.get('Id'));

            if (row.containsKey('SalesHub__FTE__c'))
                pr.SalesHub__FTE__c = Decimal.valueOf(String.valueOf(row.get('SalesHub__FTE__c')));

            if (row.containsKey('SalesHub__Ordinary_Rate_of_Pay__c'))
                pr.SalesHub__Ordinary_Rate_of_Pay__c = Decimal.valueOf(String.valueOf(row.get('SalesHub__Ordinary_Rate_of_Pay__c')));

            if (row.containsKey('SalesHub__Housing__c'))
                pr.SalesHub__Housing__c = Decimal.valueOf(String.valueOf(row.get('SalesHub__Housing__c')));

            if (row.containsKey('SalesHub__Travel_Phone_EA_Allow__c'))
                pr.SalesHub__Travel_Phone_EA_Allow__c = Decimal.valueOf(String.valueOf(row.get('SalesHub__Travel_Phone_EA_Allow__c')));

            toUpdate.add(pr);
        }

        if (!toUpdate.isEmpty()) update toUpdate;
    }
}