public with sharing class Fpabudgetcontroller {
    
    public class PeriodValueDTO {
        public String period { get; set; }  
        public String value  { get; set; }   
    }

    public class BudgetLineDTO {
        public String              glCode         { get; set; }  // e.g. '4000'
        public String              glAccountId    { get; set; }  // Salesforce Id (optional, resolved server-side)
        public String              accountName    { get; set; }  // e.g. 'Program Revenue'
        public String              category       { get; set; }  // e.g. 'Community Programs'
        public String              lineType       { get; set; }  // 'Revenue' | 'Expense'
        public String              fy24Actual     { get; set; }  // display string  '$450,000'
        public String              fy25Actual     { get; set; }  // display string  '$495,000'
        public String              costCenterCode { get; set; }  // e.g. 'CC001'
        public String              period         { get; set; }  // 'Monthly' | 'Quarterly' | 'Annual'
        public List<PeriodValueDTO> periodValues  { get; set; }  // grid cells
        public String              total          { get; set; }  // display string  '$495,000'
    }

    /** Top-level wrapper sent by the LWC Save Changes button */
    public class BudgetSaveRequestDTO {
        public String            budgetId        { get; set; }  // Budget_ID__c  (external id)
        public String            budgetName      { get; set; }  // Budget_Name__c
        public String            budgetPeriod    { get; set; }  // Budget_Period__c picklist value
        public Integer           fiscalYear      { get; set; }  // Fiscal_Year__c
        public String            department      { get; set; }  // Department__c
        public String            status          { get; set; }  // Status__c
        public String            costCenterCode  { get; set; }  // Cost_Center__c Name field
        public Integer           versionNumber   { get; set; }  // Version_Number__c
        public String            versionType     { get; set; }  // Version_Type__c picklist
        public List<BudgetLineDTO> lineItems     { get; set; }
    }

    // ─────────────────────────────────────────────────────────────────────────
    // PUBLIC ENTRY POINT
    // ─────────────────────────────────────────────────────────────────────────

    /**
     * Called by the LWC Save Changes button.
     * @param requestJson  JSON-serialised BudgetSaveRequestDTO
     * @return             Id of the upserted Budget__c record
     */
    @AuraEnabled
    public static String saveBudget(String requestJson) {

        if (String.isBlank(requestJson)) {
            throw new AuraHandledException('No budget data received.');
        }

        BudgetSaveRequestDTO req;
        try {
            req = (BudgetSaveRequestDTO) JSON.deserialize(requestJson, BudgetSaveRequestDTO.class);
        } catch (Exception ex) {
            throw new AuraHandledException('Invalid payload format: ' + ex.getMessage());
        }

        validateRequest(req);

        // ── Step 1: Upsert Budget__c header ──────────────────────────────────
        Budget__c budget = upsertBudget(req);

        // ── Step 2: Upsert Budget_Version__c ─────────────────────────────────
        Budget_Version__c version = upsertBudgetVersion(budget.Id, req);

        // ── Step 3: Resolve lookup IDs ────────────────────────────────────────
        Map<String, Id> glCodeToId      = resolveGLAccounts(req.lineItems);
        Id              costCenterId    = resolveCostCenter(req.costCenterCode);
        Map<String, Id> periodLabelToId = resolvePeriods(req.budgetPeriod, req.fiscalYear);

        // ── Step 4: Upsert Budget_Line_Item__c rows ───────────────────────────
        upsertLineItems(version.Id, budget.Id, req, glCodeToId, costCenterId, periodLabelToId);

        return budget.Id;
    }

    // ─────────────────────────────────────────────────────────────────────────
    // STEP 1 – Budget__c
    // ─────────────────────────────────────────────────────────────────────────

    private static Budget__c upsertBudget(BudgetSaveRequestDTO req) {
        Budget__c b = new Budget__c(
            Budget_ID__c     = req.budgetId,
            Budget_Name__c   = req.budgetName,
            Name             = req.budgetName,
            Budget_Period__c = req.budgetPeriod,
            Fiscal_Year__c   = req.fiscalYear,
            Department__c    = req.department,
            Status__c        = String.isNotBlank(req.status) ? req.status : 'Active'
        );

        try {
            upsert b Budget_ID__c;
        } catch (DmlException ex) {
            throw new AuraHandledException('Budget save failed: ' + ex.getDmlMessage(0));
        }

        // Re-query to get the Salesforce Id after upsert
        return [SELECT Id, Budget_ID__c FROM Budget__c WHERE Budget_ID__c = :req.budgetId LIMIT 1];
    }

    // ─────────────────────────────────────────────────────────────────────────
    // STEP 2 – Budget_Version__c
    // ─────────────────────────────────────────────────────────────────────────

    private static Budget_Version__c upsertBudgetVersion(Id budgetId, BudgetSaveRequestDTO req) {
        Integer vNum = req.versionNumber != null ? req.versionNumber : 1;

        // Check if an existing version exists for this budget + version number
        List<Budget_Version__c> existing = [
            SELECT Id FROM Budget_Version__c
            WHERE  Budget__c       = :budgetId
            AND    Version_Number__c = :vNum
            LIMIT  1
        ];

        Budget_Version__c v = existing.isEmpty()
            ? new Budget_Version__c()
            : existing[0];

        v.Budget__c           = budgetId;
        v.Version_Number__c   = vNum;
        v.Version_Type__c     = String.isNotBlank(req.versionType) ? req.versionType : 'Working';
        v.Status__c           = 'Active';
        v.Is_Active__c        = true;
        v.Total_Budget_Amount__c = 0; // will be updated by trigger / roll-up summary

        try {
            upsert v;
        } catch (DmlException ex) {
            throw new AuraHandledException('Budget version save failed: ' + ex.getDmlMessage(0));
        }

        return v;
    }

    // ─────────────────────────────────────────────────────────────────────────
    // STEP 3a – Resolve GL_Account__c by GL_Code__c
    // ─────────────────────────────────────────────────────────────────────────

    private static Map<String, Id> resolveGLAccounts(List<BudgetLineDTO> lines) {
        if (lines == null || lines.isEmpty()) return new Map<String, Id>();

        Set<String> codes = new Set<String>();
        for (BudgetLineDTO l : lines) {
            if (String.isNotBlank(l.glCode)) codes.add(l.glCode);
        }

        Map<String, Id> result = new Map<String, Id>();
        for (GL_Account__c gl : [
            SELECT Id, GL_Code__c
            FROM   GL_Account__c
            WHERE  GL_Code__c IN :codes
               AND Is_Active__c = TRUE
        ]) {
            result.put(gl.GL_Code__c, gl.Id);
        }
        return result;
    }

    // ─────────────────────────────────────────────────────────────────────────
    // STEP 3b – Resolve Cost_Center__c by Name (Cost Centre Code)
    // ─────────────────────────────────────────────────────────────────────────

    private static Id resolveCostCenter(String code) {
        if (String.isBlank(code)) return null;
        List<Cost_Center__c> cc = [
            SELECT Id FROM Cost_Center__c
            WHERE  Name = :code
               AND Is_Active__c = TRUE
            LIMIT 1
        ];
        return cc.isEmpty() ? null : cc[0].Id;
    }

    // ─────────────────────────────────────────────────────────────────────────
    // STEP 3c – Resolve Time__c records for each period label
    // Matches on Month_Number__c (for Monthly), Quarter__c (for Quarterly),
    // or Fiscal_Year__c (for Annual)
    // ─────────────────────────────────────────────────────────────────────────

    private static final Map<String, Integer> MONTH_NAME_TO_NUM = new Map<String, Integer>{
        'Jan' => 1,  'Feb' => 2,  'Mar' => 3,  'Apr' => 4,
        'May' => 5,  'Jun' => 6,  'Jul' => 7,  'Aug' => 8,
        'Sep' => 9,  'Oct' => 10, 'Nov' => 11, 'Dec' => 12
    };

    private static Map<String, Id> resolvePeriods(String budgetPeriod, Integer fiscalYear) {
        Map<String, Id> result = new Map<String, Id>();
        if (String.isBlank(budgetPeriod) || fiscalYear == null) return result;

        List<Time__c> times;

        if (budgetPeriod == 'Monthly') {
            times = [
                SELECT Id, Name, Month_Number__c, Fiscal_Year__c
                FROM   Time__c
                WHERE  Fiscal_Year__c = :fiscalYear
                ORDER BY Month_Number__c ASC
            ];
            for (Time__c t : times) {
                for (String mName : MONTH_NAME_TO_NUM.keySet()) {
                    if (MONTH_NAME_TO_NUM.get(mName) == Integer.valueOf(t.Month_Number__c)) {
                        result.put(mName, t.Id);
                    }
                }
            }
        } else if (budgetPeriod == 'Quarterly') {
            times = [
                SELECT Id, Name, Quarter__c, Fiscal_Year__c
                FROM   Time__c
                WHERE  Fiscal_Year__c = :fiscalYear
                AND    Quarter__c     != NULL
                ORDER BY Quarter__c ASC
            ];
            for (Time__c t : times) {
                result.put(t.Quarter__c, t.Id);  // e.g. 'Q1' => Id
            }
        } else if (budgetPeriod == 'Annual') {
            times = [
                SELECT Id, Name, Fiscal_Year__c
                FROM   Time__c
                WHERE  Fiscal_Year__c = :fiscalYear
                AND    Month_Number__c = NULL  // annual record has no month
                LIMIT  1
            ];
            if (!times.isEmpty()) {
                result.put('FY ' + fiscalYear, times[0].Id);
            }
        }

        return result;
    }

    // ─────────────────────────────────────────────────────────────────────────
    // STEP 4 – Budget_Line_Item__c  (one record per GL × Period cell)
    // ─────────────────────────────────────────────────────────────────────────

    private static void upsertLineItems(
        Id              versionId,
        Id              budgetId,
        BudgetSaveRequestDTO req,
        Map<String, Id> glCodeToId,
        Id              costCenterId,
        Map<String, Id> periodLabelToId
    ) {
        if (req.lineItems == null || req.lineItems.isEmpty()) return;

        List<Budget_Line_Item__c> toUpsert = new List<Budget_Line_Item__c>();

        for (BudgetLineDTO line : req.lineItems) {
            if (line.periodValues == null) continue;

            Id glAccountId = glCodeToId.get(line.glCode);

            for (PeriodValueDTO pv : line.periodValues) {
                Decimal amount = parseCurrency(pv.value);
                Id      timeId = periodLabelToId.get(pv.period);

                // Unique external key: BudgetVersion + GL Code + Period Label
                String externalKey = versionId + '_' + line.glCode + '_' + pv.period;

                Budget_Line_Item__c bli = new Budget_Line_Item__c(
                    Budget_ID__c        = externalKey,          // Text(255) used as external id
                    Budget_Version__c   = versionId,
                    GL_Account__c       = glAccountId,
                    Cost_Center__c      = costCenterId,
                    Time__c             = timeId,
                    Item_Name__c        = line.accountName,
                    Category__c         = mapCategory(line.category),
                    Line_Type__c        = String.isNotBlank(line.lineType) ? line.lineType : deriveLineType(line.glCode),
                    Amount__c           = amount,
                    Base_Amount__c      = amount,
                    // Period_Name__c      = pv.period,            // Formula field - stored for display
                    Is_Forecast__c      = false,
                    Locked__c           = false,
                    Calculation_Status__c = 'Not Calculated'
                );

                // Set period dates if Time__c was not resolved
                if (timeId == null) {
                    bli.Period_Start_Date__c = buildPeriodStartDate(pv.period, req.fiscalYear, req.budgetPeriod);
                    bli.Period_End_Date__c   = buildPeriodEndDate(pv.period, req.fiscalYear, req.budgetPeriod);
                }

                toUpsert.add(bli);
            }
        }

        if (toUpsert.isEmpty()) return;

        try {
            upsert toUpsert Budget_ID__c;
        } catch (DmlException ex) {
            throw new AuraHandledException('Line item save failed: ' + ex.getDmlMessage(0));
        }
    }

    // ─────────────────────────────────────────────────────────────────────────
    // HELPER – Validate required fields on the request
    // ─────────────────────────────────────────────────────────────────────────

    private static void validateRequest(BudgetSaveRequestDTO req) {
        List<String> errors = new List<String>();
        if (String.isBlank(req.budgetId))    errors.add('Budget ID is required.');
        if (String.isBlank(req.budgetName))  errors.add('Budget Name is required.');
        if (String.isBlank(req.budgetPeriod)) errors.add('Budget Period is required.');
        if (req.fiscalYear == null)           errors.add('Fiscal Year is required.');
        if (!errors.isEmpty()) {
            throw new AuraHandledException(String.join(errors, ' | '));
        }
    }

    // ─────────────────────────────────────────────────────────────────────────
    // HELPER – Strip $ and commas and parse to Decimal
    // ─────────────────────────────────────────────────────────────────────────

    @TestVisible
    private static Decimal parseCurrency(String raw) {
        if (String.isBlank(raw)) return 0;
        String cleaned = raw.replaceAll('[^0-9.]', '');
        try {
            return String.isBlank(cleaned) ? 0 : Decimal.valueOf(cleaned);
        } catch (Exception ex) {
            return 0;
        }
    }

    // ─────────────────────────────────────────────────────────────────────────
    // HELPER – Derive Revenue vs Expense from GL code range
    //          4xxx = Revenue, 5xxx–9xxx = Expense
    // ─────────────────────────────────────────────────────────────────────────

    @TestVisible
    private static String deriveLineType(String glCode) {
        if (String.isBlank(glCode)) return 'Expense';
        try {
            Integer code = Integer.valueOf(glCode.trim().left(1));
            return (code == 4) ? 'Revenue' : 'Expense';
        } catch (Exception ex) {
            return 'Expense';
        }
    }

    // ─────────────────────────────────────────────────────────────────────────
    // HELPER – Map free-text category to Category__c picklist values
    // ─────────────────────────────────────────────────────────────────────────

    @TestVisible
    private static String mapCategory(String raw) {
        if (String.isBlank(raw)) return 'Other';
        Map<String, String> mapping = new Map<String, String>{
            'Advertising' => 'Revenue',
            'Development'        => 'Revenue',
            'personnel'          => 'Personnel',
            'operations'         => 'Operations',
            'marketing'          => 'Marketing',
            'technology'         => 'Technology',
            'non-cash'           => 'Non-Cash'
        };
        String key = raw.toLowerCase().trim();
        return mapping.containsKey(key) ? mapping.get(key) : raw;
    }

    // ─────────────────────────────────────────────────────────────────────────
    // HELPER – Build Period Start Date when Time__c lookup is unavailable
    // ─────────────────────────────────────────────────────────────────────────

    @TestVisible
    private static Date buildPeriodStartDate(String periodLabel, Integer fy, String periodType) {
        if (periodType == 'Monthly' && MONTH_NAME_TO_NUM.containsKey(periodLabel)) {
            return Date.newInstance(fy, MONTH_NAME_TO_NUM.get(periodLabel), 1);
        }
        if (periodType == 'Quarterly') {
            Map<String, Integer> qStart = new Map<String, Integer>{'Q1'=>1,'Q2'=>4,'Q3'=>7,'Q4'=>10};
            if (qStart.containsKey(periodLabel)) return Date.newInstance(fy, qStart.get(periodLabel), 1);
        }
        return Date.newInstance(fy, 1, 1); // Annual fallback
    }

    @TestVisible
    private static Date buildPeriodEndDate(String periodLabel, Integer fy, String periodType) {
        if (periodType == 'Monthly' && MONTH_NAME_TO_NUM.containsKey(periodLabel)) {
            Integer m   = MONTH_NAME_TO_NUM.get(periodLabel);
            Integer day = Date.daysInMonth(fy, m);
            return Date.newInstance(fy, m, day);
        }
        if (periodType == 'Quarterly') {
            Map<String, Integer> qEnd = new Map<String, Integer>{'Q1'=>3,'Q2'=>6,'Q3'=>9,'Q4'=>12};
            if (qEnd.containsKey(periodLabel)) {
                Integer m   = qEnd.get(periodLabel);
                Integer day = Date.daysInMonth(fy, m);
                return Date.newInstance(fy, m, day);
            }
        }
        return Date.newInstance(fy, 12, 31); // Annual fallback
    }
}