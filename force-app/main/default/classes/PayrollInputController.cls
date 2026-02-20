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
                   Payroll_Year__c,
                   Primary_Location__c,
                   Job_Title__c,
                   FTE__c,
                   Ordinary_Rate_of_Pay__c,
                   Housing__c,
                   Travel_Phone_EA_Allow__c,
                   Salaries_Ex_Super__c,
                   Super_Guarantee__c,
                   Annual_Leave__c,
                   Salary_Sacrifice_to_MEA__c,
                   GL_Account__c,
                   GL_Account__r.GL_Code__c,
                   GL_Account__r.Name,
                   First_Name__c,
                   Surname__c,
                   Resources__c
            FROM Payroll_Record__c
            WHERE Payroll_Year__c = :payrollYear
            ORDER BY GL_Account__r.GL_Code__c, Primary_Location__c
        ];
           System.debug('line no 73:' + records);
        List<PayrollRow> rows = new List<PayrollRow>();
        Map<String, String> glLabelMap = new Map<String, String>();
        
        // Process records and build rows
        for (Payroll_Record__c pr : records) {

            /* ---------- Editable Row ---------- */
            PayrollRow row = new PayrollRow();
            row.recordId = pr.Id;
            row.glAccountId = pr.GL_Account__c;
            row.resourceId = pr.Resources__c;
            row.glCode = pr.GL_Account__r.GL_Code__c;
            row.employeeName = pr.First_Name__c + ' ' + pr.Surname__c;
            row.jobTitle = pr.Job_Title__c;
            row.location = pr.Primary_Location__c;

            row.fte = pr.FTE__c;
            row.rate = pr.Ordinary_Rate_of_Pay__c;
            row.housing = pr.Housing__c;
            row.travel = pr.Travel_Phone_EA_Allow__c;

            row.salaryExSuper = pr.Salaries_Ex_Super__c;
            row.superAmount = pr.Super_Guarantee__c;
            row.annualLeave = pr.Annual_Leave__c;
            row.salarySacrifice = pr.Salary_Sacrifice_to_MEA__c;

            rows.add(row);

            // Store GL Account name for summary
            if (!glLabelMap.containsKey(row.glCode)) {
                glLabelMap.put(row.glCode, pr.GL_Account__r.Name);
            }
        }

        /* ---------- Build Summary based on GL Code Logic ---------- */
        List<PayrollSummaryRow> summaryList = buildSummary(glLabelMap, records);
        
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
        Map<String, String> glLabelMap,
        List<Payroll_Record__c> allRecords
    ) {
        
        List<PayrollSummaryRow> summaryList = new List<PayrollSummaryRow>();
        
        // 9712 - Clerical staff (Salaries Ex Super only)
        PayrollSummaryRow clericalRow = new PayrollSummaryRow();
        clericalRow.glCode = '9712';
        clericalRow.label = 'Clerical staff';
        clericalRow.permStaff = getSalaryExSuperTotal(allRecords, '9712', 'Clerical Perm (Clg)');
        clericalRow.sessional = getSalaryExSuperTotal(allRecords, '9712', 'Clerical Sessional');
        clericalRow.total = clericalRow.permStaff + clericalRow.sessional;
        summaryList.add(clericalRow);
        
        // 9715 - Ministry staff (Salaries Ex Super only)
        PayrollSummaryRow ministryRow = new PayrollSummaryRow();
        ministryRow.glCode = '9715';
        ministryRow.label = 'Ministry staff';
        ministryRow.permStaff = getSalaryExSuperTotal(allRecords, '9715', 'Ministry Perm (Clg)');
        ministryRow.sessional = getSalaryExSuperTotal(allRecords, '9715', 'Ministry Sessional');
        ministryRow.total = ministryRow.permStaff + ministryRow.sessional;
        summaryList.add(ministryRow);
        
        // 9735 - Salary sacrifice (from Ministry staff only)
        PayrollSummaryRow salSacRow = new PayrollSummaryRow();
        salSacRow.glCode = '9735';
        salSacRow.label = 'Salary sacrifice';
        salSacRow.permStaff = getSalarySacrificeTotal(allRecords, '9715', 'Ministry Perm (Clg)');
        salSacRow.sessional = getSalarySacrificeTotal(allRecords, '9715', 'Ministry Sessional');
        salSacRow.total = salSacRow.permStaff + salSacRow.sessional;
        summaryList.add(salSacRow);
        
        // 9770 - Housing (from Ministry staff only)
        PayrollSummaryRow housingRow = new PayrollSummaryRow();
        housingRow.glCode = '9770';
        housingRow.label = 'Housing';
        housingRow.permStaff = getHousingTotal(allRecords, '9715', 'Ministry Perm (Clg)');
        housingRow.sessional = getHousingTotal(allRecords, '9715', 'Ministry Sessional');
        housingRow.total = housingRow.permStaff + housingRow.sessional;
        summaryList.add(housingRow);
        
        // 9771 - Ministerial Expenses (from Ministry staff only)
        PayrollSummaryRow expensesRow = new PayrollSummaryRow();
        expensesRow.glCode = '9771';
        expensesRow.label = 'Ministerial Expenses';
        expensesRow.permStaff = getTravelTotal(allRecords, '9715', 'Ministry Perm (Clg)');
        expensesRow.sessional = getTravelTotal(allRecords, '9715', 'Ministry Sessional');
        expensesRow.total = expensesRow.permStaff + expensesRow.sessional;
        summaryList.add(expensesRow);
        
        // 9785 - Super (from all GL codes)
        PayrollSummaryRow superRow = new PayrollSummaryRow();
        superRow.glCode = '9785';
        superRow.label = 'Super';
        // For Super, we sum from both 9712 and 9715
        superRow.permStaff = getSuperTotal(allRecords, '9712', 'Clerical Perm (Clg)') +
                             getSuperTotal(allRecords, '9715', 'Ministry Perm (Clg)');
        superRow.sessional = getSuperTotal(allRecords, '9712', 'Clerical Sessional') +
                            getSuperTotal(allRecords, '9715', 'Ministry Sessional');
        superRow.total = superRow.permStaff + superRow.sessional;
        summaryList.add(superRow);
        
        // 9748 - AL (Annual Leave from all GL codes)
        PayrollSummaryRow alRow = new PayrollSummaryRow();
        alRow.glCode = '9748';
        alRow.label = 'AL';
        // For AL, we sum from both 9712 and 9715
        alRow.permStaff = getAnnualLeaveTotal(allRecords, '9712', 'Clerical Perm (Clg)') +
                          getAnnualLeaveTotal(allRecords, '9715', 'Ministry Perm (Clg)');
        alRow.sessional = getAnnualLeaveTotal(allRecords, '9712', 'Clerical Sessional') +
                         getAnnualLeaveTotal(allRecords, '9715', 'Ministry Sessional');
        alRow.total = alRow.permStaff + alRow.sessional;
        summaryList.add(alRow);
        System.debug('line no 202 PayrollSummarysummaryList: ' + summaryList);
        return summaryList;
    }

    /* =====================================================
       HELPER METHODS FOR SUMMARY CALCULATIONS
       ===================================================== */
    
    private static Decimal getSalaryExSuperTotal(List<Payroll_Record__c> records, String glCode, String location) {
        Decimal total = 0;
        for (Payroll_Record__c pr : records) {
            if (pr.Primary_Location__c == location && 
                pr.GL_Account__r.GL_Code__c == glCode) {
                total += (pr.Salaries_Ex_Super__c != null ? pr.Salaries_Ex_Super__c : 0);
            }
        }
        return total;
    }
    
    private static Decimal getSalarySacrificeTotal(List<Payroll_Record__c> records, String glCode, String location) {
        Decimal total = 0;
        for (Payroll_Record__c pr : records) {
            if (pr.Primary_Location__c == location && 
                pr.GL_Account__r.GL_Code__c == glCode) {
                total += (pr.Salary_Sacrifice_to_MEA__c != null ? pr.Salary_Sacrifice_to_MEA__c : 0);
            }
        }
        return total;
    }
    
    private static Decimal getHousingTotal(List<Payroll_Record__c> records, String glCode, String location) {
        Decimal total = 0;
        for (Payroll_Record__c pr : records) {
            if (pr.Primary_Location__c == location && 
                pr.GL_Account__r.GL_Code__c == glCode) {
                total += (pr.Housing__c != null ? pr.Housing__c : 0);
            }
        }
        return total;
    }
    
    private static Decimal getTravelTotal(List<Payroll_Record__c> records, String glCode, String location) {
        Decimal total = 0;
        for (Payroll_Record__c pr : records) {
            if (pr.Primary_Location__c == location && 
                pr.GL_Account__r.GL_Code__c == glCode) {
                total += (pr.Travel_Phone_EA_Allow__c != null ? pr.Travel_Phone_EA_Allow__c : 0);
            }
        }
        return total;
    }
    
    private static Decimal getSuperTotal(List<Payroll_Record__c> records, String glCode, String location) {
        Decimal total = 0;
        for (Payroll_Record__c pr : records) {
            if (pr.Primary_Location__c == location && 
                pr.GL_Account__r.GL_Code__c == glCode) {
                total += (pr.Super_Guarantee__c != null ? pr.Super_Guarantee__c : 0);
            }
        }
        return total;
    }
    
    private static Decimal getAnnualLeaveTotal(List<Payroll_Record__c> records, String glCode, String location) {
        Decimal total = 0;
        for (Payroll_Record__c pr : records) {
            if (pr.Primary_Location__c == location && 
                pr.GL_Account__r.GL_Code__c == glCode) {
                total += (pr.Annual_Leave__c != null ? pr.Annual_Leave__c : 0);
            }
        }
        return total;
    }

    /* =====================================================
       UPDATE RECORDS (EDITABLE TABLE ONLY)
       ===================================================== */
    @AuraEnabled
    public static void updatePayrollRecords(List<Map<String, Object>> updates) {

        List<Payroll_Record__c> toUpdate = new List<Payroll_Record__c>();

        for (Map<String, Object> row : updates) {
            Payroll_Record__c pr = new Payroll_Record__c(Id = (Id)row.get('Id'));

            if (row.containsKey('FTE__c'))
                pr.FTE__c = Decimal.valueOf(String.valueOf(row.get('FTE__c')));

            if (row.containsKey('Ordinary_Rate_of_Pay__c'))
                pr.Ordinary_Rate_of_Pay__c = Decimal.valueOf(String.valueOf(row.get('Ordinary_Rate_of_Pay__c')));

            if (row.containsKey('Housing__c'))
                pr.Housing__c = Decimal.valueOf(String.valueOf(row.get('Housing__c')));

            if (row.containsKey('Travel_Phone_EA_Allow__c'))
                pr.Travel_Phone_EA_Allow__c = Decimal.valueOf(String.valueOf(row.get('Travel_Phone_EA_Allow__c')));

            toUpdate.add(pr);
        }

        if (!toUpdate.isEmpty()) update toUpdate;
    }

    @AuraEnabled(cacheable=true)
public static List<Payroll_Record__c> getSessionalPayrollRecords() {

    return [
        SELECT Id,
               GL_Account__r.GL_Code__c,
               Primary_Location__c,
               Resources__r.Name,
               Ordinary_Rate_of_Pay__c,
               Hours__c
        FROM Payroll_Record__c
        WHERE Primary_Location__c = 'Ministry Sessional'
    ];
}

}